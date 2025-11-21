import express, { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { handleWebhook } from '../controllers/webhook.controller';

const router = Router();

router.post(
  '/fathom',
  express.raw({ type: '*/*' }),
  asyncHandler(handleWebhook)
);

export { router as webhookRouter };
