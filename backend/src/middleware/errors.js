export function notFound(req, res) {
  res
    .status(404)
    .json({ message: `Route ${req.method} ${req.originalUrl} was not found.` });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.code === "ER_DUP_ENTRY" || error.code === 11000)
    return res.status(409).json({
      message: "That email address or product slug is already in use.",
    });
  if (error.code === "OUT_OF_STOCK")
    return res.status(409).json({ message: error.message });
  if (
    error.name === "ValidationError" ||
    error.name === "CastError" ||
    error.name === "StrictModeError"
  )
    return res.status(400).json({ message: error.message });
  if (error.type === "entity.too.large")
    return res.status(413).json({ message: "Request body is too large." });
  if (error.type === "entity.parse.failed")
    return res
      .status(400)
      .json({ message: "Request body must contain valid JSON." });
  console.error(error);
  return res
    .status(500)
    .json({ message: "An unexpected server error occurred." });
}
