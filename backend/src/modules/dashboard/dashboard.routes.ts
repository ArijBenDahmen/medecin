import { routeParam } from "../../shared/params.js";
import { Router } from "express";
import { authorize } from "../../middlewares/authorize.js";
import {
  Appointment,
  Backup,
  Consultation,
  DentalTreatment,
  Patient,
  Payment,
} from "../../models/index.js";
import { addMillimes } from "../../shared/money.js";
import { permissions } from "../../shared/permissions.js";

function todayRange() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start.getTime() + 86400000);
  return { start, end };
}

async function withPatientNames(items: { _id: unknown; patientId?: unknown; start: Date; end: Date; status: string; type: string }[]) {
  const ids = [...new Set(items.map((item) => String(item.patientId ?? "")).filter(Boolean))];
  const patients = await Patient.find({ _id: { $in: ids } });
  const names = new Map(patients.map((patient) => [String(patient._id), `${patient.lastName} ${patient.firstName}`]));
  return items.map((item) => ({
    id: item._id,
    start: item.start,
    end: item.end,
    status: item.status,
    type: item.type,
    patientId: item.patientId ?? null,
    patientName: item.patientId ? names.get(String(item.patientId)) ?? null : null,
  }));
}

export const dashboardRouter = Router();

dashboardRouter.get("/dashboard", async (req, res, next) => {
  try {
    if (!req.auth) {
      res.status(401).json({ code: "UNAUTHENTICATED", message: "Connexion requise.", fields: {}, requestId: req.requestId });
      return;
    }
    const { start, end } = todayRange();
    const rawAppointments = await Appointment.find({ start: { $gte: start, $lt: end } }).sort({ start: 1 });
    const appointments = await withPatientNames(rawAppointments);
    const waiting = appointments.filter((item) => ["arrive", "fauteuil"].includes(item.status));
    const lastBackup = await Backup.findOne({ result: "success" }).sort({ finishedAt: -1 });
    const backupAlert =
      !lastBackup?.finishedAt || Date.now() - lastBackup.finishedAt.getTime() > 24 * 60 * 60 * 1000;

    if (req.auth.user.role === "secretaire") {
      const pending = await DentalTreatment.find({ billed: false, status: { $in: ["done", "accepted"] } }).limit(20);
      const pendingPatients = await Patient.find({ _id: { $in: pending.map((item) => item.patientId) } });
      const pendingNames = new Map(
        pendingPatients.map((patient) => [String(patient._id), `${patient.lastName} ${patient.firstName}`]),
      );
      const tomorrowStart = new Date(end);
      const tomorrowEnd = new Date(end.getTime() + 86400000);
      const reminderDocs = await Appointment.find({
        start: { $gte: tomorrowStart, $lt: tomorrowEnd },
        status: { $in: ["prevu", "confirme"] },
      });
      const reminders = await withPatientNames(reminderDocs);
      res.json({
        role: "secretaire",
        appointments,
        waiting,
        pendingActs: pending.map((item) => ({
          id: item._id,
          patientId: item.patientId,
          patientName: pendingNames.get(String(item.patientId)) ?? "",
          label: item.label,
          price: item.price,
        })),
        reminders,
        backupAlert,
      });
      return;
    }

    const draftDocs = await Consultation.find({ status: "draft" }).sort({ updatedAt: -1 }).limit(10);
    const draftPatients = await Patient.find({ _id: { $in: draftDocs.map((item) => item.patientId) } });
    const draftNames = new Map(draftPatients.map((patient) => [String(patient._id), `${patient.lastName} ${patient.firstName}`]));
    const drafts = draftDocs.map((item) => ({
      id: item._id,
      patientId: item.patientId,
      patientName: draftNames.get(String(item.patientId)) ?? "",
      date: item.date,
    }));
    const payments = await Payment.find({ date: { $gte: start, $lt: end } });
    const receipts = addMillimes(0, ...payments.map((item) => item.amount));
    const next = appointments.find((item) => ["prevu", "confirme", "arrive"].includes(item.status));
    const nextPatient = next?.patientId ? await Patient.findById(next.patientId) : null;

    res.json({
      role: "medecin",
      appointments,
      waiting,
      drafts,
      receiptsToday: receipts,
      nextPatient: nextPatient
        ? { id: nextPatient._id, name: `${nextPatient.lastName} ${nextPatient.firstName}` }
        : null,
      backupAlert,
    });
  } catch (error) {
    next(error);
  }
});

dashboardRouter.get("/statistics/:report", authorize(permissions.statisticsRead), async (req, res, next) => {
  try {
    const from = req.query.from ? new Date(String(req.query.from)) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const to = req.query.to ? new Date(String(req.query.to)) : new Date();
    if (routeParam(req.params.report) === "finance") {
      const { Invoice } = await import("../../models/index.js");
      const payments = await Payment.find({ date: { $gte: from, $lte: to } });
      const invoices = await Invoice.find({ createdAt: { $gte: from, $lte: to }, status: "issued" });
      const collected = addMillimes(0, ...payments.filter((item) => item.amount > 0).map((item) => item.amount));
      const reversed = addMillimes(0, ...payments.filter((item) => item.amount < 0).map((item) => -item.amount));
      const billed = addMillimes(0, ...invoices.map((item) => item.total));
      const unpaid = Math.max(0, billed - collected + reversed);
      res.json({ collected, reversed, billed, unpaid });
      return;
    }
    if (routeParam(req.params.report) === "patients") {
      const created = await Patient.countDocuments({ createdAt: { $gte: from, $lte: to } });
      res.json({ newPatients: created });
      return;
    }
    if (routeParam(req.params.report) === "appointments") {
      const total = await Appointment.countDocuments({ start: { $gte: from, $lte: to } });
      const absent = await Appointment.countDocuments({ start: { $gte: from, $lte: to }, status: "absent" });
      res.json({ total, absent, absenceRate: total === 0 ? 0 : absent / total });
      return;
    }
    res.status(404).json({ code: "NOT_FOUND", message: "Rapport inconnu.", fields: {}, requestId: req.requestId });
  } catch (error) {
    next(error);
  }
});

dashboardRouter.get("/statistics/cash-today", authorize(permissions.statisticsCashToday), async (_req, res, next) => {
  try {
    const { start, end } = todayRange();
    const payments = await Payment.find({ date: { $gte: start, $lt: end } });
    res.json({ collected: addMillimes(0, ...payments.map((item) => item.amount)) });
  } catch (error) {
    next(error);
  }
});
