import type { NextFunction, Request, Response } from "express";
import { AppError, type ApiErrorBody } from "../shared/errors.js";

export function notFound(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(404, "NOT_FOUND", `Route introuvable : ${req.method} ${req.path}`));
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = req.requestId ?? "unknown";

  if (err instanceof AppError) {
    const body: ApiErrorBody = {
      code: err.code,
      message: err.message,
      fields: err.fields ?? {},
      requestId,
    };
    res.status(err.status).json(body);
    return;
  }

  console.error(`[${requestId}]`, err);
  const body: ApiErrorBody = {
    code: "INTERNAL_ERROR",
    message: "Une erreur interne est survenue.",
    fields: {},
    requestId,
  };
  res.status(500).json(body);
}
