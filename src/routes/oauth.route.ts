import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { exchangeAuthCode, refreshAccessToken } from '../controllers/oauth.controller';

const router = Router();

router.post('/token', asyncHandler(exchangeAuthCode));
router.post('/refresh', asyncHandler(refreshAccessToken));

export { router as oauthRouter };
