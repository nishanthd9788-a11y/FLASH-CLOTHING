import "dotenv/config";
import cors from "cors";
import express from "express";
import { dirname, resolve } from "node:path";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { fileURLToPath } from "node:url";
import {
  connectDatabase,
  getDatabaseStatus,
} from "./config/database.js";
import { readSessionCookie } from "./config/session.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import authRoutes from "./routes/auth.js";
import adminRoutes from "./routes/admin.js";
import cartRoutes from "./routes/cart.js";
import orderRoutes from "./routes/orders.js";
import productRoutes from "./routes/products.js";

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error(
    "JWT_SECRET must be set to a random value of at least 32 characters.",
  );
}
const allowedFrontendOrigins = new Set(
  (process.env.FRONTEND_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((origin) => new URL(origin.trim()).origin),
);

const app = express();
const uploadsDirectory = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../uploads",
);
const databaseBackedApiPath =
  /^\/(?:auth\/(?:login|register|logout|me)(?:\/|$)|products(?:\/|$)|cart(?:\/|$)|orders(?:\/|$)|admin(?:\/|$))/;
app.disable("x-powered-by");
app.use(helmet());
app.use(
  "/uploads",
  express.static(uploadsDirectory, {
    fallthrough: false,
    index: false,
    maxAge: "1d",
  }),
);
app.use(
  cors({
    origin: (origin, callback) =>
      callback(null, !origin || allowedFrontendOrigins.has(origin)),
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  }),
);
app.use("/api", (req, res, next) => {
  const origin = req.get("origin");
  if (!origin || ["GET", "HEAD", "OPTIONS"].includes(req.method))
    return next();
  if (!allowedFrontendOrigins.has(origin))
    return res.status(403).json({ message: "This request origin is not allowed." });
  return next();
});
app.use(express.json({ limit: "32kb" }));
app.get("/api/health", (req, res) => {
  const database = getDatabaseStatus();
  const healthy = database.connected;
  return res.status(healthy ? 200 : 503).json({
    status: healthy ? "ok" : "degraded",
    database: database.provider,
    databaseStatus: database.status,
    databaseConnected: database.connected,
  });
});
app.use("/api", (req, res, next) => {
  if (
    req.method === "OPTIONS" ||
    !databaseBackedApiPath.test(req.path) ||
    getDatabaseStatus().connected
  )
    return next();
  if (
    req.method === "GET" &&
    req.path === "/auth/me" &&
    !req.get("authorization") &&
    !readSessionCookie(req)
  )
    return next();
  return res.status(503).json({
    message:
      "The configured database is unavailable. Check the backend startup logs and database service.",
  });
});
app.use(
  "/api/auth",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-7",
    legacyHeaders: false,
  }),
  authRoutes,
);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/admin", adminRoutes);
app.use(notFound);
app.use(errorHandler);

const port = Number(process.env.PORT || 5000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}
const server = app.listen(port, () =>
  console.info(`FLASH CLOTHING API listening on http://localhost:${port}`),
);
try {
  await connectDatabase();
} catch (error) {
  console.error(
    "Database connection failed. The API is listening in degraded mode; database-backed routes return HTTP 503.",
    error,
  );
}

function shutdown() {
  server.close(() => process.exit(0));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
