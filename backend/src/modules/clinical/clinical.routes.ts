import { routeParam } from "../../shared/params.js";
import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import {
  Consultation,
  DentalTreatment,
  MedicalRecord,
  Patient,
  Procedure,
  ToothEvent,
} from "../../models/index.js";
import { writeAudit } from "../../shared/audit.js";
import { AppError } from "../../shared/errors.js";
import { permissions } from "../../shared/permissions.js";

const recordSchema = z.object({
  allergies: z.array(z.object({ label: z.string().min(1) })).optional(),
  conditions: z.array(z.object({ label: z.string().min(1) })).optional(),
  medications: z.array(z.object({ label: z.string().min(1) })).optional(),
  pregnancy: z.boolean().optional(),
  tobacco: z.boolean().optional(),
  notes: z.string().optional(),
});

const consultationSchema = z.object({
  appointmentId: z.string().optional(),
  reason: z.string().optional(),
  observations: z.string().optional(),
  diagnosis: z.string().optional(),
  followUp: z.string().optional(),
  acts: z
    .array(
      z.object({
        procedureId: z.string(),
        tooth: z.number().int().optional(),
        surfaces: z.array(z.string()).optional(),
        price: z.number().int().optional(),
      }),
    )
    .optional(),
});

const addendumSchema = z.object({ text: z.string().min(1) });

const treatmentSchema = z.object({
  procedureId: z.string(),
  teeth: z.array(z.number().int()).optional(),
  surfaces: z.array(z.string()).optional(),
  status: z.enum(["proposed", "accepted", "in_progress", "done", "abandoned"]).optional(),
  price: z.number().int().optional(),
});

const toothSchema = z.object({
  tooth: z.number().int(),
  surfaces: z.array(z.string()).optional(),
  condition: z.string().min(1),
  phase: z.enum(["initial", "planned", "done"]),
});

function stampItems(
  items: { label: string }[] | undefined,
  authorId: string,
) {
  return (items ?? []).map((item) => ({
    label: item.label,
    notedAt: new Date(),
    authorId,
  }));
}

export const clinicalRouter = Router();

clinicalRouter.get(
  "/patients/:id/medical-record",
  authorize(permissions.patientMedicalRead),
  async (req, res, next) => {
    try {
      const patient = await Patient.findById(routeParam(req.params.id));
      if (!patient) throw new AppError(404, "NOT_FOUND", "Patient introuvable.");
      let record = await MedicalRecord.findOne({ patientId: patient._id });
      if (!record) {
        record = await MedicalRecord.create({ patientId: patient._id, createdBy: req.auth?.user.id });
      }
      await writeAudit({
        req,
        action: "read",
        resource: "medical-record",
        resourceId: String(record._id),
        patientId: String(patient._id),
      });
      const alerts = [
        ...(record.allergies ?? []).map((item) => item.label),
        ...(record.conditions ?? []).map((item) => item.label),
        record.pregnancy ? "Grossesse" : null,
      ].filter(Boolean);
      res.json({ ...record.toObject(), alerts });
    } catch (error) {
      next(error);
    }
  },
);

clinicalRouter.patch(
  "/patients/:id/medical-record",
  authorize(permissions.patientMedicalWrite),
  validate(recordSchema),
  async (req, res, next) => {
    try {
      const authorId = req.auth!.user.id;
      const current = await MedicalRecord.findOne({ patientId: routeParam(req.params.id) });
      const record = await MedicalRecord.findOneAndUpdate(
        { patientId: routeParam(req.params.id) },
        {
          $set: {
            allergies: req.body.allergies ? stampItems(req.body.allergies, authorId) : current?.allergies ?? [],
            conditions: req.body.conditions ? stampItems(req.body.conditions, authorId) : current?.conditions ?? [],
            medications: req.body.medications ? stampItems(req.body.medications, authorId) : current?.medications ?? [],
            pregnancy: req.body.pregnancy ?? current?.pregnancy ?? false,
            tobacco: req.body.tobacco ?? current?.tobacco ?? false,
            notes: req.body.notes ?? current?.notes ?? "",
            reviewedAt: new Date(),
          },
        },
        { new: true, upsert: true },
      );
      await writeAudit({
        req,
        action: "update",
        resource: "medical-record",
        resourceId: String(record._id),
        patientId: routeParam(req.params.id),
        fields: Object.keys(req.body),
      });
      res.json(record);
    } catch (error) {
      next(error);
    }
  },
);

