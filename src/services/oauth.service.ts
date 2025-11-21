import { env } from '../config/env';
import { HttpError } from '../utils/http-error';

export type OAuthTokens = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  tokenType: string;
  scope?: string;
};

class InMemoryOAuthTokenStore {
  private readonly store = new Map<string, OAuthTokens>();

  get(userId: string): OAuthTokens | undefined {
    return this.store.get(userId);
  }

  set(userId: string, tokens: OAuthTokens): void {
    this.store.set(userId, tokens);
  }
}

const tokenStore = new InMemoryOAuthTokenStore();

const isExpired = (tokens: OAuthTokens): boolean => {
  const now = Date.now();
  return tokens.expiresAt <= now + 5 * 1000; // refresh 5s early
};

const parseTokenResponse = (payload: FathomTokenResponse): OAuthTokens => {
  const expiresInMs = payload.expires_in * 1000;
  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    tokenType: payload.token_type ?? 'Bearer',
    scope: payload.scope,
    expiresAt: Date.now() + expiresInMs
  };
};

type FathomTokenResponse = {
  access_token: string;
  refresh_token: string;
  token_type?: string;
  expires_in: number;
  scope?: string;
};

const requestToken = async (body: URLSearchParams): Promise<FathomTokenResponse> => {
  const response = await fetch(env.fathomOAuthTokenUrl, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded'
    },
    body
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new HttpError(response.status, 'Failed to obtain OAuth tokens', errorText);
  }

  return (await response.json()) as FathomTokenResponse;
};

export const oauthService = {
  exchangeAuthCode: async (params: { userId: string; code: string; redirectUri: string }) => {
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code: params.code,
      redirect_uri: params.redirectUri,
      client_id: env.fathomClientId,
      client_secret: env.fathomClientSecret
    });

    const tokenResponse = await requestToken(body);
    const tokens = parseTokenResponse(tokenResponse);
    tokenStore.set(params.userId, tokens);
    return tokens;
  },

  refreshAccessToken: async (userId: string): Promise<OAuthTokens> => {
    const existing = tokenStore.get(userId);
    if (!existing) {
      throw new HttpError(401, 'No OAuth tokens found for user');
    }

    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: existing.refreshToken,
      client_id: env.fathomClientId,
      client_secret: env.fathomClientSecret
    });

    const tokenResponse = await requestToken(body);
    const tokens = parseTokenResponse(tokenResponse);
    tokenStore.set(userId, tokens);
    return tokens;
  },

  getTokensOrThrow: (userId: string): OAuthTokens => {
    const tokens = tokenStore.get(userId);
    if (!tokens) {
      throw new HttpError(401, 'OAuth tokens missing for user');
    }
    return tokens;
  },

  ensureFreshTokens: async (userId: string): Promise<OAuthTokens> => {
    const tokens = oauthService.getTokensOrThrow(userId);
    if (!isExpired(tokens)) {
      return tokens;
    }
    return oauthService.refreshAccessToken(userId);
  },

  sanitize(tokens: OAuthTokens) {
    const { accessToken, refreshToken, ...rest } = tokens;
    return {
      ...rest,
      expiresAt: tokens.expiresAt
    };
  }
};

export type OAuthService = typeof oauthService;
