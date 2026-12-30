import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Conditions } from "@/components/conditions";
import { PrintButton } from "@/components/forms";
import { Shell, TenderHero } from "@/components/shell";
import { getDb } from "@/lib/db";
import { dateTime, days, money, points } from "@/lib/format";
import { load, requireUser } from "@/lib/session";
import { buyerTender, journal, outcomeOf } from "@/lib/tenders";

export const metadata: Metadata = { title: "Протокол" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("buyer");
  const id = Number((await params).id);
  const now = Date.now();
  const db = getDb();
  const { tender, stage, bids } = load(() => buyerTender(db, user, id, now));
  if (stage !== "done") redirect(`/tenders/${id}`);
  const outcome = outcomeOf(tender, now);
  const winner = bids?.find((b) => b.id === tender.winnerBidId);
  const events = [
    ...journal(db, user, now, id),
    ...(now >= tender.deadline && (!tender.decidedAt || tender.decidedAt >= tender.deadline) ? [{ id: 0, at: tender.deadline, text: "Приём закрыт, цены открыты", who: null }] : []),
  ].sort((a, b) => a.at - b.at || a.id - b.id);

  return (
    <Shell user={user} path="/tenders">
      <TenderHero back={["/tenders", "Все тендеры"]} title={tender.title} stage={outcome === "winner" ? "Завершён" : outcome === "cancelled" ? "Отменён" : "Не состоялся"}
        facts={[["Бюджет", money(tender.budget)], ["Количество", tender.quantity], ["Приём до", dateTime(tender.deadline, now)], ["Ответственный", tender.ownerName]]} />
      <div className="split">
        <div className="stack">
          <h2 style={{ fontSize: 25 }}>Протокол</h2>
          {bids?.length ? (
            <div className="card scroll">
              <table style={{ minWidth: 660 }}>
                <thead><tr><th scope="col">Поставщик</th><th scope="col">Справка</th><th scope="col" className="n">Цена</th><th scope="col" className="n">Срок</th><th scope="col" className="n">Отсрочка</th><th scope="col" className="n">Балл</th></tr></thead>
                <tbody>
                  {bids.map((b) => (
                    <tr key={b.id} className={b.id === winner?.id ? "on" : undefined}>
                      <th scope="row">{b.supplier}</th><td>{b.hasCertificate ? "Есть" : <span className="warn">Нет</span>}</td>
                      <td className="n">{money(b.amount)}</td><td className="n">{days(b.days)}</td><td className="n">{days(b.defer)}</td><td className="n"><strong>{points(b.points.total)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="card">{bids ? "Предложений не было" : `Цены предложений откроются ${dateTime(tender.deadline, now)}`}</p>}
          <Conditions tender={tender} />
          <section className="card">
            <h2>Ход тендера</h2>
            <ol className="list">
              {events.map((e) => <li key={e.id}><time>{dateTime(e.at, now)}</time><strong style={{ fontWeight: 500 }}>{e.who ? `${e.who}: ${e.text[0].toLowerCase()}${e.text.slice(1)}` : e.text}</strong></li>)}
            </ol>
          </section>
        </div>
        <aside className="card stack">
          {winner ? (
            <>
              <div><p className="muted">Победитель</p><p className="big">{winner.supplier}</p></div>
              <dl className="sum"><dt>Сумма</dt><dd>{money(winner.amount)}</dd><dt>Ниже бюджета</dt><dd>{money(tender.budget - winner.amount)}</dd><dt>Выбран</dt><dd>{dateTime(tender.decidedAt!, now)}</dd></dl>
              <div><p className="muted">Причина</p><p className="pre">{tender.reason}</p></div>
            </>
          ) : outcome === "cancelled" ? (
            <><h2>Тендер отменён</h2><div><p className="muted">Причина</p><p className="pre">{tender.reason}</p></div></>
          ) : <><h2>Тендер не состоялся</h2><p>До конца приёма не поступило ни одного предложения.</p></>}
          <PrintButton />
        </aside>
      </div>
    </Shell>
  );
}
