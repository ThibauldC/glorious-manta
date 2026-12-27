// Everything the dashboard reads. Each query has a limit, because scanners can fill the log.
export const QUERIES = {
  scoreboard: "SELECT * FROM scoreboard LIMIT 100",
  // Counted per visitor hash, or per user agent for visits logged without one.
  progress: `SELECT
      COUNT(DISTINCT CASE WHEN stage IN ('room', 'fuse', 'win') THEN COALESCE(visitor, user_agent) END) AS entered,
      COUNT(DISTINCT CASE WHEN stage = 'wrong' THEN COALESCE(visitor, user_agent) END) AS guessed_wrong,
      COUNT(DISTINCT CASE WHEN stage = 'fuse' THEN COALESCE(visitor, user_agent) END) AS found_fuse,
      COUNT(DISTINCT CASE WHEN stage = 'win' THEN COALESCE(visitor, user_agent) END) AS won
    FROM visits WHERE trap = 'backroom'`,
  days: `SELECT substr(at, 1, 10) AS day,
      SUM(trap = 'robots') AS robots, SUM(trap = 'backroom') AS backroom,
      SUM(trap = 'map') AS ledger, SUM(trap = 'scanner') AS scanner, COUNT(*) AS total
    FROM visits GROUP BY day ORDER BY day DESC LIMIT 31`,
  scanned: `SELECT path, COUNT(*) AS hits, COUNT(DISTINCT COALESCE(visitor, user_agent)) AS visitors, MAX(at) AS last_seen
    FROM visits WHERE trap = 'scanner' GROUP BY path ORDER BY hits DESC, last_seen DESC LIMIT 25`,
  latest: `SELECT at, trap, stage, method, path, status, bot, identity, user_agent, network, country, visitor
    FROM visits ORDER BY id DESC LIMIT 50`,
};

export async function readAll(db) {
  const names = Object.keys(QUERIES);
  const results = await db.batch(names.map((name) => db.prepare(QUERIES[name])));
  return Object.fromEntries(names.map((name, i) => [name, results[i].results]));
}
