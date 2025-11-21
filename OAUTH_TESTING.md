# OAuth2 Flow Testing Guide

This guide walks you through testing the complete OAuth2 Authorization Code flow with the Fathom Integration API.

## Prerequisites

1. **Fathom OAuth Credentials**
   - `FATHOM_CLIENT_ID` - Your OAuth client ID from Fathom
   - `FATHOM_CLIENT_SECRET` - Your OAuth client secret from Fathom
   - `FATHOM_OAUTH_TOKEN_URL` - Fathom's token endpoint (default: `https://app.fathom.video/oauth/token`)

2. **Server Running**
   ```bash
   npm run dev
   ```

## OAuth2 Flow Overview

The OAuth2 Authorization Code flow works as follows:

1. **User Authorization** → User authorizes your app with Fathom (happens in browser)
2. **Authorization Code** → Fathom redirects back with an authorization code
3. **Token Exchange** → Your backend exchanges the code for access/refresh tokens
4. **Token Storage** → Tokens are stored server-side (in-memory for this implementation)
5. **API Calls** → Use stored tokens by providing `x-user-id` header
6. **Token Refresh** → Automatically refresh when tokens expire

## Step-by-Step Testing

### Step 1: Get Authorization Code

First, you need to get an authorization code from Fathom. This typically happens in a browser:

1. **Construct Authorization URL** (example - check Fathom docs for exact format):
   ```
   https://app.fathom.video/oauth/authorize?
     client_id=YOUR_CLIENT_ID&
     redirect_uri=https://your-app.com/callback&
     response_type=code&
     scope=meetings:read
   ```

2. **User Authorizes** → User logs in and authorizes your app

3. **Get Authorization Code** → Fathom redirects to your callback with `code` parameter:
   ```
   https://your-app.com/callback?code=AUTHORIZATION_CODE_HERE
   ```

### Step 2: Exchange Authorization Code for Tokens

Once you have the authorization code, exchange it for tokens:

```bash
curl -X POST http://localhost:4000/api/auth/oauth/token \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-123",
    "code": "AUTHORIZATION_CODE_FROM_STEP_1",
    "redirectUri": "https://your-app.com/callback"
  }'
```

**Expected Response:**
```json
{
  "userId": "user-123",
  "expiresAt": 1234567890,
  "tokenType": "Bearer",
  "scope": "meetings:read"
}
```

**Note:** The actual `accessToken` and `refreshToken` are stored server-side and not returned in the response for security.

### Step 3: Use OAuth Tokens for API Calls

Now you can make API calls using the stored tokens by providing the `userId`:

```bash
# List meetings
curl -H "x-user-id: user-123" \
     http://localhost:4000/api/fathom/meetings

# Get meeting summary
curl -H "x-user-id: user-123" \
     http://localhost:4000/api/fathom/meetings/MEETING_ID/summary

# Get transcript
curl -H "x-user-id: user-123" \
     http://localhost:4000/api/fathom/meetings/MEETING_ID/transcript
```

The server will:
- Look up stored tokens for `user-123`
- Check if tokens are expired
- Automatically refresh if needed
- Use tokens to authenticate with Fathom API

### Step 4: Manually Refresh Tokens

You can manually refresh tokens if needed:

```bash
curl -X POST http://localhost:4000/api/auth/oauth/refresh \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-123"
  }'
```

**Expected Response:**
```json
{
  "userId": "user-123",
  "expiresAt": 1234567890,
  "tokenType": "Bearer",
  "scope": "meetings:read"
}
```

### Step 5: Test Automatic Token Refresh

The service automatically refreshes tokens when:
1. Tokens are expired (checked before each request)
2. API returns 401 Unauthorized (retry with refreshed token)

To test this:
1. Wait for tokens to expire (or manually expire them in code)
2. Make an API call - it should automatically refresh and retry

## Testing with Mock/Test Data

If you don't have real Fathom OAuth credentials yet, you can test the flow structure:

### Mock Token Exchange Test

```bash
# This will fail with real Fathom API, but you can see the request format
curl -X POST http://localhost:4000/api/auth/oauth/token \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "test-user",
    "code": "test-code-123",
    "redirectUri": "http://localhost:3000/callback"
  }'
```

### Test Error Cases

**Missing Parameters:**
```bash
curl -X POST http://localhost:4000/api/auth/oauth/token \
  -H "Content-Type: application/json" \
  -d '{"userId": "user-123"}'
```
Expected: `400 Bad Request` - "userId, code and redirectUri are required"

