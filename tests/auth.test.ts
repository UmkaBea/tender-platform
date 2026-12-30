import { expect, test } from "vitest";
import { SESSION_MS, login, logout, userByToken } from "../src/lib/auth";
import { DEMO_PASSWORD } from "../src/lib/seed";
import { NOW, freshDb } from "./helpers";

test("вход, неверный пароль, выход и конец сессии", () => {
  const db = freshDb();
  expect(login(db, "asel", "wrong", NOW)).toBeNull();
  expect(login(db, "nobody", DEMO_PASSWORD, NOW)).toBeNull();
  const token = login(db, " Asel ", DEMO_PASSWORD, NOW)!;
  expect(userByToken(db, token, NOW)).toMatchObject({ login: "asel", role: "buyer" });
  expect(db.prepare("SELECT token FROM sessions").get()!.token).not.toBe(token);
  expect(userByToken(db, token, NOW + SESSION_MS)).toBeNull();
  logout(db, token);
  expect(userByToken(db, token, NOW)).toBeNull();
});
