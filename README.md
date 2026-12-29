# 🖨️ SLICEDYNAMICS

**V2 preview** — See [setup](ARCHITECTURE.md), [status](PROGRESS.md), [desktop](docs/previews/studio.png) and [mobile](docs/previews/mobile.png). Apply scripts/studio.sql on staging before using the new server.

> Custom 3D Printing Platform — Design, Prototype, Manufacture, Deliver.

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS + shadcn/ui |
| Database | PostgreSQL via Supabase |
| ORM | Prisma |
| Auth | Supabase Auth |
| Storage | Supabase Storage |
| Payments | Razorpay payment links and staff-verified offline payments |
| Email | Resend |
| 3D Preview | Three.js |
| Deployment | Cloudflare Workers and Static Assets (see CLOUDFLARE.md) |

## Client and admin access

- Clients sign in at `/login`. The client portal at `/dashboard` lists their requests and confirmed quotes. Saved briefs are local to the browser and shared across accounts on that device.
- Staff sign in at `/login?portal=admin`. The console at `/admin` lists all requests. Only Supabase Auth **app_metadata.role** set to **ADMIN** grants access. Selecting a login tab, editing user metadata or changing the Prisma profile role cannot grant access.
- For first-time setup, verify the staff member's identity and copy their UUID from Supabase Authentication → Users. In the matching project's SQL editor, replace the placeholder below with that UUID and run the statement. Have the staff member sign in again.

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"ADMIN"}'::jsonb
where id = '<verified-staff-uuid>'::uuid
returning id, email;
```

Keep database access to the Prisma tables server-side. In Supabase, restrict direct Data API access to these tables using grants or row level security.

### Quote workflow

Clients inspect the model locally at `/new-order` and explicitly send the specifications. Files stay on the device unless the client selects Attach model for private review. Staff can email the client for a model or use a sharing link supplied in the notes. Requests with unknown volume skip the automatic estimate.

Staff publish an INR total and scope in the portal. Draft quote email opens the staff member’s mail client for review and sending. Clients approve the current revision or describe changes. Every new revision requires fresh approval, including quotes published before this workflow was introduced. Republish older open quotes to enable approval.

The server stores revisions in a versioned envelope in Quote.adminNotes, keeping existing private notes outside the public revision list. No schema change is required. Do not overwrite this field in other integrations.

After approval, staff record full payment only after verifying it offline. Printing, quality checks, shipment and delivery follow in order. Payment processing remains external. An approved revision unlocks a pro forma PDF. Recorded payment unlocks a receipt. These documents are for order records and are not GST invoices.

### Optional private attachments and transactional mail

1. Create a **private** Supabase Storage bucket named `print-models`. Set its file size limit to at most 100 MiB, subject to your project plan. A smaller limit also restricts attachments, independent of local preview. Leave direct public and authenticated object access disabled. Check existing storage policies for overly broad access.
2. Set `SUPABASE_SERVICE_ROLE_KEY` only on the server. The client gets a signed upload URL for one random object. Downloads use short-lived bearer links after owner or staff authorization. Never share these links. Treat uploaded files as untrusted. Monitor storage for abandoned uploads, including interrupted order submissions.
3. Set `RESEND_API_KEY`, a verified sender in `EMAIL_FROM` and your HTTPS site origin in `NEXT_PUBLIC_APP_URL` to enable notification emails on quote publication, approval and payment. Missing configuration disables automatic email. Delivery is best effort and does not roll back an order. Check Resend delivery logs before using the manual email draft.
4. Redeploy after changing environment variables. No extra database migration is needed if the included Prisma schema is already deployed.

## Getting Started

### 1. Clone & install
```bash
git clone https://github.com/akash2600707/SLICEDYNAMICS
cd SLICEDYNAMICS
npm install
```

### 2. Set up environment variables
```bash
cp .env.example .env.local
# Configure Supabase and database access, then optional services above
```

### 3. Set up the database
```bash
npx prisma generate
npx prisma db push
```

### 4. Run locally
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Project Structure

```
app/
├── (auth)/          # Login, Register
├── (customer)/      # Customer dashboard, new-order, order tracking
├── (admin)/         # Admin dashboard, order management, quote editor
├── api/             # REST API routes
└── page.tsx         # Landing page

lib/
├── supabase/        # Supabase client (browser + server)
├── prisma.ts        # Prisma client singleton
├── stripe.ts        # Stripe client
├── resend.ts        # Resend email client
└── utils.ts         # Helpers, formatters, estimate calculator

prisma/
└── schema.prisma    # Database schema (User, Order, File, Quote)

