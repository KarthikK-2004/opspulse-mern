import * as incidentService from '../services/incidentService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getIncidents = asyncHandler(async (req, res) => {
  const result = await incidentService.listIncidents(req.query);
  res.json({ success: true, data: result.items, pagination: result.pagination });
});

export const getMetrics = asyncHandler(async (_req, res) => {
  const metrics = await incidentService.getIncidentMetrics();
  res.json({ success: true, data: metrics });
});

export const getIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.getIncidentById(req.params.id);
  res.json({ success: true, data: incident });
});

export const createIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.createIncident(req.body);
  res.status(201).json({ success: true, data: incident });
});

export const updateIncident = asyncHandler(async (req, res) => {
  const incident = await incidentService.updateIncident(req.params.id, req.body);
  res.json({ success: true, data: incident });
});

export const transitionStatus = asyncHandler(async (req, res) => {
  const incident = await incidentService.transitionIncidentStatus(req.params.id, req.body);
  res.json({ success: true, data: incident });
});

export const addNote = asyncHandler(async (req, res) => {
  const incident = await incidentService.addTimelineNote(req.params.id, req.body);
  res.status(201).json({ success: true, data: incident });
});

export const deleteIncident = asyncHandler(async (req, res) => {
  await incidentService.deleteIncident(req.params.id);
  res.json({ success: true, message: 'Incident deleted successfully' });
});
