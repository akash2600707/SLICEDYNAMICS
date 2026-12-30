BEGIN;
CREATE SCHEMA IF NOT EXISTS slice_private;
CREATE TABLE IF NOT EXISTS slice_private.filament_enquiries (
 id uuid PRIMARY KEY,
 created timestamptz NOT NULL DEFAULT now(),
 contact_email text NOT NULL,
 data jsonb NOT NULL,
 CONSTRAINT filament_email_length CHECK(length(contact_email) <= 254)
);
CREATE INDEX IF NOT EXISTS filament_enquiry_email_time ON slice_private.filament_enquiries(contact_email, created DESC);
CREATE INDEX IF NOT EXISTS filament_enquiry_created ON slice_private.filament_enquiries(created DESC);
REVOKE ALL ON TABLE slice_private.filament_enquiries FROM PUBLIC, anon, authenticated;
ALTER TABLE slice_private.filament_enquiries ENABLE ROW LEVEL SECURITY;
-- The existing trusted database owner/service role must access this table server-side.
-- Do not expose slice_private in PostgREST or grant direct browser access.
COMMIT;
