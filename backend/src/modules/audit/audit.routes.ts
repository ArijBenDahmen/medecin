import { Router } from "express";
import { authorize } from "../../middlewares/authorize.js";
import { AuditLog } from "../../models/index.js";
import { permissions } from "../../shared/permissions.js";

export const auditRouter = Router();

auditRouter.get("/", authorize(permissions.auditRead), async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = {};
    if (req.query.patientId) filter.patientId = String(req.query.patientId);
    if (req.query.userId) filter.userId = String(req.query.userId);
    if (req.query.action) filter.action = String(req.query.action);
    const items = await AuditLog.find(filter).sort({ at: -1 }).limit(200);
    res.json({ items });
  } catch (error) {
    next(error);
  }
});
