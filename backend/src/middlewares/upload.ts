import type { NextFunction, Request, Response } from "express";

/** Branché à l'étape 7 : fichiers hors base et hors dossier public. */
export function uploadGuard(
  _req: Request,
  _res: Response,
  next: NextFunction,
): void {
  next();
}
