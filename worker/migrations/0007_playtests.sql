CREATE TABLE playtest_invites (
  tester TEXT PRIMARY KEY,
  code_hash TEXT UNIQUE NOT NULL,
  created INTEGER NOT NULL,
  revoked INTEGER
);
CREATE TABLE playtest_sessions (
  token_hash TEXT PRIMARY KEY,
  tester TEXT NOT NULL REFERENCES playtest_invites(tester),
  expires INTEGER NOT NULL,
  sharing INTEGER NOT NULL CHECK (sharing IN (0,1))
);
CREATE INDEX playtest_expiry ON playtest_sessions(expires);
CREATE TABLE playtest_runs (
  id INTEGER PRIMARY KEY,
  tester TEXT NOT NULL REFERENCES playtest_invites(tester),
  build INTEGER NOT NULL,
  started TEXT NOT NULL,
  received INTEGER NOT NULL,
  outcome TEXT NOT NULL,
  journal TEXT NOT NULL CHECK(json_valid(journal)),
  UNIQUE(tester,build,started)
);
CREATE INDEX playtest_received ON playtest_runs(received);
