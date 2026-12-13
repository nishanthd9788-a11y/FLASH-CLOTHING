export const PRODUCT_CATEGORIES = [
  "T-Shirts",
  "Full Sleeve T-Shirts",
  "Half Sleeve T-Shirts",
  "Jerseys",
  "Jackets",
];

export const PRODUCT_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

export function isAvailableProductSize(product, size) {
  const productSizes = Array.isArray(product.sizes) ? product.sizes : [];
  return productSizes.length
    ? PRODUCT_SIZES.includes(size) && productSizes.includes(size)
    : size === "";
}
