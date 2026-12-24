CREATE SCHEMA IF NOT EXISTS slice_private;
CREATE TABLE IF NOT EXISTS slice_private.workshop (
  id integer PRIMARY KEY CHECK (id = 1),
  version integer NOT NULL DEFAULT 0,
  settings jsonb
);
REVOKE ALL ON TABLE slice_private.workshop FROM PUBLIC;
INSERT INTO slice_private.workshop(id) VALUES (1) ON CONFLICT DO NOTHING;
