import mongoose from "mongoose";

export async function connectMongoDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri)
    throw new Error("MONGODB_URI is required when DATABASE_PROVIDER=mongodb.");
  await mongoose.connect(uri);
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
