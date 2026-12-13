import multer from "multer";

const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) =>
    callback(null, imageTypes.has(file.mimetype)),
});

export function acceptProductImage(req, res, next) {
  upload.single("image")(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      return res.status(status).json({
        message:
          error.code === "LIMIT_FILE_SIZE"
            ? "Product images must be 5 MB or smaller."
            : "Upload one product image at a time.",
      });
    }
    if (error) return next(error);
    return next();
  });
}
