import { env } from '../src/config/env';
import { fathomService } from '../src/services/fathom.service';
import { createHmacSignature } from '../src/utils/crypto';

const payload = JSON.stringify({ id: 'evt_123', type: 'meeting.completed' });

describe('fathomService.handleWebhookEvent', () => {
  it('accepts valid signatures', () => {
    const signature = createHmacSignature(payload, env.fathomWebhookSecret);
    const event = fathomService.handleWebhookEvent(payload, signature);
    expect(event.id).toBe('evt_123');
  });

  it('rejects invalid signatures', () => {
    expect(() => fathomService.handleWebhookEvent(payload, 'bad-signature')).toThrow('Invalid webhook signature');
  });
});
