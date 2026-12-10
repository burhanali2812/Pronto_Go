import multer from "multer";
import { httpError } from "../utils/httpError.js";

// Browsers record webm/ogg (Chrome, Firefox, Android) or mp4/aac (Safari, iOS).
const ALLOWED = new Set(["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/aac", "audio/wav", "audio/x-wav", "audio/x-m4a", "video/webm"]);
export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AUDIO_BYTES, files: 1, fields: 2 },
  fileFilter: (_req, file, cb) => {
    const base = file.mimetype.split(";")[0].trim().toLowerCase();
    if (!ALLOWED.has(base)) return cb(httpError(400, "This audio format is not supported"));
    file.mimetype = base;
    cb(null, true);
  },
});

export function singleAudio(req, res, next) {
  audioUpload.single("audio")(req, res, (error) => {
    if (error?.code === "LIMIT_FILE_SIZE") return next(httpError(400, "Recording is too long. Keep it under 2 minutes."));
    if (error instanceof multer.MulterError) return next(httpError(400, "Upload one recording in the 'audio' field"));
    if (error) return next(error);
    if (!req.file || req.file.size < 1000) return next(httpError(400, "Recording is empty. Please try again."));
    next();
  });
}
