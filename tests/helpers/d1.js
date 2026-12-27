import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

// The real migration in an in-memory SQLite, behind the part of the D1 API the Workers use.
export function database() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync("migrations/0001_honeypot.sql", "utf8"));
  const prepare = (sql, args = []) => ({
    bind: (...values) => prepare(sql, values),
    run: async () => sqlite.prepare(sql).run(...args),
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
  });
  return { sqlite, prepare, batch: (statements) => Promise.all(statements.map((s) => s.all())) };
}
