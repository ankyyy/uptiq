import { Router } from 'express';
import { authenticationMiddleware } from '../middleware/authentication';
import { asyncHandler } from '../utils/async-handler';
import { getMeetingSummary, getMeetingTranscript, listMeetings } from '../controllers/fathom.controller';

const router = Router();

router.use(authenticationMiddleware);
router.get('/meetings', asyncHandler(listMeetings));
router.get('/meetings/:id/summary', asyncHandler(getMeetingSummary));
router.get('/meetings/:id/transcript', asyncHandler(getMeetingTranscript));

export { router as fathomRouter };
