import { ALLOWED_STATUS_TRANSITIONS } from '../constants/domain.js';
import { getNextSequence } from '../models/Counter.js';
import { Incident } from '../models/Incident.js';
import { Runbook } from '../models/Runbook.js';
import { AppError } from '../middleware/errorHandler.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function ensureRunbookExists(runbookId) {
  if (!runbookId) return;
  const exists = await Runbook.exists({ _id: runbookId });
  if (!exists) {
    throw new AppError(404, 'Referenced runbook does not exist');
  }
}

export async function listIncidents({
  status,
  severity,
  environment,
  service,
  search,
  page = 1,
  limit = 20,
} = {}) {
  const filter = {};
  if (status) filter.status = status.toUpperCase().trim();
  if (severity) filter.severity = severity.toUpperCase().trim();
  if (environment) filter.environment = environment.toLowerCase().trim();
  if (service) filter.service = service.toLowerCase().trim();
  if (search && search.trim()) {
    const pattern = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [
      { incidentKey: pattern },
      { title: pattern },
      { description: pattern },
      { service: pattern },
      { assignee: pattern },
    ];
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    Incident.find(filter)
      .populate('runbook', 'title service severity')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Incident.countDocuments(filter),
  ]);

  return {
    items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function getIncidentById(id) {
  const incident = await Incident.findById(id).populate('runbook').lean();
  if (!incident) {
    throw new AppError(404, 'Incident not found');
  }
  return incident;
}

export async function createIncident(payload) {
  await ensureRunbookExists(payload.runbook);

  const seq = await getNextSequence('incident');
  const incidentKey = `INC-${String(seq).padStart(4, '0')}`;
  const actor = payload.actor || 'On-Call Engineer';

  const incident = await Incident.create({
    incidentKey,
    title: payload.title,
    description: payload.description,
    service: payload.service,
    environment: payload.environment,
    severity: payload.severity,
    assignee: payload.assignee || 'Unassigned',
    runbook: payload.runbook || null,
    status: 'OPEN',
    timeline: [
      {
        action: 'INCIDENT_CREATED',
        note: `Incident opened (${payload.severity}) on ${payload.service} [${payload.environment}]`,
        actor,
      },
    ],
  });

  return incident.populate('runbook');
}

export async function updateIncident(id, payload) {
  const incident = await Incident.findById(id);
  if (!incident) {
    throw new AppError(404, 'Incident not found');
  }

  if (payload.runbook !== undefined) {
    await ensureRunbookExists(payload.runbook);
  }

  const { actor = 'On-Call Engineer', ...fields } = payload;
  const changedFields = [];

  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && String(incident[key] ?? '') !== String(value ?? '')) {
      incident[key] = value;
      changedFields.push(key);
    }
  }

  if (changedFields.length > 0) {
    incident.timeline.push({
      action: 'INCIDENT_UPDATED',
      note: `Updated fields: ${changedFields.join(', ')}`,
      actor,
    });
  }

  await incident.save();
  return incident.populate('runbook');
}

