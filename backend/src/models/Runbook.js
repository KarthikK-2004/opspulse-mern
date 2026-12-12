import mongoose from 'mongoose';
import { SEVERITIES } from '../constants/domain.js';

const runbookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Runbook title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [140, 'Title cannot exceed 140 characters'],
    },
    service: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      lowercase: true,
      maxlength: [64, 'Service name cannot exceed 64 characters'],
    },
    severity: {
      type: String,
      enum: SEVERITIES,
      default: 'HIGH',
    },
    summary: {
      type: String,
      required: [true, 'Summary is required'],
      trim: true,
      maxlength: [500, 'Summary cannot exceed 500 characters'],
    },
    steps: {
      type: [String],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0 && arr.length <= 20,
        message: 'Runbook must contain between 1 and 20 actionable steps',
      },
      required: true,
    },
    rollbackCommand: {
      type: String,
      trim: true,
      maxlength: [400, 'Rollback command cannot exceed 400 characters'],
      default: '',
    },
    owner: {
      type: String,
      trim: true,
      maxlength: [80, 'Owner name cannot exceed 80 characters'],
      default: 'Platform SRE',
    },
    tags: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

runbookSchema.index({ service: 1, severity: 1 });
runbookSchema.index({ title: 'text', summary: 'text', service: 'text' });

export const Runbook = mongoose.model('Runbook', runbookSchema);
