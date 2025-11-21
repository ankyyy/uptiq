import type { Request, Response } from 'express';
import { oauthService } from '../services/oauth.service';

export const exchangeAuthCode = async (req: Request, res: Response) => {
  const { userId, code, redirectUri } = req.body ?? {};
  if (!userId || !code || !redirectUri) {
    return res.status(400).json({ message: 'userId, code and redirectUri are required' });
  }

  const tokens = await oauthService.exchangeAuthCode({ userId, code, redirectUri });
  res.status(201).json({
    userId,
    expiresAt: tokens.expiresAt,
    tokenType: tokens.tokenType,
    scope: tokens.scope
  });
};

export const refreshAccessToken = async (req: Request, res: Response) => {
  const { userId } = req.body ?? {};
  if (!userId) {
    return res.status(400).json({ message: 'userId is required' });
  }

  const tokens = await oauthService.refreshAccessToken(userId);
  res.json({
    userId,
    expiresAt: tokens.expiresAt,
    tokenType: tokens.tokenType,
    scope: tokens.scope
  });
};