export async function transitionIncidentStatus(id, { status, actor = 'On-Call Engineer', note, rootCause, resolutionNotes }) {
  const incident = await Incident.findById(id);
  if (!incident) {
    throw new AppError(404, 'Incident not found');
  }

  if (incident.status === status) {
    throw new AppError(400, `Incident is already in ${status} state`);
  }

  const allowedNext = ALLOWED_STATUS_TRANSITIONS[incident.status] || [];
  if (!allowedNext.includes(status)) {
    throw new AppError(
      400,
      `Invalid status transition from ${incident.status} to ${status}. Allowed: ${allowedNext.join(', ')}`
    );
  }

  if (rootCause !== undefined) incident.rootCause = rootCause;
  if (resolutionNotes !== undefined) incident.resolutionNotes = resolutionNotes;

  if (status === 'RESOLVED' && (!incident.resolutionNotes || incident.resolutionNotes.trim().length < 5)) {
    throw new AppError(400, 'Resolution notes (at least 5 characters) are required to resolve an incident');
  }

  const now = new Date();
  const previousStatus = incident.status;
  incident.status = status;

  if (status === 'INVESTIGATING' && !incident.investigatedAt) {
    incident.investigatedAt = now;
  } else if (status === 'MITIGATED' && !incident.mitigatedAt) {
    incident.mitigatedAt = now;
  } else if (status === 'RESOLVED') {
    incident.resolvedAt = now;
    const elapsedMs = Math.max(0, now.getTime() - incident.createdAt.getTime());
    incident.mttrMinutes = Math.round((elapsedMs / 60000) * 10) / 10;
  }

  if (previousStatus === 'RESOLVED' && status !== 'RESOLVED') {
    incident.resolvedAt = null;
    incident.mttrMinutes = null;
  }

  incident.timeline.push({
    action: `STATUS_${status}`,
    note: note?.trim() || `Transitioned status from ${previousStatus} to ${status}`,
    actor,
    timestamp: now,
  });

  await incident.save();
  return incident.populate('runbook');
}

export async function addTimelineNote(id, { note, actor = 'On-Call Engineer' }) {
  const incident = await Incident.findById(id);
  if (!incident) {
    throw new AppError(404, 'Incident not found');
  }

  incident.timeline.push({
    action: 'COMMENT',
    note,
    actor,
    timestamp: new Date(),
  });

  await incident.save();
  return incident.populate('runbook');
}

export async function deleteIncident(id) {
  const deleted = await Incident.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new AppError(404, 'Incident not found');
  }
  return deleted;
}

export async function getIncidentMetrics() {
  const [summaryAgg, bySeverityAgg, byStatusAgg, topServicesAgg, totalRunbooks] = await Promise.all([
    Incident.aggregate([
      {
        $group: {
          _id: null,
          totalIncidents: { $sum: 1 },
          activeIncidents: {
            $sum: { $cond: [{ $ne: ['$status', 'RESOLVED'] }, 1, 0] },
          },
          resolvedIncidents: {
            $sum: { $cond: [{ $eq: ['$status', 'RESOLVED'] }, 1, 0] },
          },
          criticalActive: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$severity', 'CRITICAL'] }, { $ne: ['$status', 'RESOLVED'] }] },
                1,
                0,
              ],
            },
          },
          avgMttrMinutes: {
            $avg: { $cond: [{ $ne: ['$mttrMinutes', null] }, '$mttrMinutes', null] },
          },
        },
      },
    ]),
    Incident.aggregate([{ $group: { _id: '$severity', count: { $sum: 1 } } }]),
    Incident.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Incident.aggregate([
      {
        $group: {
          _id: '$service',
          total: { $sum: 1 },
          active: { $sum: { $cond: [{ $ne: ['$status', 'RESOLVED'] }, 1, 0] } },
        },
      },
      { $sort: { active: -1, total: -1 } },
      { $limit: 5 },
    ]),
    Runbook.countDocuments(),
  ]);

  const base = summaryAgg[0] || {
    totalIncidents: 0,
    activeIncidents: 0,
    resolvedIncidents: 0,
    criticalActive: 0,
    avgMttrMinutes: null,
  };

  const resolutionRate =
    base.totalIncidents > 0 ? Math.round((base.resolvedIncidents / base.totalIncidents) * 100) : 0;

  return {
    totalIncidents: base.totalIncidents,
    activeIncidents: base.activeIncidents,
    resolvedIncidents: base.resolvedIncidents,
    criticalActive: base.criticalActive,
    avgMttrMinutes: base.avgMttrMinutes !== null ? Math.round(base.avgMttrMinutes * 10) / 10 : null,
    resolutionRate,
    totalRunbooks,
    bySeverity: Object.fromEntries(bySeverityAgg.map((row) => [row._id, row.count])),
    byStatus: Object.fromEntries(byStatusAgg.map((row) => [row._id, row.count])),
    topServices: topServicesAgg.map((row) => ({
      service: row._id,
      total: row.total,
      active: row.active,
    })),
  };
}
