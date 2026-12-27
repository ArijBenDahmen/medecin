import type { NextFunction, Request, Response } from "express";
import type { Permission } from "../shared/permissions.js";
import { AppError } from "../shared/errors.js";

export function authorize(...needed: Permission[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError(401, "UNAUTHENTICATED", "Connexion requise."));
      return;
    }
    if (req.auth.session.locked) {
      next(new AppError(423, "SESSION_LOCKED", "Session verrouillée."));
      return;
    }
    const allowed = needed.every((permission) =>
      req.auth?.user.permissions.includes(permission),
    );
    if (!allowed) {
      next(new AppError(403, "FORBIDDEN", "Accès refusé."));
      return;
    }
    next();
  };
}
