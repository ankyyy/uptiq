import { oauthService } from '../src/services/oauth.service';

describe('oauthService', () => {
  const mockFetch = jest.fn();
  const tokenResponse = {
    access_token: 'access-token',
    refresh_token: 'refresh-token',
    token_type: 'Bearer',
    expires_in: 3600,
    scope: 'meetings:read'
  };

  beforeEach(() => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => tokenResponse,
      text: async () => JSON.stringify(tokenResponse)
    });
    global.fetch = mockFetch as unknown as typeof fetch;
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('stores tokens after exchanging auth code', async () => {
    const result = await oauthService.exchangeAuthCode({
      userId: 'user-123',
      code: 'auth-code',
      redirectUri: 'https://example.com/callback'
    });

    expect(result.accessToken).toBe('access-token');
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ method: 'POST' }));
  });

  it('refreshes tokens when requested', async () => {
    await oauthService.exchangeAuthCode({ userId: 'user-refresh', code: 'code', redirectUri: 'https://example.com' });

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ...tokenResponse, access_token: 'access-token-2' }),
      text: async () => ''
    });

    const refreshed = await oauthService.refreshAccessToken('user-refresh');
    expect(refreshed.accessToken).toBe('access-token-2');
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });
});
