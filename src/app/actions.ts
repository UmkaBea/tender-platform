"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { login, logout } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { NotFoundError, RuleError } from "@/lib/errors";
import { changes, clientIp, loginAttempts, loginFailures } from "@/lib/limits";
import { currentUser, endSession, sessionToken, startSession } from "@/lib/session";
import { saveCertificate } from "@/lib/suppliers";
import * as tenders from "@/lib/tenders";
import type { User } from "@/lib/types";

export type FormState = { error?: string; done?: number };

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};

/** Общая обёртка: нарушенное правило показываем в форме, остальное считаем сбоем. */
async function run(work: (user: User) => void): Promise<FormState> {
  const user = await currentUser();
  if (!user) redirect("/login");
  const ip = clientIp(await headers());
  if (changes.wait(ip, Date.now())) return { error: "Слишком много действий подряд. Повторите через минуту" };
  changes.add(ip, Date.now());
  try {
    work(user);
  } catch (error) {
    if (error instanceof RuleError) return { error: error.message };
    if (error instanceof NotFoundError) return { error: "Запись не найдена, обновите страницу" };
    throw error;
  }
  revalidatePath("/", "layout");
  return { done: Date.now() };
}

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const ip = clientIp(await headers());
  const now = Date.now();
  const wait = Math.max(loginFailures.wait(ip, now), loginAttempts.wait(ip, now));
  if (wait) return { error: `Слишком много попыток входа. Повторите через ${Math.ceil(wait / 60_000)} мин` };
  loginAttempts.add(ip, now);
  const token = login(getDb(), text(form, "login").slice(0, 100), text(form, "password").slice(0, 200), now);
  if (!token) {
    loginFailures.add(ip, now);
    return { error: "Неверный логин или пароль" };
  }
  await startSession(token);
  redirect("/");
}
export async function logoutAction() {
  const token = await sessionToken();
  if (token) logout(getDb(), token);
  await endSession();
  redirect("/login");
}

export async function saveTenderAction(id: number | undefined, _: FormState, form: FormData): Promise<FormState> {
  const publish = text(form, "intent") === "publish";
  const input = Object.fromEntries(
    ["title", "category", "quantity", "place", "description", "budget", "date", "time", "price", "days", "defer"].map((k) => [k, text(form, k)]),
  ) as tenders.TenderInput;
  let saved = 0;
  const state = await run((user) => {
    saved = tenders.saveTender(getDb(), user, input, publish, Date.now(), id);
  });
  if (state.error) return state;
  redirect(publish ? `/tenders/${saved}` : "/tenders?stage=draft");
}
export async function answerAction(questionId: number, _: FormState, form: FormData) {
  return run((user) => tenders.answerQuestion(getDb(), user, questionId, text(form, "text"), Date.now()));
}
export async function chooseAction(tenderId: number, _: FormState, form: FormData): Promise<FormState> {
  const state = await run((user) =>
    tenders.chooseWinner(getDb(), user, tenderId, Number(text(form, "bid")), text(form, "reason"), Date.now()),
  );
  if (state.error) return state;
  redirect(`/tenders/${tenderId}/protocol`);
}
export async function cancelAction(tenderId: number, _: FormState, form: FormData) {
  return run((user) => tenders.cancelTender(getDb(), user, tenderId, text(form, "text"), Date.now()));
}

export async function bidAction(tenderId: number, _: FormState, form: FormData) {
  const input = { amount: text(form, "amount"), days: text(form, "days"), defer: text(form, "defer") };
  return run((user) => tenders.submitBid(getDb(), user, tenderId, input, Date.now()));
}
export async function askAction(tenderId: number, _: FormState, form: FormData) {
  return run((user) => tenders.askQuestion(getDb(), user, tenderId, text(form, "text"), Date.now()));
}
export async function saveAction(tenderId: number) {
  await run((user) => tenders.toggleSaved(getDb(), user, tenderId));
}
export async function certificateAction(_: FormState, form: FormData): Promise<FormState> {
  const file = form.get("file");
  if (!(file instanceof File)) return { error: "Выберите файл справки" };
  const data = new Uint8Array(await file.arrayBuffer());
  return run((user) => saveCertificate(getDb(), user, file.name, data, Date.now()));
}
