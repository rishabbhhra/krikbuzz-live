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
