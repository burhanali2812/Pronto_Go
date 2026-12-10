import { findDocumentById } from "../repositories/provider.repository.js";
import { fetchPrivateImage } from "./storage/storage.service.js";
import { httpError } from "../utils/httpError.js";

// Only admins and the owning provider can view a verification document.
export async function getDocumentFile(documentId, user) {
  const doc = await findDocumentById(documentId);
  const allowed = doc && (user.role === "ADMIN" || (user.role === "PROVIDER" && doc.provider.userId === user.id));
  if (!allowed) throw httpError(404, "Document not found");
  return fetchPrivateImage(doc);
}
