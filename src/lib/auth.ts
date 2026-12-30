import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { DB } from "./db";
import type { User } from "./types";

export const SESSION_MS = 7 * 86400_000;
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${scryptSync(password, salt, 32).toString("hex")}`;
}
function matches(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(scryptSync(password, Buffer.from(salt, "hex"), 32), Buffer.from(hash, "hex"));
}
const NOBODY = hashPassword(randomBytes(16).toString("hex"));

/** Возвращает ключ сессии. В базе лежит только его хеш. */
export function login(db: DB, name: string, password: string, now: number): string | null {
  const row = db.prepare("SELECT id, password FROM users WHERE login = ?").get(name.trim().toLowerCase());
  // Для несуществующего логина считаем столько же, чтобы его нельзя было угадать по времени ответа.
  const ok = matches(password, (row?.password as string | undefined) ?? NOBODY);
  if (!row || !ok) return null;
  const token = randomBytes(32).toString("hex");
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
  db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(digest(token), row.id as number, now + SESSION_MS);
  return token;
}
export function logout(db: DB, token: string) {
  db.prepare("DELETE FROM sessions WHERE token = ?").run(digest(token));
}
export function userByToken(db: DB, token: string, now: number): User | null {
  const r = db
    .prepare(
      `SELECT u.id, u.login, u.name, u.role, u.supplier_id FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > ?`,
    )
    .get(digest(token), now);
  return r
    ? { id: r.id as number, login: r.login as string, name: r.name as string, role: r.role as User["role"], supplierId: r.supplier_id as number | null }
    : null;
}
