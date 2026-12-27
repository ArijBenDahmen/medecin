import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { connectDatabase, disconnectDatabase } from "../src/config/db.js";
import {
  Appointment,
  Consultation,
  MedicalRecord,
  Patient,
  Payment,
  User,
} from "../src/models/index.js";
import { loginAs } from "./helpers.js";

const app = createApp();

beforeAll(async () => {
  await connectDatabase(process.env.MONGO_URI);
  await Promise.all([
    Patient.deleteMany({}),
    MedicalRecord.deleteMany({}),
    Consultation.deleteMany({}),
    Appointment.deleteMany({}),
    Payment.deleteMany({}),
  ]);
});

afterAll(async () => {
  await disconnectDatabase();
});

describe("authentification", () => {
  it("refuse un mauvais mot de passe", async () => {
    const response = await requestLogin("dr.martin", "mauvais-mot-de-passe");
    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Identifiant ou mot de passe incorrect");
  });

  it("connecte le médecin et pose une session", async () => {
    const { user } = await loginAs(app, "dr.martin", "DentisteTest1!");
    expect(user.role).toBe("medecin");
  });
});

describe("permissions secrétaire", () => {
  it("interdit le dossier médical à la secrétaire", async () => {
    const doctor = await loginAs(app, "dr.martin", "DentisteTest1!");
    const created = await doctor.agent
      .post("/api/v1/patients")
      .set("x-csrf-token", doctor.csrf)
      .send({ lastName: "Exemple", firstName: "Yasmine", phones: ["20000000"] });
    expect(created.status).toBe(201);

    const secretary = await loginAs(app, "sec.dupont", "SecretaireTest1!");
    const medical = await secretary.agent.get(`/api/v1/patients/${created.body.id}/medical-record`);
    expect(medical.status).toBe(403);

    const consultations = await secretary.agent.get(`/api/v1/patients/${created.body.id}/consultations`);
    expect(consultations.status).toBe(403);

    const tooth = await secretary.agent.get(`/api/v1/patients/${created.body.id}/tooth-events`);
    expect(tooth.status).toBe(403);
  });

  it("autorise la fiche administrative à la secrétaire", async () => {
    const secretary = await loginAs(app, "sec.dupont", "SecretaireTest1!");
    const list = await secretary.agent.get("/api/v1/patients?q=Exemple");
    expect(list.status).toBe(200);
    expect(JSON.stringify(list.body)).not.toMatch(/allerg/i);
  });
});

describe("argent et caisse", () => {
  it("enregistre un paiement en millimes et calcule le solde", async () => {
    const doctor = await loginAs(app, "dr.martin", "DentisteTest1!");
    const patient = await doctor.agent
      .post("/api/v1/patients")
      .set("x-csrf-token", doctor.csrf)
      .send({ lastName: "Paiement", firstName: "Test", phones: ["21111111"], force: true });

    const procedures = await doctor.agent.get("/api/v1/procedures");
    const procedure = procedures.body.items[0];
    const treatment = await doctor.agent
      .post(`/api/v1/patients/${patient.body.id}/treatments`)
      .set("x-csrf-token", doctor.csrf)
      .send({ procedureId: procedure._id, status: "accepted" });

    const invoice = await doctor.agent
      .post("/api/v1/invoices")
      .set("x-csrf-token", doctor.csrf)
      .send({ patientId: patient.body.id, treatmentIds: [treatment.body._id] });
    expect(invoice.status).toBe(201);
    expect(Number.isInteger(invoice.body.total)).toBe(true);

    const payment = await doctor.agent
      .post("/api/v1/payments")
      .set("x-csrf-token", doctor.csrf)
      .send({
        patientId: patient.body.id,
        amount: 60000,
        method: "cash",
        invoiceIds: [invoice.body._id],
        idempotencyKey: "demo-pay-1",
      });
    expect(payment.status).toBe(201);
    expect(payment.body.balance.paid).toBe(60000);
    expect(payment.body.balance.balance).toBe(invoice.body.total - 60000);

    const replay = await doctor.agent
      .post("/api/v1/payments")
      .set("x-csrf-token", doctor.csrf)
      .send({
        patientId: patient.body.id,
        amount: 60000,
        method: "cash",
        idempotencyKey: "demo-pay-1",
      });
    expect(replay.body._id).toBe(payment.body.payment._id);

    const secretary = await loginAs(app, "sec.dupont", "SecretaireTest1!");
    const reverse = await secretary.agent
      .post(`/api/v1/payments/${payment.body.payment._id}/reverse`)
      .set("x-csrf-token", secretary.csrf)
      .send({ reason: "erreur de caisse" });
    expect(reverse.status).toBe(403);
  });
});

describe("agenda", () => {
  it("interdit le chevauchement hors urgence confirmée", async () => {
    const doctorUser = await User.findOne({ username: "dr.martin" });
    const doctor = await loginAs(app, "dr.martin", "DentisteTest1!");
    const patient = await doctor.agent
      .post("/api/v1/patients")
      .set("x-csrf-token", doctor.csrf)
      .send({ lastName: "Agenda", firstName: "Test", phones: ["22222222"], force: true });
    const start = new Date();
    start.setMinutes(0, 0, 0);
    const first = await doctor.agent
      .post("/api/v1/appointments")
      .set("x-csrf-token", doctor.csrf)
      .send({
        doctorId: String(doctorUser?._id),
        patientId: patient.body.id,
        start: start.toISOString(),
        duration: 30,
        type: "soin",
      });
    expect(first.status).toBe(201);

    const overlap = await doctor.agent
      .post("/api/v1/appointments")
      .set("x-csrf-token", doctor.csrf)
      .send({
        doctorId: String(doctorUser?._id),
        patientId: patient.body.id,
        start: start.toISOString(),
        duration: 30,
        type: "soin",
      });
    expect(overlap.status).toBe(409);
  });
});

async function requestLogin(username: string, password: string) {
  const { default: request } = await import("supertest");
  return request(app).post("/api/v1/auth/login").send({ username, password });
}
