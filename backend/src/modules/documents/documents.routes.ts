import { routeParam } from "../../shared/params.js";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { Router } from "express";
import multer from "multer";
import { env } from "../../config/env.js";
import { authorize } from "../../middlewares/authorize.js";
import { StoredDocument } from "../../models/index.js";
import { writeAudit } from "../../shared/audit.js";
import { AppError } from "../../shared/errors.js";
import { permissions } from "../../shared/permissions.js";

const ALLOWED = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15_000_000 } });

function storageRoot(): string {
  return path.resolve(process.cwd(), env.STORAGE_DIR);
}

export const documentsRouter = Router();

documentsRouter.get("/patients/:id/documents", async (req, res, next) => {
  try {
    if (!req.auth) throw new AppError(401, "UNAUTHENTICATED", "Connexion requise.");
    const clinical = req.auth.user.permissions.includes(permissions.documentClinicalRead);
    const admin = req.auth.user.permissions.includes(permissions.documentAdminRead);
    if (!clinical && !admin) throw new AppError(403, "FORBIDDEN", "Accès refusé.");
    const filter: Record<string, unknown> = { patientId: routeParam(req.params.id), archivedAt: null };
    if (!clinical) filter.clinical = false;
    const items = await StoredDocument.find(filter).sort({ createdAt: -1 });
    res.json({
      items: items.map((item) => ({
        id: item._id,
        category: item.category,
        originalName: item.originalName,
        mime: item.mime,
        size: item.size,
        clinical: item.clinical,
        tooth: item.tooth,
        createdAt: item.createdAt,
      })),
    });
  } catch (error) {
    next(error);
  }
});

documentsRouter.post(
  "/patients/:id/documents",
  upload.single("file"),
  async (req, res, next) => {
    try {
      if (!req.auth) throw new AppError(401, "UNAUTHENTICATED", "Connexion requise.");
      if (!req.file) throw new AppError(400, "FILE_REQUIRED", "Fichier requis.");
      if (!ALLOWED.has(req.file.mimetype)) {
        throw new AppError(422, "FILE_TYPE", "Type de fichier non autorisé.");
      }
      const category = String(req.body.category ?? "administratif");
      const clinical = ["clinique", "radio", "ordonnance"].includes(category);
      if (clinical && !req.auth.user.permissions.includes(permissions.documentClinicalWrite)) {
        throw new AppError(403, "FORBIDDEN", "Accès refusé.");
      }
      if (!clinical && !req.auth.user.permissions.includes(permissions.documentAdminWrite)) {
        throw new AppError(403, "FORBIDDEN", "Accès refusé.");
      }

      await mkdir(storageRoot(), { recursive: true });
      const storedName = `${randomBytes(16).toString("hex")}${path.extname(req.file.originalname)}`;
      const storedPath = path.join(storageRoot(), storedName);
      await writeFile(storedPath, req.file.buffer);
      const sha256 = createHash("sha256").update(req.file.buffer).digest("hex");
      const doc = new StoredDocument({
        patientId: routeParam(req.params.id),
        category,
        originalName: req.file.originalname,
        path: storedName,
        mime: req.file.mimetype,
        size: req.file.size,
        sha256,
        clinical,
        tooth: req.body.tooth ? Number(req.body.tooth) : undefined,
        createdBy: req.auth.user.id,
      });
      await doc.save();
      await writeAudit({ req, action: "upload", resource: "document", resourceId: String(doc._id), patientId: routeParam(req.params.id) });
      res.status(201).json({ id: doc._id, originalName: doc.originalName, clinical: doc.clinical });
    } catch (error) {
      next(error);
    }
  },
);

documentsRouter.get("/documents/:id/content", async (req, res, next) => {
  try {
    if (!req.auth) throw new AppError(401, "UNAUTHENTICATED", "Connexion requise.");
    const doc = await StoredDocument.findById(routeParam(req.params.id));
    if (!doc || doc.archivedAt) throw new AppError(404, "NOT_FOUND", "Document introuvable.");
    if (doc.clinical && !req.auth.user.permissions.includes(permissions.documentClinicalRead)) {
      throw new AppError(403, "FORBIDDEN", "Accès refusé.");
    }
    if (!doc.clinical && !req.auth.user.permissions.includes(permissions.documentAdminRead)) {
      throw new AppError(403, "FORBIDDEN", "Accès refusé.");
    }
    const content = await readFile(path.join(storageRoot(), doc.path));
    await writeAudit({ req, action: "read", resource: "document", resourceId: String(doc._id) });
    res.setHeader("Content-Type", doc.mime);
    res.setHeader("Content-Disposition", `inline; filename="${doc.originalName}"`);
    res.send(content);
  } catch (error) {
    next(error);
  }
});
