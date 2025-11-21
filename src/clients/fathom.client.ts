import { AuthContext } from '../auth/types';
import { env } from '../config/env';
import { HttpError } from '../utils/http-error';

export type ListMeetingsResponse = {
  data: Array<Record<string, unknown>>;
  nextCursor?: string | null;
};

export type MeetingSummaryResponse = {
  id: string;
  summary: string;
  highlights?: string[];
  actionItems?: string[];
};

export type MeetingTranscriptResponse = {
  id: string;
  cursor?: string | null;
  items: Array<{ speaker: string; text: string; timestamp: number }>;
};

type RequestOptions = {
  path: string;
  method?: 'GET' | 'POST';
  query?: Record<string, string | number | undefined>;
  body?: unknown;
};

class FathomApiClient {
  constructor(private readonly baseUrl: string) {}

  private buildHeaders(context: AuthContext, hasBody: boolean): Record<string, string> {
    const headers: Record<string, string> = {
      accept: 'application/json'
    };

    if (hasBody) {
      headers['content-type'] = 'application/json';
    }

    if (context.type === 'apiKey') {
      headers['x-api-key'] = context.apiKey;
    } else {
      headers.authorization = `${context.tokenType} ${context.accessToken}`;
    }

    return headers;
  }

  private async request<T>(context: AuthContext, options: RequestOptions): Promise<T> {
    const normalizedBase = this.baseUrl.endsWith('/') ? this.baseUrl : `${this.baseUrl}/`;
    const relativePath = options.path.replace(/^\/+/, '');
    const url = new URL(relativePath, normalizedBase);
    if (options.query) {
      Object.entries(options.query).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value));
        }
      });
    }

    // Debug: Log the final URL being requested
    if (process.env.NODE_ENV === 'development') {
      console.log(`[Fathom API] ${options.method ?? 'GET'} ${url.toString()}`);
    }

    const response = await fetch(url, {
      method: options.method ?? 'GET',
      headers: this.buildHeaders(context, Boolean(options.body)),
      body: options.body ? JSON.stringify(options.body) : undefined
    });
    

    if (!response.ok) {
      const errorBody = await response.text();
      throw new HttpError(response.status, 'Fathom API request failed', errorBody);
    }

    try {
      return (await response.json()) as T;
    } catch (error) {
      throw new HttpError(502, 'Invalid JSON response from Fathom API', error);
    }
  }

  listMeetings(context: AuthContext, query?: { cursor?: string }) {
    // Note: Fathom API uses cursor-based pagination, limit parameter is not supported
    return this.request<ListMeetingsResponse>(context, {
      path: '/meetings',
      query: query ? { cursor: query.cursor } : undefined
    });
  }

  getMeetingSummary(context: AuthContext, meetingId: string) {
    return this.request<MeetingSummaryResponse>(context, {
      path: `/recordings/${meetingId}/summary`
    });
  }

  getMeetingTranscript(context: AuthContext, meetingId: string, query?: { cursor?: string }) {
    // Note: Fathom API uses cursor-based pagination, limit parameter is not supported
    return this.request<MeetingTranscriptResponse>(context, {
      path: `/recordings/${meetingId}/transcript`,
      query: query ? { cursor: query.cursor } : undefined
    });
  }
}

export const fathomClient = new FathomApiClient(env.fathomApiBaseUrl);
export type FathomClient = typeof fathomClient;
