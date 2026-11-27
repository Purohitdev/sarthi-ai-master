/* eslint-disable @typescript-eslint/no-explicit-any */
import { MongoClient, Db } from "mongodb";

declare global {
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

let cachedClientPromise: Promise<MongoClient> | null = null;

export function getClientPromise(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error(
      "Missing MONGODB_URI environment variable. Please set MONGODB_URI in your Vercel Project Settings (Settings > Environment Variables) or in .env.local."
    );
  }

  if (process.env.NODE_ENV === "development") {
    if (!global._mongoClientPromise) {
      const client = new MongoClient(uri);
      global._mongoClientPromise = client.connect();
    }
    return global._mongoClientPromise;
  } else {
    if (!cachedClientPromise) {
      const client = new MongoClient(uri);
      cachedClientPromise = client.connect();
    }
    return cachedClientPromise;
  }
}

export async function getDb(): Promise<Db> {
  const client = await getClientPromise();
  return client.db("sarthi-ai");
}

export const clientPromise: Promise<MongoClient> = {
  then(onfulfilled?: any, onrejected?: any) {
    return getClientPromise().then(onfulfilled, onrejected);
  },
  catch(onrejected?: any) {
    return getClientPromise().catch(onrejected);
  },
  finally(onfinally?: any) {
    return getClientPromise().finally(onfinally);
  },
  [Symbol.toStringTag]: "Promise",
} as unknown as Promise<MongoClient>;

export default clientPromise;
