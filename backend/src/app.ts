import cookieParser from "cookie-parser";
import express from "express";
import rateLimit from "express-rate-limit";
import { getMongoStatus } from "./config/db.js";
import { csrfProtection } from "./middlewares/csrf.js";
import { errorHandler, notFound } from "./middlewares/error.js";
import { requestId } from "./middlewares/requestId.js";
import { applySecurity } from "./middlewares/security.js";
import { requireAuth, sessionMiddleware } from "./middlewares/session.js";
import { appointmentsRouter } from "./modules/appointments/appointments.routes.js";
import { auditRouter } from "./modules/audit/audit.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { backupRouter } from "./modules/backup/backup.routes.js";
import { billingRouter } from "./modules/billing/billing.routes.js";
import { clinicalRouter } from "./modules/clinical/clinical.routes.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.routes.js";
import { documentsRouter } from "./modules/documents/documents.routes.js";
import { patientsRouter } from "./modules/patients/patients.routes.js";
import { prescriptionsRouter } from "./modules/prescriptions/prescriptions.routes.js";
import { settingsRouter } from "./modules/settings/settings.routes.js";
import { usersRouter } from "./modules/users/users.routes.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(requestId);
  applySecurity(app);
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 2000,
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );
  app.use(sessionMiddleware);

  app.get("/api/v1/health", async (req, res, next) => {
    try {
      const mongo = await getMongoStatus();
      const ok = mongo.connected && mongo.replicaSet === "rs0" && mongo.primary;
      res.status(ok ? 200 : 503).json({
        ok,
        mongo: mongo.connected ? "connected" : "disconnected",
        replicaSet: mongo.replicaSet,
        primary: mongo.primary,
        requestId: req.requestId,
      });
    } catch (error) {
      next(error);
    }
  });

  app.use("/api/v1/auth", authRouter);
  app.get("/api/v1/settings/public", async (req, res, next) => {
    try {
      const { Setting } = await import("./models/index.js");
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

  app.use("/api/v1", (req, _res, next) => {
    if (req.path.startsWith("/auth") || req.path === "/health" || req.path === "/settings/public") {
      next();
      return;
    }
    requireAuth(req, _res, next);
  });
  app.use("/api/v1", (req, res, next) => {
    if (req.path === "/auth/login") {
      next();
      return;
    }
    csrfProtection(req, res, next);
  });

  app.use("/api/v1", settingsRouter);
  app.use("/api/v1/users", usersRouter);
  app.use("/api/v1/patients", patientsRouter);
  app.use("/api/v1/appointments", appointmentsRouter);
  app.use("/api/v1", clinicalRouter);
  app.use("/api/v1", prescriptionsRouter);
  app.use("/api/v1", documentsRouter);
  app.use("/api/v1", billingRouter);
  app.use("/api/v1", dashboardRouter);
  app.use("/api/v1/audit-logs", auditRouter);
  app.use("/api/v1/backups", backupRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
