import mongoose, { Schema, type InferSchemaType } from "mongoose";

const common = {
  createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  version: { type: Number, default: 1 },
};

const userSchema = new Schema(
  {
    username: { type: String, required: true, unique: true, trim: true },
    passwordHash: { type: String, required: true },
    pinHash: { type: String },
    fullName: { type: String, required: true },
    role: { type: String, enum: ["medecin", "secretaire"], required: true },
    active: { type: Boolean, required: true, default: true },
    lastLoginAt: { type: Date },
    failedLoginCount: { type: Number, default: 0 },
    lockedUntil: { type: Date },
    ...common,
  },
  { timestamps: true },
);

const sessionSchema = new Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    csrfToken: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    expiresAt: { type: Date, required: true },
    lastActivityAt: { type: Date, required: true },
    locked: { type: Boolean, default: false },
    ip: { type: String },
  },
  { timestamps: true },
);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const patientSchema = new Schema(
  {
    fileNumber: { type: Number, required: true, unique: true },
    lastName: { type: String, required: true, trim: true },
    firstName: { type: String, required: true, trim: true },
    lastNameAr: { type: String, trim: true },
    firstNameAr: { type: String, trim: true },
    searchName: { type: String, required: true },
    birthDate: { type: Date },
    sex: { type: String, enum: ["F", "M", "autre"] },
    phones: { type: [String], required: true },
    address: { type: String },
    cin: { type: String },
    guardian: {
      fullName: String,
      phone: String,
      relation: String,
    },
    coverage: {
      type: { type: String },
      number: String,
    },
    consents: {
      care: { type: Boolean, default: false },
      data: { type: Boolean, default: false },
    },
    referringDoctorId: { type: Schema.Types.ObjectId, ref: "User" },
    archivedAt: { type: Date, default: null },
    ...common,
  },
  { timestamps: true },
);
patientSchema.index({ searchName: 1 });
patientSchema.index({ phones: 1 });

const medicalRecordSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: "Patient", required: true, unique: true },
    allergies: [{ label: String, notedAt: Date, authorId: Schema.Types.ObjectId }],
    conditions: [{ label: String, notedAt: Date, authorId: Schema.Types.ObjectId }],
    medications: [{ label: String, notedAt: Date, authorId: Schema.Types.ObjectId }],
    pregnancy: { type: Boolean, default: false },
    tobacco: { type: Boolean, default: false },
    notes: { type: String, default: "" },
    reviewedAt: { type: Date },
    ...common,
  },
  { timestamps: true },
);

const consultationSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: "Patient", required: true },
    doctorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    appointmentId: { type: Schema.Types.ObjectId, ref: "Appointment" },
    date: { type: Date, required: true },
    reason: { type: String, default: "" },
    observations: { type: String, default: "" },
    diagnosis: { type: String, default: "" },
    followUp: { type: String, default: "" },
    status: { type: String, enum: ["draft", "validated"], required: true, default: "draft" },
    acts: [
      {
        procedureId: Schema.Types.ObjectId,
        label: String,
        tooth: Number,
        surfaces: [String],
        price: Number,
      },
    ],
    addenda: [{ text: String, at: Date, authorId: Schema.Types.ObjectId }],
    ...common,
  },
  { timestamps: true },
);
consultationSchema.index({ patientId: 1, date: -1 });
consultationSchema.index({ status: 1 });

const procedureSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    label: { type: String, required: true },
    defaultPrice: { type: Number, required: true },
    duration: { type: Number, default: 30 },
    cnamCode: { type: String },
    active: { type: Boolean, default: true },
    ...common,
  },
  { timestamps: true },
);

const treatmentSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: "Patient", required: true },
    procedureId: { type: Schema.Types.ObjectId, ref: "Procedure", required: true },
    consultationId: { type: Schema.Types.ObjectId, ref: "Consultation" },
    label: { type: String, required: true },
    teeth: { type: [Number], default: [] },
    surfaces: { type: [String], default: [] },
    status: {
      type: String,
      enum: ["proposed", "accepted", "in_progress", "done", "abandoned"],
      required: true,
      default: "proposed",
    },
    price: { type: Number, required: true },
    billed: { type: Boolean, default: false },
    sessions: [{ date: Date, note: String, done: Boolean }],
    ...common,
  },
  { timestamps: true },
);
treatmentSchema.index({ patientId: 1, status: 1 });

const toothEventSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: "Patient", required: true },
    consultationId: { type: Schema.Types.ObjectId, ref: "Consultation" },
    treatmentId: { type: Schema.Types.ObjectId, ref: "DentalTreatment" },
    tooth: { type: Number, required: true },
    surfaces: { type: [String], default: [] },
    condition: { type: String, required: true },
    phase: { type: String, enum: ["initial", "planned", "done"], required: true },
    date: { type: Date, required: true },
    cancelledAt: { type: Date },
    ...common,
  },
  { timestamps: true },
);
toothEventSchema.index({ patientId: 1, tooth: 1, date: 1 });

const appointmentSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: "Patient" },
    doctorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    chair: { type: String, default: "Fauteuil 1" },
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    type: { type: String, enum: ["controle", "soin", "urgence", "blocage"], required: true },
    status: {
      type: String,
      enum: ["prevu", "confirme", "arrive", "fauteuil", "termine", "absent", "annule"],
      required: true,
      default: "prevu",
    },
    cancelReason: { type: String },
    adminNote: { type: String },
    ...common,
  },
  { timestamps: true },
);
appointmentSchema.index({ doctorId: 1, start: 1 });
appointmentSchema.index({ patientId: 1 });

const prescriptionSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: "Patient", required: true },
    doctorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    consultationId: { type: Schema.Types.ObjectId, ref: "Consultation" },
    date: { type: Date, required: true },
    lines: [
      {
        drug: { type: String, required: true },
        dose: String,
        form: String,
        posology: { type: String, required: true },
        duration: String,
      },
    ],
    status: { type: String, enum: ["draft", "printed", "cancelled"], default: "draft" },
    allergyWarning: { type: String },
    ...common,
  },
  { timestamps: true },
);
prescriptionSchema.index({ patientId: 1, date: -1 });

const documentSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: "Patient" },
    consultationId: { type: Schema.Types.ObjectId, ref: "Consultation" },
    category: {
      type: String,
      enum: ["administratif", "clinique", "radio", "consentement", "ordonnance"],
      required: true,
    },
    originalName: { type: String, required: true },
    path: { type: String, required: true },
    mime: { type: String, required: true },
    size: { type: Number, required: true },
    sha256: { type: String, required: true },
    clinical: { type: Boolean, required: true },
    tooth: { type: Number },
    archivedAt: { type: Date },
    ...common,
  },
  { timestamps: true },
);
documentSchema.index({ patientId: 1, category: 1 });

const invoiceSchema = new Schema(
  {
    number: { type: String, required: true, unique: true },
    patientId: { type: Schema.Types.ObjectId, ref: "Patient", required: true },
    lines: [
      {
        treatmentId: Schema.Types.ObjectId,
        label: String,
        tooth: Number,
        amount: Number,
      },
    ],
    tax: { type: Number, default: 0 },
    stamp: { type: Number, default: 0 },
    total: { type: Number, required: true },
    status: { type: String, enum: ["issued", "cancelled", "credit"], default: "issued" },
    creditOf: { type: Schema.Types.ObjectId, ref: "Invoice" },
    ...common,
  },
  { timestamps: true },
);
invoiceSchema.index({ status: 1 });

const paymentSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, ref: "Patient", required: true },
    amount: { type: Number, required: true },
    method: { type: String, enum: ["cash", "cheque", "card", "transfer"], required: true },
    date: { type: Date, required: true },
    cheque: { number: String, bank: String, dueDate: Date },
    allocations: [{ invoiceId: Schema.Types.ObjectId, amount: Number }],
    reversalOf: { type: Schema.Types.ObjectId, ref: "Payment" },
    reversalReason: { type: String },
    receiptNumber: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, required: true, unique: true },
    cashierId: { type: Schema.Types.ObjectId, ref: "User" },
    ...common,
  },
  { timestamps: true },
);
paymentSchema.index({ date: 1 });
paymentSchema.index({ patientId: 1 });

const cashClosingSchema = new Schema(
  {
    day: { type: String, required: true, unique: true },
    cashTotal: { type: Number, required: true },
    chequeTotal: { type: Number, required: true },
    cardTotal: { type: Number, required: true },
    transferTotal: { type: Number, required: true },
    expectedTotal: { type: Number, required: true },
    countedTotal: { type: Number, required: true },
    difference: { type: Number, required: true },
    note: { type: String },
    closedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    ...common,
  },
  { timestamps: true },
);

const auditLogSchema = new Schema(
  {
    at: { type: Date, required: true, default: Date.now },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    action: { type: String, required: true },
    resource: { type: String, required: true },
    resourceId: { type: String },
    patientId: { type: Schema.Types.ObjectId, ref: "Patient" },
    ip: { type: String },
    fields: { type: [String], default: [] },
  },
  { timestamps: false },
);
auditLogSchema.index({ patientId: 1, at: -1 });
auditLogSchema.index({ userId: 1, at: -1 });

const settingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: Schema.Types.Mixed, required: true },
    version: { type: Number, default: 1 },
  },
  { timestamps: true },
);

const counterSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    seq: { type: Number, required: true, default: 0 },
  },
  { timestamps: true },
);

const backupSchema = new Schema(
  {
    startedAt: { type: Date, required: true },
    finishedAt: { type: Date },
    size: { type: Number },
    sha256: { type: String },
    destination: { type: String, required: true },
    result: { type: String, enum: ["running", "success", "failed"], required: true },
    error: { type: String },
    ...common,
  },
  { timestamps: true },
);

export const User = mongoose.model("User", userSchema);
export const Session = mongoose.model("Session", sessionSchema);
export const Patient = mongoose.model("Patient", patientSchema);
export const MedicalRecord = mongoose.model("MedicalRecord", medicalRecordSchema);
export const Consultation = mongoose.model("Consultation", consultationSchema);
export const Procedure = mongoose.model("Procedure", procedureSchema);
export const DentalTreatment = mongoose.model("DentalTreatment", treatmentSchema);
export const ToothEvent = mongoose.model("ToothEvent", toothEventSchema);
export const Appointment = mongoose.model("Appointment", appointmentSchema);
export const Prescription = mongoose.model("Prescription", prescriptionSchema);
export const StoredDocument = mongoose.model("StoredDocument", documentSchema);
export const Invoice = mongoose.model("Invoice", invoiceSchema);
export const Payment = mongoose.model("Payment", paymentSchema);
export const CashClosing = mongoose.model("CashClosing", cashClosingSchema);
export const AuditLog = mongoose.model("AuditLog", auditLogSchema);
export const Setting = mongoose.model("Setting", settingSchema);
export const Counter = mongoose.model("Counter", counterSchema);
export const Backup = mongoose.model("Backup", backupSchema);

export type UserDoc = InferSchemaType<typeof userSchema> & { _id: mongoose.Types.ObjectId };
