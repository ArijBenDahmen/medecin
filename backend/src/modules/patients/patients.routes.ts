import { routeParam } from "../../shared/params.js";
import { Router } from "express";
import multer from "multer";
import ExcelJS from "exceljs";
import { z } from "zod";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import { Appointment, Consultation, Patient, Payment } from "../../models/index.js";
import { writeAudit } from "../../shared/audit.js";
import { nextSequence } from "../../shared/counters.js";
import { normalizeSearch } from "../../shared/crypto.js";
import { AppError } from "../../shared/errors.js";
import { computePatientBalance } from "../../shared/patientBalance.js";
import { permissions } from "../../shared/permissions.js";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5_000_000 } });

const patientSchema = z.object({
  lastName: z.string().min(1, "Nom requis"),
  firstName: z.string().min(1, "Prénom requis"),
  lastNameAr: z.string().optional(),
  firstNameAr: z.string().optional(),
  birthDate: z.string().optional(),
  sex: z.enum(["F", "M", "autre"]).optional(),
  phones: z.array(z.string().min(8, "Téléphone invalide")).min(1, "Téléphone requis"),
  address: z.string().optional(),
  cin: z.string().optional(),
  guardian: z
    .object({
      fullName: z.string().optional(),
      phone: z.string().optional(),
      relation: z.string().optional(),
    })
    .optional(),
  coverage: z.object({ type: z.string().optional(), number: z.string().optional() }).optional(),
  force: z.boolean().optional(),
  version: z.number().int().optional(),
});

function ageFrom(birthDate?: Date | null): number | null {
  if (!birthDate) return null;
  const now = new Date();
  let age = now.getFullYear() - birthDate.getFullYear();
  const m = now.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birthDate.getDate())) age -= 1;
  return age;
}

function isMinor(birthDate?: Date | null): boolean {
  const age = ageFrom(birthDate);
  return age !== null && age < 18;
}

async function findDuplicates(lastName: string, firstName: string, phones: string[]) {
  const searchName = normalizeSearch(`${lastName} ${firstName}`);
  return Patient.find({
    archivedAt: null,
    $or: [{ searchName }, { phones: { $in: phones } }],
  }).limit(5);
}

async function toAdminPatient(patient: InstanceType<typeof Patient>) {
  const [balance, lastVisit, nextAppointment] = await Promise.all([
    computePatientBalance(String(patient._id)),
    Consultation.findOne({ patientId: patient._id, status: "validated" }).sort({ date: -1 }),
    Appointment.findOne({
      patientId: patient._id,
      start: { $gte: new Date() },
      status: { $nin: ["annule", "absent"] },
    }).sort({ start: 1 }),
  ]);

  return {
    id: patient._id,
    fileNumber: patient.fileNumber,
    lastName: patient.lastName,
    firstName: patient.firstName,
    lastNameAr: patient.lastNameAr,
    firstNameAr: patient.firstNameAr,
    birthDate: patient.birthDate,
    age: ageFrom(patient.birthDate),
    sex: patient.sex,
    phones: patient.phones,
    address: patient.address,
    cin: patient.cin,
    guardian: patient.guardian,
    coverage: patient.coverage,
    archivedAt: patient.archivedAt,
    balance: balance.balance,
    lastVisitAt: lastVisit?.date ?? null,
    nextAppointmentAt: nextAppointment?.start ?? null,
    version: patient.version,
  };
}

export const patientsRouter = Router();

patientsRouter.get("/", authorize(permissions.patientAdminRead), async (req, res, next) => {
  try {
    const q = String(req.query.q ?? "").trim();
    const archived = String(req.query.archived ?? "false") === "true";
    const filter: Record<string, unknown> = archived ? { archivedAt: { $ne: null } } : { archivedAt: null };
    if (q) {
      const search = normalizeSearch(q);
      filter.$or = [
        { searchName: { $regex: search, $options: "i" } },
        { phones: { $regex: q.replace(/\s/g, ""), $options: "i" } },
        { fileNumber: Number.isInteger(Number(q)) ? Number(q) : -1 },
      ];
    }
    const items = await Patient.find(filter).sort({ lastName: 1, firstName: 1 }).limit(200);
    let serialized = await Promise.all(items.map((item) => toAdminPatient(item)));
    if (String(req.query.withBalance ?? "") === "true") {
      serialized = serialized.filter((item) => item.balance > 0);
    }
    const noVisitMonths = Number(req.query.noVisitMonths ?? 0);
    if (noVisitMonths === 6 || noVisitMonths === 12) {
      const cutoff = new Date();
      cutoff.setMonth(cutoff.getMonth() - noVisitMonths);
      serialized = serialized.filter((item) => !item.lastVisitAt || new Date(item.lastVisitAt) < cutoff);
    }
    res.json({ items: serialized });
  } catch (error) {
    next(error);
  }
});

