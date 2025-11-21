import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { HttpError } from '../utils/http-error';
import { oauthService } from '../services/oauth.service';

const normalizeHeader = (value?: string | string[]) => {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value ?? undefined;
};

export const authenticationMiddleware: RequestHandler = (req, _res, next) => {
  try {
    const apiKey = normalizeHeader(req.header('x-api-key'));

    if (apiKey) {
      if (apiKey !== env.internalApiKey) {
        throw new HttpError(401, 'Invalid API key provided');
      }
      req.authContext = { type: 'apiKey', apiKey };
      next();
      return;
    }

    const userId = normalizeHeader(req.header('x-user-id'));
    if (!userId) {
      throw new HttpError(401, 'Missing authentication headers');
    }

    const tokens = oauthService.getTokensOrThrow(userId);
    req.authContext = {
      type: 'oauth',
      userId,
      ...tokens
    };
    next();
  } catch (error) {
    next(error);
  }
};
