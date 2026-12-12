import { connectMongoDB } from "./mongodb.js";
import { connectMySQL } from "./mysql.js";

let databaseStatus = {
  provider: (process.env.DATABASE_PROVIDER || "mysql").toLowerCase(),
  status: "disconnected",
};

export function getDatabaseStatus() {
  return {
    ...databaseStatus,
    connected: databaseStatus.status === "connected",
  };
}

export async function connectDatabase() {
  const provider = (process.env.DATABASE_PROVIDER || "mysql").toLowerCase();
  databaseStatus = { provider, status: "connecting" };
  try {
    if (provider === "mysql") {
      await connectMySQL();
    } else if (provider === "mongodb") {
      await connectMongoDB();
    } else {
      throw new Error(
        `Unsupported DATABASE_PROVIDER "${provider}". Use mysql or mongodb.`,
      );
    }
    databaseStatus = { provider, status: "connected" };
    console.info(`Connected to ${provider === "mysql" ? "MySQL" : "MongoDB"}.`);
    return provider;
  } catch (error) {
    databaseStatus = { provider, status: "unavailable" };
    throw error;
  }
}
