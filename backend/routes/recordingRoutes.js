import { Router } from 'express';
import {
  downloadRecording,
  getRecording,
  listRecordings,
  streamRecording,
} from '../controllers/recordingController.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = Router();

router.param('id', validateObjectId);
router.get('/', listRecordings);
router.get('/:id', getRecording);
router.get('/:id/stream', streamRecording);
router.get('/:id/download', downloadRecording);

export default router;
