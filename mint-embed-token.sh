#!/bin/zsh
# Mint a Domo programmatic (server-based) embed token.
#
#   DOMO_CLIENT_ID=... DOMO_CLIENT_SECRET=... ./mint-embed-token.sh <embedId> [cards|pages]
#
# Prints the token. Paste it into panel 1b of the harness together with the embed ID.
# Tokens are short-lived - mint immediately before testing.
set -e
EMBED_ID="$1"; KIND="${2:-cards}"
[ -z "$EMBED_ID" ] && { echo "usage: $0 <embedId> [cards|pages]" >&2; exit 1; }
[ -z "$DOMO_CLIENT_ID" ] && { echo "set DOMO_CLIENT_ID" >&2; exit 1; }
[ -z "$DOMO_CLIENT_SECRET" ] && { echo "set DOMO_CLIENT_SECRET" >&2; exit 1; }

# 1. client-credentials access token. Scope must include the embed scope on the client.
ACCESS=$(curl -s -u "$DOMO_CLIENT_ID:$DOMO_CLIENT_SECRET" \
  "https://api.domo.com/oauth/token?grant_type=client_credentials&scope=data%20dashboard" \
  | python3 -c 'import json,sys; d=json.load(sys.stdin); print(d.get("access_token") or ("ERR "+str(d)))')
case "$ACCESS" in ERR*) echo "$ACCESS" >&2; exit 1;; esac
echo "access token acquired" >&2

# 2. exchange for an embed token scoped to this embed id
case "$KIND" in
  cards) AUTH_URL="https://api.domo.com/v1/cards/embed/auth";;
  pages) AUTH_URL="https://api.domo.com/v1/stories/embed/auth";;
  *) echo "kind must be cards or pages" >&2; exit 1;;
esac

curl -s -X POST "$AUTH_URL" \
  -H "Authorization: Bearer $ACCESS" \
  -H "Content-Type: application/json" \
  -d "{\"sessionLength\":1440,\"authorizations\":[{\"token\":\"$EMBED_ID\",\"permissions\":[\"READ\",\"FILTER\",\"EXPORT\"],\"filters\":[],\"policies\":[]}]}" \
  | python3 -c 'import json,sys; d=json.load(sys.stdin); print(d.get("authentication") or json.dumps(d)[:300])'