clinicalRouter.get(
  "/patients/:id/consultations",
  authorize(permissions.consultationRead),
  async (req, res, next) => {
    try {
      const filter: Record<string, unknown> = { patientId: routeParam(req.params.id) };
      if (req.query.from || req.query.to) {
        filter.date = {
          ...(req.query.from ? { $gte: new Date(String(req.query.from)) } : {}),
          ...(req.query.to ? { $lte: new Date(String(req.query.to)) } : {}),
        };
      }
      if (req.query.tooth) filter["acts.tooth"] = Number(req.query.tooth);
      const items = await Consultation.find(filter).sort({ date: -1 });
      res.json({ items });
    } catch (error) {
      next(error);
    }
  },
);

clinicalRouter.post(
  "/patients/:id/consultations",
  authorize(permissions.consultationWrite),
  validate(consultationSchema),
  async (req, res, next) => {
    try {
      const consultation = await Consultation.create({
        patientId: routeParam(req.params.id),
        doctorId: req.auth!.user.id,
        appointmentId: req.body.appointmentId,
        date: new Date(),
        reason: req.body.reason ?? "",
        observations: req.body.observations ?? "",
        diagnosis: req.body.diagnosis ?? "",
        followUp: req.body.followUp ?? "",
        acts: req.body.acts ?? [],
        status: "draft",
        createdBy: req.auth!.user.id,
      });
      res.status(201).json(consultation);
    } catch (error) {
      next(error);
    }
  },
);

clinicalRouter.get("/consultations/:id", authorize(permissions.consultationRead), async (req, res, next) => {
  try {
    const consultation = await Consultation.findById(routeParam(req.params.id));
    if (!consultation) throw new AppError(404, "NOT_FOUND", "Consultation introuvable.");
    res.json(consultation);
  } catch (error) {
    next(error);
  }
});

clinicalRouter.patch(
  "/consultations/:id",
  authorize(permissions.consultationWrite),
  validate(consultationSchema),
  async (req, res, next) => {
    try {
      const consultation = await Consultation.findById(routeParam(req.params.id));
      if (!consultation) throw new AppError(404, "NOT_FOUND", "Consultation introuvable.");
      if (consultation.status === "validated") {
        throw new AppError(422, "CONSULTATION_LOCKED", "Consultation validée : ajoutez un addendum");
      }
      Object.assign(consultation, req.body);
      consultation.version += 1;
      await consultation.save();
      res.json(consultation);
    } catch (error) {
      next(error);
    }
  },
);

clinicalRouter.post(
  "/consultations/:id/validate",
  authorize(permissions.consultationWrite),
  async (req, res, next) => {
    const session = await mongoose.startSession();
    try {
      const consultation = await Consultation.findById(routeParam(req.params.id));
      if (!consultation) throw new AppError(404, "NOT_FOUND", "Consultation introuvable.");
      if (consultation.status === "validated") {
        throw new AppError(422, "ALREADY_VALIDATED", "Consultation déjà validée.");
      }

      await session.withTransaction(async () => {
        consultation.status = "validated";
        await consultation.save({ session });

        for (const act of consultation.acts) {
          const procedure = act.procedureId ? await Procedure.findById(act.procedureId) : null;
          const price = act.price ?? procedure?.defaultPrice ?? 0;
          const treatment = new DentalTreatment({
            patientId: consultation.patientId,
            procedureId: act.procedureId ?? undefined,
            consultationId: consultation._id,
            label: act.label || procedure?.label || "Acte",
            teeth: act.tooth ? [act.tooth] : [],
            surfaces: act.surfaces ?? [],
            status: "done",
            price,
            billed: false,
            createdBy: req.auth?.user.id,
          });
          await treatment.save({ session });
          if (act.tooth) {
            await ToothEvent.create(
              [
                {
                  patientId: consultation.patientId,
                  consultationId: consultation._id,
                  treatmentId: treatment._id,
                  tooth: act.tooth,
                  surfaces: act.surfaces ?? [],
                  condition: procedure?.label ?? "acte",
                  phase: "done",
                  date: new Date(),
                  createdBy: req.auth?.user.id,
                },
              ],
              { session },
            );
          }
        }
      });

      await writeAudit({
        req,
        action: "validate",
        resource: "consultation",
        resourceId: String(consultation._id),
        patientId: String(consultation.patientId),
      });
      res.json(consultation);
    } catch (error) {
      next(error);
    } finally {
      await session.endSession();
    }
  },
);

clinicalRouter.post(
  "/consultations/:id/addenda",
  authorize(permissions.consultationWrite),
  validate(addendumSchema),
  async (req, res, next) => {
    try {
      const consultation = await Consultation.findById(routeParam(req.params.id));
      if (!consultation) throw new AppError(404, "NOT_FOUND", "Consultation introuvable.");
      if (consultation.status !== "validated") {
        throw new AppError(422, "NOT_VALIDATED", "L'addendum concerne une consultation validée.");
      }
      consultation.addenda.push({
        text: req.body.text,
        at: new Date(),
        authorId: req.auth!.user.id,
      });
      await consultation.save();
      res.json(consultation);
    } catch (error) {
      next(error);
    }
  },
);

