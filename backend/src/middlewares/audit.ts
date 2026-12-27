import type { NextFunction, Request, Response } from "express";
import { writeAudit } from "../shared/audit.js";
import { routeParam } from "../shared/params.js";

export function auditAccess(resource: string, action = "read") {
  return (req: Request, _res: Response, next: NextFunction): void => {
    void writeAudit({
      req,
      action,
      resource,
      resourceId: routeParam(req.params.id),
      patientId: routeParam(req.params.patientId) || routeParam(req.params.id),
    }).catch(() => undefined);
    next();
  };
}
