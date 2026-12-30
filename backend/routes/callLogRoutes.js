import { Router } from 'express';
import { getCall, getCallRecording, listCalls } from '../controllers/callLogController.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = Router();

router.param('id', validateObjectId);
router.get('/', listCalls);
router.get('/:id', getCall);
router.get('/:id/recording', getCallRecording);

export default router;
