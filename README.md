# Fathom Integration API + MCP

Production-oriented backend that exposes Fathom meeting data over both REST and Model Context Protocol (MCP). Supports API key and OAuth2 auth flows, webhook signature validation, and a JSON-RPC MCP server.

## Prerequisites
- Node.js 18.18+
- npm 10+

## Setup
```bash
npm install
cp .env.example .env
# fill in Fathom credentials and secrets
npm run dev
```

Key scripts:
- `npm run dev` – hot-reload HTTP server
- `npm run build` – emit JavaScript to `dist/`
- `npm start` – run the compiled server
- `npm test` – execute Jest test suite
- `npm run mcp` – launch MCP JSON-RPC server on stdin/stdout

## REST API Surface
Base URL: `http://localhost:4000`

| Method | Endpoint | Description | Auth |
| --- | --- | --- | --- |
| GET | `/api/fathom/meetings` | List paginated meetings (`cursor` for pagination) | API key or OAuth |
| GET | `/api/fathom/meetings/:id/summary` | Fetch highlights + summary | API key or OAuth |
| GET | `/api/fathom/meetings/:id/transcript` | Fetch transcript chunks (`cursor` for pagination) | API key or OAuth |
| POST | `/webhook/fathom` | Receive & verify events | HMAC signature |
| POST | `/api/auth/oauth/token` | Exchange auth code for tokens | Client creds |
| POST | `/api/auth/oauth/refresh` | Refresh tokens via stored refresh token | Client creds |

### Sample requests
List meetings via API key:
```bash
curl -H "x-api-key: $FATHOM_INTERNAL_API_KEY" \
     http://localhost:4000/api/fathom/meetings
```

List meetings via OAuth (user context stored server-side):
```bash
curl -H "x-user-id: demo-user" \
     http://localhost:4000/api/fathom/meetings
```

Webhook handler:
```bash
curl -X POST http://localhost:4000/webhook/fathom \
  -H "Content-Type: application/json" \
  -H "x-fathom-signature: $(echo -n '{\"id\":\"evt_123\"}' | openssl dgst -sha256 -hmac \"$FATHOM_WEBHOOK_SECRET\" -hex | cut -d' ' -f2)" \
  -d '{"id":"evt_123","type":"meeting.completed"}'
```

## MCP Interface
Start the MCP server:
```bash
npm run mcp
```
Send JSON-RPC messages via stdin, e.g.:
```json
{"jsonrpc":"2.0","id":1,"method":"list_meetings","params":{"auth":{"type":"apiKey","apiKey":"change-me"}}}
```

Supported methods mirror the REST API:
- `list_meetings` (`cursor` for pagination)
- `get_meeting_summary` (`meetingId`)
- `get_transcript` (`meetingId`, `cursor` for pagination)
- `handle_webhook_event` (`payload`, `signature`)

**Note:** Fathom API uses cursor-based pagination only. The `limit` parameter is not supported by Fathom's API, so we only use `cursor` for pagination.

For OAuth contexts provide either `{ "type": "oauth", "userId": "demo" }` to use stored tokens or include inline tokens `{ "type": "oauth", "accessToken": "...", ... }`.

## Authentication & Security Notes
- **API Key**: supply `x-api-key` header. Keys are compared against `FATHOM_INTERNAL_API_KEY` server-side. Rotate regularly and prefer storing hashed values when deploying to prod secrets managers.
- **OAuth2**: `POST /api/auth/oauth/token` exchanges Authorization Code using `FATHOM_CLIENT_ID` / `FATHOM_CLIENT_SECRET`. Tokens are cached in-memory per `x-user-id` and auto-refreshed on expiry or 401s. Replace with persistent storage (Redis, DB) for production.
- **Webhook signature**: `POST /webhook/fathom` expects `x-fathom-signature` = `HMAC_SHA256(raw_body, FATHOM_WEBHOOK_SECRET)`; requests without a valid signature are rejected with 401.
- **Logging**: responses strip sensitive tokens; only high-level metadata is returned in logs.

## Tests

### Automated Tests
```bash
npm test
```
Covers OAuth exchange/refresh flows, authentication middleware branching, and webhook signature validation.

### Manual Testing
See [TESTING.md](./TESTING.md) for comprehensive testing guide including:
- REST API endpoint testing
- MCP server testing
- Authentication flow testing
- Webhook signature verification
- Error case testing

See [OAUTH_TESTING.md](./OAUTH_TESTING.md) for detailed OAuth2 flow testing guide.

Quick test script:
```bash
./scripts/test-api.sh
```

## Project Structure
```
src/
├── app.ts                # Express app + middleware wiring
├── auth/                 # Auth context types
├── clients/              # Fathom API client
├── controllers/          # REST controllers
├── middleware/           # Auth + error handlers
├── mcp/                  # JSON-RPC server implementation
├── routes/               # Express routers
├── services/             # OAuth + Fathom business logic
├── utils/                # Helpers (crypto, async)
└── index.ts              # HTTP bootstrap & graceful shutdown
```
