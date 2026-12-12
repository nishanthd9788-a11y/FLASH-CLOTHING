import jwt from "jsonwebtoken";
import { readSessionCookie } from "../config/session.js";
import { User } from "../models/User.js";

export async function requireAuth(req, res, next) {
  const header = req.get("authorization") || "";
  const [scheme, token] = header.split(" ");
  const sessionToken = readSessionCookie(req);
  const credential =
    sessionToken || (scheme === "Bearer" ? token : "");
  if (!credential)
    return res.status(401).json({ message: "Authentication is required." });
  try {
    const payload = jwt.verify(credential, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user || payload.ver !== (user.authVersion ?? 0))
      return res
        .status(401)
        .json({ message: "Your session is invalid or has been revoked." });
    req.user = user;
    return next();
  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError"
    )
      return res
        .status(401)
        .json({ message: "Your session is invalid or expired." });
    return next(error);
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin")
    return res
      .status(403)
      .json({ message: "Administrator access is required." });
  return next();
}
