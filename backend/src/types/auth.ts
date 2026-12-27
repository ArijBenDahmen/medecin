import type { Permission } from "../shared/permissions.js";

export type Role = "medecin" | "secretaire";

export type AuthUser = {
  id: string;
  username: string;
  fullName: string;
  role: Role;
  permissions: Permission[];
};

export type AuthSession = {
  id: string;
  locked: boolean;
  csrfToken: string;
};
