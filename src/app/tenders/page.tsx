import type { Metadata } from "next";
import Link from "next/link";
import { Shell } from "@/components/shell";
import { getDb } from "@/lib/db";
import { bidsText, dateTime, daysLeft, leftText, money } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { buyerTenders, stageOf } from "@/lib/tenders";
import { STAGE_NAMES, type Stage } from "@/lib/types";

export const metadata: Metadata = { title: "Тендеры" };

const STAGES = Object.keys(STAGE_NAMES) as Stage[];
const ORDER: Record<Stage, number> = { choice: 0, open: 1, draft: 2, done: 3 };

export default async function Page({ searchParams }: { searchParams: Promise<{ stage?: string; q?: string }> }) {
  const user = await requireUser("buyer");
  const now = Date.now();
  const params = await searchParams;
  const stage = STAGES.find((s) => s === params.stage);
  const q = String(params.q ?? "").trim();
  const all = buyerTenders(getDb(), user)
    .map((t) => ({ ...t, stage: stageOf(t, now) }))
    .sort((a, b) => ORDER[a.stage] - ORDER[b.stage] || (a.stage === "done" ? b.deadline - a.deadline : a.deadline - b.deadline));
  const rows = all.filter((t) => (!stage || t.stage === stage) && `${t.title} ${t.category}`.toLowerCase().includes(q.toLowerCase()));
  const waiting = all.filter((t) => t.stage === "choice");
  const href = (s?: Stage) => `/tenders?${new URLSearchParams({ ...(s && { stage: s }), ...(q && { q }) })}`;

  return (
    <Shell user={user} path="/tenders" action={<Link className="btn main" href="/tenders/new">Объявить тендер</Link>}>
      <section className="hero">
        <h1>{waiting.length ? "Пора выбрать победителя" : "Тендеры"}</h1>
        {waiting.length ? (
          <div className="row" style={{ marginTop: 18, gap: 16 }}>
            {waiting.slice(0, 3).map((t) => (
              <div className="wait" key={t.id}>
                <h3 style={{ fontSize: 18 }}>{t.title}</h3>
                <div className="between"><span>{bidsText(t.bidCount)}</span><Link className="more" href={`/tenders/${t.id}`} aria-label={`Сравнить: ${t.title}`}>Сравнить</Link></div>
              </div>
            ))}
          </div>
        ) : <p style={{ marginTop: 10 }}>Сейчас решений от вас никто не ждёт</p>}
      </section>
      <div className="between">
        <nav className="row" aria-label="Этап">
          <Link className="pill" href={href()} aria-current={stage ? undefined : "true"}>Все <strong>{all.length}</strong></Link>
          {STAGES.map((s) => (
            <Link className="pill" key={s} href={href(s)} aria-current={s === stage ? "true" : undefined}>{STAGE_NAMES[s]} <strong>{all.filter((t) => t.stage === s).length}</strong></Link>
          ))}
        </nav>
        <form className="field filter" role="search">
          {stage && <input type="hidden" name="stage" value={stage} />}
          <input type="search" name="q" defaultValue={q} aria-label="Поиск тендера" placeholder="Название или категория" />
        </form>
      </div>
      {rows.length ? (
        <div className="card scroll">
          <table style={{ minWidth: 980 }}>
            <thead><tr><th scope="col">Тендер</th><th scope="col">Этап</th><th scope="col" className="n">Бюджет</th><th scope="col">Срок подачи</th><th scope="col" className="n">Предложения</th><th scope="col">Ответственный</th></tr></thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <th scope="row"><Link href={t.stage === "draft" ? `/tenders/${t.id}/edit` : `/tenders/${t.id}`}>{t.title}</Link></th>
                  <td>{STAGE_NAMES[t.stage]}</td>
                  <td className="n">{t.budget ? money(t.budget) : "Не указан"}</td>
                  <td>{!t.deadline ? "Не назначен" : t.stage === "open" && daysLeft(t.deadline, now) <= 1 ? <span className="warn">{leftText(t.deadline, now)}</span> : dateTime(t.deadline, now)}</td>
                  <td className="n">{t.bidCount}</td>
                  <td>{t.ownerName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card between"><strong>Ничего не нашлось</strong><Link className="btn" href="/tenders">Показать все</Link></div>
      )}
    </Shell>
  );
}
