"use client";

import { useState, type ReactNode } from "react";
import type { FormState } from "@/app/actions";
import { dateTime, money, parseLocal, parseWhole } from "@/lib/format";
import type { TenderInput } from "@/lib/tenders";
import { CATEGORIES } from "@/lib/types";
import { FormError, useForm } from "./forms";

export function TenderForm({ action, initial }: { action: (s: FormState, f: FormData) => Promise<FormState>; initial: TenderInput }) {
  const [v, setV] = useState(initial);
  const { state, pending, onSubmit } = useForm(action);
  const field = (name: keyof TenderInput, label: ReactNode, props: Record<string, unknown> = {}) => (
    <label className="field">{label}
      <input name={name} value={v[name]} onChange={(e) => setV({ ...v, [name]: e.target.value })} {...props} />
    </label>
  );
  const total = [v.price, v.days, v.defer].reduce((sum, w) => sum + (parseWhole(w) ?? 0), 0);
  const budget = parseWhole(v.budget);
  const deadline = parseLocal(v.date, v.time);

  return (
    <form className="split" onSubmit={onSubmit}>
      <div className="stack">
        <section className="card stack">
          <h2>Предмет закупки</h2>
          {field("title", "Название", { placeholder: "Например, стеллажи складские", maxLength: 120 })}
          <fieldset>
            <legend>Категория</legend>
            <div className="row">
              {CATEGORIES.map((name) => (
                <label className="choice" key={name}>
                  <input type="radio" name="category" value={name} checked={v.category === name} onChange={() => setV({ ...v, category: name })} />{name}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="row">
            {field("quantity", "Количество", { placeholder: "40 шт.", maxLength: 80 })}
            {field("budget", "Бюджет, ₸", { placeholder: "11 300 000", inputMode: "numeric" })}
          </div>
          {field("place", "Место поставки", { placeholder: "Алматы, склад", maxLength: 120 })}
          <label className="field">Описание (необязательно)
            <textarea name="description" rows={3} maxLength={3000} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
          </label>
        </section>
        <section className="card stack">
          <h2>Приём предложений</h2>
          <div className="row">
            {field("date", "Дата окончания", { type: "date" })}
            {field("time", "Время", { type: "time" })}
          </div>
        </section>
        <section className="card stack">
          <h2>Критерии оценки</h2>
          <div className="row">
            {field("price", "Цена, %", { inputMode: "numeric" })}
            {field("days", "Срок поставки, %", { inputMode: "numeric" })}
            {field("defer", "Отсрочка платежа, %", { inputMode: "numeric" })}
          </div>
          <strong role="status" className={total === 100 ? undefined : "error"}>Итого {total}%</strong>
        </section>
      </div>
      <aside className="stack">
        <h2>Карточка в каталоге</h2>
        <article className="card tender">
          <div className="row"><span className="tag">{v.category}</span></div>
          <h3 style={{ marginTop: 12 }}>{v.title.trim() || "Название тендера"}</h3>
          <p className="muted">{v.quantity.trim() || "Количество"}, {v.place.trim() || "место поставки"}</p>
          <p className="big">{budget ? money(budget) : "Бюджет, ₸"}</p>
          <footer className="muted" style={{ padding: "12px 0 8px" }}>{deadline ? `Подать до ${dateTime(deadline)}` : "Срок не выбран"}</footer>
        </article>
        <FormError state={state} />
        <button className="btn main" name="intent" value="publish" disabled={pending}>Объявить тендер</button>
        <button className="btn" name="intent" value="draft" disabled={pending}>Сохранить черновик</button>
      </aside>
    </form>
  );
}
