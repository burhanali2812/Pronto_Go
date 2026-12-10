import multer from "multer";
import { MAX_IMAGE_BYTES } from "../utils/image.js";
import { httpError } from "../utils/httpError.js";

const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 5 },
  fileFilter: (_req, file, cb) => {
    // First gate only; sanitizeImage() verifies the actual bytes.
    if (!ALLOWED_MIME.has(file.mimetype)) return cb(httpError(400, "Only JPG, PNG or WebP images are allowed"));
    cb(null, true);
  },
});

// Single image in field "file", with friendly errors.
export function singleImage(req, res, next) {
  imageUpload.single("file")(req, res, (error) => {
    if (error?.code === "LIMIT_FILE_SIZE") return next(httpError(400, "Image must be 5 MB or smaller"));
    if (error instanceof multer.MulterError) return next(httpError(400, "Upload one image in the 'file' field"));
    if (error) return next(error);
    if (!req.file) return next(httpError(400, "Choose an image to upload"));
    next();
  });
}
