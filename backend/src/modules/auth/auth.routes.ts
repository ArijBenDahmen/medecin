import { Router } from "express";
import { requireAuth } from "../../middlewares/session.js";
import { validate } from "../../middlewares/validate.js";
import { AppError } from "../../shared/errors.js";
import { loginSchema, pinSchema, unlockSchema } from "./auth.schema.js";
import * as authService from "./auth.service.js";

export const authRouter = Router();

authRouter.post("/login", validate(loginSchema), async (req, res, next) => {
  try {
    const result = await authService.login(req, res, req.body.username, req.body.password);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

authRouter.post("/logout", async (req, res, next) => {
  try {
    await authService.logout(req, res);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

authRouter.get("/me", (req, res, next) => {
  if (!req.auth) {
    next(new AppError(401, "UNAUTHENTICATED", "Connexion requise."));
    return;
  }
  res.json({
    user: req.auth.user,
    csrfToken: req.auth.session.csrfToken,
    locked: req.auth.session.locked,
  });
});

authRouter.post("/lock", requireAuth, async (req, res, next) => {
  try {
    await authService.lockSession(req);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/unlock", validate(unlockSchema), async (req, res, next) => {
  try {
    await authService.unlockSession(req, req.body.password, req.body.pin);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/pin", requireAuth, validate(pinSchema), async (req, res, next) => {
  try {
    await authService.setPin(req, req.body.pin);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
