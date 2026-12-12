import { Runbook } from '../models/Runbook.js';
import { Incident } from '../models/Incident.js';
import { AppError } from '../middleware/errorHandler.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listRunbooks({ service, severity, search } = {}) {
  const filter = {};
  if (service) filter.service = service.toLowerCase().trim();
  if (severity) filter.severity = severity.toUpperCase().trim();
  if (search && search.trim()) {
    const pattern = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ title: pattern }, { summary: pattern }, { service: pattern }, { tags: pattern }];
  }

  return Runbook.find(filter).sort({ updatedAt: -1 }).lean();
}

export async function getRunbookById(id) {
  const runbook = await Runbook.findById(id).lean();
  if (!runbook) {
    throw new AppError(404, 'Runbook not found');
  }
  return runbook;
}

export async function createRunbook(payload) {
  const runbook = await Runbook.create(payload);
  return runbook.toObject();
}

export async function updateRunbook(id, payload) {
  const updated = await Runbook.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  }).lean();
  if (!updated) {
    throw new AppError(404, 'Runbook not found');
  }
  return updated;
}

export async function deleteRunbook(id) {
  const deleted = await Runbook.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new AppError(404, 'Runbook not found');
  }
  // Detach deleted runbook reference from any linked incidents so they do not hold dangling IDs
  await Incident.updateMany({ runbook: id }, { $set: { runbook: null } });
  return deleted;
}
