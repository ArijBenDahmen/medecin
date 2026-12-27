import type { Request } from "express";
import { AuditLog } from "../models/index.js";

const SENSITIVE_FIELDS = new Set([
  "password",
  "passwordHash",
  "pin",
  "pinHash",
  "observations",
  "diagnosis",
  "notes",
  "reason",
]);

export async function writeAudit(input: {
  req?: Request;
  userId?: string;
  action: string;
  resource: string;
  resourceId?: string;
  patientId?: string;
  fields?: string[];
}): Promise<void> {
  const fields = (input.fields ?? []).filter((field) => !SENSITIVE_FIELDS.has(field));
  await AuditLog.create({
    at: new Date(),
    userId: input.userId ?? input.req?.auth?.user.id,
    action: input.action,
    resource: input.resource,
    resourceId: input.resourceId,
    patientId: input.patientId,
    ip: input.req?.ip,
    fields,
  });
}
