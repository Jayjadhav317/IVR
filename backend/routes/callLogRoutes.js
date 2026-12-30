import express, { Router } from 'express';
import { createCall, getCall, getCallRecording, listCalls } from '../controllers/callLogController.js';
import { requireDeviceKey } from '../middleware/requireDeviceKey.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = Router();

router.param('id', validateObjectId);
router.get('/', listCalls);
router.post('/', requireDeviceKey, express.json({ limit: '10kb' }), createCall);
router.get('/:id', getCall);
router.get('/:id/recording', getCallRecording);

export default router;
