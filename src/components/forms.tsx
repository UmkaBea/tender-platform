"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useState, type FormEvent } from "react";
import type { FormState } from "@/app/actions";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

/** Отправка без сброса полей: если правило нарушено, введённое остаётся на месте. */
export function useForm(action: Action) {
  const [state, send, pending] = useActionState(action, {});
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const button = (event.nativeEvent as SubmitEvent).submitter;
    const form = new FormData(event.currentTarget, button);
    startTransition(() => send(form));
  };
  return { state, pending, onSubmit };
}
export const FormError = ({ state }: { state: FormState }) => (state.error ? <p className="error" role="alert">{state.error}</p> : null);

export function LoginForm({ action }: { action: Action }) {
  const { state, pending, onSubmit } = useForm(action);
  return (
    <form className="stack" onSubmit={onSubmit}>
      <label className="field">Логин<input name="login" autoComplete="username" autoCapitalize="none" required autoFocus /></label>
      <label className="field">Пароль<input name="password" type="password" autoComplete="current-password" required /></label>
      <FormError state={state} />
      <button className="btn main" disabled={pending}>Войти</button>
    </form>
  );
}

/** Одно текстовое поле за кнопкой: вопрос, ответ, отмена тендера. */
export function TextForm({ action, open, label, submit }: { action: Action; open: string; label: string; submit: string }) {
  const [shown, setShown] = useState(false);
  const { state, pending, onSubmit } = useForm(action);
  useEffect(() => { if (state.done) setShown(false); }, [state.done]);
  if (!shown) return <div><button className="btn" onClick={() => setShown(true)}>{open}</button></div>;
  return (
    <form className="stack" onSubmit={onSubmit}>
      <label className="field">{label}<textarea name="text" rows={3} maxLength={1000} autoFocus /></label>
      <FormError state={state} />
      <div className="row">
        <button className="btn" disabled={pending}>{submit}</button>
        <button className="link" type="button" onClick={() => setShown(false)}>Закрыть</button>
      </div>
    </form>
  );
}

export function CertificateForm({ action, has }: { action: Action; has: boolean }) {
  const { state, pending, onSubmit } = useForm(action);
  return (
    <form className="stack" onSubmit={onSubmit}>
      <label className="field">{has ? "Новая справка, PDF, JPG или PNG" : "Файл справки, PDF, JPG или PNG"}
        <input type="file" name="file" accept=".pdf,.jpg,.jpeg,.png" required />
      </label>
      <FormError state={state} />
      <button className="btn main" disabled={pending}>{has ? "Заменить справку" : "Загрузить справку"}</button>
    </form>
  );
}

/** Обновляет страницу, когда наступает срок приёма. */
export function RefreshAt({ ms }: { ms: number }) {
  const router = useRouter();
  useEffect(() => {
    if (ms > 86400_000) return;
    const timer = setTimeout(() => router.refresh(), ms + 500);
    return () => clearTimeout(timer);
  }, [ms, router]);
  return null;
}
export const PrintButton = () => <button className="btn main no-print" onClick={() => window.print()}>Печать или PDF</button>;
