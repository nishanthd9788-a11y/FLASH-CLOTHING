import mongoose from "mongoose";
import { getMySQLPool } from "../config/mysql.js";

const schema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 100,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["customer", "admin"], default: "customer" },
  authVersion: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
});
const MongoUser = mongoose.models.User || mongoose.model("User", schema);

export class User {
  static async findByEmail(email) {
    if ((process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb")
      return MongoUser.findOne({ email: email.toLowerCase() });
    const [rows] = await getMySQLPool().execute(
      "SELECT id, name, email, password_hash, role, auth_version FROM users WHERE email = ?",
      [email.toLowerCase()],
    );
    const row = rows[0];
    return row
      ? {
          ...row,
          passwordHash: row.password_hash,
          authVersion: Number(row.auth_version),
        }
      : null;
  }

  static async findById(id) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      if (!mongoose.isValidObjectId(id)) return null;
      return MongoUser.findById(id).select("-passwordHash");
    }
    const [rows] = await getMySQLPool().execute(
      "SELECT id, name, email, role, auth_version AS authVersion FROM users WHERE id = ?",
      [id],
    );
    return rows[0]
      ? { ...rows[0], authVersion: Number(rows[0].authVersion) }
      : null;
  }

  static async create({ name, email, passwordHash, role = "customer" }) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      return MongoUser.create({
        name,
        email: email.toLowerCase(),
        passwordHash,
        role,
      });
    }
    const [result] = await getMySQLPool().execute(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
      [name, email.toLowerCase(), passwordHash, role],
    );
    return this.findById(result.insertId);
  }

  static async updatePasswordHash(email, passwordHash) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      return MongoUser.findOneAndUpdate(
        { email: email.toLowerCase() },
        { $set: { passwordHash }, $inc: { authVersion: 1 } },
        { new: true },
      );
    }
    const [result] = await getMySQLPool().execute(
      "UPDATE users SET password_hash = ?, auth_version = auth_version + 1 WHERE email = ?",
      [passwordHash, email.toLowerCase()],
    );
    return result.affectedRows > 0;
  }

  static async setRole(email, role) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      return MongoUser.findOneAndUpdate(
        { email: email.toLowerCase() },
        { $set: { role } },
        { new: true },
      );
    }
    const [result] = await getMySQLPool().execute(
      "UPDATE users SET role = ? WHERE email = ?",
      [role, email.toLowerCase()],
    );
    return result.affectedRows > 0;
  }

  static async adminList({ page, pageSize, search }) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      const filter = { role: "customer" };
      if (search) {
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        filter.$or = [
          { name: { $regex: escaped, $options: "i" } },
          { email: { $regex: escaped, $options: "i" } },
        ];
      }
      const [customers, total] = await Promise.all([
        MongoUser.find(filter)
          .select("name email role createdAt")
          .sort({ createdAt: -1 })
          .skip((page - 1) * pageSize)
          .limit(pageSize)
          .lean(),
        MongoUser.countDocuments(filter),
      ]);
      return {
        customers: customers.map((customer) => ({
          id: String(customer._id),
          name: customer.name,
          email: customer.email,
          role: customer.role,
          createdAt: customer.createdAt,
        })),
        total,
        page,
        pageSize,
      };
    }
    const pool = getMySQLPool();
    const conditions = ["role = 'customer'"];
    const values = [];
    if (search) {
      conditions.push("(name LIKE ? OR email LIKE ?)");
      values.push(`%${search}%`, `%${search}%`);
    }
    const where = `WHERE ${conditions.join(" AND ")}`;
    const [[count]] = await pool.execute(
      `SELECT COUNT(*) AS total FROM users ${where}`,
      values,
    );
    const [customers] = await pool.execute(
      `SELECT id, name, email, role, created_at AS createdAt FROM users ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...values, pageSize, (page - 1) * pageSize],
    );
    return {
      customers,
      total: Number(count.total),
      page,
      pageSize,
    };
  }

  static async incrementAuthVersion(id) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      return MongoUser.findByIdAndUpdate(
        id,
        { $inc: { authVersion: 1 } },
        { new: true, projection: { passwordHash: 0 } },
      );
    }
    await getMySQLPool().execute(
      "UPDATE users SET auth_version = auth_version + 1 WHERE id = ?",
      [id],
    );
    return this.findById(id);
  }
}
