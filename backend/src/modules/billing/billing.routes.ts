import { Router } from "express";
import { z } from "zod";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import {
  CashClosing,
  DentalTreatment,
  Invoice,
  Patient,
  Payment,
  Setting,
} from "../../models/index.js";
import { writeAudit } from "../../shared/audit.js";
import { formatCounter, nextSequence } from "../../shared/counters.js";
import { AppError } from "../../shared/errors.js";
import { addMillimes, assertMillimes, subtractMillimes } from "../../shared/money.js";
import { computePatientBalance } from "../../shared/patientBalance.js";
import { permissions } from "../../shared/permissions.js";
import { routeParam } from "../../shared/params.js";

const invoiceSchema = z.object({
  patientId: z.string(),
  treatmentIds: z.array(z.string()).min(1),
});

const paymentSchema = z.object({
  patientId: z.string(),
  amount: z.number().int().positive(),
  method: z.enum(["cash", "cheque", "card", "transfer"]),
  invoiceIds: z.array(z.string()).optional(),
  cheque: z
    .object({
      number: z.string().optional(),
      bank: z.string().optional(),
      dueDate: z.string().optional(),
    })
    .optional(),
  idempotencyKey: z.string().min(4),
});

const reverseSchema = z.object({ reason: z.string().min(1, "Motif obligatoire") });
const closingSchema = z.object({
  countedTotal: z.number().int(),
  note: z.string().optional(),
});

function dayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export const billingRouter = Router();

billingRouter.get("/billing/pending-acts", authorize(permissions.billingActRead), async (_req, res, next) => {
  try {
    const items = await DentalTreatment.find({ billed: false, status: { $in: ["accepted", "done", "in_progress"] } }).sort({
      createdAt: -1,
    });
    const patients = await Patient.find({ _id: { $in: items.map((item) => item.patientId) } });
    const names = new Map(patients.map((patient) => [String(patient._id), `${patient.lastName} ${patient.firstName}`]));
    res.json({
      items: items.map((item) => ({
        id: item._id,
        patientId: item.patientId,
        patientName: names.get(String(item.patientId)) ?? "",
        label: item.label,
        teeth: item.teeth,
        price: item.price,
        status: item.status,
      })),
    });
  } catch (error) {
    next(error);
  }
});

billingRouter.get("/invoices", authorize(permissions.paymentRead), async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = {};
    if (req.query.patientId) filter.patientId = String(req.query.patientId);
    const items = await Invoice.find(filter).sort({ createdAt: -1 }).limit(100);
    res.json({ items });
  } catch (error) {
    next(error);
  }
});

billingRouter.post("/invoices", authorize(permissions.paymentWrite), validate(invoiceSchema), async (req, res, next) => {
  try {
    const treatments = await DentalTreatment.find({
      _id: { $in: req.body.treatmentIds },
      patientId: req.body.patientId,
      billed: false,
    });
    if (treatments.length === 0) {
      throw new AppError(422, "NO_ACTS", "Aucun acte à facturer.");
    }
    const setting = await Setting.findOne({ key: "clinic" });
    const stamp = Number((setting?.value as { stampMillimes?: number } | undefined)?.stampMillimes ?? 0);
    const lines = treatments.map((item) => ({
      treatmentId: item._id,
      label: item.label,
      tooth: item.teeth[0],
      amount: item.price,
    }));
    const subtotal = addMillimes(0, ...lines.map((line) => line.amount ?? 0));
    const total = addMillimes(subtotal, stamp);
    const invoice = await Invoice.create({
      number: formatCounter("NH-", await nextSequence("invoice")),
      patientId: req.body.patientId,
      lines,
      tax: 0,
      stamp,
      total,
      status: "issued",
      createdBy: req.auth?.user.id,
    });
    await DentalTreatment.updateMany({ _id: { $in: treatments.map((item) => item._id) } }, { billed: true });
    await writeAudit({ req, action: "create", resource: "invoice", resourceId: String(invoice._id), patientId: req.body.patientId });
    res.status(201).json(invoice);
  } catch (error) {
    next(error);
  }
});

billingRouter.get("/invoices/:id/pdf", authorize(permissions.paymentRead), async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(routeParam(req.params.id));
    if (!invoice) throw new AppError(404, "NOT_FOUND", "Note introuvable.");
    const patient = await Patient.findById(invoice.patientId);
    const rows = invoice.lines
      .map((line) => `<tr><td>${line.label}</td><td>${line.tooth ?? ""}</td><td>${((line.amount ?? 0) / 1000).toFixed(3)} DT</td></tr>`)
      .join("");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(`<!doctype html><html lang="fr"><body>
      <h1>Note d'honoraires ${invoice.number}</h1>
      <p>${patient?.lastName ?? ""} ${patient?.firstName ?? ""}</p>
      <table>${rows}</table>
      <p>Total : ${(invoice.total / 1000).toFixed(3)} DT</p>
      <script>window.print()</script>
    </body></html>`);
  } catch (error) {
    next(error);
  }
});

billingRouter.get("/payments", authorize(permissions.paymentRead), async (req, res, next) => {
  try {
    const filter: Record<string, unknown> = {};
    if (req.query.patientId) filter.patientId = String(req.query.patientId);
    const items = await Payment.find(filter).sort({ date: -1 }).limit(100);
    res.json({ items });
  } catch (error) {
    next(error);
  }
});

