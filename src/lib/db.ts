import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { seed } from "./seed";

export type DB = DatabaseSync;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS suppliers (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, bin TEXT NOT NULL, categories TEXT NOT NULL DEFAULT '',
  certificate BLOB, certificate_name TEXT, certificate_type TEXT, certificate_at INTEGER
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, login TEXT NOT NULL UNIQUE, password TEXT NOT NULL, name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('buyer','supplier')), supplier_id INTEGER REFERENCES suppliers(id),
  CHECK ((role = 'supplier') = (supplier_id IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS tenders (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, category TEXT NOT NULL, quantity TEXT NOT NULL, place TEXT NOT NULL,
  description TEXT NOT NULL, budget INTEGER NOT NULL, deadline INTEGER NOT NULL,
  w_price INTEGER NOT NULL, w_days INTEGER NOT NULL, w_defer INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','open','finished','cancelled')),
  owner_id INTEGER NOT NULL REFERENCES users(id), published_at INTEGER, decided_at INTEGER,
  winner_bid_id INTEGER REFERENCES bids(id), reason TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS bids (
  id INTEGER PRIMARY KEY, tender_id INTEGER NOT NULL REFERENCES tenders(id), supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
  amount INTEGER NOT NULL CHECK (amount > 0), days INTEGER NOT NULL CHECK (days > 0), defer INTEGER NOT NULL CHECK (defer >= 0),
  updated_at INTEGER NOT NULL, UNIQUE (tender_id, supplier_id)
);
CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY, tender_id INTEGER NOT NULL REFERENCES tenders(id), supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
  text TEXT NOT NULL, asked_at INTEGER NOT NULL, answer TEXT
);
CREATE TABLE IF NOT EXISTS saved (
  supplier_id INTEGER NOT NULL REFERENCES suppliers(id), tender_id INTEGER NOT NULL REFERENCES tenders(id),
  PRIMARY KEY (supplier_id, tender_id)
);
CREATE TABLE IF NOT EXISTS journal (
  id INTEGER PRIMARY KEY, tender_id INTEGER NOT NULL REFERENCES tenders(id), user_id INTEGER NOT NULL REFERENCES users(id),
  text TEXT NOT NULL, at INTEGER NOT NULL
);`;

export function openDb(path: string): DB {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  // Предел размера базы 200 МБ, чтобы её нельзя было раздуть на весь диск сервера.
  db.exec("PRAGMA max_page_count = 51200;");
  db.exec(SCHEMA);
  return db;
}

export function transaction<T>(db: DB, work: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export const dbPath = () => resolve(/* turbopackIgnore: true */ process.env.DATABASE_PATH ?? "data/tender.db");

const globals = globalThis as unknown as { tenderDb?: DB };

/** База сервиса. При первом запуске создаёт файл и заполняет его примером. */
export function getDb(): DB {
  if (!globals.tenderDb) {
    mkdirSync(dirname(dbPath()), { recursive: true });
    const db = openDb(dbPath());
    transaction(db, () => {
      if (!db.prepare("SELECT 1 FROM users LIMIT 1").get()) seed(db, Date.now());
    });
    globals.tenderDb = db;
  }
  return globals.tenderDb;
}
