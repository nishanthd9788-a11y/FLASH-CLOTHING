import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import {
  clearSessionCookie,
  setSessionCookie,
} from "../config/session.js";
import { User } from "../models/User.js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function createToken(user) {
  return jwt.sign(
    {
      sub: String(user.id || user._id),
      role: user.role,
      ver: user.authVersion ?? 0,
    },
    process.env.JWT_SECRET,
    { expiresIn: "2h" },
  );
}

function publicUser(user) {
  return {
    id: String(user.id || user._id),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export async function register(req, res) {
  const body =
    req.body && typeof req.body === "object" && !Array.isArray(req.body)
      ? req.body
      : {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = body.password;
  if (name.length < 2 || name.length > 100)
    return res.status(400).json({ message: "Name must be 2-100 characters." });
  if (!emailPattern.test(email) || email.length > 254)
    return res.status(400).json({ message: "Enter a valid email address." });
  if (
    typeof password !== "string" ||
    Buffer.byteLength(password, "utf8") < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  )
    return res
      .status(400)
      .json({ message: "Password must be 8-72 bytes." });
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, passwordHash });
  setSessionCookie(res, createToken(user));
  return res
    .status(201)
    .json({ data: { user: publicUser(user) } });
}

export async function login(req, res) {
  const body =
    req.body && typeof req.body === "object" && !Array.isArray(req.body)
      ? req.body
      : {};
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = body.password;
  if (
    !emailPattern.test(email) ||
    typeof password !== "string" ||
    Buffer.byteLength(password, "utf8") > 72
  )
    return res
      .status(400)
      .json({ message: "Enter a valid email and password." });
  const user = await User.findByEmail(email);
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    return res.status(401).json({ message: "Email or password is incorrect." });
  setSessionCookie(res, createToken(user));
  return res.json({ data: { user: publicUser(user) } });
}

export async function currentUser(req, res) {
  return res.json({ data: { user: publicUser(req.user) } });
}

export async function logout(req, res) {
  await User.incrementAuthVersion(String(req.user.id || req.user._id));
  clearSessionCookie(res);
  return res.status(204).end();
}
