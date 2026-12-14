const multer = require("multer");
const path = require("path");

/* Extension AND MIME type, anchored. The old check was an unanchored regex on
   the extension alone, so "payload.mp4x" passed, and a rejected file threw a
   plain Error that the global handler turned into a 500. `status` makes it a
   400 with this message instead. */
const ALLOWED = {
  ".jpg": /^image\/jpe?g$/,
  ".jpeg": /^image\/jpe?g$/,
  ".png": /^image\/png$/,
  ".pdf": /^application\/pdf$/,
  ".mp4": /^video\/mp4$/,
};

const fileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname || "").toLowerCase();
  const mime = String(file.mimetype || "").toLowerCase();
  if (ALLOWED[ext] && ALLOWED[ext].test(mime)) return cb(null, true);
  const err = new Error("Only JPG, PNG, PDF and MP4 files can be sent in chat.");
  err.status = 400;
  return cb(err);
};

module.exports = multer({
  storage: multer.memoryStorage(), // ✅ IMPORTANT
  fileFilter,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
});
