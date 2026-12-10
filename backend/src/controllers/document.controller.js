import { getDocumentFile } from "../services/document.service.js";

export async function streamFile(req, res, next) {
  try {
    const file = await getDocumentFile(req.params.id, req.user);
    res.set({
      "Content-Type": file.contentType,
      "Cache-Control": "private, no-store",
      "Content-Disposition": "inline",
      "Cross-Origin-Resource-Policy": "same-site",
    });
    res.send(file.buffer);
  } catch (error) {
    next(error);
  }
}
