import { notifyAdminsOfVerification } from "./notifications/notification.service.js";
import {
  setProviderOnline,
  findDocument,
  findProviderByCnic,
  findProviderByUserId,
  transitionVerification,
  updateProviderBusiness,
  upsertDocument,
} from "../repositories/provider.repository.js";
import { countActiveCategoriesByIds } from "../repositories/category.repository.js";
import { countAvailableWorkers } from "../repositories/worker.repository.js";
import { deleteStoredImage, storePrivateImage } from "./storage/storage.service.js";
import { recognizeText } from "./ocr/ocr.service.js";
import { runVerificationChecks } from "./verification/documentMatching.js";
import { sanitizeImage } from "../utils/image.js";
import { httpError } from "../utils/httpError.js";
import { isBusinessComplete, toProviderProfile } from "../utils/serializers.js";
import { getStanding } from "./penalty.service.js";

const ADDRESS_FIELDS = ["addressLine", "latitude", "longitude"];
const EDITABLE_DOCUMENT_STATUSES = ["NOT_SUBMITTED", "REJECTED", "PENDING"];

// Details changed after submission invalidate the automatic checks; provider must resubmit.
const RESET_SUBMISSION = { verificationStatus: "NOT_SUBMITTED", verificationChecks: null, submittedAt: null };

async function loadOwnProfile(userId) {
  const profile = await findProviderByUserId(userId);
  if (!profile) throw httpError(404, "Provider profile not found");
  return profile;
}

export async function getMyProviderProfile(userId) {
  return toProviderProfile(await loadOwnProfile(userId));
}

export async function updateMyBusiness(userId, { categoryIds, ...changes }) {
  const profile = await loadOwnProfile(userId);

  const addressChanged = ADDRESS_FIELDS.some((f) => f in changes && changes[f] !== profile[f]);
  if (addressChanged && profile.verificationStatus === "APPROVED") {
    throw httpError(409, "Your shop address is verified and cannot be changed here. Please contact support.");
  }

  if (categoryIds) {
    const unique = [...new Set(categoryIds)];
    if ((await countActiveCategoriesByIds(unique)) !== unique.length) throw httpError(400, "One or more categories are invalid");
    categoryIds = unique;
  }

  const data = { ...changes };
  if (addressChanged && profile.verificationStatus === "PENDING") Object.assign(data, RESET_SUBMISSION);

  return toProviderProfile(await updateProviderBusiness(userId, data, categoryIds));
}

export async function uploadMyDocument(userId, type, fileBuffer) {
  const profile = await loadOwnProfile(userId);
  if (!EDITABLE_DOCUMENT_STATUSES.includes(profile.verificationStatus)) {
    throw httpError(409, "Your documents are already verified");
  }

  const image = await sanitizeImage(fileBuffer);
  // OCR and the private upload run at the same time (faster for the provider). If either fails,
  // the uploaded copy is removed so nothing half-processed is left behind.
  const [ocrResult, storeResult] = await Promise.allSettled([
    recognizeText(image),
    storePrivateImage(image, { subfolder: `verification/${profile.id}`, tags: ["verification", type.toLowerCase()] }),
  ]);
  if (ocrResult.status === "rejected" || storeResult.status === "rejected") {
    if (storeResult.status === "fulfilled") await deleteStoredImage(storeResult.value).catch(() => {});
    throw ocrResult.status === "rejected" ? ocrResult.reason : storeResult.reason;
  }
  const ocr = ocrResult.value;
  const stored = storeResult.value;

  const previous = await findDocument(profile.id, type);
  try {
    await upsertDocument(profile.id, type, { ...stored, ocrText: ocr.text, ocrConfidence: ocr.confidence });
  } catch (error) {
    await deleteStoredImage(stored);
    throw error;
  }
  if (previous && previous.publicId !== stored.publicId) await deleteStoredImage(previous);

  if (profile.verificationStatus === "PENDING") {
    await transitionVerification(profile.id, ["PENDING"], RESET_SUBMISSION);
  }

  return toProviderProfile(await loadOwnProfile(userId));
}

export async function submitMyVerification(userId, { cnicName, cnicNumber }) {
  const profile = await loadOwnProfile(userId);

  if (profile.verificationStatus === "APPROVED") throw httpError(409, "Your business is already verified");
  if (!isBusinessComplete(profile)) throw httpError(400, "Complete your business details first");

  const cnicDoc = profile.documents.find((d) => d.type === "CNIC_FRONT");
  const billDoc = profile.documents.find((d) => d.type === "UTILITY_BILL");
  if (!cnicDoc || !billDoc) throw httpError(400, "Upload your CNIC photo and utility bill first");

  const owner = await findProviderByCnic(cnicNumber);
  if (owner && owner.id !== profile.id) {
    throw httpError(409, "This CNIC is already registered with another business", [
      { field: "cnicNumber", message: "This CNIC is already registered with another business" },
    ]);
  }

  const { checks, allMatch } = runVerificationChecks({
    cnicName,
    cnicNumber,
    shopAddress: [profile.addressLine, profile.city].filter(Boolean).join(" "),
    cnicDoc,
    billDoc,
  });

  const now = new Date();
  const common = {
    cnicName,
    cnicNumber,
    submittedAt: now,
    verificationChecks: { engine: "tesseract.js", checkedAt: now.toISOString(), checks },
  };
  const data = allMatch
    ? { ...common, verificationStatus: "APPROVED", autoApproved: true, verifiedAt: now, verifiedById: null, verificationNote: null }
    : {
        ...common,
        verificationStatus: "PENDING",
        autoApproved: false,
        verificationNote: "Some details could not be confirmed automatically. An admin will review your documents.",
      };

  const ok = await transitionVerification(profile.id, ["NOT_SUBMITTED", "REJECTED", "PENDING"], data);
  if (!ok) throw httpError(409, "Your verification status changed. Please refresh and try again.");
  if (!allMatch) notifyAdminsOfVerification(profile.id);

  return toProviderProfile(await loadOwnProfile(userId));
}

// Online = "my business is open for requests". Separate from each worker's availability.
export async function setMyOnlineStatus(userId, isOnline) {
  const profile = await loadOwnProfile(userId);
  if (isOnline && profile.verificationStatus !== "APPROVED") {
    throw httpError(403, "Your business must be verified before you can go online");
  }
  // Penalties: a suspended business, or one with unpaid dues over the limit, stays offline.
  if (isOnline) {
    const standing = await getStanding(profile.id);
    if (standing.blocked) throw httpError(403, standing.blockedReason);
  }
  if (!(await setProviderOnline(userId, isOnline))) throw httpError(409, "Could not change your status. Please refresh.");
  const availableWorkers = await countAvailableWorkers(profile.id);
  return { provider: toProviderProfile(await loadOwnProfile(userId)), availableWorkers };
}
