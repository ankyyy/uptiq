#!/bin/bash

# OAuth2 Flow Testing Script
# Usage: ./scripts/test-oauth.sh [base-url] [userId]

BASE_URL="${1:-http://localhost:4000}"
USER_ID="${2:-test-user-$(date +%s)}"

echo "🔐 Testing OAuth2 Flow"
echo "Base URL: $BASE_URL"
echo "User ID: $USER_ID"
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}Step 1: Token Exchange${NC}"
echo "To get an authorization code:"
echo "1. Visit Fathom OAuth authorization URL"
echo "2. Authorize the application"
echo "3. Copy the 'code' parameter from the redirect URL"
echo ""
read -p "Enter authorization code (or press Enter to skip): " AUTH_CODE

if [ -z "$AUTH_CODE" ]; then
    echo -e "${YELLOW}⚠ Skipping token exchange (no code provided)${NC}"
    echo ""
    echo "To test token exchange manually:"
    echo "curl -X POST $BASE_URL/api/auth/oauth/token \\"
    echo "  -H 'Content-Type: application/json' \\"
    echo "  -d '{\"userId\":\"$USER_ID\",\"code\":\"YOUR_CODE\",\"redirectUri\":\"http://localhost:3000/callback\"}'"
    echo ""
else
    read -p "Enter redirect URI (default: http://localhost:3000/callback): " REDIRECT_URI
    REDIRECT_URI="${REDIRECT_URI:-http://localhost:3000/callback}"
    
    echo -n "Exchanging authorization code... "
    RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/auth/oauth/token" \
        -H "Content-Type: application/json" \
        -d "{\"userId\":\"$USER_ID\",\"code\":\"$AUTH_CODE\",\"redirectUri\":\"$REDIRECT_URI\"}")
    
    HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
    BODY=$(echo "$RESPONSE" | sed '$d')
    
    if [ "$HTTP_CODE" -ge 200 ] && [ "$HTTP_CODE" -lt 300 ]; then
        echo -e "${GREEN}✓${NC} ($HTTP_CODE)"
        echo "Response: $BODY"
    else
        echo -e "${RED}✗${NC} ($HTTP_CODE)"
        echo "Error: $BODY"
        echo ""
        echo -e "${YELLOW}Note: This might fail if:${NC}"
        echo "- Authorization code is invalid/expired"
        echo "- Fathom credentials are incorrect"
        echo "- Redirect URI doesn't match"
    fi
    echo ""
fi

echo -e "${BLUE}Step 2: Test API Call with OAuth${NC}"
echo -n "Making API call with stored tokens... "
RESPONSE=$(curl -s -w "\n%{http_code}" -H "x-user-id: $USER_ID" \
    "$BASE_URL/api/fathom/meetings")
HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | sed '$d')

if [ "$HTTP_CODE" -ge 200 ] && [ "$HTTP_CODE" -lt 300 ]; then
    echo -e "${GREEN}✓${NC} ($HTTP_CODE)"
    echo "Response preview: $(echo "$BODY" | head -c 200)..."
elif [ "$HTTP_CODE" -eq 401 ]; then
    echo -e "${YELLOW}⚠${NC} ($HTTP_CODE) - No tokens found for user"
    echo "Make sure you've completed Step 1 (token exchange) first"
else
    echo -e "${RED}✗${NC} ($HTTP_CODE)"
    echo "Error: $BODY"
fi
echo ""

echo -e "${BLUE}Step 3: Test Token Refresh${NC}"
echo -n "Refreshing tokens... "
RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/auth/oauth/refresh" \
    -H "Content-Type: application/json" \
    -d "{\"userId\":\"$USER_ID\"}")
HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | sed '$d')

if [ "$HTTP_CODE" -ge 200 ] && [ "$HTTP_CODE" -lt 300 ]; then
    echo -e "${GREEN}✓${NC} ($HTTP_CODE)"
    echo "Response: $BODY"
elif [ "$HTTP_CODE" -eq 401 ]; then
    echo -e "${YELLOW}⚠${NC} ($HTTP_CODE) - No tokens found to refresh"
    echo "Make sure you've completed Step 1 (token exchange) first"
else
    echo -e "${RED}✗${NC} ($HTTP_CODE)"
    echo "Error: $BODY"
fi
echo ""

echo -e "${BLUE}Step 4: Test Error Cases${NC}"

echo -n "Testing missing parameters... "
RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/auth/oauth/token" \
    -H "Content-Type: application/json" \
    -d '{"userId":"test"}')
HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
if [ "$HTTP_CODE" -eq 400 ]; then
    echo -e "${GREEN}✓${NC} Correctly rejected ($HTTP_CODE)"
else
    echo -e "${RED}✗${NC} Expected 400, got $HTTP_CODE"
fi

echo -n "Testing refresh without tokens... "
RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/api/auth/oauth/refresh" \
    -H "Content-Type: application/json" \
    -d '{"userId":"non-existent-user"}')
HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
if [ "$HTTP_CODE" -eq 401 ]; then
    echo -e "${GREEN}✓${NC} Correctly rejected ($HTTP_CODE)"
else
    echo -e "${RED}✗${NC} Expected 401, got $HTTP_CODE"
fi

echo ""
echo "✅ OAuth testing complete!"
echo ""
echo "For detailed instructions, see OAUTH_TESTING.md"

