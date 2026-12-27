import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().min(1, "Identifiant requis"),
  password: z.string().min(1, "Mot de passe requis"),
});

export const unlockSchema = z.object({
  password: z.string().optional(),
  pin: z.string().regex(/^\d{4,6}$/, "PIN de 4 à 6 chiffres").optional(),
}).refine((value) => Boolean(value.password || value.pin), {
  message: "Mot de passe ou PIN requis",
});

export const pinSchema = z.object({
  pin: z.string().regex(/^\d{4,6}$/, "PIN de 4 à 6 chiffres"),
});
