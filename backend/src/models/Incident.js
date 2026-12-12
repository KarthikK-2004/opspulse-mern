import mongoose from 'mongoose';
import { ENVIRONMENTS, INCIDENT_STATUSES, SEVERITIES } from '../constants/domain.js';

const timelineEntrySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    note: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    actor: {
      type: String,
      trim: true,
      default: 'On-Call Engineer',
      maxlength: 80,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const incidentSchema = new mongoose.Schema(
  {
    incidentKey: {
      type: String,
      unique: true,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: [4, 'Title must be at least 4 characters'],
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    service: {
      type: String,
      required: [true, 'Affected service is required'],
      trim: true,
      lowercase: true,
      maxlength: [64, 'Service name cannot exceed 64 characters'],
    },
    environment: {
      type: String,
      enum: ENVIRONMENTS,
      default: 'production',
    },
    severity: {
      type: String,
      enum: SEVERITIES,
      default: 'HIGH',
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'OPEN',
    },
    assignee: {
      type: String,
      trim: true,
      default: 'Unassigned',
      maxlength: [80, 'Assignee cannot exceed 80 characters'],
    },
    runbook: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Runbook',
      default: null,
    },
    rootCause: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1000, 'Root cause cannot exceed 1000 characters'],
    },
    resolutionNotes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1000, 'Resolution notes cannot exceed 1000 characters'],
    },
    investigatedAt: {
      type: Date,
      default: null,
    },
    mitigatedAt: {
      type: Date,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    mttrMinutes: {
      type: Number,
      default: null,
      min: 0,
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ service: 1, environment: 1 });

export const Incident = mongoose.model('Incident', incidentSchema);
