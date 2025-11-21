# Testing Guide

This guide covers both automated tests and manual testing of all API endpoints.

## Prerequisites

1. **Environment Setup**
   ```bash
   cp .env.example .env
   # Edit .env with your Fathom credentials
   ```

2. **Install Dependencies**
   ```bash
   npm install
   ```

## Automated Tests

### Run All Tests
```bash
npm test
```

### Run Tests in Watch Mode
```bash
npm run test:watch
```

### Test Coverage
The test suite includes:
- ✅ OAuth token exchange and refresh
- ✅ Authentication middleware (API key & OAuth)
- ✅ Webhook signature verification

## Manual API Testing

### 1. Start the Server

```bash
npm run dev
```

Server will start on `http://localhost:4000` (or port from `.env`)

### 2. Test Health Check

```bash
curl http://localhost:4000/health
```

Expected response:
```json
{
  "status": "ok",
  "uptimeInSeconds": 123.45,
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### 3. Test Authentication - API Key

#### List Meetings (API Key Auth)
```bash
curl -H "x-api-key: $FATHOM_INTERNAL_API_KEY" \
     http://localhost:4000/api/fathom/meetings
```

#### Get Meeting Summary (API Key Auth)
```bash
curl -H "x-api-key: $FATHOM_INTERNAL_API_KEY" \
     http://localhost:4000/api/fathom/meetings/{meeting-id}/summary
```

#### Get Meeting Transcript (API Key Auth)
```bash
curl -H "x-api-key: $FATHOM_INTERNAL_API_KEY" \
     "http://localhost:4000/api/fathom/meetings/{meeting-id}/transcript?limit=50"
```

#### Test Pagination
```bash
# First page
curl -H "x-api-key: $FATHOM_INTERNAL_API_KEY" \
     "http://localhost:4000/api/fathom/meetings?limit=10"

# Next page (using cursor from previous response)
curl -H "x-api-key: $FATHOM_INTERNAL_API_KEY" \
     "http://localhost:4000/api/fathom/meetings?cursor=abc123&limit=10"
```

### 4. Test Authentication - OAuth2 Flow

#### Step 1: Exchange Authorization Code
After completing OAuth flow with Fathom, exchange the code:

```bash
curl -X POST http://localhost:4000/api/auth/oauth/token \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-123",
    "code": "authorization-code-from-fathom",
    "redirectUri": "https://your-app.com/callback"
  }'
```

Expected response:
```json
{
  "userId": "user-123",
  "expiresAt": 1234567890,
  "tokenType": "Bearer",
  "scope": "meetings:read"
}
```

#### Step 2: Use OAuth Tokens
Now make API calls using the stored tokens:

```bash
curl -H "x-user-id: user-123" \
     http://localhost:4000/api/fathom/meetings
```

#### Step 3: Refresh Tokens
```bash
curl -X POST http://localhost:4000/api/auth/oauth/refresh \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-123"
  }'
```

### 5. Test Webhook Handler

#### Generate Valid Signature
```bash
# Set your webhook secret
WEBHOOK_SECRET="your-webhook-secret"

# Create payload
PAYLOAD='{"id":"evt_123","type":"meeting.completed","data":{"meetingId":"mtg_abc"}}'

# Generate signature (macOS/Linux)
SIGNATURE=$(echo -n "$PAYLOAD" | openssl dgst -sha256 -hmac "$WEBHOOK_SECRET" -hex | cut -d' ' -f2)

# Or using Node.js
# SIGNATURE=$(node -e "const crypto=require('crypto');console.log(crypto.createHmac('sha256','$WEBHOOK_SECRET').update('$PAYLOAD').digest('hex'))")
```

#### Send Webhook Request
```bash
curl -X POST http://localhost:4000/webhook/fathom \
  -H "Content-Type: application/json" \
  -H "x-fathom-signature: $SIGNATURE" \
  -d "$PAYLOAD"
```

Expected response:
```json
{
  "received": true,
  "eventId": "evt_123"
}
```

#### Test Invalid Signature (Should Fail)
```bash
curl -X POST http://localhost:4000/webhook/fathom \
  -H "Content-Type: application/json" \
  -H "x-fathom-signature: invalid-signature" \
  -d '{"id":"evt_123","type":"meeting.completed"}'
```

Expected: `401 Unauthorized` with error message

### 6. Test Error Cases

#### Missing Authentication
```bash
curl http://localhost:4000/api/fathom/meetings
```
Expected: `401 Unauthorized`

#### Invalid API Key
```bash
curl -H "x-api-key: wrong-key" \
     http://localhost:4000/api/fathom/meetings
```
Expected: `401 Unauthorized`

#### Missing Meeting ID
```bash
curl -H "x-api-key: $FATHOM_INTERNAL_API_KEY" \
     http://localhost:4000/api/fathom/meetings//summary
```
Expected: `400 Bad Request`

#### Invalid Limit Value
```bash
curl -H "x-api-key: $FATHOM_INTERNAL_API_KEY" \
     "http://localhost:4000/api/fathom/meetings?limit=-1"
