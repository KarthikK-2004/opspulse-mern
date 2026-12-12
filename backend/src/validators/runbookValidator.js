import { z } from 'zod';
import { SEVERITIES } from '../constants/domain.js';

export const createRunbookSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(140),
  service: z.string().trim().min(2, 'Service must be at least 2 characters').max(64),
  severity: z.enum(SEVERITIES).default('HIGH'),
  summary: z.string().trim().min(10, 'Summary must be at least 10 characters').max(500),
  steps: z
    .array(z.string().trim().min(3, 'Each step must be at least 3 characters').max(300))
    .min(1, 'Provide at least 1 step')
    .max(20, 'Maximum 20 steps allowed'),
  rollbackCommand: z.string().trim().max(400).optional().default(''),
  owner: z.string().trim().max(80).optional().default('Platform SRE'),
  tags: z.array(z.string().trim().min(1).max(32)).max(10).optional().default([]),
});

export const updateRunbookSchema = createRunbookSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });
