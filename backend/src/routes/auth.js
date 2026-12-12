import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  currentUser,
  login,
  logout,
  register,
} from "../controllers/auth.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
router.post("/login", loginRateLimit, login);
router.post("/register", loginRateLimit, register);
router.get("/me", requireAuth, currentUser);
router.post("/logout", requireAuth, logout);
export default router;
