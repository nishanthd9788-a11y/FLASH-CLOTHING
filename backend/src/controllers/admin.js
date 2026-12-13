import { Order } from "../models/Order.js";
import { Product } from "../models/Product.js";
import { User } from "../models/User.js";
import { PRODUCT_CATEGORIES } from "../config/product-categories.js";

const fulfillmentStatuses = new Set([
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
]);
const transitions = {
  pending: new Set(["confirmed", "cancelled"]),
  confirmed: new Set(["processing", "cancelled"]),
  processing: new Set(["shipped", "cancelled"]),
  shipped: new Set(["delivered"]),
  delivered: new Set(),
  cancelled: new Set(),
};

function parseInteger(value, fallback, min, max) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= min && parsed <= max
    ? parsed
    : fallback;
}

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export async function overview(req, res) {
  return res.json({ data: await Order.adminSummary() });
}

export async function listAdminOrders(req, res) {
  const search =
    typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
  const status =
    typeof req.query.status === "string" ? req.query.status : "";
  const paymentStatus =
    typeof req.query.paymentStatus === "string" ? req.query.paymentStatus : "";
  const dateFrom =
    typeof req.query.dateFrom === "string" ? req.query.dateFrom : "";
  const dateTo =
    typeof req.query.dateTo === "string" ? req.query.dateTo : "";
  const sortBy =
    req.query.sortBy === "total" ? "total" : "createdAt";
  const sortOrder = req.query.sortOrder === "asc" ? "asc" : "desc";

  if (status && !fulfillmentStatuses.has(status))
    return res.status(400).json({ message: "Choose a valid order status." });
  if (paymentStatus && !["pending", "paid", "cancelled"].includes(paymentStatus))
    return res.status(400).json({ message: "Choose a valid payment status." });
  if ((dateFrom && !validDate(dateFrom)) || (dateTo && !validDate(dateTo)))
    return res.status(400).json({ message: "Dates must use YYYY-MM-DD format." });
  if (dateFrom && dateTo && dateFrom > dateTo)
    return res.status(400).json({ message: "The start date must be before the end date." });

  const result = await Order.adminList({
    page: parseInteger(req.query.page, 1, 1, 1000000),
    pageSize: parseInteger(req.query.pageSize, 20, 1, 100),
    search,
    status,
    paymentStatus,
    dateFrom,
    dateTo,
    sortBy,
    sortOrder,
  });
  return res.json({
    data: result.orders,
    pagination: {
      page: parseInteger(req.query.page, 1, 1, 1000000),
      pageSize: parseInteger(req.query.pageSize, 20, 1, 100),
      total: result.total,
      pages: Math.ceil(result.total / parseInteger(req.query.pageSize, 20, 1, 100)),
    },
  });
}

export async function getAdminOrder(req, res) {
  const order = await Order.adminFindById(req.params.orderId);
  return order
    ? res.json({ data: order })
    : res.status(404).json({ message: "Order not found." });
}

export async function updateOrderStatus(req, res) {
  const status = req.body?.status;
  if (typeof status !== "string" || !fulfillmentStatuses.has(status))
    return res.status(400).json({ message: "Choose a valid fulfillment status." });
  const order = await Order.adminFindById(req.params.orderId);
  if (!order) return res.status(404).json({ message: "Order not found." });
  const currentStatus = order.fulfillmentStatus || "pending";
  if (currentStatus === status)
    return res.json({ data: order });
  if (!transitions[currentStatus]?.has(status))
    return res.status(409).json({
      message: `Order status cannot change from ${currentStatus} to ${status}.`,
    });
  if (status === "confirmed" && order.paymentStatus !== "paid")
    return res.status(409).json({
      message: "An order must be paid before it can be confirmed.",
    });
  const updated = await Order.updateFulfillmentStatus(
    order.id,
    status,
    currentStatus,
  );
  if (!updated)
    return res.status(409).json({
      message: "This order changed in another session. Refresh and try again.",
    });
  return res.json({ data: updated });
}

export async function listAdminProducts(req, res) {
  const search =
    typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
  const category =
    typeof req.query.category === "string" ? req.query.category : "";
  if (category && !PRODUCT_CATEGORIES.includes(category))
    return res.status(400).json({ message: "Choose a valid product category." });
  const products = await Product.list({ search, category });
  return res.json({ data: products });
}

export async function listAdminCustomers(req, res) {
  const result = await User.adminList({
    page: parseInteger(req.query.page, 1, 1, 1000000),
    pageSize: parseInteger(req.query.pageSize, 20, 1, 100),
    search:
      typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "",
  });
  return res.json({
    data: result.customers,
    pagination: {
      page: result.page,
      pageSize: result.pageSize,
      total: result.total,
      pages: Math.ceil(result.total / result.pageSize),
    },
  });
}
