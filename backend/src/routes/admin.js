import { Router } from "express";
import {
  getAdminOrder,
  listAdminCustomers,
  listAdminOrders,
  listAdminProducts,
  overview,
  updateOrderStatus,
} from "../controllers/admin.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import {
  createProduct,
  deleteProduct,
  uploadProductImage,
  updateProduct,
} from "../controllers/products.js";
import { acceptProductImage } from "../middleware/product-image-upload.js";

const router = Router();
router.use(requireAuth, requireAdmin);
router.get("/overview", overview);
router.get("/orders", listAdminOrders);
router.get("/orders/:orderId", getAdminOrder);
router.patch("/orders/:orderId/status", updateOrderStatus);
router.get("/products", listAdminProducts);
router.post("/products/images", acceptProductImage, uploadProductImage);
router.post("/products", createProduct);
router.patch("/products/:id", updateProduct);
router.delete("/products/:id", deleteProduct);
router.get("/customers", listAdminCustomers);
export default router;
