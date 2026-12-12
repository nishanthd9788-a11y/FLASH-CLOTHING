import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDatabase } from "../config/database.js";
import { getMySQLPool } from "../config/mysql.js";
import { User } from "../models/User.js";

const email = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.INITIAL_ADMIN_PASSWORD;
const name = process.env.INITIAL_ADMIN_NAME?.trim() || "FLASH CLOTHING Admin";

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
  throw new Error("Set a valid INITIAL_ADMIN_EMAIL before provisioning.");
if (
  typeof password !== "string" ||
  Buffer.byteLength(password, "utf8") < 8 ||
  Buffer.byteLength(password, "utf8") > 72
) {
  throw new Error(
    "Set INITIAL_ADMIN_PASSWORD to a password between 8 and 72 bytes.",
  );
}

await connectDatabase();
try {
  const passwordHash = await bcrypt.hash(password, 12);
  const existingUser = await User.findByEmail(email);
  if (existingUser) {
    await User.updatePasswordHash(email, passwordHash);
    await User.setRole(email, "admin");
  } else {
    await User.create({ name, email, passwordHash, role: "admin" });
  }
  console.info("The configured administrator account was securely provisioned.");
} finally {
  if ((process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb") {
    await mongoose.disconnect();
  } else {
    await getMySQLPool().end();
  }
}
