import { env } from "./config/env.js";
import { Procedure, Setting, User } from "./models/index.js";
import { hashSecret } from "./shared/crypto.js";

export async function seedIfNeeded(): Promise<void> {
  const count = await User.countDocuments();
  if (count === 0) {
    await User.create([
      {
        username: "dr.martin",
        fullName: "Dr Martin Exemple",
        role: "medecin",
        passwordHash: await hashSecret(env.SEED_MEDECIN_PASSWORD),
        active: true,
      },
      {
        username: "sec.dupont",
        fullName: "Secrétaire Dupont Exemple",
        role: "secretaire",
        passwordHash: await hashSecret(env.SEED_SECRETAIRE_PASSWORD),
        active: true,
      },
    ]);
  }

  const procedures = await Procedure.countDocuments();
  if (procedures === 0) {
    await Procedure.create([
      { code: "DET", label: "Détartrage", defaultPrice: 80000, duration: 30, active: true },
      { code: "OBT", label: "Obturation", defaultPrice: 120000, duration: 45, active: true },
      { code: "EXT", label: "Extraction", defaultPrice: 150000, duration: 40, active: true },
      { code: "END", label: "Traitement canalaire", defaultPrice: 250000, duration: 60, active: true },
      { code: "CON", label: "Consultation", defaultPrice: 40000, duration: 20, active: true },
    ]);
  }

  const clinic = await Setting.findOne({ key: "clinic" });
  if (!clinic) {
    await Setting.create({
      key: "clinic",
      value: {
        name: "Cabinet dentaire Exemple",
        address: "Tunis",
        phone: "+216 00 000 000",
        stampMillimes: 0,
        secretaryCanReprintPrescriptions: false,
        lockMinutes: 10,
      },
    });
  }
}
