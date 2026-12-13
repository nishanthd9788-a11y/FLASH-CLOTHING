import mongoose from "mongoose";
import { PRODUCT_CATEGORIES } from "../config/product-categories.js";
import { getMySQLPool } from "../config/mysql.js";
import { Product } from "./Product.js";

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  productId: { type: mongoose.Schema.Types.ObjectId, required: true },
  size: { type: String, default: "" },
  quantity: { type: Number, required: true, min: 1 },
});
schema.index({ userId: 1, productId: 1, size: 1 }, { unique: true });
const MongoCartItem =
  mongoose.models.CartItem || mongoose.model("CartItem", schema);

export class CartItem {
  static async list(userId) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      const rows = await MongoCartItem.find({ userId }).lean();
      const products = await Product.findByIds(
        rows.map((row) => String(row.productId)),
      );
      const productsById = new Map(
        products.map((product) => [String(product.id), product]),
      );
      return rows
        .map((row) => ({
          productId: String(row.productId),
          size: row.size || "",
          quantity: row.quantity,
          product: productsById.get(String(row.productId)) || null,
        }))
        .filter((item) => item.product);
    }
    const [rows] = await getMySQLPool().execute(
      `SELECT c.product_id AS productId, c.size, c.quantity, p.name, p.slug, p.description, p.category, p.sizes, p.price, p.image_url AS imageUrl, p.stock FROM cart_items c JOIN products p ON p.id = c.product_id WHERE c.user_id = ? AND p.category IN (${PRODUCT_CATEGORIES.map(() => "?").join(", ")}) ORDER BY c.updated_at DESC`,
      [userId, ...PRODUCT_CATEGORIES],
    );
    return rows.map((row) => ({
      productId: row.productId,
      size: row.size || "",
      quantity: Number(row.quantity),
      product: {
        ...row,
        id: row.productId,
        price: Number(row.price),
        stock: Number(row.stock),
        sizes: Array.isArray(row.sizes)
          ? row.sizes
          : typeof row.sizes === "string"
            ? JSON.parse(row.sizes)
            : [],
      },
    }));
  }

  static async set(userId, productId, quantity, size = "") {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      await MongoCartItem.findOneAndUpdate(
        { userId, productId, size },
        { userId, productId, size, quantity },
        { upsert: true, new: true, runValidators: true },
      );
      return this.list(userId);
    }
    await getMySQLPool().execute(
      "INSERT INTO cart_items (user_id, product_id, size, quantity) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)",
      [userId, productId, size, quantity],
    );
    return this.list(userId);
  }

  static async remove(userId, productId, size = "") {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      await MongoCartItem.deleteOne({ userId, productId, size });
      return;
    }
    await getMySQLPool().execute(
      "DELETE FROM cart_items WHERE user_id = ? AND product_id = ? AND size = ?",
      [userId, productId, size],
    );
  }
}
