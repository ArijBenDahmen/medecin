import { routeParam } from "../../shared/params.js";
import { Router } from "express";
import { z } from "zod";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import { MedicalRecord, Patient, Prescription, Setting } from "../../models/index.js";
import { writeAudit } from "../../shared/audit.js";
import { AppError } from "../../shared/errors.js";
import { permissions } from "../../shared/permissions.js";

const prescriptionSchema = z.object({
  consultationId: z.string().optional(),
  lines: z
    .array(
      z.object({
        drug: z.string().min(1),
        dose: z.string().optional(),
        form: z.string().optional(),
        posology: z.string().min(1, "Posologie manquante"),
        duration: z.string().optional(),
      }),
    )
    .min(1),
});

async function allergyWarning(patientId: string, drugs: string[]): Promise<string | undefined> {
  const record = await MedicalRecord.findOne({ patientId });
  const allergies = (record?.allergies ?? []).map((item) => (item.label ?? "").toLowerCase());
  const hit = drugs.find((drug) => allergies.some((allergy) => drug.toLowerCase().includes(allergy) || allergy.includes(drug.toLowerCase())));
  return hit ? `Allergie déclarée : ${hit}` : undefined;
}

export const prescriptionsRouter = Router();

prescriptionsRouter.get(
  "/patients/:id/prescriptions",
  authorize(permissions.prescriptionRead),
  async (req, res, next) => {
    try {
      const items = await Prescription.find({ patientId: routeParam(req.params.id) }).sort({ date: -1 });
      res.json({ items });
    } catch (error) {
      next(error);
    }
  },
);

prescriptionsRouter.post(
  "/patients/:id/prescriptions",
  authorize(permissions.prescriptionWrite),
  validate(prescriptionSchema),
  async (req, res, next) => {
    try {
      const patient = await Patient.findById(routeParam(req.params.id));
      if (!patient) throw new AppError(404, "NOT_FOUND", "Patient introuvable.");
      if (!patient.birthDate) {
        throw new AppError(422, "BIRTHDATE_REQUIRED", "La date de naissance est exigée avant la première ordonnance.");
      }
      const warning = await allergyWarning(
        routeParam(req.params.id),
        req.body.lines.map((line: { drug: string }) => line.drug),
      );
      const prescription = await Prescription.create({
        patientId: routeParam(req.params.id),
        doctorId: req.auth!.user.id,
        consultationId: req.body.consultationId,
        date: new Date(),
        lines: req.body.lines,
        status: "draft",
        allergyWarning: warning,
        createdBy: req.auth!.user.id,
      });
      res.status(201).json(prescription);
    } catch (error) {
      next(error);
    }
  },
);

prescriptionsRouter.post(
  "/prescriptions/:id/print",
  authorize(permissions.prescriptionWrite),
  async (req, res, next) => {
    try {
      const prescription = await Prescription.findById(routeParam(req.params.id));
      if (!prescription) throw new AppError(404, "NOT_FOUND", "Ordonnance introuvable.");
      if (prescription.status === "cancelled") {
        throw new AppError(422, "CANCELLED", "Ordonnance annulée.");
      }
      prescription.status = "printed";
      await prescription.save();
      await writeAudit({ req, action: "print", resource: "prescription", resourceId: String(prescription._id) });
      res.json(prescription);
    } catch (error) {
      next(error);
    }
  },
);

prescriptionsRouter.get("/prescriptions/:id/pdf", async (req, res, next) => {
  try {
    if (!req.auth) throw new AppError(401, "UNAUTHENTICATED", "Connexion requise.");
    const canRead = req.auth.user.permissions.includes(permissions.prescriptionRead);
    const setting = await Setting.findOne({ key: "clinic" });
    const reprint = Boolean((setting?.value as { secretaryCanReprintPrescriptions?: boolean } | undefined)?.secretaryCanReprintPrescriptions);
    const canReprint = req.auth.user.role === "secretaire" && reprint;
    if (!canRead && !canReprint) throw new AppError(403, "FORBIDDEN", "Accès refusé.");

    const prescription = await Prescription.findById(routeParam(req.params.id));
    if (!prescription) throw new AppError(404, "NOT_FOUND", "Ordonnance introuvable.");
    if (req.auth.user.role === "secretaire" && prescription.status !== "printed") {
      throw new AppError(403, "FORBIDDEN", "Seule une ordonnance validée peut être réimprimée.");
    }
    const patient = await Patient.findById(prescription.patientId);
    const clinic = (setting?.value as { name?: string; address?: string } | undefined) ?? {};
    const lines = prescription.lines
      .map(
        (line) =>
          `<li><strong>${line.drug}</strong> ${line.dose ?? ""} ${line.form ?? ""}<br/>${line.posology} ${line.duration ?? ""}</li>`,
      )
      .join("");
    const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Ordonnance</title>
      <style>body{font-family:Segoe UI,sans-serif;padding:24px} h1{font-size:20px}</style></head>
      <body>
        <h1>${clinic.name ?? "Cabinet dentaire"}</h1>
        <p>${clinic.address ?? ""}</p>
        <p>Patient : ${patient?.lastName ?? ""} ${patient?.firstName ?? ""}</p>
        <p>Date : ${prescription.date.toLocaleDateString("fr-TN")}</p>
        ${prescription.allergyWarning ? `<p><strong>${prescription.allergyWarning}</strong></p>` : ""}
        <ol>${lines}</ol>
        <script>window.print()</script>
      </body></html>`;
    if (prescription.status === "draft") {
      prescription.status = "printed";
      await prescription.save();
    }
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(html);
  } catch (error) {
    next(error);
  }
});

prescriptionsRouter.post(
  "/prescriptions/:id/duplicate",
  authorize(permissions.prescriptionWrite),
  async (req, res, next) => {
    try {
      const source = await Prescription.findById(routeParam(req.params.id));
      if (!source) throw new AppError(404, "NOT_FOUND", "Ordonnance introuvable.");
      const copy = await Prescription.create({
        patientId: source.patientId,
        doctorId: req.auth!.user.id,
        date: new Date(),
        lines: source.lines,
        status: "draft",
        allergyWarning: source.allergyWarning,
        createdBy: req.auth!.user.id,
      });
      res.status(201).json(copy);
    } catch (error) {
      next(error);
    }
  },
);

prescriptionsRouter.post(
  "/prescriptions/:id/cancel",
  authorize(permissions.prescriptionWrite),
  async (req, res, next) => {
    try {
      const prescription = await Prescription.findById(routeParam(req.params.id));
      if (!prescription) throw new AppError(404, "NOT_FOUND", "Ordonnance introuvable.");
      prescription.status = "cancelled";
      await prescription.save();
      res.json(prescription);
    } catch (error) {
      next(error);
    }
  },
);
