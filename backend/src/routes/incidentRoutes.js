import { Router } from 'express';
import * as incidentController from '../controllers/incidentController.js';
import { validateBody } from '../middleware/validateRequest.js';
import {
  addTimelineNoteSchema,
  createIncidentSchema,
  transitionStatusSchema,
  updateIncidentSchema,
} from '../validators/incidentValidator.js';

const router = Router();

router.get('/metrics', incidentController.getMetrics);
router.get('/', incidentController.getIncidents);
router.get('/:id', incidentController.getIncident);
router.post('/', validateBody(createIncidentSchema), incidentController.createIncident);
router.patch('/:id', validateBody(updateIncidentSchema), incidentController.updateIncident);
router.patch('/:id/status', validateBody(transitionStatusSchema), incidentController.transitionStatus);
router.post('/:id/notes', validateBody(addTimelineNoteSchema), incidentController.addNote);
router.delete('/:id', incidentController.deleteIncident);

export default router;