clinicalRouter.get("/patients/:id/treatments", authorize(permissions.treatmentRead), async (req, res, next) => {
  try {
    const items = await DentalTreatment.find({ patientId: routeParam(req.params.id) }).sort({ createdAt: -1 });
    res.json({ items });
  } catch (error) {
    next(error);
  }
});

clinicalRouter.post(
  "/patients/:id/treatments",
  authorize(permissions.treatmentWrite),
  validate(treatmentSchema),
  async (req, res, next) => {
    try {
      const procedure = await Procedure.findById(req.body.procedureId);
      if (!procedure) throw new AppError(404, "NOT_FOUND", "Acte introuvable.");
      const treatment = await DentalTreatment.create({
        patientId: routeParam(req.params.id),
        procedureId: procedure._id,
        label: procedure.label,
        teeth: req.body.teeth ?? [],
        surfaces: req.body.surfaces ?? [],
        status: req.body.status ?? "proposed",
        price: req.body.price ?? procedure.defaultPrice,
        createdBy: req.auth?.user.id,
      });
      res.status(201).json(treatment);
    } catch (error) {
      next(error);
    }
  },
);

clinicalRouter.patch("/treatments/:id", authorize(permissions.treatmentWrite), validate(treatmentSchema.partial()), async (req, res, next) => {
  try {
    const treatment = await DentalTreatment.findById(routeParam(req.params.id));
    if (!treatment) throw new AppError(404, "NOT_FOUND", "Traitement introuvable.");
    if (req.body.status) treatment.status = req.body.status;
    if (req.body.teeth) treatment.teeth = req.body.teeth;
    if (req.body.surfaces) treatment.surfaces = req.body.surfaces;
    if (typeof req.body.price === "number" && treatment.status === "proposed") {
      treatment.price = req.body.price;
    }
    if (req.body.status === "accepted" && treatment.status !== "accepted") {
      treatment.status = "accepted";
    }
    await treatment.save();
    res.json(treatment);
  } catch (error) {
    next(error);
  }
});

clinicalRouter.get("/patients/:id/tooth-events", authorize(permissions.odontogramRead), async (req, res, next) => {
  try {
    const items = await ToothEvent.find({ patientId: routeParam(req.params.id), cancelledAt: null }).sort({ date: 1 });
    res.json({ items });
  } catch (error) {
    next(error);
  }
});

clinicalRouter.post(
  "/patients/:id/tooth-events",
  authorize(permissions.odontogramWrite),
  validate(toothSchema),
  async (req, res, next) => {
    try {
      const event = await ToothEvent.create({
        patientId: routeParam(req.params.id),
        tooth: req.body.tooth,
        surfaces: req.body.surfaces ?? [],
        condition: req.body.condition,
        phase: req.body.phase,
        date: new Date(),
        createdBy: req.auth?.user.id,
      });
      res.status(201).json(event);
    } catch (error) {
      next(error);
    }
  },
);

clinicalRouter.post("/tooth-events/:id/cancel", authorize(permissions.odontogramWrite), async (req, res, next) => {
  try {
    const event = await ToothEvent.findById(routeParam(req.params.id));
    if (!event) throw new AppError(404, "NOT_FOUND", "Événement introuvable.");
    event.cancelledAt = new Date();
    await event.save();
    res.json(event);
  } catch (error) {
    next(error);
  }
});

clinicalRouter.get(
  "/patients/:id/medical-record/export",
  authorize(permissions.patientMedicalRead),
  async (req, res, next) => {
    try {
      const patient = await Patient.findById(routeParam(req.params.id));
      if (!patient) throw new AppError(404, "NOT_FOUND", "Patient introuvable.");
      const record = await MedicalRecord.findOne({ patientId: patient._id });
      const consultations = await Consultation.find({ patientId: patient._id, status: "validated" }).sort({ date: -1 });
      const allergies = (record?.allergies ?? []).map((item) => item.label).join(", ") || "aucune";
      const conditions = (record?.conditions ?? []).map((item) => item.label).join(", ") || "aucun";
      const rows = consultations
        .map(
          (item) =>
            `<li>${item.date.toLocaleDateString("fr-TN")} · ${item.reason} · ${item.diagnosis}</li>`,
        )
        .join("");
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.send(`<!doctype html><html lang="fr"><body>
        <h1>Dossier médical</h1>
        <p>${patient.lastName} ${patient.firstName} · dossier ${patient.fileNumber}</p>
        <p>Allergies : ${allergies}</p>
        <p>Antécédents : ${conditions}</p>
        <p>${record?.notes ?? ""}</p>
        <ol>${rows}</ol>
        <script>window.print()</script>
      </body></html>`);
    } catch (error) {
      next(error);
    }
  },
);
