import * as runbookService from '../services/runbookService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getRunbooks = asyncHandler(async (req, res) => {
  const runbooks = await runbookService.listRunbooks(req.query);
  res.json({ success: true, data: runbooks });
});

export const getRunbook = asyncHandler(async (req, res) => {
  const runbook = await runbookService.getRunbookById(req.params.id);
  res.json({ success: true, data: runbook });
});

export const createRunbook = asyncHandler(async (req, res) => {
  const runbook = await runbookService.createRunbook(req.body);
  res.status(201).json({ success: true, data: runbook });
});

export const updateRunbook = asyncHandler(async (req, res) => {
  const runbook = await runbookService.updateRunbook(req.params.id, req.body);
  res.json({ success: true, data: runbook });
});

export const deleteRunbook = asyncHandler(async (req, res) => {
  await runbookService.deleteRunbook(req.params.id);
  res.json({ success: true, message: 'Runbook deleted successfully' });
});
