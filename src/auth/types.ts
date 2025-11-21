export type ApiKeyAuthContext = {
  type: 'apiKey';
  apiKey: string;
};

export type OAuthAuthContext = {
  type: 'oauth';
  userId: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  tokenType: string;
};

export type AuthContext = ApiKeyAuthContext | OAuthAuthContext;
