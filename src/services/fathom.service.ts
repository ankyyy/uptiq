import { AuthContext } from '../auth/types';
import { fathomClient } from '../clients/fathom.client';
import type {
  ListMeetingsResponse,
  MeetingSummaryResponse,
  MeetingTranscriptResponse
} from '../clients/fathom.client';
import { env } from '../config/env';
import { HttpError } from '../utils/http-error';
import { createHmacSignature, safeCompare } from '../utils/crypto';
import { oauthService } from './oauth.service';

const ensureFreshContext = async (context: AuthContext): Promise<AuthContext> => {
  if (context.type !== 'oauth') {
    return context;
  }

  const tokens = await oauthService.ensureFreshTokens(context.userId);
  return {
    type: 'oauth',
    userId: context.userId,
    ...tokens
  };
};

const refreshContext = async (context: AuthContext): Promise<AuthContext> => {
  if (context.type !== 'oauth') {
    throw new HttpError(401, 'Unable to refresh non-OAuth context');
  }

  const tokens = await oauthService.refreshAccessToken(context.userId);
  return {
    type: 'oauth',
    userId: context.userId,
    ...tokens
  };
};

const withOAuthRetry = async <T>(context: AuthContext, action: (ctx: AuthContext) => Promise<T>): Promise<T> => {
  let effectiveContext = await ensureFreshContext(context);

  try {
    return await action(effectiveContext);
  } catch (error) {
    if (
      effectiveContext.type === 'oauth' &&
      error instanceof HttpError &&
      error.status === 401
    ) {
      const refreshed = await refreshContext(effectiveContext);
      return action(refreshed);
    }
    throw error;
  }
};

const verifyWebhookSignature = (rawBody: string, receivedSignature?: string): void => {
  if (!receivedSignature) {
    throw new HttpError(401, 'Missing webhook signature header');
  }
  const expectedSignature = createHmacSignature(rawBody, env.fathomWebhookSecret);
  if (!safeCompare(expectedSignature, receivedSignature)) {
    throw new HttpError(401, 'Invalid webhook signature');
  }
};

export const fathomService = {
  listMeetings: (context: AuthContext, query?: { cursor?: string; limit?: number }) =>
    withOAuthRetry(context, (ctx) => fathomClient.listMeetings(ctx, query)),

  getMeetingSummary: (context: AuthContext, meetingId: string) =>
    withOAuthRetry(context, (ctx) => fathomClient.getMeetingSummary(ctx, meetingId)),

  getMeetingTranscript: (
    context: AuthContext,
    meetingId: string,
    query?: { cursor?: string; limit?: number }
  ) => withOAuthRetry(context, (ctx) => fathomClient.getMeetingTranscript(ctx, meetingId, query)),

  handleWebhookEvent: (payload: string, signature?: string) => {
    verifyWebhookSignature(payload, signature);
    const parsed = JSON.parse(payload);
    return parsed;
  }
};

export type FathomService = typeof fathomService;
