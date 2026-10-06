import { MongoClient } from "mongodb";

const globalMongo = globalThis as typeof globalThis & {
  mongoClientPromise?: Promise<MongoClient>;
};

export function isMongoConfigured() {
  return Boolean(process.env.MONGODB_URI);
}

export async function getMongoClient() {
  const uri = process.env.MONGODB_URI;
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
  return client.db(process.env.MONGODB_DATABASE || "motorcycle_dealership_dev");
}
