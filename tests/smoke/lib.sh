#!/usr/bin/env bash
# Shared helpers for the smoke tests. They drive the running dev server with
# curl and check results in the database with psql.
#   BASE=http://localhost:5173 DB=noto_dev bash tests/smoke/capture.sh

B=${BASE:-http://localhost:5173}
DB=${DB:-noto_dev}
D=$(mktemp -d); A="$D/a.jar"; Bj="$D/b.jar"; TS=$(date +%s)
pass=0; failn=0
trap 'rm -rf "$D"' EXIT

ok()  { echo "PASS  $1"; pass=$((pass+1)); }
bad() { echo "FAIL  $1  (got: $2)"; failn=$((failn+1)); }
q()   { psql -d "$DB" -Atc "$1"; }

# form post as a browser without JS would: prints "status location"
post() { local j=$1 p=$2; shift 2; local a=(); for kv in "$@"; do a+=(--data-urlencode "$kv"); done
  curl -s -o "$D/body" -w '%{http_code} %{redirect_url}' -b "$j" -c "$j" -H "Origin: $B" -H "Accept: text/html" "${a[@]}" "$B$p"; }
# form post as use:enhance does: prints the JSON result
act() { local j=$1 p=$2; shift 2; local a=(); for kv in "$@"; do a+=(--data-urlencode "$kv"); done
  curl -s -b "$j" -c "$j" -H "Origin: $B" -H "x-sveltekit-action: true" -H "Accept: application/json" "${a[@]}" "$B$p"; }
get() { curl -s -o "$D/body" -w '%{http_code} %{redirect_url}' -b "$1" -c "$1" "$B$2"; }

# anywhere in the HTML (including embedded page data)
has() { sed 's/<!--[^>]*-->//g' "$D/body" | grep -qF -- "$1"; }
# visible text only: drops scripts, comments and tags
text() { perl -0pe 's/<script\b.*?<\/script>//gs; s/<!--.*?-->//gs; s/<[^>]*>/ /g; s/\s+/ /g' "$D/body"; }
shows() { text | grep -qF -- "$1"; }
pos() { text | grep -bo -- "$1" | head -1 | cut -d: -f1; }

# BSD (macOS) and GNU date
day() { date -u -v"$1"d +%F 2>/dev/null || date -u -d "$1 days" +%F; }
TODAY=$(date -u +%F)

summary() { echo; echo "$pass passed, $failn failed"; [[ $failn == 0 ]]; }
