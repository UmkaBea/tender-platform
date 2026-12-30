import { openDb, type DB } from "../src/lib/db";
import { seed } from "../src/lib/seed";
import type { TenderInput } from "../src/lib/tenders";
import type { User } from "../src/lib/types";

export const NOW = Date.parse("2026-12-30T10:00:00+05:00");
export const MIN = 60_000;

export function freshDb() {
  const db = openDb(":memory:");
  seed(db, NOW);
  return db;
}
export function user(db: DB, login: string): User {
  const r = db.prepare("SELECT * FROM users WHERE login = ?").get(login)!;
  return { id: r.id as number, login, name: r.name as string, role: r.role as User["role"], supplierId: r.supplier_id as number | null };
}
export const idOf = (db: DB, title: string) => db.prepare("SELECT id FROM tenders WHERE title LIKE ?").get(`${title}%`)!.id as number;

export const input = (over: Partial<TenderInput> = {}): TenderInput => ({
  title: "Перчатки рабочие", category: "Упаковка", quantity: "500 пар", place: "Алматы, склад", description: "",
  budget: "1 000 000", date: "2026-12-30", time: "11:00", price: "70", days: "20", defer: "10", ...over,
});
