import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { dbPath, openDb, transaction } from "../src/lib/db";
import { seed } from "../src/lib/seed";

mkdirSync(dirname(dbPath()), { recursive: true });
const db = openDb(dbPath());
db.exec("PRAGMA foreign_keys = OFF");
transaction(db, () => {
  for (const table of ["journal", "saved", "questions", "bids", "tenders", "sessions", "users", "suppliers"]) db.exec(`DELETE FROM ${table}`);
  seed(db, Date.now());
});
console.log(`Данные примера записаны заново: ${dbPath()}`);
