import { z } from 'zod';

export const verifySuspendSchema = z.object({
  notes: z.string().optional(),
});

export const refundSchema = z.object({
  reason: z.string().min(1),
});

export const cancelOrderSchema = z.object({
  reason: z.string().min(1),
});
