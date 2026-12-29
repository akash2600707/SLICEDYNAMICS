BEGIN;
CREATE SCHEMA IF NOT EXISTS slice_private;
CREATE TABLE IF NOT EXISTS slice_private.designs (
 id text PRIMARY KEY, owner text NOT NULL, parent text REFERENCES slice_private.designs(id),
 spec jsonb NOT NULL, created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS design_owner ON slice_private.designs(owner,created DESC);
CREATE TABLE IF NOT EXISTS slice_private.prints (
 design text REFERENCES slice_private.designs(id), job text PRIMARY KEY REFERENCES public.orders(id),
 reviewed_by text, reviewed_at timestamptz
);
CREATE TABLE IF NOT EXISTS slice_private.usage (
 id text PRIMARY KEY, owner text NOT NULL, created timestamptz NOT NULL DEFAULT now(),
 state text NOT NULL DEFAULT 'pending', result jsonb, tokens integer, paid boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS usage_owner ON slice_private.usage(owner,created);
CREATE TABLE IF NOT EXISTS slice_private.sales (
 id text PRIMARY KEY, owner text NOT NULL, design text REFERENCES slice_private.designs(id),
 amount integer NOT NULL CHECK(amount>0), credits integer NOT NULL CHECK(credits>=0),
 state text NOT NULL DEFAULT 'pending', created timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS one_sale ON slice_private.sales(owner,coalesce(design,'')) WHERE state='pending';
REVOKE ALL ON slice_private.designs,slice_private.prints,slice_private.usage,slice_private.sales FROM PUBLIC;
COMMIT;
