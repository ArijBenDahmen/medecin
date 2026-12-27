import type { Request, Response } from "express";
import { env } from "../../config/env.js";
import { Session, User } from "../../models/index.js";
import { hashSecret, randomToken, sha256, verifySecret } from "../../shared/crypto.js";
import { AppError } from "../../shared/errors.js";
import { writeAudit } from "../../shared/audit.js";
import { SESSION_COOKIE } from "../../middlewares/session.js";
import { rolePermissions } from "../../shared/permissions.js";

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: env.NODE_ENV === "production",
    path: "/",
    maxAge: env.SESSION_HOURS * 60 * 60 * 1000,
  };
}

export async function login(
  req: Request,
  res: Response,
  username: string,
  password: string,
) {
  const user = await User.findOne({ username: username.trim() });
  const invalid = new AppError(401, "INVALID_CREDENTIALS", "Identifiant ou mot de passe incorrect");

  if (!user || !user.active) {
    await writeAudit({ req, action: "login_failed", resource: "auth" });
    throw invalid;
  }

  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    throw new AppError(423, "ACCOUNT_LOCKED", "Compte bloqué 15 minutes");
  }

  const ok = await verifySecret(user.passwordHash, password);
  if (!ok) {
    user.failedLoginCount += 1;
    if (user.failedLoginCount >= env.LOGIN_MAX_ATTEMPTS) {
      user.lockedUntil = new Date(Date.now() + env.LOGIN_LOCK_MINUTES * 60 * 1000);
      user.failedLoginCount = 0;
    }
    await user.save();
    await writeAudit({ req, userId: String(user._id), action: "login_failed", resource: "auth" });
    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      throw new AppError(423, "ACCOUNT_LOCKED", "Compte bloqué 15 minutes");
    }
    throw invalid;
  }

  user.failedLoginCount = 0;
  user.lockedUntil = undefined;
  user.lastLoginAt = new Date();
  await user.save();

  const token = randomToken();
  const csrfToken = randomToken(16);
  await Session.create({
    tokenHash: sha256(token),
    csrfToken,
    userId: user._id,
    expiresAt: new Date(Date.now() + env.SESSION_HOURS * 60 * 60 * 1000),
    lastActivityAt: new Date(),
    locked: false,
    ip: req.ip,
  });

  res.cookie(SESSION_COOKIE, token, cookieOptions());
  await writeAudit({ req, userId: String(user._id), action: "login", resource: "auth" });

  return {
    user: {
      id: String(user._id),
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      permissions: rolePermissions[user.role],
    },
    csrfToken,
    locked: false,
  };
}

export async function logout(req: Request, res: Response): Promise<void> {
  if (req.auth) {
    await Session.deleteOne({ _id: req.auth.session.id });
    await writeAudit({ req, action: "logout", resource: "auth" });
  }
  res.clearCookie(SESSION_COOKIE, { path: "/" });
}

export async function lockSession(req: Request): Promise<void> {
  if (!req.auth) {
    throw new AppError(401, "UNAUTHENTICATED", "Connexion requise.");
  }
  await Session.updateOne({ _id: req.auth.session.id }, { locked: true });
}

export async function unlockSession(
  req: Request,
  password?: string,
  pin?: string,
): Promise<void> {
  if (!req.auth) {
    throw new AppError(401, "UNAUTHENTICATED", "Connexion requise.");
  }
  const user = await User.findById(req.auth.user.id);
  if (!user) {
    throw new AppError(401, "UNAUTHENTICATED", "Connexion requise.");
  }

  const passwordOk = password ? await verifySecret(user.passwordHash, password) : false;
  const pinOk = pin && user.pinHash ? await verifySecret(user.pinHash, pin) : false;
  if (!passwordOk && !pinOk) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Identifiant ou mot de passe incorrect");
  }

  await Session.updateOne(
    { _id: req.auth.session.id },
    { locked: false, lastActivityAt: new Date() },
  );
  await writeAudit({ req, action: "unlock", resource: "auth" });
}

export async function setPin(req: Request, pin: string): Promise<void> {
  if (!req.auth) {
    throw new AppError(401, "UNAUTHENTICATED", "Connexion requise.");
  }
  await User.updateOne({ _id: req.auth.user.id }, { pinHash: await hashSecret(pin) });
}
