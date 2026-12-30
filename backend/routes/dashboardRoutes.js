import { Router } from 'express';
import { getRecentCalls, getStats } from '../controllers/dashboardController.js';

const router = Router();

router.get('/stats', getStats);
router.get('/recent-calls', getRecentCalls);

export default router;
