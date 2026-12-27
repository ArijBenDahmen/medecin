import type { NextFunction, Request, Response } from "express";
import { AppError } from "../shared/errors.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }
  if (!req.auth) {
    next();
    return;
  }
  const header = req.header("x-csrf-token");
  if (!header || header !== req.auth.session.csrfToken) {
    next(new AppError(403, "CSRF_INVALID", "Jeton de sécurité invalide."));
    return;
  }
  next();
}
