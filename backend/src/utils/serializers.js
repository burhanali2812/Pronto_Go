// Shapes database rows into API responses. Never include passwordHash or raw OCR text for non-admins.
export function toPublicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    role: user.role,
    status: user.status,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    createdAt: user.createdAt,
  };
}

export const REQUIRED_DOCUMENTS = ["CNIC_FRONT", "UTILITY_BILL"];

export function isBusinessComplete(profile) {
  return Boolean(
    profile.businessName &&
      profile.addressLine &&
      profile.latitude != null &&
      profile.longitude != null &&
      profile.categories?.length > 0,
  );
}

export function setupProgress(profile) {
  const uploaded = new Set((profile.documents ?? []).map((d) => d.type));
  const documents = Object.fromEntries(REQUIRED_DOCUMENTS.map((t) => [t, uploaded.has(t)]));
  const businessComplete = isBusinessComplete(profile);
  const documentsComplete = REQUIRED_DOCUMENTS.every((t) => uploaded.has(t));
  return {
    businessComplete,
    documents,
    documentsComplete,
    submitted: Boolean(profile.submittedAt),
    complete: businessComplete && documentsComplete && Boolean(profile.submittedAt),
  };
}

function toDocumentSummary(doc) {
  // reading: the text is still being read in the background (OCR).
  return { id: doc.id, type: doc.type, uploadedAt: doc.updatedAt, reading: doc.ocrText == null, fileUrl: `/api/documents/${doc.id}/file` };
}

// Provider sees pass/fail per check, not the extracted text.
function toCheckSummary(checks) {
  if (!checks?.checks) return null;
  return Object.fromEntries(
    Object.entries(checks.checks).map(([key, c]) => [key, { status: c.status, detail: c.detail }]),
  );
}

export function toProviderProfile(profile) {
  if (!profile) return null;
  return {
    id: profile.id,
    businessName: profile.businessName,
    description: profile.description,
    businessPhone: profile.businessPhone,
    addressLine: profile.addressLine,
    city: profile.city,
    latitude: profile.latitude,
    longitude: profile.longitude,
    coverageRadiusKm: profile.coverageRadiusKm,
    isOnline: profile.isOnline,
    suspendedUntil: profile.suspendedUntil && profile.suspendedUntil > new Date() ? profile.suspendedUntil : null,
    descriptionLanguage: profile.descriptionLanguage,
    categories: (profile.categories ?? []).map((pc) => pc.category),
    verificationStatus: profile.verificationStatus,
    verificationNote: profile.verificationNote,
    verificationChecks: toCheckSummary(profile.verificationChecks),
    // Submitted while documents were still being read; the result comes automatically.
    verificationChecking: profile.verificationStatus === "PENDING" && Boolean(profile.submittedAt) && profile.verificationChecks == null,
    autoApproved: profile.autoApproved,
    cnicName: profile.cnicName,
    cnicNumberLast4: profile.cnicNumber ? profile.cnicNumber.slice(-4) : null,
    submittedAt: profile.submittedAt,
    verifiedAt: profile.verifiedAt,
    documents: (profile.documents ?? []).map(toDocumentSummary),
    setup: setupProgress(profile),
  };
}

// Admin view: full checks (with extracted values and scores) and OCR text.
export function toAdminProviderDetail(profile) {
  return {
    ...toProviderProfile(profile),
    cnicNumber: profile.cnicNumber,
    verificationChecks: profile.verificationChecks,
    user: profile.user,
    documents: (profile.documents ?? []).map((d) => ({
      ...toDocumentSummary(d),
      ocrText: d.ocrText,
      ocrConfidence: d.ocrConfidence,
      width: d.width,
      height: d.height,
    })),
  };
}
