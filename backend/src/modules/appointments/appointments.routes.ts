import { routeParam } from "../../shared/params.js";
import { Router } from "express";
import { z } from "zod";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import { Appointment, Patient } from "../../models/index.js";
import { writeAudit } from "../../shared/audit.js";
import { AppError } from "../../shared/errors.js";
import { permissions } from "../../shared/permissions.js";
import { computePatientBalance } from "../../shared/patientBalance.js";

const appointmentSchema = z.object({
  patientId: z.string().optional(),
  doctorId: z.string().min(1),
  chair: z.string().optional(),
  start: z.string().min(1),
  duration: z.number().int().positive().default(30),
  type: z.enum(["controle", "soin", "urgence", "blocage"]),
  adminNote: z.string().optional(),
  confirmEmergency: z.boolean().optional(),
});

const statusSchema = z.object({
  status: z.enum(["prevu", "confirme", "arrive", "fauteuil", "termine", "absent", "annule"]),
  cancelReason: z.string().optional(),
});

type WaitingListener = (payload: unknown) => void;
const listeners = new Set<WaitingListener>();

export function emitWaitingRoom(payload: unknown): void {
  for (const listener of listeners) listener(payload);
}

async function assertNoOverlap(
  doctorId: string,
  start: Date,
  end: Date,
  type: string,
  confirmEmergency: boolean | undefined,
  excludeId?: string,
) {
  const overlap = await Appointment.findOne({
    doctorId,
    _id: excludeId ? { $ne: excludeId } : { $exists: true },
    status: { $nin: ["annule", "absent"] },
    start: { $lt: end },
    end: { $gt: start },
  });
  if (overlap && !(type === "urgence" && confirmEmergency)) {
    throw new AppError(409, "SLOT_TAKEN", "Créneau déjà occupé");
  }
}

async function serialize(appointment: InstanceType<typeof Appointment>) {
  const patient = appointment.patientId ? await Patient.findById(appointment.patientId) : null;
  const balance = patient ? await computePatientBalance(String(patient._id)) : null;
  return {
    id: appointment._id,
    patientId: appointment.patientId,
    patientName: patient ? `${patient.lastName} ${patient.firstName}` : null,
    fileNumber: patient?.fileNumber ?? null,
    doctorId: appointment.doctorId,
    chair: appointment.chair,
    start: appointment.start,
    end: appointment.end,
    type: appointment.type,
    status: appointment.status,
    cancelReason: appointment.cancelReason,
    adminNote: appointment.adminNote,
    balance: balance?.balance ?? 0,
  };
}

export const appointmentsRouter = Router();

appointmentsRouter.get("/", authorize(permissions.appointmentRead), async (req, res, next) => {
  try {
    const from = req.query.from ? new Date(String(req.query.from)) : new Date();
    const to = req.query.to ? new Date(String(req.query.to)) : new Date(from.getTime() + 7 * 86400000);
    const filter: Record<string, unknown> = { start: { $gte: from, $lt: to } };
    if (req.query.doctorId) filter.doctorId = String(req.query.doctorId);
    const items = await Appointment.find(filter).sort({ start: 1 });
    res.json({ items: await Promise.all(items.map((item) => serialize(item))) });
  } catch (error) {
    next(error);
  }
});

appointmentsRouter.get("/waiting-room", authorize(permissions.appointmentRead), async (_req, res, next) => {
  try {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + 86400000);
    const items = await Appointment.find({
      start: { $gte: start, $lt: end },
      status: { $in: ["arrive", "fauteuil"] },
    }).sort({ start: 1 });
    res.json({ items: await Promise.all(items.map((item) => serialize(item))) });
  } catch (error) {
    next(error);
  }
});

appointmentsRouter.get("/events", authorize(permissions.appointmentRead), (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const listener: WaitingListener = (payload) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };
  listeners.add(listener);
  req.on("close", () => listeners.delete(listener));
});

appointmentsRouter.post("/", authorize(permissions.appointmentWrite), validate(appointmentSchema), async (req, res, next) => {
  try {
    if (req.body.type !== "blocage" && !req.body.patientId) {
      throw new AppError(422, "PATIENT_REQUIRED", "Un patient est requis pour ce rendez-vous.");
    }
    const start = new Date(req.body.start);
    const end = new Date(start.getTime() + req.body.duration * 60000);
    await assertNoOverlap(req.body.doctorId, start, end, req.body.type, req.body.confirmEmergency);
    const appointment = await Appointment.create({
      patientId: req.body.patientId,
      doctorId: req.body.doctorId,
      chair: req.body.chair,
      start,
      end,
      type: req.body.type,
      adminNote: req.body.adminNote,
      createdBy: req.auth?.user.id,
    });
    await writeAudit({ req, action: "create", resource: "appointment", resourceId: String(appointment._id) });
    const payload = await serialize(appointment);
    emitWaitingRoom({ type: "appointment", item: payload });
    res.status(201).json(payload);
  } catch (error) {
    next(error);
  }
});

appointmentsRouter.patch("/:id", authorize(permissions.appointmentWrite), validate(appointmentSchema.partial()), async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(routeParam(req.params.id));
    if (!appointment) throw new AppError(404, "NOT_FOUND", "Rendez-vous introuvable.");
    const start = req.body.start ? new Date(req.body.start) : appointment.start;
    const duration = req.body.duration ?? Math.round((appointment.end.getTime() - appointment.start.getTime()) / 60000);
    const end = new Date(start.getTime() + duration * 60000);
    await assertNoOverlap(
      req.body.doctorId ?? String(appointment.doctorId),
      start,
      end,
      req.body.type ?? appointment.type,
      req.body.confirmEmergency,
      String(appointment._id),
    );
    appointment.start = start;
    appointment.end = end;
    if (req.body.patientId) appointment.patientId = req.body.patientId;
    if (req.body.doctorId) appointment.doctorId = req.body.doctorId;
    if (req.body.chair) appointment.chair = req.body.chair;
    if (req.body.type) appointment.type = req.body.type;
    if (req.body.adminNote !== undefined) appointment.adminNote = req.body.adminNote;
    appointment.version += 1;
    await appointment.save();
    const payload = await serialize(appointment);
    emitWaitingRoom({ type: "appointment", item: payload });
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

appointmentsRouter.post("/:id/status", authorize(permissions.appointmentWrite), validate(statusSchema), async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(routeParam(req.params.id));
    if (!appointment) throw new AppError(404, "NOT_FOUND", "Rendez-vous introuvable.");
    if (req.body.status === "annule" && !req.body.cancelReason) {
      throw new AppError(422, "CANCEL_REASON_REQUIRED", "Le motif d'annulation est obligatoire.");
    }
    appointment.status = req.body.status;
    if (req.body.cancelReason) appointment.cancelReason = req.body.cancelReason;
    await appointment.save();
    await writeAudit({ req, action: "status", resource: "appointment", resourceId: String(appointment._id) });
    const payload = await serialize(appointment);
    emitWaitingRoom({ type: "appointment", item: payload });
    res.json(payload);
  } catch (error) {
    next(error);
  }
});
