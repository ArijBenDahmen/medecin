/** Modules hors MVP, architecture réservée : expenses, inventory, voice. */
export const futureModules = ["expenses", "inventory", "voice"] as const;
export const mvpModules = [
  "auth",
  "users",
  "patients",
  "medical-records",
  "consultations",
  "treatments",
  "odontogram",
  "appointments",
  "prescriptions",
  "documents",
  "billing",
  "statistics",
  "settings",
  "backup",
  "audit",
] as const;
