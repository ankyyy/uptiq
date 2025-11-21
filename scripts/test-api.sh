#!/bin/bash

# Quick API Testing Script
# Usage: ./scripts/test-api.sh [base-url]

BASE_URL="${1:-http://localhost:4000}"
API_KEY="${FATHOM_INTERNAL_API_KEY:-change-me}"
WEBHOOK_SECRET="${FATHOM_WEBHOOK_SECRET:-super-secret}"

echo "🧪 Testing Fathom Integration API"
echo "Base URL: $BASE_URL"
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

test_endpoint() {
    local name=$1
    local method=$2
    local url=$3
    local headers=$4
    local body=$5
    
    echo -n "Testing $name... "
    
    if [ -z "$body" ]; then
        response=$(curl -s -w "\n%{http_code}" -X "$method" "$url" $headers)
    else
        response=$(curl -s -w "\n%{http_code}" -X "$method" "$url" $headers -d "$body" -H "Content-Type: application/json")
    fi
    
    http_code=$(echo "$response" | tail -n1)
    body=$(echo "$response" | sed '$d')
    
    if [ "$http_code" -ge 200 ] && [ "$http_code" -lt 300 ]; then
        echo -e "${GREEN}✓${NC} ($http_code)"
        echo "  Response: $(echo "$body" | head -c 100)..."
    else
        echo -e "${RED}✗${NC} ($http_code)"
        echo "  Error: $body"
    fi
    echo ""
}

# Health Check
test_endpoint "Health Check" "GET" "$BASE_URL/health" ""

# List Meetings (API Key)
test_endpoint "List Meetings (API Key)" "GET" "$BASE_URL/api/fathom/meetings" "-H \"x-api-key: $API_KEY\""

# Get Meeting Summary (API Key) - Replace with actual meeting ID
# test_endpoint "Get Meeting Summary" "GET" "$BASE_URL/api/fathom/meetings/MEETING_ID/summary" "-H \"x-api-key: $API_KEY\""

# OAuth Token Exchange (will fail without real code)
echo -e "${YELLOW}Note: OAuth endpoints require real authorization codes${NC}"
echo ""

# Webhook Test
PAYLOAD='{"id":"evt_test_123","type":"meeting.completed"}'
SIGNATURE=$(echo -n "$PAYLOAD" | openssl dgst -sha256 -hmac "$WEBHOOK_SECRET" -hex 2>/dev/null | cut -d' ' -f2)

if [ -n "$SIGNATURE" ]; then
    test_endpoint "Webhook (Valid Signature)" "POST" "$BASE_URL/webhook/fathom" "-H \"x-fathom-signature: $SIGNATURE\"" "$PAYLOAD"
    
    # Test invalid signature
    echo -n "Testing Webhook (Invalid Signature)... "
    response=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/webhook/fathom" \
        -H "Content-Type: application/json" \
        -H "x-fathom-signature: invalid-signature" \
        -d "$PAYLOAD")
    http_code=$(echo "$response" | tail -n1)
    if [ "$http_code" -eq 401 ]; then
        echo -e "${GREEN}✓${NC} Correctly rejected ($http_code)"
    else
        echo -e "${RED}✗${NC} Should return 401, got $http_code"
    fi
    echo ""
else
    echo -e "${YELLOW}⚠${NC} Skipping webhook test (openssl not available)"
    echo ""
fi

echo "✅ Testing complete!"
echo ""
echo "For more detailed testing, see TESTING.md"

