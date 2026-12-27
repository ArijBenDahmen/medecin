import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { assertReplicaSet, connectDatabase, disconnectDatabase } from "../src/config/db.js";

const app = createApp();

beforeAll(async () => {
  await connectDatabase(process.env.MONGO_URI);
  await assertReplicaSet();
});

afterAll(async () => {
  await disconnectDatabase();
});

describe("GET /api/v1/health", () => {
  it("répond que l'API et le replica set sont prêts", async () => {
    const response = await request(app).get("/api/v1/health");

    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.mongo).toBe("connected");
    expect(response.body.replicaSet).toBe("rs0");
    expect(response.body.primary).toBe(true);
    expect(response.body.requestId).toBeTruthy();
  });
});

describe("format d'erreur", () => {
  it("renvoie le format unique pour une route inconnue", async () => {
    const response = await request(app).get("/api/v1/route-inconnue");

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      code: "UNAUTHENTICATED",
      fields: {},
    });
    expect(response.body.message).toBeTruthy();
    expect(response.body.requestId).toBeTruthy();
  });
});

describe("transactions MongoDB", () => {
  it("valide une transaction sur le replica set", async () => {
    const db = mongoose.connection.db;
    if (!db) {
      throw new Error("Base de test indisponible");
    }

    const collection = db.collection("step1_tx_probe");
    await collection.deleteMany({});

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await collection.insertOne({ label: "fictif", amount: 60000 }, { session });
      });
    } finally {
      await session.endSession();
    }

    const stored = await collection.findOne({ label: "fictif" });
    expect(stored?.amount).toBe(60000);
    await collection.deleteMany({});
  });
});
