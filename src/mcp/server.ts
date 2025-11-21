import readline from 'readline';
import { AuthContext } from '../auth/types';
import { fathomService } from '../services/fathom.service';
import { oauthService } from '../services/oauth.service';
import { HttpError } from '../utils/http-error';

type McpRequest = {
  jsonrpc: '2.0';
  id: string | number | null;
  method: string;
  params?: Record<string, unknown>;
};

type McpResponse = {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
};

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: false
});

const buildAuthContext = (input: any): AuthContext => {
  if (!input || typeof input !== 'object') {
    throw new HttpError(401, 'Missing auth payload');
  }

  if (input.type === 'apiKey') {
    if (!input.apiKey) {
      throw new HttpError(401, 'apiKey is required for apiKey auth');
    }
    return { type: 'apiKey', apiKey: String(input.apiKey) };
  }

  if (input.type === 'oauth') {
    if (input.accessToken && input.refreshToken && input.expiresAt && input.tokenType) {
      return {
        type: 'oauth',
        userId: String(input.userId ?? 'mcp-user'),
        accessToken: String(input.accessToken),
        refreshToken: String(input.refreshToken),
        expiresAt: Number(input.expiresAt),
        tokenType: String(input.tokenType)
      };
    }

    if (!input.userId) {
      throw new HttpError(401, 'userId required to load stored OAuth tokens');
    }
    const tokens = oauthService.getTokensOrThrow(String(input.userId));
    return {
      type: 'oauth',
      userId: String(input.userId),
      ...tokens
    };
  }

  throw new HttpError(401, 'Unsupported auth type');
};

const handlers: Record<string, (params?: Record<string, unknown>) => Promise<unknown>> = {
  list_meetings: async (params) => {
    const auth = buildAuthContext(params?.auth);
    return fathomService.listMeetings(auth, {
      cursor: params?.cursor as string | undefined,
      limit: params?.limit as number | undefined
    });
  },
  get_meeting_summary: async (params) => {
    const auth = buildAuthContext(params?.auth);
    const id = params?.meetingId as string;
    if (!id) {
      throw new HttpError(400, 'meetingId is required');
    }
    return fathomService.getMeetingSummary(auth, id);
  },
  get_transcript: async (params) => {
    const auth = buildAuthContext(params?.auth);
    const id = params?.meetingId as string;
    if (!id) {
      throw new HttpError(400, 'meetingId is required');
    }
    return fathomService.getMeetingTranscript(auth, id, {
      cursor: params?.cursor as string | undefined,
      limit: params?.limit as number | undefined
    });
  },
  handle_webhook_event: async (params) => {
    const payload = params?.payload;
    const signature = params?.signature as string | undefined;
    if (!payload) {
      throw new HttpError(400, 'payload is required');
    }
    const rawBody = typeof payload === 'string' ? payload : JSON.stringify(payload);
    return fathomService.handleWebhookEvent(rawBody, signature);
  }
};

const respond = (response: McpResponse) => {
  process.stdout.write(`${JSON.stringify(response)}\n`);
};

rl.on('line', async (line) => {
  let request: McpRequest;
  try {
    request = JSON.parse(line);
  } catch (error) {
    respond({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: 'Parse error', data: String(error) }
    });
    return;
  }

  const handler = handlers[request.method];
  if (!handler) {
    respond({
      jsonrpc: '2.0',
      id: request.id,
      error: { code: -32601, message: `Unknown method ${request.method}` }
    });
    return;
  }

  try {
    const result = await handler(request.params);
    respond({ jsonrpc: '2.0', id: request.id, result });
  } catch (error) {
    if (error instanceof HttpError) {
      respond({
        jsonrpc: '2.0',
        id: request.id,
        error: { code: error.status, message: error.message, data: error.details }
      });
      return;
    }
    respond({
      jsonrpc: '2.0',
      id: request.id,
      error: { code: -32603, message: 'Internal error', data: String(error) }
    });
  }
});

console.log('MCP server listening on stdin/stdout');
