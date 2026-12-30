import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { answerAction, cancelAction, chooseAction } from "@/app/actions";
import { Comparison } from "@/components/comparison";
import { Conditions } from "@/components/conditions";
import { RefreshAt, TextForm } from "@/components/forms";
import { Shell, TenderHero } from "@/components/shell";
import { getDb } from "@/lib/db";
import { bidsText, dateTime, money } from "@/lib/format";
import { load, requireUser } from "@/lib/session";
import { buyerTender } from "@/lib/tenders";
import { STAGE_NAMES } from "@/lib/types";

export const metadata: Metadata = { title: "Тендер" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("buyer");
  const id = Number((await params).id);
  const now = Date.now();
  const { tender, stage, bids, questions } = load(() => buyerTender(getDb(), user, id, now));
  if (stage === "draft") redirect(`/tenders/${id}/edit`);
  if (stage === "done") redirect(`/tenders/${id}/protocol`);
  const mine = tender.ownerId === user.id;

  const cancel = mine && <TextForm action={cancelAction.bind(null, id)} open="Отменить тендер" label="Причина отмены" submit="Отменить тендер" />;
  const info = (
    <div className="stack">
      <Conditions tender={tender} />
      <section className="card">
        <h2>Вопросы и ответы</h2>
        {questions.length ? (
          <ul className="qa">
            {questions.map((q) => (
              <li key={q.id}>
                <strong className="pre">{q.text}</strong>
                {q.answer !== null ? <p className="pre">{q.answer}</p> : stage === "open"
                  ? <TextForm action={answerAction.bind(null, q.id)} open="Ответить" label="Ответ (виден всем поставщикам)" submit="Отправить ответ" />
                  : <p className="muted">Без ответа</p>}
              </li>
            ))}
          </ul>
        ) : <p style={{ marginTop: 10 }}>Вопросов нет</p>}
      </section>
    </div>
  );

  return (
    <Shell user={user} path="/tenders">
      <TenderHero back={["/tenders", "Все тендеры"]} title={tender.title} stage={STAGE_NAMES[stage]}
        facts={[["Бюджет", money(tender.budget)], ["Количество", tender.quantity], [stage === "open" ? "Приём до" : "Приём закрыт", dateTime(tender.deadline, now)], ["Ответственный", tender.ownerName]]} />
      {stage === "choice" && bids ? (
        <>
          <Comparison action={chooseAction.bind(null, id)} bids={bids} weights={tender.weights} budget={tender.budget} responsible={mine ? null : tender.ownerName} />
          {info}
          {cancel}
        </>
      ) : (
        <div className="split">
          {info}
          <aside className="card stack">
            <RefreshAt ms={tender.deadline - now} />
            <h2>{tender.bidCount ? bidsText(tender.bidCount) : "Предложений пока нет"}</h2>
            <p className="note">Цены будут доступны после {dateTime(tender.deadline, now)}</p>
            {cancel}
          </aside>
        </div>
      )}
    </Shell>
  );
}
