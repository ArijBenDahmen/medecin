import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { AppError } from "../shared/errors.js";

type RequestPart = "body" | "query" | "params";

export function validate(schema: ZodType, part: RequestPart = "body") {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req[part]);
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || part;
        fields[key] = issue.message;
      }
      next(new AppError(400, "VALIDATION_ERROR", "Données invalides.", fields));
      return;
    }
    req[part] = parsed.data as never;
    next();
  };
}