**Invalid Authorization Code:**
```bash
curl -X POST http://localhost:4000/api/auth/oauth/token \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-123",
    "code": "invalid-code",
    "redirectUri": "http://localhost:3000/callback"
  }'
```
Expected: Error from Fathom API (401 or 400)

**Refresh Without Stored Tokens:**
```bash
curl -X POST http://localhost:4000/api/auth/oauth/refresh \
  -H "Content-Type: application/json" \
  -d '{"userId": "non-existent-user"}'
```
Expected: `401 Unauthorized` - "No OAuth tokens found for user"

**API Call Without Tokens:**
```bash
curl -H "x-user-id: non-existent-user" \
     http://localhost:4000/api/fathom/meetings
```
Expected: `401 Unauthorized` - "OAuth tokens missing for user"

## Automated Testing Script

Use the provided script to test the OAuth flow:

```bash
./scripts/test-oauth.sh
```

Or manually test each step:

### Complete Flow Example

```bash
# 1. Exchange authorization code (replace with real code from Fathom)
AUTH_CODE="your-authorization-code-here"
REDIRECT_URI="https://your-app.com/callback"

curl -X POST http://localhost:4000/api/auth/oauth/token \
  -H "Content-Type: application/json" \
  -d "{
    \"userId\": \"demo-user-$(date +%s)\",
    \"code\": \"$AUTH_CODE\",
    \"redirectUri\": \"$REDIRECT_URI\"
  }"

# 2. Use the tokens (replace USER_ID with the userId from step 1)
USER_ID="demo-user-1234567890"
curl -H "x-user-id: $USER_ID" \
     http://localhost:4000/api/fathom/meetings

# 3. Refresh tokens
curl -X POST http://localhost:4000/api/auth/oauth/refresh \
  -H "Content-Type: application/json" \
  -d "{\"userId\": \"$USER_ID\"}"
```

## Testing Token Expiration

To test automatic token refresh:

1. **Check Token Expiry** - Tokens expire based on `expiresAt` timestamp
2. **Tokens refresh 5 seconds before expiry** (see `oauth.service.ts`)
3. **Make API call after expiry** - Should automatically refresh and retry

You can simulate this by:
- Waiting for tokens to naturally expire
- Or temporarily modifying `expiresAt` in the code for testing

## Debugging

### Check Server Logs

The server logs will show:
- Token exchange requests
- Token refresh attempts
- OAuth errors from Fathom API

### Verify Token Storage

Tokens are stored in-memory. To verify:
- Make a successful token exchange
- Immediately make an API call with the same `userId`
- Should work without re-authentication

### Common Issues

1. **"Failed to obtain OAuth tokens"**
   - Check `FATHOM_CLIENT_ID` and `FATHOM_CLIENT_SECRET` in `.env`
   - Verify authorization code is valid and not expired
   - Check `redirectUri` matches the one used in authorization

2. **"OAuth tokens missing for user"**
   - Ensure you've exchanged tokens first
   - Use the same `userId` that was used in token exchange
   - Check if server was restarted (in-memory storage is lost)

3. **"Invalid authorization code"**
   - Authorization codes are single-use and expire quickly
   - Get a fresh code from Fathom
   - Ensure `redirectUri` matches exactly

4. **401 Errors on API Calls**
   - Tokens might be expired - check `expiresAt`
   - Automatic refresh should handle this, but verify it's working
   - Check if Fathom API credentials are correct

## Integration with Frontend

If you have a frontend application:

1. **Frontend initiates OAuth:**
   ```javascript
   window.location.href = `https://app.fathom.video/oauth/authorize?
     client_id=${CLIENT_ID}&
     redirect_uri=${REDIRECT_URI}&
     response_type=code&
     scope=meetings:read`;
   ```

2. **Handle callback:**
   ```javascript
   const urlParams = new URLSearchParams(window.location.search);
   const code = urlParams.get('code');
   
   // Send to your backend
   fetch('http://localhost:4000/api/auth/oauth/token', {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify({
       userId: currentUserId,
       code: code,
       redirectUri: REDIRECT_URI
     })
   });
   ```

3. **Use tokens:**
   ```javascript
   fetch('http://localhost:4000/api/fathom/meetings', {
     headers: {
       'x-user-id': currentUserId
     }
   });
   ```

## Next Steps

- Replace in-memory token storage with Redis/Database for production
- Add token revocation endpoint
- Implement token refresh webhook/notification
- Add rate limiting for token endpoints
- Add logging/monitoring for OAuth flows

