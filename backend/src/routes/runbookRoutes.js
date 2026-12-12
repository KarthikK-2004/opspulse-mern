import { Router } from 'express';
import * as runbookController from '../controllers/runbookController.js';
import { validateBody } from '../middleware/validateRequest.js';
import { createRunbookSchema, updateRunbookSchema } from '../validators/runbookValidator.js';

const router = Router();

router.get('/', runbookController.getRunbooks);
router.get('/:id', runbookController.getRunbook);
router.post('/', validateBody(createRunbookSchema), runbookController.createRunbook);
router.patch('/:id', validateBody(updateRunbookSchema), runbookController.updateRunbook);
router.delete('/:id', runbookController.deleteRunbook);

export default router;
