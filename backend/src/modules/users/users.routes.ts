import { routeParam } from "../../shared/params.js";
import { Router } from "express";
import { z } from "zod";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import { User } from "../../models/index.js";
import { writeAudit } from "../../shared/audit.js";
import { hashSecret } from "../../shared/crypto.js";
import { AppError } from "../../shared/errors.js";
import { permissions } from "../../shared/permissions.js";

const createSchema = z.object({
  username: z.string().min(3),
  fullName: z.string().min(2),
  role: z.enum(["medecin", "secretaire"]),
  password: z.string().min(12, "12 caractères minimum"),
});

const patchSchema = z.object({
  fullName: z.string().min(2).optional(),
  active: z.boolean().optional(),
  password: z.string().min(12).optional(),
});

export const usersRouter = Router();

usersRouter.get("/doctors", async (req, res, next) => {
  try {
    if (!req.auth) {
      res.status(401).json({ code: "UNAUTHENTICATED", message: "Connexion requise.", fields: {}, requestId: req.requestId });
      return;
    }
    const users = await User.find({ role: "medecin", active: true }).select("fullName");
    res.json({ items: users.map((user) => ({ id: user._id, fullName: user.fullName })) });
  } catch (error) {
    next(error);
  }
});

usersRouter.get("/", authorize(permissions.usersManage), async (_req, res, next) => {
  try {
    const users = await User.find().select("-passwordHash -pinHash").sort({ fullName: 1 });
    res.json({ items: users });
  } catch (error) {
    next(error);
  }
});

usersRouter.post("/", authorize(permissions.usersManage), validate(createSchema), async (req, res, next) => {
  try {
    const exists = await User.findOne({ username: req.body.username });
    if (exists) {
      throw new AppError(409, "USERNAME_TAKEN", "Cet identifiant existe déjà.");
    }
    const user = await User.create({
      username: req.body.username,
      fullName: req.body.fullName,
      role: req.body.role,
      passwordHash: await hashSecret(req.body.password),
      active: true,
      createdBy: req.auth?.user.id,
    });
    await writeAudit({ req, action: "create", resource: "user", resourceId: String(user._id) });
    res.status(201).json({
      id: user._id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      active: user.active,
    });
  } catch (error) {
    next(error);
  }
});

usersRouter.patch("/:id", authorize(permissions.usersManage), validate(patchSchema), async (req, res, next) => {
  try {
    const user = await User.findById(routeParam(req.params.id));
    if (!user) {
      throw new AppError(404, "NOT_FOUND", "Compte introuvable.");
    }
    if (req.body.fullName) user.fullName = req.body.fullName;
    if (typeof req.body.active === "boolean") user.active = req.body.active;
    if (req.body.password) user.passwordHash = await hashSecret(req.body.password);
    user.version += 1;
    await user.save();
    await writeAudit({
      req,
      action: req.body.active === false ? "deactivate" : "update",
      resource: "user",
      resourceId: String(user._id),
      fields: Object.keys(req.body),
    });
    res.json({
      id: user._id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      active: user.active,
    });
  } catch (error) {
    next(error);
  }
});
