import type { Request, Response } from 'express';
import { authenticationMiddleware } from '../src/middleware/authentication';
import { oauthService } from '../src/services/oauth.service';

jest.mock('../src/services/oauth.service');

const mockedOauth = oauthService as jest.Mocked<typeof oauthService>;

const createMockReq = (headers: Record<string, string>): Request => {
  return {
    headers,
    header: (key: string) => headers[key.toLowerCase()] ?? headers[key],
  } as unknown as Request;
};

const createRes = (): Response => ({ } as Response);

const next = jest.fn();

describe('authenticationMiddleware', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('authenticates requests with valid API key', () => {
    const req = createMockReq({ 'x-api-key': 'change-me' });
    authenticationMiddleware(req, createRes(), next);
    expect(req.authContext).toEqual({ type: 'apiKey', apiKey: 'change-me' });
    expect(next).toHaveBeenCalled();
  });

  it('loads OAuth tokens using user id', () => {
    mockedOauth.getTokensOrThrow.mockReturnValue({
      accessToken: 'access',
      refreshToken: 'refresh',
      expiresAt: Date.now() + 1000,
      tokenType: 'Bearer'
    });

    const req = createMockReq({ 'x-user-id': 'user-1' });
    authenticationMiddleware(req, createRes(), next);
    expect(mockedOauth.getTokensOrThrow).toHaveBeenCalledWith('user-1');
    expect(req.authContext?.type).toBe('oauth');
  });
});