types/
└── index.ts         # Shared TypeScript types
```

## Week-by-Week Build Plan

- **Week 1** ✅ Foundation — Auth, file upload, DB schema
- **Week 2** 🔜 Quote & Payment — Configurator, estimate engine, Stripe
- **Week 3** 🔜 Ops & Tracking — Admin pipeline, revision flow, notifications
- **Week 4** 🔜 Polish & Launch — QA, deploy, soft launch

## Environment Variables

See `.env.example` for all required variables.

## Production rollout

The admin Workshop panel stores machine availability, stock and costing inputs in a single versioned row under slice_private. It tries to initialize this table on the first authenticated staff visit. If your runtime database user lacks DDL privileges, run scripts/workshop.sql as a database owner and grant the app database role schema usage plus SELECT and UPDATE on the table. Do not expose this schema via the Data API. Open Workshop before starting the first print. Only one job may be printing at a time.

Enter filament purchase price per kg, available grams, machine cost per hour, batch overhead and desired gross margin. Import text G-code with PrusaSlicer or OrcaSlicer time and filament comments, or enter batch totals manually. Review all values against the slicer. The tool reads metadata locally and never sends commands to a printer. Stock counts are managed manually. Transfer the reviewed price to the quote editor and include delivery and any tax in the approved total.

### Hosted Razorpay payments

Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET and HTTPS NEXT_PUBLIC_APP_URL on the server. Configure a Razorpay webhook at /api/payment with the matching webhook secret for payment_link.paid, payment_link.cancelled and payment_link.expired. Redeploy after configuration changes. Use test keys on staging and live keys only on production. Never pair a production database with test payments.

After approval, the client can open a full-amount payment link. Checkout locks revisions and offline payment entry. A verified webhook or the client's Check or resume payment button reconciles the linked INR total with Razorpay. A browser redirect alone never confirms payment. To release a link cancel it in Razorpay and confirm webhook delivery. If creation fails, retry with the same server-generated reference after checking provider credentials. Investigate any unresolved reservations in the provider dashboard before taking money offline.

Before accepting orders, verify a distinct client and staff session, private upload, revision, approval, payment, invoice and receipt delivery, then workshop and fulfilment on your actual deployment. Verify webhook retries and cancellations on staging. Reconcile refunds or disputes manually in Razorpay.

## Design and operations

The public studio runs a local example matcher for materials and basic dimensions. Build a spacer, cylinder or rectangular solid, inspect it in the estimate flow. Slices are plane intersections at layer midpoints, not instructions for a machine. The overhang overlay assumes the original Z axis and excludes bed faces. Geometry, units and supports still require review. No model is sent for AI inference.

See ARCHITECTURE.md for the Claude integration, AI credit limits, private designs and gated exports.

Staff can record costs for paid jobs. Gross profit includes only jobs with a recorded cost. Stock remains manually managed. Partner applications and capacity offers are available on the respective dashboards. Offers share anonymous specifications only. Staff must arrange fulfilment separately. No partner payments or file handoff are automated.

For telemetry, point MOONRAKER_URL at an HTTPS proxy limited to GET /printer/objects/query behind Cloudflare Access. Set MOONRAKER_KEY and Access service credentials. Never expose the full printer API publicly. The app polls every 15 seconds while the admin page is open. It cannot start a heater or move a printer.

Staff can register courier or pickup references at quality control. A trusted courier adapter may POST JSON to /api/dispatch containing id (internal order id), tracking, status (SHIPPED or DELIVERED) and timestamp (Unix milliseconds). Sign the exact body with HMAC-SHA256 using DISPATCH_SECRET and send the lowercase hex digest in x-slice-signature. Events expire after five minutes. Only QC to SHIPPED and SHIPPED to DELIVERED advance. This does not book couriers or buy labels.

## Filament demand pilot (staging gate)
The `/filament` pilot collects non-binding B2B demand: material, monthly kg, colours, desired price and timing. It does not claim stock, manufacturing readiness, sample availability or collect payment. It requires explicit follow-up consent. Admins can read the latest 200 enquiries in the existing admin desk; no public read route.

Before rollout, apply `scripts/filament.sql` to an isolated staging DB using the trusted server DB role. Confirm this schema remains private and test successful capture, replay, validation, throttling, anonymous GET denial, staff GET and unavailable DB behavior. The Worker maps `/api/filament` and includes the static page asset. In production, apply the same additive migration only after approving deployment. Delete test enquiries, choose a retention policy and configure an anti-abuse control before broad promotion. No order/payment tables are touched.
