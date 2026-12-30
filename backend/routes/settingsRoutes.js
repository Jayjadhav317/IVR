import express, { Router } from 'express';
import { getSettings, updateDeviceKey } from '../controllers/settingsController.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

const router = Router();

router.use(requireAdmin);
router.get('/', getSettings);
router.put('/device-key', express.json({ limit: '10kb' }), updateDeviceKey);

export default router;
