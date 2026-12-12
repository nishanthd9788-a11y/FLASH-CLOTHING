import mongoose from "mongoose";
import { getMySQLPool } from "../config/mysql.js";

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  slug: { type: String, required: true, unique: true, trim: true },
  description: { type: String, default: "" },
  category: {
    type: String,
    enum: ["T-Shirts", "Jackets", "Pants", "Accessories"],
    required: true,
  },
  price: { type: Number, required: true, min: 0 },
  imageUrl: { type: String, required: true },
  stock: { type: Number, default: 0, min: 0 },
  featured: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});
productSchema.index({ createdAt: -1 });
productSchema.index({ category: 1, createdAt: -1 });
const MongoProduct =
  mongoose.models.Product || mongoose.model("Product", productSchema);

function normalize(row) {
  if (!row) return null;
  return {
    ...row,
    id: row.id ?? String(row._id),
    imageUrl: row.imageUrl ?? row.image_url,
    createdAt: row.createdAt ?? row.created_at,
    price: Number(row.price),
    stock: Number(row.stock),
    featured: Boolean(row.featured),
  };
}

export class Product {
  static async list({ search = "", category = "" } = {}) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      const filter = {};
      if (category) filter.category = category;
      if (search) {
        const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        filter.$or = [
          { name: { $regex: escapedSearch, $options: "i" } },
          { description: { $regex: escapedSearch, $options: "i" } },
        ];
      }
      return (
        await MongoProduct.find(filter).sort({ createdAt: -1 }).lean()
      ).map(normalize);
    }
    const conditions = [];
    const values = [];
    if (category) {
      conditions.push("category = ?");
      values.push(category);
    }
    if (search) {
      conditions.push("(name LIKE ? OR description LIKE ?)");
      values.push(`%${search}%`, `%${search}%`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const [rows] = await getMySQLPool().execute(
      `SELECT id, name, slug, description, category, price, image_url, stock, featured, created_at FROM products ${where} ORDER BY created_at DESC`,
      values,
    );
    return rows.map((row) => normalize({ ...row, createdAt: row.created_at }));
  }

  static async findByIds(ids) {
    if (ids.length === 0) return [];
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      const validIds = ids.filter((id) => mongoose.isValidObjectId(id));
      const rows = await MongoProduct.find({ _id: { $in: validIds } }).lean();
      return rows.map(normalize);
    }
    const placeholders = ids.map(() => "?").join(", ");
    const [rows] = await getMySQLPool().execute(
      `SELECT id, name, slug, description, category, price, image_url, stock, featured, created_at FROM products WHERE id IN (${placeholders})`,
      ids,
    );
    return rows.map((row) => normalize({ ...row, createdAt: row.created_at }));
  }

  static async findById(id) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      if (!mongoose.isValidObjectId(id)) return null;
      return normalize(await MongoProduct.findById(id).lean());
    }
    const [rows] = await getMySQLPool().execute(
      "SELECT * FROM products WHERE id = ?",
      [id],
    );
    return normalize(rows[0] && { ...rows[0], createdAt: rows[0].created_at });
  }

  static async create(data) {
    if ((process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb")
      return normalize(await MongoProduct.create(data));
    const [result] = await getMySQLPool().execute(
      "INSERT INTO products (name, slug, description, category, price, image_url, stock, featured) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        data.name,
        data.slug,
        data.description,
        data.category,
        data.price,
        data.imageUrl,
        data.stock,
        data.featured,
      ],
    );
    return this.findById(result.insertId);
  }

  static async update(id, data) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      if (!mongoose.isValidObjectId(id)) return null;
      return normalize(
        await MongoProduct.findByIdAndUpdate(id, data, {
          new: true,
          runValidators: true,
        }).lean(),
      );
    }
    const fields = {
      name: "name",
      slug: "slug",
      description: "description",
      category: "category",
      price: "price",
      imageUrl: "image_url",
      stock: "stock",
      featured: "featured",
    };
    const entries = Object.entries(data).filter(([key]) => fields[key]);
    if (!entries.length) return this.findById(id);
    const assignments = entries.map(([key]) => `${fields[key]} = ?`).join(", ");
    await getMySQLPool().execute(
      `UPDATE products SET ${assignments} WHERE id = ?`,
      [...entries.map(([, value]) => value), id],
    );
    return this.findById(id);
  }

  static async remove(id) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      if (!mongoose.isValidObjectId(id)) return false;
      return Boolean(await MongoProduct.findByIdAndDelete(id));
    }
    const [result] = await getMySQLPool().execute(
      "DELETE FROM products WHERE id = ?",
      [id],
    );
    return result.affectedRows > 0;
  }

  static async reserveStock(productId, quantity) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      if (!mongoose.isValidObjectId(productId)) return false;
      const result = await MongoProduct.updateOne(
        { _id: productId, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
      );
      return result.modifiedCount > 0;
    }
    const [result] = await getMySQLPool().execute(
      "UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?",
      [quantity, productId, quantity],
    );
    return result.affectedRows > 0;
  }

  static async releaseStock(productId, quantity) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      if (!mongoose.isValidObjectId(productId)) return;
      await MongoProduct.updateOne(
        { _id: productId },
        { $inc: { stock: quantity } },
      );
      return;
    }
    await getMySQLPool().execute(
      "UPDATE products SET stock = stock + ? WHERE id = ?",
      [quantity, productId],
    );
  }
}

export function productImagePath(image) {
  return image.startsWith("/") ? image : `/images/${image}`;
}
