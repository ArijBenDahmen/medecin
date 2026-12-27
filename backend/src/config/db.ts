import mongoose from "mongoose";
import { env } from "./env.js";

export type MongoStatus = {
  connected: boolean;
  replicaSet: string | null;
  primary: boolean;
};

export async function connectDatabase(uri = env.MONGO_URI): Promise<void> {
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri);
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}

export async function getMongoStatus(): Promise<MongoStatus> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return { connected: false, replicaSet: null, primary: false };
  }

  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  return {
    connected: true,
    replicaSet: typeof hello.setName === "string" ? hello.setName : null,
    primary: Boolean(hello.isWritablePrimary),
  };
}

export async function assertReplicaSet(): Promise<MongoStatus> {
  const status = await getMongoStatus();
  if (!status.connected) {
    throw new Error("MongoDB n'est pas connecté.");
  }
  if (!status.replicaSet || !status.primary) {
    throw new Error(
      "MongoDB doit fonctionner en replica set à un nœud (replicaSet=rs0).",
    );
  }
  return status;
}
