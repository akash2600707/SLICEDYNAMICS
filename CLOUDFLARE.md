# SliceDynamics production

Connect the main branch to the slicedynamics Worker in Workers Builds. Use Node 22, npm run build and npx wrangler deploy from the repository root. Wrangler binds slicedynamics.com and the existing a.slicedynamics.com alias to this Worker. The same Worker serves static pages and handles /api/* including sign-in and staff authorization. The Git setting in vercel.json disables automatic Vercel deployments. Disconnect the old project separately to retire existing deployments.

## Runtime setup

In Workers & Pages → slicedynamics → Settings → Variables and Secrets, configure the production environment and deploy. Build variables alone do not configure the Worker.

- Wrangler sets NEXT_PUBLIC_APP_URL to https://slicedynamics.com. Set NEXT_PUBLIC_SUPABASE_URL to the existing Supabase project URL. Set NEXT_PUBLIC_SUPABASE_ANON_KEY to the public API key.
- Store DATABASE_URL as a secret using the Supabase PostgreSQL pooler URL with TLS. Store SUPABASE_SERVICE_ROLE_KEY as a secret for private file storage. Keep the existing database and buckets. Apply scripts/studio.sql once in the existing database before using V2 studio and quotes.
- Restore integration secrets for enabled services. For Razorpay set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET. Point the webhook at https://slicedynamics.com/api/payment and verify test mode before accepting payments.
- Update Supabase Auth site URL and allowed callbacks to use the Cloudflare domain. Test a new session, private upload, admin quote and invoice on the live domain.

For local testing use .dev.vars with isolated credentials, npm run build and npx wrangler dev. Use npx wrangler deploy --dry-run to check the bundle without releasing it.
