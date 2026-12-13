import { CartItem } from "../models/CartItem.js";
import { Order } from "../models/Order.js";
import { Product } from "../models/Product.js";
import { isAvailableProductSize } from "../config/product-categories.js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const shippingAddressFields = [
  "name",
  "email",
  "phone",
  "address",
  "city",
  "region",
  "postalCode",
  "country",
];
const shippingAddressLimits = {
  name: 100,
  email: 254,
  phone: 24,
  address: 240,
  city: 100,
  region: 100,
  postalCode: 20,
  country: 100,
};

export function validateShippingAddress(value) {
  if (value === undefined) return { data: null };
  if (!value || typeof value !== "object" || Array.isArray(value))
    return { error: "Delivery details must be an object." };

  const data = {};
  for (const field of shippingAddressFields) {
    const text = value[field];
    if (typeof text !== "string" || !text.trim())
      return { error: `A delivery ${field} is required.` };
    if (text.trim().length > shippingAddressLimits[field])
      return { error: `The delivery ${field} is too long.` };
    data[field] = text.trim();
  }
  if (data.name.length < 2)
    return { error: "The delivery name must be at least 2 characters." };
  if (!emailPattern.test(data.email))
    return { error: "Enter a valid delivery email address." };
  if (!/^[+()\d\s.-]{7,24}$/.test(data.phone))
    return { error: "Enter a valid delivery phone number." };
  return { data };
}

export async function createOrder(req, res) {
  const body =
    req.body && typeof req.body === "object" && !Array.isArray(req.body)
      ? req.body
      : {};
  const input = body.items;
  if (!Array.isArray(input) || input.length < 1 || input.length > 50)
    return res
      .status(400)
      .json({ message: "Provide between 1 and 50 order items." });
  const shippingAddress = validateShippingAddress(body.shippingAddress);
  if (shippingAddress.error)
    return res.status(400).json({ message: shippingAddress.error });
  const items = [];
  for (const entry of input) {
    const productId = String(entry?.productId || "");
    const size = typeof entry?.size === "string" ? entry.size : "";
    const quantity = Number(entry?.quantity);
    if (
      !productId ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 99
    )
      return res.status(400).json({
        message: "Each item must have a productId and quantity from 1 to 99.",
      });
    const product = await Product.findById(productId);
    if (!product)
      return res
        .status(404)
        .json({ message: "An item in your bag no longer exists." });
    if (!isAvailableProductSize(product, size))
      return res.status(400).json({
        message: `Choose an available size for ${product.name}.`,
      });
    if (quantity > product.stock)
      return res.status(409).json({
        message: `Only ${product.stock} ${product.name} item(s) are available.`,
      });
    items.push({
      productId,
      name: product.name,
      size,
      quantity,
      unitPrice: product.price,
    });
  }
  const total = items.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0,
  );
  const order = await Order.create(
    String(req.user.id || req.user._id),
    items,
    total,
    shippingAddress.data,
  );
  const userId = String(req.user.id || req.user._id);
  const cart = await CartItem.list(userId);
  await Promise.all(
    cart.map((item) => CartItem.remove(userId, item.productId, item.size)),
  );
  return res
    .status(201)
    .json({ data: { ...order, id: String(order.id || order._id) } });
}

export async function orderHistory(req, res) {
  return res.json({
    data: await Order.listForUser(String(req.user.id || req.user._id)),
  });
}

export async function createPaymentOrder(req, res) {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET)
    return res.status(503).json({
      message:
        "Razorpay is not configured. Set test credentials in the backend environment.",
    });
  const order = await Order.findById(
    req.params.orderId,
    String(req.user.id || req.user._id),
  );
  if (!order) return res.status(404).json({ message: "Order not found." });
  if (order.status !== "pending")
    return res
      .status(409)
      .json({ message: "Only pending orders can be paid." });
  const Razorpay = (await import("razorpay")).default;
  const gateway = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
  if (order.paymentGatewayOrderId) {
    return res.json({
      data: {
        gatewayOrderId: order.paymentGatewayOrderId,
        amount: Math.round(Number(order.total) * 100),
        currency: order.currency || "INR",
        keyId: process.env.RAZORPAY_KEY_ID,
      },
    });
  }
  const paymentOrder = await gateway.orders.create({
    amount: Math.round(Number(order.total) * 100),
    currency: order.currency || "INR",
    receipt: `flash-${String(order.id || order._id).slice(0, 32)}`,
    notes: {
      flashOrderId: String(order.id || order._id),
      userId: String(req.user.id || req.user._id),
    },
  });
  await Order.setPaymentOrder(String(order.id || order._id), paymentOrder.id);
  return res.status(201).json({
    data: {
      gatewayOrderId: paymentOrder.id,
      amount: paymentOrder.amount,
      currency: paymentOrder.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
    },
  });
}

export async function verifyPayment(req, res) {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET)
    return res.status(503).json({
      message:
        "Razorpay is not configured. Set test credentials in the backend environment.",
    });
  const body =
    req.body && typeof req.body === "object" && !Array.isArray(req.body)
      ? req.body
      : {};
  const {
    razorpay_order_id: gatewayOrderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature,
  } = body;
  if (
    typeof gatewayOrderId !== "string" ||
    typeof paymentId !== "string" ||
    typeof signature !== "string"
  )
    return res
      .status(400)
      .json({ message: "Payment verification details are incomplete." });
  const order = await Order.findById(
    req.params.orderId,
    String(req.user.id || req.user._id),
  );
  if (!order) return res.status(404).json({ message: "Order not found." });
  if (
    !order.paymentGatewayOrderId ||
    order.paymentGatewayOrderId !== gatewayOrderId
  )
    return res
      .status(400)
      .json({ message: "The payment does not match this order." });
  const { createHmac, timingSafeEqual } = await import("node:crypto");
  const expected = createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${gatewayOrderId}|${paymentId}`)
    .digest("hex");
  const suppliedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (
    suppliedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(suppliedBuffer, expectedBuffer)
  )
    return res
      .status(400)
      .json({ message: "Payment signature verification failed." });
  const Razorpay = (await import("razorpay")).default;
  const gateway = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
  const payment = await gateway.payments.fetch(paymentId);
  if (
    payment.order_id !== gatewayOrderId ||
    payment.status !== "captured" ||
    Number(payment.amount) !== Math.round(Number(order.total) * 100) ||
    payment.currency !== (order.currency || "INR")
  ) {
    return res.status(400).json({
      message: "Payment is not captured for the expected amount and currency.",
    });
  }
  const paid = await Order.markPaid(
    String(order.id || order._id),
    gatewayOrderId,
  );
  if (!paid)
    return res
      .status(409)
      .json({ message: "This order is not pending payment." });
  return res.json({ data: { status: "paid" } });
}
