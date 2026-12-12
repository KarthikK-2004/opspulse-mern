import { z } from 'zod';
import { ENVIRONMENTS, INCIDENT_STATUSES, SEVERITIES } from '../constants/domain.js';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

const optionalObjectId = z
  .union([
    z.string().regex(objectIdRegex, 'Invalid runbook ID format'),
    z.literal(''),
    z.null(),
  ])
  .optional()
  .transform((val) => (val === '' || val === undefined ? null : val));

export const createIncidentSchema = z.object({
  title: z.string().trim().min(4, 'Title must be at least 4 characters').max(160),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(2000),
  service: z.string().trim().min(2, 'Service must be at least 2 characters').max(64),
  environment: z.enum(ENVIRONMENTS).default('production'),
  severity: z.enum(SEVERITIES).default('HIGH'),
  assignee: z.string().trim().max(80).optional().default('Unassigned'),
  runbook: optionalObjectId,
  actor: z.string().trim().max(80).optional().default('On-Call Engineer'),
});

export const updateIncidentSchema = z
  .object({
    title: z.string().trim().min(4).max(160).optional(),
    description: z.string().trim().min(10).max(2000).optional(),
    service: z.string().trim().min(2).max(64).optional(),
    environment: z.enum(ENVIRONMENTS).optional(),
    severity: z.enum(SEVERITIES).optional(),
    assignee: z
      .string()
      .trim()
      .max(80)
      .optional()
      .transform((val) => (val === '' ? 'Unassigned' : val)),
    runbook: optionalObjectId,
    rootCause: z.string().trim().max(1000).optional(),
    resolutionNotes: z.string().trim().max(1000).optional(),
    actor: z.string().trim().max(80).optional().default('On-Call Engineer'),
  })
  .refine(
    (data) =>
      Object.entries(data).some(
        ([key, val]) =>
          key !== 'actor' &&
          val !== undefined &&
          val !== null &&
          String(val).trim() !== '',
      ),
    {
      message: 'At least one updatable field must be provided',
    }
  );

export const transitionStatusSchema = z.object({
  status: z.enum(INCIDENT_STATUSES),
  actor: z.string().trim().max(80).optional().default('On-Call Engineer'),
  note: z.string().trim().max(500).optional(),
  rootCause: z.string().trim().max(1000).optional(),
  resolutionNotes: z.string().trim().max(1000).optional(),
});

export const addTimelineNoteSchema = z.object({
  note: z.string().trim().min(3, 'Note must be at least 3 characters').max(500),
  actor: z.string().trim().max(80).optional().default('On-Call Engineer'),
});
