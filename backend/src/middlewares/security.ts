import cors from "cors";
import type { Express } from "express";
import helmet from "helmet";
import { env } from "../config/env.js";

export function applySecurity(app: Express): void {
  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    }),
  );
}
