import { Invoice, Payment } from "../models/index.js";
import { addMillimes, subtractMillimes } from "./money.js";

export async function computePatientBalance(patientId: string): Promise<{
  billed: number;
  paid: number;
  credits: number;
  balance: number;
}> {
  const invoices = await Invoice.find({ patientId, status: { $in: ["issued", "credit"] } });
  const payments = await Payment.find({ patientId });

  const billed = addMillimes(
    0,
    ...invoices.filter((invoice) => invoice.status === "issued").map((invoice) => invoice.total),
  );
  const credits = addMillimes(
    0,
    ...invoices.filter((invoice) => invoice.status === "credit").map((invoice) => invoice.total),
  );
  const paid = addMillimes(0, ...payments.map((payment) => payment.amount));
  const balance = subtractMillimes(subtractMillimes(billed, paid), credits);
  return { billed, paid, credits, balance };
}
