# SliceDynamics V2 studio

## Staging setup

Use a dedicated database and Supabase project. Do not point a test checkout at live orders. Use Node 24, run `npm ci --legacy-peer-deps`, configure the existing auth and database settings from .env.example, and initialise the existing Prisma schema on an empty staging database. Then run:

```sh
npx prisma db execute --schema prisma/schema.prisma --file scripts/studio.sql
npm run build
npm start
```

The additive SQL must precede the server rollout, including quote publication. It creates four private tables. Keep slice_private outside PostgREST exposed schemas. Use a trusted server database role. Retain tables on rollback. Reconcile open payments before routing to the previous server. The Cloudflare build serves a browser-only guest editor at /studio. The client portal hosts the authenticated /studio on PORTAL_ORIGIN. An explicit new tab transfers validated settings from the approved site origin to the configured portal. No reference photo or AI prompt is sent during this transfer. The Vercel production build applies the additive schema after Next builds successfully and fails the release on database errors. Test the full Next app on one origin for V2. Configure a separate staging portal before testing any static redirect. A static preview alone cannot run the studio or API.

## Access and file boundaries

The signed-in client studio at /studio has six templates. Claude may propose numeric parameters for five. The sixth uses a user-supplied image to build a grayscale height field. The client converts the image locally and stores a 64 by 64 grid only when the version is saved. Dark pixels project further from the base. The image relief is a single surface over a slab. It cannot recover occluded geometry.

GET /api/studio lists only the owner's versions, remaining free and purchased credits, and enabled prices. POST saves a validated immutable spec or submits a selected version for review. Duplicate print submissions for one version return the current open order. Every new version starts separately. The studio uses orange, standard finish and 20% infill as defaults. Estimates use analytic volume and the legacy provisional pricing model. Relief volume is approximate.

The editor builds reduced curved meshes locally. Save validates the server OBJ as a closed mesh. GET /api/studio?job=... authorises staff access only to submitted versions. Staff must confirm engineering review on quote publication. GET /api/studio?download=... checks the owner and a paid sale or qualifying paid order for that exact version. Reconstructible parameters are visible to their owner. The export restriction controls the official file endpoint, not reproduction of geometry seen in a browser.

## Claude and billing

Set ANTHROPIC_API_KEY and a supported vision-capable ANTHROPIC_MODEL on the server. Set a positive CLAUDE_CALLS_PER_DAY only after approving spend. Also configure a provider-side currency limit. The database cap limits requests across users, including failures. It does not guarantee a currency ceiling. Usage counts update on admin page load.

POST /api/designer accepts an idempotency UUID, text, up to six recent messages, optional validated dimensions, measurements and optional JPEG, PNG or WebP reference. Only explicit submissions send data to Anthropic. Existing CAD uploads send measurement summaries only. The server stores the validated result and token count for replay. No arbitrary model-generated scripts run. Questions and evaluations cost one response credit each. Failure releases reservations. Abandoned reservations expire in two minutes.

Monthly allowance defaults to five, with two bonus credits per paid print in the same month. Purchased credits persist. Configure STUDIO_PACK_PAISE for ten credits and STUDIO_EXPORT_PAISE for one OBJ. Use integer paise of at least 100 or leave zero for disabled. Configure Razorpay test credentials and the signed /api/payment webhook described in README. POST /api/store starts or resumes a payment link, or checks a returned sale ID. Verify the reference, link, currency and full amount with the gateway. Replayed events use one paid record. Review refunds and disputes manually. No automated chargebacks or tax invoices for digital purchases yet.

## Verification

Use `node --test tests/*.mjs` on Node 24. For synthetic browser tests install Python Playwright and Chromium at /usr/bin/chromium. After the build, set STUDIO_TEST_DB to the disposable local PostgreSQL connection URL with the schema and studio SQL applied, then run `bash tests/studio/run.sh`. This writes fixtures. The test server binds loopback only. Never deploy the provider mocks or run the harness against customer data. Production release requires separate live integration validation.
