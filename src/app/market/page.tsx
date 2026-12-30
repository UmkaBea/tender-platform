import type { Metadata } from "next";
import Link from "next/link";
import { saveAction } from "@/app/actions";
import { Shell } from "@/components/shell";
import { getDb } from "@/lib/db";
import { daysLeft, leftText, money } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { openTenders } from "@/lib/tenders";
import { CATEGORIES } from "@/lib/types";

export const metadata: Metadata = { title: "Найти тендер" };

export default async function Page({ searchParams }: { searchParams: Promise<{ cat?: string; q?: string; sort?: string }> }) {
  const user = await requireUser("supplier");
  const now = Date.now();
  const params = await searchParams;
  const cat = String(params.cat ?? "");
  const q = String(params.q ?? "").trim();
  const bySum = params.sort === "sum";
  const all = openTenders(getDb(), user, now);
  const rows = all
    .filter((t) => (!cat || (cat === "saved" ? t.saved : t.category === cat)) && `${t.title} ${t.category}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (bySum ? b.budget - a.budget : a.deadline - b.deadline));
  const href = (next: { cat?: string; sort?: string }) => {
    const merged = { cat, q, sort: bySum ? "sum" : "", ...next };
    return `/market?${new URLSearchParams(Object.entries(merged).filter(([, v]) => v))}`;
  };

  return (
    <Shell user={user} path="/market">
      <section className="hero">
        <h1>Найдите тендер для своей компании</h1>
        <form className="search" role="search">
          {cat && <input type="hidden" name="cat" value={cat} />}
          {bySum && <input type="hidden" name="sort" value="sum" />}
          <input type="search" name="q" defaultValue={q} aria-label="Поиск тендера" placeholder="Название или категория" />
          <button className="btn main">Найти</button>
        </form>
      </section>
      <nav className="row" aria-label="Категория">
        {[["", "Все тендеры"], ...CATEGORIES.map((c) => [c, c]), ["saved", "Сохранённые"]].map(([value, name]) => (
          <Link className="pill" key={value} href={href({ cat: value })} aria-current={value === cat ? "true" : undefined}>{name}</Link>
        ))}
      </nav>
      <div className="between">
        <h2 style={{ fontSize: 25 }}>Открытые тендеры</h2>
        <Link className="link more" href={href({ sort: bySum ? "" : "sum" })}>Сортировка: {bySum ? "сначала крупные" : "сначала срочные"}</Link>
      </div>
      {rows.length ? (
        <div className="cards">
          {rows.map((t) => (
            <article className="card tender" key={t.id}>
              <div className="between">
                <span className="tag">{t.category}</span>
                <form action={saveAction.bind(null, t.id)}>
                  <button className="mark" aria-pressed={t.saved} aria-label={`Сохранить: ${t.title}`}><svg width="24" height="24" aria-hidden="true"><path d="M6 3h12v18l-6-4.500L6 21z" /></svg></button>
                </form>
              </div>
              <h3 style={{ marginTop: 8 }}>{t.title}</h3>
              <p className="muted">{t.quantity}, {t.place}</p>
              <p className="big">{money(t.budget)}</p>
              <footer className="between">
                <span className={daysLeft(t.deadline, now) <= 1 ? "warn" : "muted"}>{leftText(t.deadline, now)}</span>
                <Link className="more" href={`/market/${t.id}`} aria-label={`${t.mine ? "Моё предложение" : "Подробнее"}: ${t.title}`}>{t.mine ? "Моё предложение" : "Подробнее"}</Link>
              </footer>
            </article>
          ))}
        </div>
      ) : (
        <div className="card between">
          <strong>{cat === "saved" && !q ? "Сохранённых тендеров пока нет" : "Ничего не нашлось"}</strong>
          <Link className="btn" href="/market">Показать все</Link>
        </div>
      )}
    </Shell>
  );
}
