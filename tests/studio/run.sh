#!/usr/bin/env bash
set -eu
# Synthetic users and payment events. Only run with a disposable local database.
case "${STUDIO_TEST_DB:-}" in
  postgresql://*@localhost:*|postgresql://*@127.0.0.1:*) ;;
  *) echo 'Set STUDIO_TEST_DB to a disposable loopback PostgreSQL database.'; exit 1;;
esac
export DATABASE_URL="$STUDIO_TEST_DB" DIRECT_URL="$STUDIO_TEST_DB"
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3394 NEXT_PUBLIC_SUPABASE_ANON_KEY=local-test-only NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY= SUPABASE_SERVICE_ROLE_KEY=mock-only RESEND_API_KEY=
export NEXT_PUBLIC_APP_URL=https://example.test RAZORPAY_KEY_ID=rzp_test_mock RAZORPAY_KEY_SECRET=mock RAZORPAY_WEBHOOK_SECRET=mock
export STUDIO_EXPORT_PAISE=10000 STUDIO_PACK_PAISE=20000 STUDIO_FREE_CREDITS=5 CLAUDE_CALLS_PER_DAY=500 ANTHROPIC_API_KEY=mock ANTHROPIC_MODEL=test
node tests/studio/auth.cjs & auth=$!
node --require ./tests/studio/providers.cjs node_modules/.bin/next start -p 3048 -H 127.0.0.1 & web=$!
trap 'kill "$auth" "$web" 2>/dev/null || true' EXIT
sleep 3
kill -0 "$auth" "$web"
python3 -u tests/studio/flow.py
