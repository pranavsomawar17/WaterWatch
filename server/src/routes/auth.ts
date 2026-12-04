import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import { authenticate } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { recordAuditLog } from '../utils/audit.js';
import { generateRandomToken, sha256 } from '../utils/crypto.js';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const profileSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  phone: z.string().max(30).nullable().optional(),
  preferredLanguage: z.enum(['en', 'hi', 'mr']).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).max(128).optional(),
});

const resetRequestSchema = z.object({
  email: z.string().email(),
});

const resetConfirmSchema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(8).max(128),
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const normalizedEmail = email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        roleRef: true,
        organization: true,
      },
    });

    if (!user) {
      throw new HttpError(401, 'Invalid email or password');
    }

    if (!user.isActive) {
      throw new HttpError(403, 'This account has been deactivated. Please contact your administrator.');
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      throw new HttpError(401, 'Invalid email or password');
    }

    const tokenId = generateRandomToken(24);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const session = await prisma.userSession.create({
      data: {
        userId: user.id,
        tokenId,
        userAgent: req.headers['user-agent']?.slice(0, 255) ?? null,
        ipAddress: req.ip ?? null,
        expiresAt,
      },
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = jwt.sign(
      { sub: user.id, jti: tokenId, role: user.role },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'] }
    );

    await recordAuditLog({
      userId: user.id,
      organizationId: user.organizationId,
      action: 'AUTH_LOGIN',
      entityType: 'USER',
      entityId: user.id,
      details: { sessionId: session.id },
      ipAddress: req.ip,
    });

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        preferredLanguage: user.preferredLanguage,
        role: user.role,
        roleDisplayName: user.roleRef.displayName,
        permissions: user.roleRef.permissions,
        organizationId: user.organizationId,
        organization: user.organization,
        isActive: user.isActive,
        lastLoginAt: new Date(),
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', authenticate, async (req, res, next) => {
  try {
    await prisma.userSession.update({
      where: { id: req.user!.sessionId },
      data: { revokedAt: new Date() },
    });

    await recordAuditLog({
      userId: req.user!.id,
      organizationId: req.user!.organizationId,
      action: 'AUTH_LOGOUT',
      entityType: 'USER',
      entityId: req.user!.id,
      ipAddress: req.ip,
    });

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: {
        roleRef: true,
        organization: true,
      },
    });
    if (!user) throw new HttpError(404, 'User not found');

    const activeSessions = await prisma.userSession.count({
      where: {
        userId: user.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    res.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        preferredLanguage: user.preferredLanguage,
        role: user.role,
        roleDisplayName: user.roleRef.displayName,
        permissions: user.roleRef.permissions,
        organizationId: user.organizationId,
        organization: user.organization,
        isActive: user.isActive,
        lastLoginAt: user.lastLoginAt,
        activeSessions,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.patch('/profile', authenticate, async (req, res, next) => {
  try {
    const data = profileSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!existing) throw new HttpError(404, 'User not found');

    let newPasswordHash: string | undefined;
    if (data.newPassword) {
      if (!data.currentPassword) {
        throw new HttpError(400, 'Current password is required to set a new password');
      }
      const ok = await bcrypt.compare(data.currentPassword, existing.passwordHash);
      if (!ok) {
        throw new HttpError(400, 'Current password is incorrect');
      }
      newPasswordHash = await bcrypt.hash(data.newPassword, 10);
    }

    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: {
        ...(data.fullName ? { fullName: data.fullName } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.preferredLanguage ? { preferredLanguage: data.preferredLanguage } : {}),
        ...(newPasswordHash ? { passwordHash: newPasswordHash } : {}),
      },
      include: {
        roleRef: true,
        organization: true,
      },
    });

    await recordAuditLog({
      userId: updated.id,
      organizationId: updated.organizationId,
      action: 'USER_PROFILE_UPDATED',
      entityType: 'USER',
      entityId: updated.id,
      details: { passwordChanged: Boolean(newPasswordHash) },
      ipAddress: req.ip,
    });

    res.json({
      user: {
        id: updated.id,
        email: updated.email,
        fullName: updated.fullName,
        phone: updated.phone,
        preferredLanguage: updated.preferredLanguage,
        role: updated.role,
        roleDisplayName: updated.roleRef.displayName,
        permissions: updated.roleRef.permissions,
        organizationId: updated.organizationId,
        organization: updated.organization,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/sessions', authenticate, async (req, res, next) => {
  try {
    const sessions = await prisma.userSession.findMany({
      where: {
        userId: req.user!.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        expiresAt: true,
        createdAt: true,
      },
    });
    res.json({
      sessions: sessions.map((s) => ({
        ...s,
        isCurrent: s.id === req.user!.sessionId,
      })),
    });
  } catch (err) {
    next(err);
  }
});

authRouter.delete('/sessions/:id', authenticate, async (req, res, next) => {
  try {
    const session = await prisma.userSession.findFirst({
      where: { id: String(req.params.id), userId: req.user!.id },
    });
    if (!session) throw new HttpError(404, 'Session not found');

    await prisma.userSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/password-reset/request', async (req, res, next) => {
  try {
    const { email } = resetRequestSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });

    let devToken: string | undefined;
    if (user && user.isActive) {
      const rawToken = generateRandomToken(24);
      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: sha256(rawToken),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
      if (env.nodeEnv !== 'production') {
        devToken = rawToken;
      }
      await recordAuditLog({
        userId: user.id,
        organizationId: user.organizationId,
        action: 'PASSWORD_RESET_REQUESTED',
        entityType: 'USER',
        entityId: user.id,
        ipAddress: req.ip,
      });
    }

    res.json({
      message: 'If an active account exists for this email, password reset instructions have been generated.',
      ...(devToken ? { devResetToken: devToken } : {}),
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/password-reset/confirm', async (req, res, next) => {
  try {
    const { token, newPassword } = resetConfirmSchema.parse(req.body);
    const tokenHash = sha256(token);

    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new HttpError(400, 'Invalid or expired reset token');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      prisma.userSession.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    await recordAuditLog({
      userId: record.userId,
      organizationId: record.user.organizationId,
      action: 'PASSWORD_RESET_CONFIRMED',
      entityType: 'USER',
      entityId: record.userId,
      ipAddress: req.ip,
    });

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});
