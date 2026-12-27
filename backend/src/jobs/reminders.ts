import { Appointment, Patient } from "../models/index.js";

export async function runRemindersJob(): Promise<{ patientName: string; start: Date; message: string }[]> {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const tomorrowStart = new Date(start.getTime() + 86400000);
  const tomorrowEnd = new Date(start.getTime() + 2 * 86400000);
  const appointments = await Appointment.find({
    start: { $gte: tomorrowStart, $lt: tomorrowEnd },
    status: { $in: ["prevu", "confirme"] },
  });
  const patients = await Patient.find({ _id: { $in: appointments.map((item) => item.patientId) } });
  const names = new Map(patients.map((patient) => [String(patient._id), `${patient.lastName} ${patient.firstName}`]));
  return appointments.map((item) => {
    const patientName = item.patientId ? names.get(String(item.patientId)) ?? "" : "";
    const time = item.start.toLocaleTimeString("fr-TN", { hour: "2-digit", minute: "2-digit" });
    return {
      patientName,
      start: item.start,
      message: `Bonjour ${patientName}, rappel de votre rendez-vous demain à ${time} au cabinet.`,
    };
  });
}