```
Expected: `400 Bad Request` - "Limit must be a number between 1 and 1000"

## Testing MCP Server

### Start MCP Server
```bash
npm run mcp
```

### Test MCP Methods

#### List Meetings (API Key)
```json
{"jsonrpc":"2.0","id":1,"method":"list_meetings","params":{"auth":{"type":"apiKey","apiKey":"change-me"},"limit":10}}
```

#### Get Meeting Summary (API Key)
```json
{"jsonrpc":"2.0","id":2,"method":"get_meeting_summary","params":{"auth":{"type":"apiKey","apiKey":"change-me"},"meetingId":"mtg_123"}}
```

#### Get Transcript (OAuth with stored tokens)
```json
{"jsonrpc":"2.0","id":3,"method":"get_transcript","params":{"auth":{"type":"oauth","userId":"user-123"},"meetingId":"mtg_123","limit":50}}
```

#### Get Transcript (OAuth with inline tokens)
```json
{"jsonrpc":"2.0","id":4,"method":"get_transcript","params":{"auth":{"type":"oauth","userId":"user-123","accessToken":"token","refreshToken":"refresh","expiresAt":1234567890,"tokenType":"Bearer"},"meetingId":"mtg_123"}}
```

#### Handle Webhook Event
```json
{"jsonrpc":"2.0","id":5,"method":"handle_webhook_event","params":{"payload":"{\"id\":\"evt_123\",\"type\":\"meeting.completed\"}","signature":"valid-hmac-signature"}}
```

### MCP Error Testing

#### Invalid Method
```json
{"jsonrpc":"2.0","id":6,"method":"unknown_method","params":{}}
```
Expected: `{"jsonrpc":"2.0","id":6,"error":{"code":-32601,"message":"Unknown method unknown_method"}}`

#### Invalid JSON
```
{invalid json}
```
Expected: Parse error response

#### Missing Auth
```json
{"jsonrpc":"2.0","id":7,"method":"list_meetings","params":{}}
```
Expected: `401` error - "Missing auth payload"

## Using Postman/Insomnia

### Import Collection

Create a collection with these requests:

1. **Health Check**
   - GET `http://localhost:4000/health`

2. **List Meetings (API Key)**
   - GET `http://localhost:4000/api/fathom/meetings`
   - Header: `x-api-key: {{apiKey}}`

3. **Get Meeting Summary**
   - GET `http://localhost:4000/api/fathom/meetings/:id/summary`
   - Header: `x-api-key: {{apiKey}}`
   - Path variable: `id`

4. **Get Transcript**
   - GET `http://localhost:4000/api/fathom/meetings/:id/transcript`
   - Header: `x-api-key: {{apiKey}}`
   - Query: `cursor`, `limit`

5. **OAuth Token Exchange**
   - POST `http://localhost:4000/api/auth/oauth/token`
   - Body (JSON): `{"userId":"...","code":"...","redirectUri":"..."}`

6. **OAuth Refresh**
   - POST `http://localhost:4000/api/auth/oauth/refresh`
   - Body (JSON): `{"userId":"..."}`

7. **Webhook**
   - POST `http://localhost:4000/webhook/fathom`
   - Header: `x-fathom-signature: {{signature}}`
   - Body (raw JSON): webhook payload

## Testing Checklist

### ✅ Authentication
- [ ] API key authentication works
- [ ] Invalid API key is rejected
- [ ] OAuth token exchange works
- [ ] OAuth token refresh works
- [ ] OAuth tokens auto-refresh on expiry
- [ ] Missing auth headers return 401

### ✅ API Endpoints
- [ ] List meetings returns data
- [ ] Get meeting summary returns data
- [ ] Get transcript returns data
- [ ] Pagination works (cursor/limit)
- [ ] Invalid meeting ID returns error
- [ ] Invalid limit values are rejected

### ✅ Webhooks
- [ ] Valid signature is accepted
- [ ] Invalid signature is rejected
- [ ] Missing signature is rejected
- [ ] Webhook payload is parsed correctly

### ✅ MCP Server
- [ ] All MCP methods work
- [ ] JSON-RPC errors are handled
- [ ] Invalid methods return error
- [ ] Auth context is built correctly

### ✅ Error Handling
- [ ] 400 for bad requests
- [ ] 401 for auth failures
- [ ] 500 for server errors
- [ ] Error messages are clear

## Troubleshooting

### Server won't start
- Check if port is already in use
- Verify `.env` file exists and has valid values
- Check Node.js version: `node --version` (should be >= 18.18.0)

### Authentication fails
- Verify API key matches `FATHOM_INTERNAL_API_KEY` in `.env`
- For OAuth, ensure tokens were exchanged first
- Check server logs for detailed error messages

### Webhook signature fails
- Ensure you're using the raw body (not parsed JSON)
- Verify `FATHOM_WEBHOOK_SECRET` matches the secret used to sign
- Check signature header name is `x-fathom-signature`

### MCP server not responding
- Ensure you're sending valid JSON-RPC 2.0 format
- Check that each request has `jsonrpc`, `id`, and `method` fields
- Verify auth context is properly formatted

