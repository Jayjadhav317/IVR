import express, { Router } from 'express';
import {
  createCall,
  getCall,
  getCallRecording,
  listCalls,
  uploadCallRecording,
} from '../controllers/callLogController.js';
import { requireDeviceKey } from '../middleware/requireDeviceKey.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = Router();

router.param('id', validateObjectId);
router.get('/', listCalls);
router.post('/', requireDeviceKey, express.json({ limit: '10kb' }), createCall);
router.get('/:id', getCall);
router.get('/:id/recording', getCallRecording);
router.post(
  '/:id/recording',
  requireDeviceKey,
  express.raw({ type: 'application/octet-stream', limit: '16kb' }),
  uploadCallRecording,
);

export default router;
