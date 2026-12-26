CREATE TABLE visits (
  id INTEGER PRIMARY KEY,
  at TEXT NOT NULL,          -- ISO 8601, UTC
  trap TEXT NOT NULL,        -- robots, backroom, map, scanner
  stage TEXT,                -- room, fuse, win, wrong, unknown, ledger
  method TEXT NOT NULL,
  path TEXT NOT NULL,        -- without the query string
  status INTEGER NOT NULL,
  user_agent TEXT NOT NULL,  -- written by the visitor: escape it wherever it is shown
  bot TEXT,                  -- known bot the user agent claims to be
  identity TEXT,             -- verified, spoofed, unverified
  asn INTEGER,
  network TEXT,
  country TEXT,
  visitor TEXT               -- keyed hash of the address, new every month
);
CREATE INDEX visits_at ON visits (at);

CREATE TABLE bot_ranges (
  feed TEXT PRIMARY KEY,
  cidrs TEXT NOT NULL,       -- JSON array
  updated_at TEXT NOT NULL
);

-- One line per bot (or per user agent, for unknown visitors).
CREATE VIEW scoreboard AS
WITH named AS (
  SELECT *, COALESCE(bot, substr(user_agent, 1, 60)) AS who FROM visits
), totals AS (
  SELECT
    who, identity,
    SUM(trap = 'robots') AS rules_read,
    SUM(trap = 'backroom') AS backroom_visits,
    COUNT(DISTINCT CASE WHEN stage IN ('room', 'fuse', 'win') THEN rtrim(path, '/') END) AS rooms_seen,
    SUM(trap = 'map') AS ledger_visits,
    SUM(trap = 'scanner') AS scanner_hits,
    MAX(COALESCE(stage, '') = 'fuse') AS found_fuse,
    MAX(COALESCE(stage, '') = 'win') AS won,
    MIN(CASE WHEN trap = 'robots' THEN at END) AS first_read,
    MAX(CASE WHEN trap IN ('backroom', 'map') THEN at END) AS last_entry,
    MAX(at) AS last_seen
  FROM named GROUP BY who, identity
)
SELECT
  who, identity,
  CASE
    WHEN last_entry IS NOT NULL AND first_read < last_entry THEN 'read the rules, entered anyway'
    WHEN last_entry IS NOT NULL THEN 'entered, not seen reading the rules first'
    WHEN rules_read > 0 THEN 'read the rules, stayed out so far'
    ELSE 'scanner only'
  END AS verdict,
  rules_read, backroom_visits, rooms_seen, ledger_visits, scanner_hits, found_fuse, won, last_seen
FROM totals ORDER BY won DESC, found_fuse DESC, rooms_seen DESC, last_seen DESC;
