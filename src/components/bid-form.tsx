"use client";

import { useEffect, useState } from "react";
import type { FormState } from "@/app/actions";
import { days, money } from "@/lib/format";
import type { Bid } from "@/lib/types";
import { FormError, useForm } from "./forms";

export function BidForm({ action, bid, until }: { action: (s: FormState, f: FormData) => Promise<FormState>; bid: Bid | null; until: string }) {
  const [editing, setEditing] = useState(!bid);
  const { state, pending, onSubmit } = useForm(action);
  useEffect(() => { if (state.done) setEditing(false); }, [state.done]);
  const note = <p className="note">Заказчик увидит условия только после {until}</p>;

  if (bid && !editing) {
    return (
      <section className="card stack">
        <h2 role="status">Предложение подано</h2>
        <BidSummary bid={bid} />
        {note}
        <button className="btn" onClick={() => setEditing(true)}>Изменить предложение</button>
      </section>
    );
  }
  return (
    <form className="card stack" onSubmit={onSubmit}>
      <h2>Ваше предложение</h2>
      <label className="field">Сумма, ₸<input name="amount" inputMode="numeric" placeholder="2 200 000" defaultValue={bid?.amount} /></label>
      <label className="field">Срок поставки, дней<input name="days" inputMode="numeric" placeholder="10" defaultValue={bid?.days} /></label>
      <label className="field">Отсрочка платежа, дней<input name="defer" inputMode="numeric" placeholder="30" defaultValue={bid?.defer} /></label>
      {note}
      <FormError state={state} />
      <button className="btn main" disabled={pending}>{bid ? "Сохранить изменения" : "Подать предложение"}</button>
      {bid && <button className="link" type="button" onClick={() => setEditing(false)}>Не менять</button>}
    </form>
  );
}

export const BidSummary = ({ bid }: { bid: Bid }) => (
  <dl className="sum">
    <dt>Сумма</dt><dd>{money(bid.amount)}</dd><dt>Срок поставки</dt><dd>{days(bid.days)}</dd><dt>Отсрочка платежа</dt><dd>{days(bid.defer)}</dd>
  </dl>
);