billingRouter.post("/payments", authorize(permissions.paymentWrite), validate(paymentSchema), async (req, res, next) => {
  try {
    const existing = await Payment.findOne({ idempotencyKey: req.body.idempotencyKey });
    if (existing) {
      res.json(existing);
      return;
    }
    assertMillimes(req.body.amount);
    const payment = await Payment.create({
      patientId: req.body.patientId,
      amount: req.body.amount,
      method: req.body.method,
      date: new Date(),
      cheque: req.body.cheque
        ? { ...req.body.cheque, dueDate: req.body.cheque.dueDate ? new Date(req.body.cheque.dueDate) : undefined }
        : undefined,
      allocations: (req.body.invoiceIds ?? []).map((invoiceId: string) => ({
        invoiceId,
        amount: req.body.amount,
      })),
      receiptNumber: formatCounter("RC-", await nextSequence("receipt")),
      idempotencyKey: req.body.idempotencyKey,
      cashierId: req.auth?.user.id,
      createdBy: req.auth?.user.id,
    });
    const balance = await computePatientBalance(req.body.patientId);
    await writeAudit({ req, action: "create", resource: "payment", resourceId: String(payment._id), patientId: req.body.patientId });
    res.status(201).json({ payment, balance });
  } catch (error) {
    next(error);
  }
});

billingRouter.post("/payments/:id/reverse", authorize(permissions.paymentReverse), validate(reverseSchema), async (req, res, next) => {
  try {
    const payment = await Payment.findById(routeParam(req.params.id));
    if (!payment) throw new AppError(404, "NOT_FOUND", "Paiement introuvable.");
    if (payment.reversalOf) throw new AppError(422, "ALREADY_REVERSAL", "Cette écriture est déjà une contre-écriture.");
    const already = await Payment.findOne({ reversalOf: payment._id });
    if (already) throw new AppError(409, "ALREADY_REVERSED", "Paiement déjà annulé.");
    const reversal = await Payment.create({
      patientId: payment.patientId,
      amount: -payment.amount,
      method: payment.method,
      date: new Date(),
      allocations: [],
      reversalOf: payment._id,
      reversalReason: req.body.reason,
      receiptNumber: formatCounter("RC-", await nextSequence("receipt")),
      idempotencyKey: `rev-${payment._id}`,
      cashierId: req.auth?.user.id,
      createdBy: req.auth?.user.id,
    });
    await writeAudit({ req, action: "reverse", resource: "payment", resourceId: String(payment._id), patientId: String(payment.patientId) });
    res.json(reversal);
  } catch (error) {
    next(error);
  }
});

billingRouter.post("/invoices/:id/credit", authorize(permissions.paymentReverse), async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(routeParam(req.params.id));
    if (!invoice) throw new AppError(404, "NOT_FOUND", "Note introuvable.");
    const credit = await Invoice.create({
      number: formatCounter("AV-", await nextSequence("credit")),
      patientId: invoice.patientId,
      lines: invoice.lines,
      tax: invoice.tax,
      stamp: 0,
      total: invoice.total,
      status: "credit",
      creditOf: invoice._id,
      createdBy: req.auth?.user.id,
    });
    res.status(201).json(credit);
  } catch (error) {
    next(error);
  }
});

billingRouter.post("/cash-closings", authorize(permissions.cashClose), validate(closingSchema), async (req, res, next) => {
  try {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const payments = await Payment.find({ date: { $gte: start } });
    const sum = (method: string) =>
      addMillimes(0, ...payments.filter((item) => item.method === method).map((item) => item.amount));
    const cashTotal = sum("cash");
    const chequeTotal = sum("cheque");
    const cardTotal = sum("card");
    const transferTotal = sum("transfer");
    const expectedTotal = addMillimes(cashTotal, chequeTotal, cardTotal, transferTotal);
    const countedTotal = assertMillimes(req.body.countedTotal);
    const closing = await CashClosing.findOneAndUpdate(
      { day: dayKey() },
      {
        day: dayKey(),
        cashTotal,
        chequeTotal,
        cardTotal,
        transferTotal,
        expectedTotal,
        countedTotal,
        difference: subtractMillimes(countedTotal, expectedTotal),
        note: req.body.note,
        closedBy: req.auth?.user.id,
      },
      { upsert: true, new: true },
    );
    res.json(closing);
  } catch (error) {
    next(error);
  }
});

billingRouter.get("/payments/:id/receipt", authorize(permissions.paymentRead), async (req, res, next) => {
  try {
    const payment = await Payment.findById(routeParam(req.params.id));
    if (!payment) throw new AppError(404, "NOT_FOUND", "Paiement introuvable.");
    const patient = await Patient.findById(payment.patientId);
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(`<!doctype html><html lang="fr"><body>
      <h1>Reçu ${payment.receiptNumber}</h1>
      <p>${patient?.lastName ?? ""} ${patient?.firstName ?? ""}</p>
      <p>Montant : ${(payment.amount / 1000).toFixed(3)} DT</p>
      <p>Mode : ${payment.method}</p>
      <p>Date : ${payment.date.toLocaleString("fr-TN")}</p>
      <script>window.print()</script>
    </body></html>`);
  } catch (error) {
    next(error);
  }
});

billingRouter.get("/patients/:id/balance", authorize(permissions.paymentRead), async (req, res, next) => {
  try {
    res.json(await computePatientBalance(routeParam(req.params.id)));
  } catch (error) {
    next(error);
  }
});
