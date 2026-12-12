import { Router } from "express";
import { getCart, removeCartItem, setCartItem } from "../controllers/cart.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);
router.get("/", getCart);
router.put("/items", setCartItem);
router.delete("/items/:productId", removeCartItem);
export default router;
