import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { Session, User } from "../models/index.js";
import { sha256 } from "../shared/crypto.js";
import { AppError } from "../shared/errors.js";
import { rolePermissions } from "../shared/permissions.js";

export const SESSION_COOKIE = "cabinet_sid";

export async function sessionMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = req.cookies?.[SESSION_COOKIE] as string | undefined;
    if (!token) {
      next();
      return;
    }

    const session = await Session.findOne({ tokenHash: sha256(token) });
    if (!session || session.expiresAt.getTime() <= Date.now()) {
      next();
      return;
    }

    const user = await User.findById(session.userId);
    if (!user || !user.active) {
      next();
      return;
    }

    const idleMs = Date.now() - session.lastActivityAt.getTime();
    const shouldLock = idleMs > env.LOCK_MINUTES * 60 * 1000;
    if (shouldLock && !session.locked) {
      session.locked = true;
      await session.save();
    } else if (!session.locked) {
      session.lastActivityAt = new Date();
      await session.save();
    }

    req.auth = {
      user: {
        id: String(user._id),
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        permissions: rolePermissions[user.role],
      },
      session: {
        id: String(session._id),
        locked: session.locked,
        csrfToken: session.csrfToken,
      },
    };
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) {
    next(new AppError(401, "UNAUTHENTICATED", "Connexion requise."));
    return;
  }
  if (req.auth.session.locked) {
    next(new AppError(423, "SESSION_LOCKED", "Session verrouillée."));
    return;
  }
  next();
}
