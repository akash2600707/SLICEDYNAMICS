# Cloudflare Workers deployment

Use Workers Builds with production branch `main` and preview branch `cloudflare-staging` for the public studio. Keep the existing application running during validation. The worker serves static assets only. The client and staff portals, API calls, login sessions, payment callbacks and webhooks stay on the current Next.js server. Browser-local saved briefs are specific to the origin and do not transfer between hosts.

| Workers Builds field | Value |
| --- | --- |
| Name | slicedynamics |
| Root directory | repository root |
| Build command | npm run build:cloudflare |
| Deploy command | npx wrangler deploy |
| Non-production branch preview command | npx wrangler preview |
| Build variable NODE_VERSION | 22.22.0 |
| Build variable NPM_CONFIG_LEGACY_PEER_DEPS | true |
| Build variable PORTAL_ORIGIN | HTTPS portal URL without a path. Defaults to the GitHub homepage https://slicedynamics.vercel.app |

Both npm run build and npm run build:cloudflare build the static Worker on this branch. Vercel uses next build directly.

Verify the portal URL directly before using it. It must not be the Worker URL. No database keys, service role, Razorpay or Resend credentials belong on this static deployment. Keep production DNS and payment webhooks unchanged. Do not use a non-commercial hosting plan for commercial traffic.

After deploying, verify the sample model, estimate, material selection and portal redirects on the workers.dev hostname. Verify a.slicedynamics.com uses the production Worker, not a preview URL.
