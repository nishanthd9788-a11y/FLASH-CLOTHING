import mongoose from "mongoose";
import { getMySQLPool } from "../config/mysql.js";
import { Product } from "./Product.js";

const itemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, required: true },
    name: { type: String, required: true },
    size: { type: String, default: "" },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);
const shippingAddressSchema = new mongoose.Schema(
  {
    name: String,
    email: String,
    phone: String,
    address: String,
    city: String,
    region: String,
    postalCode: String,
    country: String,
  },
  { _id: false },
);
const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  status: {
    type: String,
    enum: ["pending", "paid", "cancelled"],
    default: "pending",
  },
  fulfillmentStatus: {
    type: String,
    enum: ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"],
    default: "pending",
  },
  statusHistory: {
    type: [{ status: String, changedAt: { type: Date, default: Date.now } }],
    default: [],
  },
  total: { type: Number, required: true, min: 0 },
  currency: { type: String, default: "INR" },
  shippingAddress: { type: shippingAddressSchema, default: null },
  paymentGatewayOrderId: { type: String, default: null },
  items: { type: [itemSchema], required: true },
  createdAt: { type: Date, default: Date.now },
});
const MongoOrder = mongoose.models.Order || mongoose.model("Order", schema);

function parseShippingAddress(value) {
  return typeof value === "string" ? JSON.parse(value) : value || null;
}

