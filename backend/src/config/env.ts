import { config as loadEnv } from "dotenv";
import { z } from "zod";

loadEnv();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGO_URI: z.string().min(1, "MONGO_URI est obligatoire"),
  CLIENT_ORIGIN: z.string().min(1).default("http://localhost:5173"),
  SESSION_HOURS: z.coerce.number().positive().default(12),
  LOCK_MINUTES: z.coerce.number().int().min(1).max(30).default(10),
  LOGIN_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  LOGIN_LOCK_MINUTES: z.coerce.number().int().positive().default(15),
  STORAGE_DIR: z.string().default("storage"),
  BACKUP_DIR: z.string().default("backups"),
  SEED_MEDECIN_PASSWORD: z.string().min(12).default("DentisteTest1!"),
  SEED_SECRETAIRE_PASSWORD: z.string().min(12).default("SecretaireTest1!"),
});

export type Env = z.infer<typeof envSchema>;

export function loadConfig(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join(" ; ");
    throw new Error(`Configuration invalide : ${details}`);
  }
  return parsed.data;
}

export const env = loadConfig();
