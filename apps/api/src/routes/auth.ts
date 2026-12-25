import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { AuthUser, loginSchema, signupSchema } from '@krikbuzz/shared';
import { prisma } from '../lib/prisma.js';
import { AuthenticatedRequest, requireAuth, signToken } from '../middleware/auth.js';
import { AppError } from '../middleware/error.js';

export const authRouter = Router();

export function toUserDto(user: {
  id: string;
  email: string;
  name: string;
  username: string | null;
  avatarUrl: string | null;
  notifyOverLocks: boolean;
  notifyInningsSummary: boolean;
  notifyRankChanges: boolean;
  role: 'FAN' | 'ADMIN';
  createdAt: Date;
}): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    username: user.username,
    avatarUrl: user.avatarUrl,
    notifyOverLocks: user.notifyOverLocks,
    notifyInningsSummary: user.notifyInningsSummary,
    notifyRankChanges: user.notifyRankChanges,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}

authRouter.post('/signup', async (req, res, next) => {
  try {
    const parsed = signupSchema.parse(req.body);
    const email = parsed.email.toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new AppError(409, 'An account with this email already exists', 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(parsed.password, 10);
    const user = await prisma.user.create({
      data: {
        email,
        name: parsed.name,
        passwordHash,
        role: 'FAN',
      },
    });

    const userDto = toUserDto(user);
    const token = signToken(userDto);
    res.status(201).json({ token, user: userDto });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const email = parsed.email.toLowerCase();

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const valid = await bcrypt.compare(parsed.password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const userDto = toUserDto(user);
    const token = signToken(userDto);
    res.json({ token, user: userDto });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) {
      throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
    }
    res.json({ user: toUserDto(user) });
  } catch (err) {
    next(err);
  }
});
