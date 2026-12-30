import type { Metadata } from "next";
import Link from "next/link";
import { Shell } from "@/components/shell";
import { getDb } from "@/lib/db";
import { dateTime, days, money } from "@/lib/format";
import { RESULTS } from "@/lib/results";
import { requireUser } from "@/lib/session";
import { myBids } from "@/lib/tenders";

export const metadata: Metadata = { title: "Мои предложения" };

export default async function Page() {
  const user = await requireUser("supplier");
  const now = Date.now();
  const rows = myBids(getDb(), user, now);
  return (
    <Shell user={user} path="/bids">
      <h1>Мои предложения</h1>
      {rows.length ? (
        <div className="card scroll">
          <table style={{ minWidth: 860 }}>
            <thead><tr><th scope="col">Тендер</th><th scope="col" className="n">Моя сумма</th><th scope="col" className="n">Срок</th><th scope="col" className="n">Отсрочка</th><th scope="col">Приём до</th><th scope="col">Итог</th></tr></thead>
            <tbody>
              {rows.map(({ tender, bid, stage, result }) => bid && (
                <tr key={tender.id}>
                  <th scope="row"><Link href={`/market/${tender.id}`}>{tender.title}</Link></th>
                  <td className="n">{money(bid.amount)}</td><td className="n">{days(bid.days)}</td><td className="n">{days(bid.defer)}</td>
                  <td>{dateTime(tender.deadline, now)}</td>
                  <td>{stage === "open" ? "Можно изменить" : result === "won" ? <strong className="ok">{RESULTS.won}</strong> : RESULTS[result ?? "wait"]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <div className="card between"><strong>Предложений пока нет</strong><Link className="btn main" href="/market">Найти тендер</Link></div>}
    </Shell>
  );
}
