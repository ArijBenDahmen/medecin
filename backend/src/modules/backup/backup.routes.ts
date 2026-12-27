import { routeParam } from "../../shared/params.js";
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { env } from "../../config/env.js";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import { Backup, User } from "../../models/index.js";
import { writeAudit } from "../../shared/audit.js";
import { verifySecret } from "../../shared/crypto.js";
import { AppError } from "../../shared/errors.js";
import { permissions } from "../../shared/permissions.js";

const restoreSchema = z.object({
  password: z.string().min(1),
  confirm: z.literal("RESTAURER"),
});

function backupRoot(): string {
  return path.resolve(process.cwd(), env.BACKUP_DIR);
}

export async function runBackup(userId?: string) {
  await mkdir(backupRoot(), { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const destination = path.join(backupRoot(), `backup-${stamp}.json`);
  const record = await Backup.create({
    startedAt: new Date(),
    destination,
    result: "running",
    createdBy: userId,
  });

  try {
    const db = mongoose.connection.db;
    if (!db) throw new Error("Base indisponible");
    const collections = await db.listCollections().toArray();
    const dump: Record<string, unknown[]> = {};
    for (const collection of collections) {
      if (collection.name.startsWith("system.")) continue;
      dump[collection.name] = await db.collection(collection.name).find({}).toArray();
    }
    const payload = JSON.stringify({ createdAt: new Date().toISOString(), dump });
    await writeFile(destination, payload, "utf8");
    record.finishedAt = new Date();
    record.size = Buffer.byteLength(payload);
    record.sha256 = createHash("sha256").update(payload).digest("hex");
    record.result = "success";
    await record.save();
    return record;
  } catch (error) {
    record.result = "failed";
    record.error = error instanceof Error ? error.message : "Erreur";
    record.finishedAt = new Date();
    await record.save();
    throw error;
  }
}

export const backupRouter = Router();

backupRouter.get("/", authorize(permissions.backupManage), async (_req, res, next) => {
  try {
    const items = await Backup.find().sort({ startedAt: -1 }).limit(50);
    res.json({ items });
  } catch (error) {
    next(error);
  }
});

backupRouter.post("/", authorize(permissions.backupManage), async (req, res, next) => {
  try {
    const record = await runBackup(req.auth?.user.id);
    await writeAudit({ req, action: "backup", resource: "backup", resourceId: String(record._id) });
    res.status(201).json(record);
  } catch (error) {
    next(error);
  }
});

backupRouter.post("/:id/verify", authorize(permissions.backupManage), async (req, res, next) => {
  try {
    const record = await Backup.findById(routeParam(req.params.id));
    if (!record) throw new AppError(404, "NOT_FOUND", "Sauvegarde introuvable.");
    const content = await readFile(record.destination);
    const sha = createHash("sha256").update(content).digest("hex");
    res.json({ ok: sha === record.sha256, sha256: sha });
  } catch (error) {
    next(error);
  }
});

backupRouter.post("/:id/restore", authorize(permissions.backupManage), validate(restoreSchema), async (req, res, next) => {
  try {
    const user = await User.findById(req.auth?.user.id);
    if (!user || !(await verifySecret(user.passwordHash, req.body.password))) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Identifiant ou mot de passe incorrect");
    }
    const record = await Backup.findById(routeParam(req.params.id));
    if (!record) throw new AppError(404, "NOT_FOUND", "Sauvegarde introuvable.");
    const parsed = JSON.parse(await readFile(record.destination, "utf8")) as {
      dump: Record<string, Record<string, unknown>[]>;
    };
    const db = mongoose.connection.db;
    if (!db) throw new AppError(500, "INTERNAL_ERROR", "Base indisponible");

    for (const [name, docs] of Object.entries(parsed.dump)) {
      if (name === "backups") continue;
      await db.collection(name).deleteMany({});
      if (docs.length > 0) {
        await db.collection(name).insertMany(docs);
      }
    }
    await writeAudit({ req, action: "restore", resource: "backup", resourceId: String(record._id) });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

backupRouter.get("/files", authorize(permissions.backupManage), async (_req, res, next) => {
  try {
    await mkdir(backupRoot(), { recursive: true });
    res.json({ files: await readdir(backupRoot()) });
  } catch (error) {
    next(error);
  }
});
