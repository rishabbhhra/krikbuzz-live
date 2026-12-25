import { z } from 'zod';
import { PredictionBucket } from './types.js';

export const signupSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

export const predictionSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(1).max(50),
  bucket: z.enum(['0-5', '6-10', '11+']),
});

export const chatSchema = z.object({
  text: z.string().trim().min(1, 'Message cannot be empty').max(300, 'Message cannot exceed 300 characters'),
});

export const askMatchSchema = z.object({
  question: z.string().trim().min(3, 'Question is too short').max(300, 'Question is too long'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_]{3,24}$/, 'Username must be 3–24 characters using letters, numbers, or underscores')
    .nullable()
    .optional()
    .or(z.literal('')),
  avatarUrl: z
    .string()
    .trim()
    .max(300, 'Avatar URL is too long')
    .refine(
      (val) => !val || val.startsWith('https://') || val.startsWith('http://') || val.startsWith('/'),
      'Avatar URL must start with https://, http://, or /'
    )
    .nullable()
    .optional()
    .or(z.literal('')),
});

export const updatePreferencesSchema = z.object({
  notifyOverLocks: z.boolean(),
  notifyInningsSummary: z.boolean(),
  notifyRankChanges: z.boolean(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(100),
});

export const supportTicketSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().trim().email('Valid email is required'),
  category: z.enum(['technical', 'predictions', 'account', 'feedback']),
  subject: z.string().trim().min(4, 'Subject must be at least 4 characters').max(120),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(2000),
});

export const BUCKETS: PredictionBucket[] = ['0-5', '6-10', '11+'];

export function getBucketForRuns(runs: number): PredictionBucket {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function calculatePredictionPoints(predicted: PredictionBucket, actualRuns: number): {
  actualBucket: PredictionBucket;
  points: number;
} {
  const actualBucket = getBucketForRuns(actualRuns);
  if (predicted === actualBucket) {
    return { actualBucket, points: 10 };
  }
  const idxPred = BUCKETS.indexOf(predicted);
  const idxActual = BUCKETS.indexOf(actualBucket);
  if (Math.abs(idxPred - idxActual) === 1) {
    return { actualBucket, points: 3 };
  }
  return { actualBucket, points: 0 };
}

export function formatOvers(completedOvers: number, ballsInOver: number): string {
  return `${completedOvers}.${ballsInOver}`;
}

export function calculateRunRate(runs: number, completedOvers: number, ballsInOver: number): number {
  const totalOvers = completedOvers + ballsInOver / 6;
  if (totalOvers <= 0) return 0;
  return Number((runs / totalOvers).toFixed(2));
}

export function calculateStrikeRate(runs: number, balls: number): number {
  if (balls <= 0) return 0;
  return Number(((runs / balls) * 100).toFixed(2));
}

export function calculateEconomy(runsConceded: number, completedOvers: number, ballsInOver: number): number {
  const totalOvers = completedOvers + ballsInOver / 6;
  if (totalOvers <= 0) return 0;
  return Number((runsConceded / totalOvers).toFixed(2));
}