patientsRouter.post("/", authorize(permissions.patientAdminWrite), validate(patientSchema), async (req, res, next) => {
  try {
    const birthDate = req.body.birthDate ? new Date(req.body.birthDate) : undefined;
    if (isMinor(birthDate) && !req.body.guardian?.fullName) {
      throw new AppError(422, "GUARDIAN_REQUIRED", "Un mineur doit avoir un responsable légal.");
    }
    const duplicates = await findDuplicates(req.body.lastName, req.body.firstName, req.body.phones);
    if (duplicates.length > 0 && !req.body.force) {
      throw new AppError(409, "DUPLICATE_PATIENT", "Un patient semblable existe.", {
        duplicates: duplicates.map((item) => String(item.fileNumber)).join(","),
      });
    }
    const patient = await Patient.create({
      ...req.body,
      birthDate,
      fileNumber: await nextSequence("patient"),
      searchName: normalizeSearch(`${req.body.lastName} ${req.body.firstName}`),
      createdBy: req.auth?.user.id,
      referringDoctorId: req.auth?.user.role === "medecin" ? req.auth.user.id : undefined,
    });
    await writeAudit({
      req,
      action: "create",
      resource: "patient",
      resourceId: String(patient._id),
      patientId: String(patient._id),
    });
    res.status(201).json(await toAdminPatient(patient));
  } catch (error) {
    next(error);
  }
});

patientsRouter.post(
  "/import",
  authorize(permissions.patientImport),
  upload.single("file"),
  async (req, res, next) => {
    try {
      if (!req.file) throw new AppError(400, "FILE_REQUIRED", "Fichier Excel requis.");
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(req.file.buffer as never);
      const sheet = workbook.worksheets[0];
      if (!sheet) throw new AppError(400, "EMPTY_FILE", "Fichier vide.");

      const created: number[] = [];
      const errors: { row: number; message: string }[] = [];

      for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
        const row = sheet.getRow(rowNumber);
        const lastName = String(row.getCell(1).value ?? "").trim();
        const firstName = String(row.getCell(2).value ?? "").trim();
        const phone = String(row.getCell(3).value ?? "").trim();
        const birth = row.getCell(4).value;
        if (!lastName && !firstName && !phone) continue;
        if (!lastName || !firstName || phone.length < 8) {
          errors.push({ row: rowNumber, message: "Nom, prénom et téléphone requis." });
          continue;
        }
        const duplicates = await findDuplicates(lastName, firstName, [phone]);
        if (duplicates.length > 0) {
          errors.push({ row: rowNumber, message: "Doublon détecté." });
          continue;
        }
        const patient = await Patient.create({
          lastName,
          firstName,
          phones: [phone],
          birthDate: birth ? new Date(String(birth)) : undefined,
          fileNumber: await nextSequence("patient"),
          searchName: normalizeSearch(`${lastName} ${firstName}`),
          createdBy: req.auth?.user.id,
        });
        created.push(patient.fileNumber);
      }

      await writeAudit({ req, action: "import", resource: "patient", fields: ["excel"] });
      res.json({ created, errors });
    } catch (error) {
      next(error);
    }
  },
);

patientsRouter.get("/:id", authorize(permissions.patientAdminRead), async (req, res, next) => {
  try {
    const patient = await Patient.findById(routeParam(req.params.id));
    if (!patient) throw new AppError(404, "NOT_FOUND", "Patient introuvable.");
    await writeAudit({
      req,
      action: "read",
      resource: "patient",
      resourceId: String(patient._id),
      patientId: String(patient._id),
    });
    res.json(await toAdminPatient(patient));
  } catch (error) {
    next(error);
  }
});

patientsRouter.patch("/:id", authorize(permissions.patientAdminWrite), validate(patientSchema.partial()), async (req, res, next) => {
  try {
    const patient = await Patient.findById(routeParam(req.params.id));
    if (!patient) throw new AppError(404, "NOT_FOUND", "Patient introuvable.");
    if (typeof req.body.version === "number" && req.body.version !== patient.version) {
      throw new AppError(409, "VERSION_CONFLICT", "Cette fiche a été modifiée par un autre poste. Recharger ?");
    }
    const { version: _version, force: _force, ...updates } = req.body;
    Object.assign(patient, updates);
    if (req.body.birthDate) patient.birthDate = new Date(req.body.birthDate);
    if (req.body.lastName || req.body.firstName) {
      patient.searchName = normalizeSearch(`${patient.lastName} ${patient.firstName}`);
    }
    if (isMinor(patient.birthDate) && !patient.guardian?.fullName) {
      throw new AppError(422, "GUARDIAN_REQUIRED", "Un mineur doit avoir un responsable légal.");
    }
    patient.version += 1;
    await patient.save();
    await writeAudit({
      req,
      action: "update",
      resource: "patient",
      resourceId: String(patient._id),
      patientId: String(patient._id),
      fields: Object.keys(req.body),
    });
    res.json(await toAdminPatient(patient));
  } catch (error) {
    next(error);
  }
});

patientsRouter.post("/:id/archive", authorize(permissions.patientArchive), async (req, res, next) => {
  try {
    const patient = await Patient.findById(routeParam(req.params.id));
    if (!patient) throw new AppError(404, "NOT_FOUND", "Patient introuvable.");
    const history = await Promise.all([
      Consultation.exists({ patientId: patient._id }),
      Payment.exists({ patientId: patient._id }),
      Appointment.exists({ patientId: patient._id }),
    ]);
    patient.archivedAt = new Date();
    await patient.save();
    await writeAudit({
      req,
      action: "archive",
      resource: "patient",
      resourceId: String(patient._id),
      patientId: String(patient._id),
      fields: history.some(Boolean) ? ["history"] : [],
    });
    res.json(await toAdminPatient(patient));
  } catch (error) {
    next(error);
  }
});
