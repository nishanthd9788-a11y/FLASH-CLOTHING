import { CartItem } from "../models/CartItem.js";
import { Product } from "../models/Product.js";
import { isAvailableProductSize } from "../config/product-categories.js";

export async function getCart(req, res) {
  return res.json({
    data: await CartItem.list(String(req.user.id || req.user._id)),
  });
}

export async function setCartItem(req, res) {
  const body =
    req.body && typeof req.body === "object" && !Array.isArray(req.body)
      ? req.body
      : {};
  const productId = String(body.productId || "");
  const size = typeof body.size === "string" ? body.size : "";
  const quantity = Number(body.quantity);
  if (
    !productId ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 99
  )
    return res
      .status(400)
      .json({ message: "Provide a productId and a quantity from 1 to 99." });
  const product = await Product.findById(productId);
  if (!product) return res.status(404).json({ message: "Product not found." });
  if (!isAvailableProductSize(product, size))
    return res.status(400).json({
      message: "Choose an available size for this product.",
    });
  if (quantity > product.stock)
    return res
      .status(409)
      .json({ message: `Only ${product.stock} item(s) are available.` });
  const data = await CartItem.set(
    String(req.user.id || req.user._id),
    productId,
    quantity,
    size,
  );
  return res.json({ data });
}

export async function removeCartItem(req, res) {
  await CartItem.remove(
    String(req.user.id || req.user._id),
    req.params.productId,
    typeof req.query.size === "string" ? req.query.size : "",
  );
  return res.status(204).end();
}
