"use client";

import { useState } from "react";
import type { FormState } from "@/app/actions";
import { days, money, points } from "@/lib/format";
import type { ScoredBid } from "@/lib/tenders";
import type { Weights } from "@/lib/types";
import { FormError, useForm } from "./forms";

type Props = {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  bids: ScoredBid[];
  weights: Weights;
  budget: number;
  /** null, если решение принимает сам пользователь. */
  responsible: string | null;
};

export function Comparison({ action, bids, weights, budget, responsible }: Props) {
  const [selected, setSelected] = useState(bids[0].id);
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState("");
  const { state, pending, onSubmit } = useForm(action);
  const bid = bids.find((b) => b.id === selected)!;
  const best = Math.abs(bid.points.total - bids[0].points.total) < 1e-9;
  const pick = (id: number) => {
    setSelected(id);
    setConfirming(false);
  };
  const quick: [string, ScoredBid][] = [
    ["Лучший балл", bids[0]],
    ["Минимальная цена", bids.reduce((a, b) => (b.amount < a.amount ? b : a))],
    ["Минимальный срок", bids.reduce((a, b) => (b.days < a.days ? b : a))],
  ];

  return (
    <>
      <div className="between">
        <h2>Предложения</h2>
        <div className="row" role="group" aria-label="Быстрый выбор">
          {quick.map(([name, b]) => <button type="button" className="pill" key={name} aria-pressed={b.id === selected} onClick={() => pick(b.id)}>{name}</button>)}
        </div>
      </div>
      <div className="split">
        <div className="card scroll">
          <table style={{ minWidth: 760 }}>
            <thead>
              <tr>
                <th scope="col">Поставщик</th><th scope="col">Справка</th><th scope="col" className="n">Цена, {weights.price}%</th>
                <th scope="col" className="n">Срок, {weights.days}%</th><th scope="col" className="n">Отсрочка, {weights.defer}%</th><th scope="col" className="n">Балл</th>
              </tr>
            </thead>
            <tbody>
              {bids.map((b) => (
                <tr key={b.id} className={b.id === selected ? "on" : undefined}>
                  <th scope="row"><label className="pick"><input type="radio" name="pick" checked={b.id === selected} onChange={() => pick(b.id)} />{b.supplier}</label></th>
                  <td>{b.hasCertificate ? <a href={`/certificate/${b.supplierId}`}>Открыть</a> : <span className="warn">Нет справки</span>}</td>
                  <td className="n"><strong>{money(b.amount)}</strong><br /><span className="muted">{points(b.points.price)}</span></td>
                  <td className="n"><strong>{days(b.days)}</strong><br /><span className="muted">{points(b.points.days)}</span></td>
                  <td className="n"><strong>{days(b.defer)}</strong><br /><span className="muted">{points(b.points.defer)}</span></td>
                  <td className="n score">{points(b.points.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <aside className="card" aria-label="Решение">
          <form className="stack" onSubmit={onSubmit}>
            <input type="hidden" name="bid" value={selected} />
            <h2>{bid.supplier}</h2>
            <dl className="sum"><dt>Сумма</dt><dd>{money(bid.amount)}</dd><dt>Экономия</dt><dd>{money(budget - bid.amount)}</dd></dl>
            {!bid.hasCertificate && <p className="warn">Нет справки о налоговой задолженности</p>}
            {responsible ? (
              <p>Победителя выбирает {responsible}</p>
            ) : (
              <>
                {!best && (
                  <label className="field">Обоснование выбора
                    <textarea name="reason" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
                  </label>
                )}
                <FormError state={state} />
                {confirming ? (
                  <>
                    <p>После подтверждения изменить выбор нельзя.</p>
                    <button className="btn main" disabled={pending} autoFocus>Подтвердить выбор</button>
                    <button className="btn" type="button" onClick={() => setConfirming(false)}>Отмена</button>
                  </>
                ) : (
                  <button className="btn main" type="button" onClick={() => setConfirming(true)}>Выбрать победителя</button>
                )}
              </>
            )}
          </form>
        </aside>
      </div>
    </>
  );
}
