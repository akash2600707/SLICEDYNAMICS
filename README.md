# 🖨️ SLICEDYNAMICS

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
| Payments | Stripe |
| Email | Resend |
| 3D Preview | Three.js |
| Deployment | Vercel |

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

Clients inspect the model locally at `/new-order` and explicitly send the specifications. Files stay on the device. Staff can email the client for a model or use a sharing link supplied in the notes. Requests with unknown volume skip the automatic estimate.

Staff publish an INR total and scope in the portal. Draft quote email opens the staff member’s mail client for review and sending. Clients approve the current revision or describe changes. Every new revision requires fresh approval, including quotes published before this workflow was introduced. Republish older open quotes to enable approval.

The server stores revisions in a versioned envelope in Quote.adminNotes, keeping existing private notes outside the public revision list. No schema change is required. Do not overwrite this field in other integrations.

After approval, staff record full payment only after verifying it offline. Printing, quality checks, shipment and delivery follow in order. This workflow does not process payments or send automated email.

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
# Fill in all values from Supabase, Stripe, Resend dashboards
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
