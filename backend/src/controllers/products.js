import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { Product, productImagePath } from "../models/Product.js";
import {
  PRODUCT_CATEGORIES,
  PRODUCT_SIZES,
} from "../config/product-categories.js";

const categories = new Set(PRODUCT_CATEGORIES);
const sizes = new Set(PRODUCT_SIZES);
const productsUploadDirectory = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../uploads/products",
);
const slugify = (value) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function imageExtension(buffer) {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  )
    return "jpg";
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    )
  )
    return "png";
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  )
    return "webp";
  return null;
}

export async function uploadProductImage(req, res) {
  if (!req.file)
    return res.status(400).json({
      message: "Choose a JPEG, PNG, or WebP product image.",
    });
  const extension = imageExtension(req.file.buffer);
  if (!extension)
    return res.status(400).json({
      message: "The uploaded file is not a valid JPEG, PNG, or WebP image.",
    });
  await mkdir(productsUploadDirectory, { recursive: true });
  const filename = `${randomUUID()}.${extension}`;
  await writeFile(resolve(productsUploadDirectory, filename), req.file.buffer, {
    flag: "wx",
  });
  return res
    .status(201)
    .json({ data: { imageUrl: `/uploads/products/${filename}` } });
}

export function validateProduct(body, partial = false) {
  if (!body || typeof body !== "object" || Array.isArray(body))
    return "Request body must be a JSON object.";
  const fields = ["name", "category", "price", "imageUrl", "stock"];
  if (!partial && fields.some((field) => body[field] === undefined))
    return "Name, category, price, imageUrl, and stock are required.";
  if (!partial && (!Array.isArray(body.sizes) || body.sizes.length === 0))
    return "Select at least one available clothing size.";
  if (
    body.name !== undefined &&
    (typeof body.name !== "string" ||
      body.name.trim().length < 2 ||
      body.name.trim().length > 160)
  )
    return "Product name must be 2-160 characters.";
  if (body.category !== undefined && !categories.has(body.category))
    return "Choose a valid product category.";
  if (
    body.sizes !== undefined &&
    (!Array.isArray(body.sizes) ||
      body.sizes.length === 0 ||
      body.sizes.length > PRODUCT_SIZES.length ||
      body.sizes.some((size) => typeof size !== "string" || !sizes.has(size)) ||
      new Set(body.sizes).size !== body.sizes.length)
  )
    return "Choose unique clothing sizes from XS, S, M, L, XL, and XXL.";
  if (
    body.price !== undefined &&
    (!Number.isFinite(Number(body.price)) || Number(body.price) < 0)
  )
    return "Price must be a non-negative number.";
  if (
    body.stock !== undefined &&
    (!Number.isInteger(Number(body.stock)) || Number(body.stock) < 0)
  )
    return "Stock must be a non-negative whole number.";
  if (
    body.imageUrl !== undefined &&
    (typeof body.imageUrl !== "string" ||
      body.imageUrl.length > 500 ||
      !(
        /^\/images\/[a-zA-Z0-9_-]+\.(?:jpe?g|png|webp|avif)$/i.test(
          body.imageUrl,
        ) ||
        /^\/uploads\/products\/[a-f0-9-]{36}\.(?:jpg|png|webp)$/i.test(
          body.imageUrl,
        )
      ))
  )
    return "Image path must reference a local product image.";
  if (
    body.description !== undefined &&
    (typeof body.description !== "string" || body.description.length > 2000)
  )
    return "Description must be 2000 characters or fewer.";
  if (body.featured !== undefined && typeof body.featured !== "boolean")
    return "Featured must be true or false.";
  return null;
}

export async function listProducts(req, res) {
  const search =
    typeof req.query.search === "string"
      ? req.query.search.trim().slice(0, 100)
      : "";
  const category =
    typeof req.query.category === "string" ? req.query.category : "";
  if (category && !categories.has(category))
    return res
      .status(400)
      .json({ message: "Choose a valid product category." });
  const data = await Product.list({ search, category });
  return res.json({ data });
}

export async function getProduct(req, res) {
  const product = await Product.findById(req.params.id);
  return product
    ? res.json({ data: product })
    : res.status(404).json({ message: "Product not found." });
}

export async function createProduct(req, res) {
  const validationError = validateProduct(req.body);
  if (validationError)
    return res.status(400).json({ message: validationError });
  const data = {
    ...req.body,
    name: req.body.name.trim(),
    slug: slugify(req.body.name),
    imageUrl: productImagePath(req.body.imageUrl),
    sizes: req.body.sizes || [],
    description: req.body.description || "",
    price: Number(req.body.price),
    stock: Number(req.body.stock),
    featured: req.body.featured ?? false,
  };
  if (!data.slug)
    return res.status(400).json({
      message: "Product name must contain at least one letter or number.",
    });
  return res.status(201).json({ data: await Product.create(data) });
}

export async function updateProduct(req, res) {
  const validationError = validateProduct(req.body, true);
  if (validationError)
    return res.status(400).json({ message: validationError });
  const data = { ...req.body };
  if (data.name !== undefined) {
    data.name = data.name.trim();
    data.slug = slugify(data.name);
  }
  if (data.slug !== undefined && !data.slug)
    return res.status(400).json({
      message: "Product name must contain at least one letter or number.",
    });
  if (data.imageUrl !== undefined)
    data.imageUrl = productImagePath(data.imageUrl);
  if (data.sizes !== undefined) data.sizes = [...data.sizes];
  if (data.price !== undefined) data.price = Number(data.price);
  if (data.stock !== undefined) data.stock = Number(data.stock);
  const product = await Product.update(req.params.id, data);
  return product
    ? res.json({ data: product })
    : res.status(404).json({ message: "Product not found." });
}

export async function deleteProduct(req, res) {
  const removed = await Product.remove(req.params.id);
  return removed
    ? res.status(204).end()
    : res.status(404).json({ message: "Product not found." });
}
