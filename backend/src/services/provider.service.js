import { notifyAdminsOfVerification, notifyVerificationChecked } from "./notifications/notification.service.js";
import {
  setProviderOnline,
  completeWaitingVerification,
  findDocument,
  findProviderByCnic,
  findProviderById,
  findProviderByUserId,
  findUnreadDocuments,
  findWaitingVerificationIds,
  saveDocumentText,
  startWaitingVerification,
  transitionVerification,
  updateProviderBusiness,
  upsertDocument,
} from "../repositories/provider.repository.js";
import { countActiveCategoriesByIds } from "../repositories/category.repository.js";
import { countAvailableWorkers } from "../repositories/worker.repository.js";
import { deleteStoredImage, fetchPrivateImage, storePrivateImage } from "./storage/storage.service.js";
import { recognizeText } from "./ocr/ocr.service.js";
import { runVerificationChecks } from "./verification/documentMatching.js";
import { sanitizeImage } from "../utils/image.js";
import { httpError } from "../utils/httpError.js";
import { isBusinessComplete, toProviderProfile } from "../utils/serializers.js";
import { getStanding } from "./penalty.service.js";
import { emitToUser } from "../sockets/emitter.js";

const ADDRESS_FIELDS = ["addressLine", "latitude", "longitude"];
const EDITABLE_DOCUMENT_STATUSES = ["NOT_SUBMITTED", "REJECTED", "PENDING"];

// Details changed after submission invalidate the automatic checks; provider must resubmit.
const RESET_SUBMISSION = { verificationStatus: "NOT_SUBMITTED", verificationChecks: null, submittedAt: null };
const SUBMITTABLE_STATUSES = ["NOT_SUBMITTED", "REJECTED", "PENDING"];
const READING_NOTE = "We are reading your documents. This usually takes 1–2 minutes. You can leave this page; we will let you know.";
const REVIEW_NOTE = "Some details could not be confirmed automatically. An admin will review your documents.";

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
  const stored = await storePrivateImage(image, { subfolder: `verification/${profile.id}`, tags: ["verification", type.toLowerCase()] });

  const previous = await findDocument(profile.id, type);
  let doc;
  try {
    doc = await upsertDocument(profile.id, type, { ...stored, ocrText: null, ocrConfidence: null }); // null = still being read
  } catch (error) {
    await deleteStoredImage(stored);
    throw error;
  }
  if (previous && previous.publicId !== stored.publicId) await deleteStoredImage(previous);

  if (profile.verificationStatus === "PENDING") {
    await transitionVerification(profile.id, ["PENDING"], RESET_SUBMISSION);
  }

  // Reading the text (OCR) takes a long time on a small server, so it runs after the response.
  readDocumentInBackground(doc, image);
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

  const now = new Date();
  // Documents still being read: save the submission now; the checks run when reading finishes.
  if (cnicDoc.ocrText == null || billDoc.ocrText == null) {
    const waiting = { cnicName, cnicNumber, submittedAt: now, autoApproved: false, verificationNote: READING_NOTE };
    if (!(await startWaitingVerification(profile.id, SUBMITTABLE_STATUSES, waiting))) {
      throw httpError(409, "Your verification status changed. Please refresh and try again.");
    }
    await finishWaitingVerification(profile.id); // a document may have finished in the meantime
    return toProviderProfile(await loadOwnProfile(userId));
  }

  const { allMatch, data } = checkDocuments({ cnicName, cnicNumber, profile, cnicDoc, billDoc }, now);
  const ok = await transitionVerification(profile.id, SUBMITTABLE_STATUSES, { cnicName, cnicNumber, submittedAt: now, ...data });
  if (!ok) throw httpError(409, "Your verification status changed. Please refresh and try again.");
  if (!allMatch) notifyAdminsOfVerification(profile.id);

  return toProviderProfile(await loadOwnProfile(userId));
}

// Compares the typed details with the read documents: all match → approved, otherwise admin review.
function checkDocuments({ cnicName, cnicNumber, profile, cnicDoc, billDoc }, now) {
  const { checks, allMatch } = runVerificationChecks({
    cnicName,
    cnicNumber,
    shopAddress: [profile.addressLine, profile.city].filter(Boolean).join(" "),
    cnicDoc,
    billDoc,
  });
  const verificationChecks = { engine: "tesseract.js", checkedAt: now.toISOString(), checks };
  const data = allMatch
    ? { verificationChecks, verificationStatus: "APPROVED", autoApproved: true, verifiedAt: now, verifiedById: null, verificationNote: null }
    : { verificationChecks, verificationStatus: "PENDING", autoApproved: false, verificationNote: REVIEW_NOTE };
  return { allMatch, data };
}

// ---- background document reading (decision 2026-12-13: OCR is slow on the free server) ----
const reading = new Map(); // Cloudinary publicId → running job (no double reads of the same file)

// Reads a document's text, saves it, tells the provider, and finishes a waiting submission.
// `image` is the uploaded bytes; without it (after a restart) the file is fetched from storage.
// If reading fails the text is saved empty, which sends the submission to admin review.
export function readDocumentInBackground(doc, image) {
  if (reading.has(doc.publicId)) return reading.get(doc.publicId);
  const job = (async () => {
    let result;
    try {
      result = await recognizeText(image ?? (await fetchPrivateImage(doc)).buffer);
    } catch (error) {
      console.error(`Reading document ${doc.id} failed:`, error.message);
      result = { text: "", confidence: null };
    }
    if (!(await saveDocumentText(doc.id, doc.publicId, result))) return; // replaced meanwhile
    const provider = await findProviderById(doc.providerId);
    if (provider) emitToUser(provider.userId, "verification:updated", { documentType: doc.type });
    await finishWaitingVerification(doc.providerId);
  })()
    .catch((error) => console.error("Document reading failed:", error.message))
    .finally(() => reading.delete(doc.publicId));
  reading.set(doc.publicId, job);
  return job;
}

// Runs the checks for a submission that was waiting for its documents to be read.
export async function finishWaitingVerification(providerId) {
  const profile = await findProviderById(providerId);
  if (!profile || profile.verificationStatus !== "PENDING" || !profile.submittedAt || profile.verificationChecks != null) return;
  const cnicDoc = profile.documents.find((d) => d.type === "CNIC_FRONT");
  const billDoc = profile.documents.find((d) => d.type === "UTILITY_BILL");
  if (cnicDoc?.ocrText == null || billDoc?.ocrText == null) return;

  const { allMatch, data } = checkDocuments({ cnicName: profile.cnicName, cnicNumber: profile.cnicNumber, profile, cnicDoc, billDoc }, new Date());
  if (!(await completeWaitingVerification(providerId, data))) return;
  if (!allMatch) notifyAdminsOfVerification(providerId);
  notifyVerificationChecked(providerId, allMatch);
  emitToUser(profile.userId, "verification:updated", { verificationStatus: data.verificationStatus });
}

// At start-up: read documents left unread by a restart, then finish any waiting submissions.
export async function resumeDocumentReading() {
  const docs = await findUnreadDocuments();
  for (const doc of docs) await readDocumentInBackground(doc);
  for (const id of await findWaitingVerificationIds()) await finishWaitingVerification(id);
  return docs.length;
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
