import mongoose from "mongoose";

export async function connectMongoDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri)
    throw new Error("MONGODB_URI is required when DATABASE_PROVIDER=mongodb.");
  await mongoose.connect(uri);
  const cartItems = mongoose.connection.collection("cartitems");
  await cartItems.createIndex(
    { userId: 1, productId: 1, size: 1 },
    { unique: true },
  );
  await cartItems.updateMany(
    { size: { $exists: false } },
    { $set: { size: "" } },
  );
  const cartIndexes = await cartItems.indexes();
  for (const index of cartIndexes) {
    const keys = Object.keys(index.key || {});
    if (
      index.unique &&
      keys.length === 2 &&
      keys.includes("userId") &&
      keys.includes("productId")
    )
      await cartItems.dropIndex(index.name);
  }
  const orders = mongoose.connection.collection("orders");
  await orders.updateMany(
    { fulfillmentStatus: { $exists: false } },
    { $set: { fulfillmentStatus: "pending" } },
  );
  await orders.updateMany(
    { $or: [{ statusHistory: { $exists: false } }, { statusHistory: { $size: 0 } }] },
    [
      {
        $set: {
          statusHistory: [
            {
              status: { $ifNull: ["$fulfillmentStatus", "pending"] },
              changedAt: { $ifNull: ["$createdAt", "$$NOW"] },
            },
          ],
        },
      },
    ],
  );
  return mongoose.connection;
}
