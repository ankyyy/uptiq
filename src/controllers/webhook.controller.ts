import type { Request, Response } from 'express';
import { fathomService } from '../services/fathom.service';

export const handleWebhook = async (req: Request, res: Response) => {
  const signature = req.header('x-fathom-signature');
  
  // Ensure we have raw body for signature verification
  if (!(req.body instanceof Buffer)) {
    return res.status(400).json({ message: 'Invalid request body format' });
  }
  
  const rawBody = req.body.toString('utf8');
  const event = fathomService.handleWebhookEvent(rawBody, signature ?? undefined);
  res.status(202).json({ received: true, eventId: event?.id ?? null });
};
