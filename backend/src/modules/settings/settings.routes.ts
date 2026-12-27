import { routeParam } from "../../shared/params.js";
import { Router } from "express";
import { z } from "zod";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import { Procedure, Setting } from "../../models/index.js";
import { writeAudit } from "../../shared/audit.js";
import { permissions } from "../../shared/permissions.js";

const clinicSchema = z.object({
  name: z.string().min(1),
  address: z.string().optional(),
  phone: z.string().optional(),
  taxId: z.string().optional(),
  orderNumber: z.string().optional(),
  stampMillimes: z.number().int().optional(),
  secretaryCanReprintPrescriptions: z.boolean().optional(),
  lockMinutes: z.number().int().min(1).max(30).optional(),
  hours: z
    .object({
      open: z.string().optional(),
      close: z.string().optional(),
      ramadanOpen: z.string().optional(),
      ramadanClose: z.string().optional(),
    })
    .optional(),
  holidays: z.array(z.string()).optional(),
  prescriptionTemplates: z
    .array(
      z.object({
        name: z.string(),
        lines: z.array(z.object({ drug: z.string(), posology: z.string(), duration: z.string().optional() })),
      }),
    )
    .optional(),
});

const procedureSchema = z.object({
  code: z.string().min(1),
  label: z.string().min(1),
  defaultPrice: z.number().int().nonnegative(),
  duration: z.number().int().positive().optional(),
  active: z.boolean().optional(),
});

export const settingsRouter = Router();

settingsRouter.get("/settings/public", async (_req, res, next) => {
  try {
    const setting = await Setting.findOne({ key: "clinic" });
    const value = (setting?.value ?? {}) as Record<string, unknown>;
    res.json({
      name: value.name ?? "Cabinet dentaire",
      address: value.address ?? "",
      phone: value.phone ?? "",
    });
  } catch (error) {
    next(error);
  }
});

settingsRouter.get("/settings", authorize(permissions.settingsManage), async (_req, res, next) => {
  try {
    const setting = await Setting.findOne({ key: "clinic" });
    res.json(setting?.value ?? {});
  } catch (error) {
    next(error);
  }
});

settingsRouter.patch("/settings", authorize(permissions.settingsManage), validate(clinicSchema.partial()), async (req, res, next) => {
  try {
    const current = await Setting.findOne({ key: "clinic" });
    const value = { ...((current?.value as object) ?? {}), ...req.body };
    const setting = await Setting.findOneAndUpdate(
      { key: "clinic" },
      { value, $inc: { version: 1 } },
      { upsert: true, new: true },
    );
    await writeAudit({ req, action: "update", resource: "settings", fields: Object.keys(req.body) });
    res.json(setting.value);
  } catch (error) {
    next(error);
  }
});

settingsRouter.get("/procedures", async (req, res, next) => {
  try {
    if (!req.auth) {
      res.status(401).json({ code: "UNAUTHENTICATED", message: "Connexion requise.", fields: {}, requestId: req.requestId });
      return;
    }
    const items = await Procedure.find({ active: true }).sort({ label: 1 });
    res.json({ items });
  } catch (error) {
    next(error);
  }
});

settingsRouter.post("/procedures", authorize(permissions.settingsManage), validate(procedureSchema), async (req, res, next) => {
  try {
    const procedure = await Procedure.create({ ...req.body, createdBy: req.auth?.user.id });
    res.status(201).json(procedure);
  } catch (error) {
    next(error);
  }
});

settingsRouter.patch("/procedures/:id", authorize(permissions.settingsManage), validate(procedureSchema.partial()), async (req, res, next) => {
  try {
    const procedure = await Procedure.findByIdAndUpdate(routeParam(req.params.id), req.body, { new: true });
    res.json(procedure);
  } catch (error) {
    next(error);
  }
});
