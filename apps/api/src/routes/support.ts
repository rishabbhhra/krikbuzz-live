import { Router } from 'express';
import { supportTicketSchema } from '@krikbuzz/shared';
import { prisma } from '../lib/prisma.js';
import { verifyToken } from '../middleware/auth.js';

export const supportRouter = Router();

supportRouter.post('/', async (req, res, next) => {
  try {
    const parsed = supportTicketSchema.parse(req.body);

    let userId: string | null = null;
    const header = req.headers.authorization;
    if (header && header.startsWith('Bearer ')) {
      try {
        const user = verifyToken(header.slice(7).trim());
        userId = user.id;
      } catch {
        // Anonymous submission allowed if token is expired/invalid
      }
    }

    const ticket = await prisma.supportTicket.create({
      data: {
        userId,
        name: parsed.name,
        email: parsed.email.toLowerCase(),
        category: parsed.category,
        subject: parsed.subject,
        message: parsed.message,
      },
    });

    res.status(201).json({
      ticket: {
        id: ticket.id,
        status: ticket.status,
        createdAt: ticket.createdAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});
