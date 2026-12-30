import "server-only";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { SESSION_MS, userByToken } from "./auth";
import { getDb } from "./db";
import { NotFoundError } from "./errors";
import type { Role, User } from "./types";

const COOKIE = "session";

export async function sessionToken() {
  return (await cookies()).get(COOKIE)?.value;
}
export async function startSession(token: string) {
  // На localhost без HTTPS браузеры вроде Safari не сохраняют Secure cookie, поэтому смотрим на сам запрос.
  const secure = (await headers()).get("x-forwarded-proto")?.split(",")[0] === "https";
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: SESSION_MS / 1000 });
}
export async function endSession() {
  (await cookies()).delete(COOKIE);
}
export const currentUser = cache(async (): Promise<User | null> => {
  const token = await sessionToken();
  return token ? userByToken(getDb(), token, Date.now()) : null;
});
export async function requireUser(role: Role): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role !== role) redirect("/");
  return user;
}
/** Нет записи или нет доступа: страница «не найдено». */
export function load<T>(read: () => T): T {
  try {
    return read();
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
}
