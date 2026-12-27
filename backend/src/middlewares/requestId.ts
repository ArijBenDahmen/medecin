import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import type { AuthSession, AuthUser } from "../types/auth.js";

declare module "express-serve-static-core" {
  interface Request {
    requestId: string;
    auth?: {
      user: AuthUser;
      session: AuthSession;
    };
  }
}

export function requestId(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header("x-request-id");
  req.requestId = incoming && incoming.trim() !== "" ? incoming : randomUUID();
  res.setHeader("x-request-id", req.requestId);
  next();
}