export class Order {
  static async adminList({
    page = 1,
    pageSize = 20,
    search = "",
    status = "",
    paymentStatus = "",
    dateFrom = "",
    dateTo = "",
    sortBy = "createdAt",
    sortOrder = "desc",
  }) {
    if ((process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb") {
      const filter = {};
      if (status) filter.fulfillmentStatus = status;
      if (paymentStatus) filter.status = paymentStatus;
      if (dateFrom || dateTo) {
        filter.createdAt = {};
        if (dateFrom) filter.createdAt.$gte = new Date(`${dateFrom}T00:00:00.000Z`);
        if (dateTo) filter.createdAt.$lte = new Date(`${dateTo}T23:59:59.999Z`);
      }
      if (search) {
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const userMatch = await mongoose.model("User").find({
          $or: [
            { name: { $regex: escaped, $options: "i" } },
            { email: { $regex: escaped, $options: "i" } },
          ],
        }).select("_id").lean();
        const matchingUsers = userMatch.map((user) => user._id);
        filter.$or = [
          { _id: mongoose.isValidObjectId(search) ? search : null },
          { userId: { $in: matchingUsers } },
        ];
      }
      const sortField = sortBy === "total" ? "total" : "createdAt";
      const sortDirection = sortOrder === "asc" ? 1 : -1;
      const [orders, totalRows] = await Promise.all([
        MongoOrder.find(filter)
          .sort({ [sortField]: sortDirection })
          .skip((page - 1) * pageSize)
          .limit(pageSize)
          .lean(),
        MongoOrder.countDocuments(filter),
      ]);
      const users = await mongoose.model("User").find({
        _id: { $in: [...new Set(orders.map((order) => order.userId))] },
      }).select("name email").lean();
      const usersById = new Map(users.map((user) => [String(user._id), user]));
      return {
        total: totalRows,
        orders: orders.map((order) => ({
          ...order,
          id: String(order._id),
          paymentStatus: order.status,
          total: Number(order.total),
          customerName: usersById.get(String(order.userId))?.name || "Unknown customer",
          customerEmail: usersById.get(String(order.userId))?.email || "",
          fulfillmentStatus: order.fulfillmentStatus || "pending",
          items: order.items.map((item) => ({
            ...item,
            productId: String(item.productId),
            quantity: Number(item.quantity),
            unitPrice: Number(item.unitPrice),
          })),
        })),
      };
    }

    const conditions = [];
    const values = [];
    if (status) {
      conditions.push("o.fulfillment_status = ?");
      values.push(status);
    }
    if (paymentStatus) {
      conditions.push("o.status = ?");
      values.push(paymentStatus);
    }
    if (dateFrom) {
      conditions.push("o.created_at >= ?");
      values.push(`${dateFrom} 00:00:00`);
    }
    if (dateTo) {
      conditions.push("o.created_at < DATE_ADD(?, INTERVAL 1 DAY)");
      values.push(dateTo);
    }
    if (search) {
      conditions.push("(CAST(o.id AS CHAR) = ? OR u.name LIKE ? OR u.email LIKE ?)");
      values.push(search, `%${search}%`, `%${search}%`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const sortColumn = sortBy === "total" ? "o.total" : "o.created_at";
    const direction = sortOrder === "asc" ? "ASC" : "DESC";
    const [countRows] = await getMySQLPool().execute(
      `SELECT COUNT(*) AS total FROM orders o JOIN users u ON u.id = o.user_id ${where}`,
      values,
    );
    const [rows] = await getMySQLPool().execute(
      `SELECT o.id, o.user_id AS userId, o.status AS paymentStatus, o.fulfillment_status AS fulfillmentStatus, o.total, o.currency, o.payment_gateway_order_id AS paymentGatewayOrderId, o.created_at AS createdAt, u.name AS customerName, u.email AS customerEmail FROM orders o JOIN users u ON u.id = o.user_id ${where} ORDER BY ${sortColumn} ${direction} LIMIT ? OFFSET ?`,
      [...values, pageSize, (page - 1) * pageSize],
    );
    if (!rows.length) return { total: Number(countRows[0].total), orders: [] };
    const ids = rows.map((row) => row.id);
    const placeholders = ids.map(() => "?").join(", ");
    const [items] = await getMySQLPool().execute(
      `SELECT order_id AS orderId, product_id AS productId, product_name AS name, size, quantity, unit_price AS unitPrice FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id`,
      ids,
    );
    const grouped = new Map();
    for (const item of items) {
      const list = grouped.get(item.orderId) || [];
      list.push({ ...item, quantity: Number(item.quantity), unitPrice: Number(item.unitPrice) });
      grouped.set(item.orderId, list);
    }
    return {
      total: Number(countRows[0].total),
      orders: rows.map((row) => ({
        ...row,
        total: Number(row.total),
        items: grouped.get(row.id) || [],
        statusHistory: [],
      })),
    };
  }

  static async adminFindById(id) {
    if ((process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb") {
      if (!mongoose.isValidObjectId(id)) return null;
      const order = await MongoOrder.findById(id).lean();
      if (!order) return null;
      const user = await mongoose.model("User").findById(order.userId).select("name email").lean();
      return {
        ...order,
        id: String(order._id),
        paymentStatus: order.status,
        customerName: user?.name || "Unknown customer",
        customerEmail: user?.email || "",
        total: Number(order.total),
        fulfillmentStatus: order.fulfillmentStatus || "pending",
        statusHistory: order.statusHistory || [],
        items: order.items.map((item) => ({
          ...item,
          productId: String(item.productId),
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
        })),
      };
    }
    const [rows] = await getMySQLPool().execute(
      "SELECT o.id, o.user_id AS userId, o.status AS paymentStatus, o.fulfillment_status AS fulfillmentStatus, o.total, o.currency, o.payment_gateway_order_id AS paymentGatewayOrderId, o.created_at AS createdAt, u.name AS customerName, u.email AS customerEmail FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = ?",
      [id],
    );
    if (!rows.length) return null;
    const [items] = await getMySQLPool().execute(
      "SELECT product_id AS productId, product_name AS name, size, quantity, unit_price AS unitPrice FROM order_items WHERE order_id = ? ORDER BY id",
      [id],
    );
    const [history] = await getMySQLPool().execute(
      "SELECT status, changed_at AS changedAt FROM order_status_history WHERE order_id = ? ORDER BY changed_at",
      [id],
    );
    return {
      ...rows[0],
      total: Number(rows[0].total),
      items: items.map((item) => ({ ...item, quantity: Number(item.quantity), unitPrice: Number(item.unitPrice) })),
      statusHistory: history,
    };
  }

  static async updateFulfillmentStatus(id, status, expectedStatus) {
    if ((process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb") {
      const order = await MongoOrder.findOneAndUpdate(
        { _id: id, fulfillmentStatus: expectedStatus },
        {
          $set: { fulfillmentStatus: status },
          $push: { statusHistory: { status, changedAt: new Date() } },
        },
        { new: true, runValidators: true },
      );
      if (!order) return null;
      return this.adminFindById(id);
    }
    const connection = await getMySQLPool().getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute(
        "SELECT fulfillment_status FROM orders WHERE id = ? FOR UPDATE",
        [id],
      );
      if (!rows.length || rows[0].fulfillment_status !== expectedStatus) {
        await connection.rollback();
        return null;
      }
      const [updated] = await connection.execute(
        "UPDATE orders SET fulfillment_status = ? WHERE id = ?",
        [status, id],
      );
      if (!updated.affectedRows) {
        await connection.rollback();
        return null;
      }
      await connection.execute(
        "INSERT INTO order_status_history (order_id, status) VALUES (?, ?)",
        [id, status],
      );
      await connection.commit();
      return this.adminFindById(id);
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  static async adminSummary() {
    if ((process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb") {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const [totalOrders, todayOrders, statusCounts, revenueResult, todayRevenueResult, daily, bestSellers, customers] = await Promise.all([
        MongoOrder.countDocuments(),
        MongoOrder.countDocuments({ createdAt: { $gte: today } }),
        MongoOrder.aggregate([{ $group: { _id: "$fulfillmentStatus", count: { $sum: 1 } } }]),
        MongoOrder.aggregate([
          { $match: { status: "paid", fulfillmentStatus: { $ne: "cancelled" } } },
          { $group: { _id: null, total: { $sum: "$total" } } },
        ]),
        MongoOrder.aggregate([
          { $match: { createdAt: { $gte: today }, status: "paid", fulfillmentStatus: { $ne: "cancelled" } } },
          { $group: { _id: null, total: { $sum: "$total" } } },
        ]),
        MongoOrder.aggregate([
          { $match: { createdAt: { $gte: new Date(Date.now() - 29 * 86400000) } } },
          { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, orders: { $sum: 1 }, revenue: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "paid"] }, { $ne: ["$fulfillmentStatus", "cancelled"] }] }, "$total", 0] } } } },
          { $sort: { _id: 1 } },
        ]),
        MongoOrder.aggregate([
          { $match: { status: "paid", fulfillmentStatus: { $ne: "cancelled" } } },
          { $unwind: "$items" },
          { $group: { _id: "$items.name", quantity: { $sum: "$items.quantity" }, revenue: { $sum: { $multiply: ["$items.quantity", "$items.unitPrice"] } } } },
          { $project: { _id: 0, name: "$_id", quantity: 1, revenue: 1 } },
          { $sort: { quantity: -1 } },
          { $limit: 5 },
        ]),
        mongoose.model("User").countDocuments({ role: "customer" }),
      ]);
      const statuses = Object.fromEntries(statusCounts.map((entry) => [entry._id || "pending", entry.count]));
      return {
        totalOrders,
        todayOrders,
        pendingOrders: statuses.pending || 0,
        processingOrders: statuses.processing || 0,
        shippedOrders: statuses.shipped || 0,
        deliveredOrders: statuses.delivered || 0,
        cancelledOrders: statuses.cancelled || 0,
        confirmedOrders: statuses.confirmed || 0,
        totalRevenue: Number(revenueResult[0]?.total || 0),
        todayRevenue: Number(todayRevenueResult[0]?.total || 0),
        totalCustomers: customers,
        daily,
        bestSellers,
      };
    }
    const pool = getMySQLPool();
    const [counts] = await pool.query(
      `SELECT COUNT(*) AS totalOrders,
        SUM(created_at >= CURDATE()) AS todayOrders,
        SUM(fulfillment_status = 'pending') AS pendingOrders,
        SUM(fulfillment_status = 'confirmed') AS confirmedOrders,
        SUM(fulfillment_status = 'processing') AS processingOrders,
        SUM(fulfillment_status = 'shipped') AS shippedOrders,
        SUM(fulfillment_status = 'delivered') AS deliveredOrders,
        SUM(fulfillment_status = 'cancelled') AS cancelledOrders,
        COALESCE(SUM(CASE WHEN created_at >= CURDATE() AND status = 'paid' AND fulfillment_status <> 'cancelled' THEN total ELSE 0 END), 0) AS todayRevenue,
        COALESCE(SUM(CASE WHEN status = 'paid' AND fulfillment_status <> 'cancelled' THEN total ELSE 0 END), 0) AS totalRevenue
        FROM orders`,
    );
    const [[customerRow]] = await pool.query(
      "SELECT COUNT(*) AS totalCustomers FROM users WHERE role = 'customer'",
    );
    const [daily] = await pool.query(
      `SELECT DATE(created_at) AS date, COUNT(*) AS orders,
        COALESCE(SUM(CASE WHEN status = 'paid' AND fulfillment_status <> 'cancelled' THEN total ELSE 0 END), 0) AS revenue
        FROM orders WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 29 DAY)
        GROUP BY DATE(created_at) ORDER BY date`,
    );
    const [bestSellers] = await pool.query(
      `SELECT product_name AS name, SUM(quantity) AS quantity,
        SUM(quantity * unit_price) AS revenue
        FROM order_items oi JOIN orders o ON o.id = oi.order_id
        WHERE o.status = 'paid' AND o.fulfillment_status <> 'cancelled'
        GROUP BY product_name ORDER BY quantity DESC LIMIT 5`,
    );
    return {
      ...counts[0],
      ...Object.fromEntries(["totalOrders", "todayOrders", "pendingOrders", "confirmedOrders", "processingOrders", "shippedOrders", "deliveredOrders", "cancelledOrders"].map((key) => [key, Number(counts[0][key] || 0)])),
      totalRevenue: Number(counts[0].totalRevenue),
      todayRevenue: Number(counts[0].todayRevenue),
      totalCustomers: Number(customerRow.totalCustomers),
      daily,
      bestSellers: bestSellers.map((item) => ({ ...item, quantity: Number(item.quantity), revenue: Number(item.revenue) })),
    };
  }

  static async create(userId, items, total, shippingAddress = null) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      const reserved = [];
      try {
        for (const item of items) {
          if (!(await Product.reserveStock(item.productId, item.quantity))) {
            const error = new Error(`Insufficient stock for ${item.name}.`);
            error.code = "OUT_OF_STOCK";
            throw error;
          }
          reserved.push(item);
        }
        return await MongoOrder.create({
          userId,
          items,
          total,
          shippingAddress,
          statusHistory: [{ status: "pending" }],
        });
      } catch (error) {
        await Promise.all(
          reserved.map((item) =>
            Product.releaseStock(item.productId, item.quantity),
          ),
        );
        throw error;
      }
    }
    const connection = await getMySQLPool().getConnection();
    try {
      await connection.beginTransaction();
      const [orderResult] = await connection.execute(
        "INSERT INTO orders (user_id, total, status, fulfillment_status, shipping_address) VALUES (?, ?, ?, ?, ?)",
        [
          userId,
          total,
          "pending",
          "pending",
          shippingAddress ? JSON.stringify(shippingAddress) : null,
        ],
      );
      await connection.execute(
        "INSERT INTO order_status_history (order_id, status) VALUES (?, ?)",
        [orderResult.insertId, "pending"],
      );
      for (const item of items) {
        const [updated] = await connection.execute(
          "UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?",
          [item.quantity, item.productId, item.quantity],
        );
        if (!updated.affectedRows) {
          const error = new Error(`Insufficient stock for ${item.name}.`);
          error.code = "OUT_OF_STOCK";
          throw error;
        }
        await connection.execute(
          "INSERT INTO order_items (order_id, product_id, product_name, size, quantity, unit_price) VALUES (?, ?, ?, ?, ?, ?)",
          [
            orderResult.insertId,
            item.productId,
            item.name,
            item.size || "",
            item.quantity,
            item.unitPrice,
          ],
        );
      }
      await connection.commit();
      return this.findById(orderResult.insertId, userId);
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  static async findById(id, userId) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      if (!mongoose.isValidObjectId(id)) return null;
      const filter = { _id: id };
      if (userId) filter.userId = userId;
      return MongoOrder.findOne(filter).lean();
    }
    const query = userId
      ? "SELECT id, user_id AS userId, status, total, currency, shipping_address AS shippingAddress, payment_gateway_order_id AS paymentGatewayOrderId, created_at AS createdAt FROM orders WHERE id = ? AND user_id = ?"
      : "SELECT id, user_id AS userId, status, total, currency, shipping_address AS shippingAddress, payment_gateway_order_id AS paymentGatewayOrderId, created_at AS createdAt FROM orders WHERE id = ?";
    const [orders] = await getMySQLPool().execute(
      query,
      userId ? [id, userId] : [id],
    );
    if (!orders.length) return null;
    const [items] = await getMySQLPool().execute(
      "SELECT product_id AS productId, product_name AS name, size, quantity, unit_price AS unitPrice FROM order_items WHERE order_id = ?",
      [id],
    );
    return {
      ...orders[0],
      shippingAddress: parseShippingAddress(orders[0].shippingAddress),
      total: Number(orders[0].total),
      items: items.map((item) => ({
        ...item,
        unitPrice: Number(item.unitPrice),
      })),
    };
  }

  static async listForUser(userId) {
    if ((process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb")
      return MongoOrder.find({ userId }).sort({ createdAt: -1 }).lean();
    const [orders] = await getMySQLPool().execute(
      "SELECT id, status, total, currency, shipping_address AS shippingAddress, created_at AS createdAt FROM orders WHERE user_id = ? ORDER BY created_at DESC",
      [userId],
    );
    if (orders.length === 0) return [];
    const placeholders = orders.map(() => "?").join(", ");
    const orderIds = orders.map((order) => order.id);
    const [items] = await getMySQLPool().execute(
      `SELECT order_id AS orderId, product_id AS productId, product_name AS name, size, quantity, unit_price AS unitPrice FROM order_items WHERE order_id IN (${placeholders})`,
      orderIds,
    );
    const itemsByOrder = new Map();
    for (const item of items) {
      const group = itemsByOrder.get(item.orderId) || [];
      group.push({
        productId: item.productId,
        name: item.name,
        size: item.size || "",
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
      });
      itemsByOrder.set(item.orderId, group);
    }
    return orders.map((order) => ({
      ...order,
      shippingAddress: parseShippingAddress(order.shippingAddress),
      total: Number(order.total),
      items: itemsByOrder.get(order.id) || [],
    }));
  }

  static async setPaymentOrder(id, gatewayOrderId) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      await MongoOrder.updateOne(
        { _id: id, status: "pending" },
        { paymentGatewayOrderId: gatewayOrderId },
      );
      return;
    }
    await getMySQLPool().execute(
      'UPDATE orders SET payment_gateway_order_id = ? WHERE id = ? AND status = "pending"',
      [gatewayOrderId, id],
    );
  }

  static async markPaid(id, gatewayOrderId) {
    if (
      (process.env.DATABASE_PROVIDER || "mysql").toLowerCase() === "mongodb"
    ) {
      const result = await MongoOrder.updateOne(
        { _id: id, paymentGatewayOrderId: gatewayOrderId, status: "pending" },
        { status: "paid" },
      );
      return result.modifiedCount > 0;
    }
    const [result] = await getMySQLPool().execute(
      'UPDATE orders SET status = "paid" WHERE id = ? AND payment_gateway_order_id = ? AND status = "pending"',
      [id, gatewayOrderId],
    );
    return result.affectedRows > 0;
  }
}
