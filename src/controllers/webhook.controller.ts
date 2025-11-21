import type { Request, Response } from 'express';
import { fathomService } from '../services/fathom.service';

export const handleWebhook = async (req: Request, res: Response) => {
  const signature = req.header('x-fathom-signature');
  const rawBody = req.body instanceof Buffer ? req.body.toString('utf8') : JSON.stringify(req.body ?? {});
  const event = fathomService.handleWebhookEvent(rawBody, signature ?? undefined);
  res.status(202).json({ received: true, eventId: event?.id ?? null });
};
