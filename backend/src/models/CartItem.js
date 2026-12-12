import mongoose from "mongoose";
import { getMySQLPool } from "../config/mysql.js";
import { Product } from "./Product.js";

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  productId: { type: mongoose.Schema.Types.ObjectId, required: true },
  quantity: { type: Number, required: true, min: 1 },
});
schema.index({ userId: 1, productId: 1 }, { unique: true });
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
          quantity: row.quantity,
          product: productsById.get(String(row.productId)) || null,
        }))
        .filter((item) => item.product);
    }
    const [rows] = await getMySQLPool().execute(
      "SELECT c.product_id AS productId, c.quantity, p.name, p.slug, p.description, p.category, p.price, p.image_url AS imageUrl, p.stock FROM cart_items c JOIN products p ON p.id = c.product_id WHERE c.user_id = ? ORDER BY c.updated_at DESC",
      [userId],
    );
    return rows.map((row) => ({
      productId: row.productId,
      quantity: Number(row.quantity),
      product: {
        ...row,
        id: row.productId,
        price: Number(row.price),
        stock: Number(row.stock),
      },
    }));
  }

  static async set(userId, productId, quantity) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      await MongoCartItem.findOneAndUpdate(
        { userId, productId },
        { userId, productId, quantity },
        { upsert: true, new: true, runValidators: true },
      );
      return this.list(userId);
    }
    await getMySQLPool().execute(
      "INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)",
      [userId, productId, quantity],
    );
    return this.list(userId);
  }

  static async remove(userId, productId) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      await MongoCartItem.deleteOne({ userId, productId });
      return;
    }
    await getMySQLPool().execute(
      "DELETE FROM cart_items WHERE user_id = ? AND product_id = ?",
      [userId, productId],
    );
  }
}
