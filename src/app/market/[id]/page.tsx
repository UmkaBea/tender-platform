import type { Metadata } from "next";
import { askAction, bidAction } from "@/app/actions";
import { BidForm, BidSummary } from "@/components/bid-form";
import { Conditions } from "@/components/conditions";
import { RefreshAt, TextForm } from "@/components/forms";
import { Shell, TenderHero } from "@/components/shell";
import { getDb } from "@/lib/db";
import { dateTime, money } from "@/lib/format";
import { load, requireUser } from "@/lib/session";
import { supplierTender } from "@/lib/tenders";
import { STAGE_NAMES } from "@/lib/types";
import { RESULTS } from "@/lib/results";

export const metadata: Metadata = { title: "Тендер" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("supplier");
  const id = Number((await params).id);
  const now = Date.now();
  const { tender, stage, bid, result, questions } = load(() => supplierTender(getDb(), user, id, now));
  const until = dateTime(tender.deadline, now);

  return (
    <Shell user={user} path={bid && stage !== "open" ? "/bids" : "/market"}>
      <TenderHero back={bid && stage !== "open" ? ["/bids", "Мои предложения"] : ["/market", "Все открытые тендеры"]} title={tender.title} stage={STAGE_NAMES[stage]}
        facts={[["Бюджет", money(tender.budget)], ["Количество", tender.quantity], [stage === "open" ? "Подать до" : "Приём до", until]]} />
      <div className="split">
        <div className="stack">
          <Conditions tender={tender} />
          <section className="card stack">
            <h2>Вопросы и ответы</h2>
            {questions.length ? <ul className="qa">{questions.map((q) => <li key={q.id}><strong className="pre">{q.text}</strong><p className={q.answer === null ? "muted" : "pre"}>{q.answer ?? "Ответа пока нет"}</p></li>)}</ul> : <p>Вопросов нет</p>}
            {stage === "open" && <TextForm action={askAction.bind(null, id)} open="Задать вопрос" label="Вопрос (название вашей компании не показывается)" submit="Отправить вопрос" />}
          </section>
        </div>
        {stage === "open" ? (
          <aside><RefreshAt ms={tender.deadline - now} /><BidForm action={bidAction.bind(null, id)} bid={bid} until={until} /></aside>
        ) : bid && (
          <aside className="card stack">
            <h2>{RESULTS[result ?? "wait"]}</h2>
            <BidSummary bid={bid} />
            {result === "cancelled" && <div><p className="muted">Причина отмены</p><p className="pre">{tender.reason}</p></div>}
          </aside>
        )}
      </div>
    </Shell>
  );
}
