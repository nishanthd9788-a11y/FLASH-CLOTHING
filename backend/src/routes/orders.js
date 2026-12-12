import { Router } from "express";
import {
  createOrder,
  createPaymentOrder,
  orderHistory,
  verifyPayment,
} from "../controllers/orders.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);
router.get("/", orderHistory);
router.post("/", createOrder);
router.post("/:orderId/payment", createPaymentOrder);
router.post("/:orderId/verify-payment", verifyPayment);
export default router;
