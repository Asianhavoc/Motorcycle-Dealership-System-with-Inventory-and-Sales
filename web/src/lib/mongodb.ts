import { MongoClient } from "mongodb";

const globalMongo = globalThis as typeof globalThis & {
  mongoClientPromise?: Promise<MongoClient>;
};

export function isMongoConfigured() {
  return Boolean(
    process.env.MONGODB_URI &&
    (process.env.NODE_ENV !== "production" || process.env.MONGODB_DATABASE?.trim()),
  );
}

export async function getMongoClient() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new Error("MONGODB_URI is not configured.");

  if (!globalMongo.mongoClientPromise) {
    const client = new MongoClient(uri, {
      appName: "fieldwork-dealership-admin",
      serverSelectionTimeoutMS: 8000,
    });
    globalMongo.mongoClientPromise = client.connect();
  }

  return globalMongo.mongoClientPromise;
}

export async function getMongoDatabase() {
  const client = await getMongoClient();
  return client.db(getMongoDatabaseName());
}

export function getMongoDatabaseName() {
  const configuredName = process.env.MONGODB_DATABASE?.trim();
  if (configuredName) return configuredName;
  if (process.env.NODE_ENV === "production") {
    throw new Error("MONGODB_DATABASE must be explicitly configured in production.");
  }
  return "motorcycle_dealership_dev";
}
