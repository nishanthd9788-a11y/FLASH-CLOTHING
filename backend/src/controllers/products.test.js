import assert from "node:assert/strict";
import test from "node:test";
import {
  PRODUCT_CATEGORIES,
  PRODUCT_SIZES,
  isAvailableProductSize,
} from "../config/product-categories.js";
import { imageExtension, validateProduct } from "./products.js";

const product = {
  name: "Sample Clothing",
  category: "T-Shirts",
  price: 1299,
  imageUrl: "/images/category-tshirts.jpg",
  stock: 12,
  sizes: ["S", "M", "L"],
};

test("exposes only the five permitted clothing categories", () => {
  assert.deepEqual(PRODUCT_CATEGORIES, [
    "T-Shirts",
    "Full Sleeve T-Shirts",
    "Half Sleeve T-Shirts",
    "Jerseys",
    "Jackets",
  ]);
});

test("accepts each allowed category and standard clothing sizes", () => {
  for (const category of PRODUCT_CATEGORIES)
    assert.equal(validateProduct({ ...product, category }), null);
  assert.deepEqual(PRODUCT_SIZES, ["XS", "S", "M", "L", "XL", "XXL"]);
});

test("rejects unknown categories and invalid or duplicate sizes", () => {
  assert.match(
    validateProduct({ ...product, category: "Not allowed" }),
    /valid product category/i,
  );
  assert.match(
    validateProduct({ ...product, sizes: ["M", "M"] }),
    /unique clothing sizes/i,
  );
  assert.match(
    validateProduct({ ...product, sizes: ["XXXL"] }),
    /unique clothing sizes/i,
  );
  assert.match(
    validateProduct({ ...product, sizes: [] }),
    /at least one available clothing size/i,
  );
});

test("requires a selected size only when the product has size variants", () => {
  assert.equal(isAvailableProductSize({ sizes: ["S", "M"] }, "M"), true);
  assert.equal(isAvailableProductSize({ sizes: ["S", "M"] }, ""), false);
  assert.equal(isAvailableProductSize({ sizes: ["S", "M"] }, "XL"), false);
  assert.equal(isAvailableProductSize({ sizes: [] }, ""), true);
  assert.equal(isAvailableProductSize({ sizes: [] }, "M"), false);
});

test("validates uploaded image content instead of trusting file extensions", () => {
  assert.equal(
    imageExtension(Buffer.from([0xff, 0xd8, 0xff, 0x00])),
    "jpg",
  );
  assert.equal(
    imageExtension(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    ),
    "png",
  );
  assert.equal(
    imageExtension(Buffer.from("RIFF0000WEBP", "ascii")),
    "webp",
  );
  assert.equal(imageExtension(Buffer.from("not an image")), null);
});

test("accepts only safe local image URLs for catalog products", () => {
  const uploadedUrl = "/uploads/products/123e4567-e89b-12d3-a456-426614174000.jpg";
  assert.equal(validateProduct({ ...product, imageUrl: uploadedUrl }), null);
  assert.match(
    validateProduct({ ...product, imageUrl: "https://example.com/image.jpg" }),
    /local product image/i,
  );
});
