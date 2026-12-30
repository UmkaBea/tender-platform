import Link from "@/components/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/actions";
import type { User } from "@/lib/types";

const MENU = {
  buyer: [["/tenders", "Тендеры"], ["/suppliers", "Поставщики"], ["/journal", "Журнал"]],
  supplier: [["/market", "Найти тендер"], ["/bids", "Мои предложения"], ["/company", "Моя компания"]],
};

export function Shell({ user, path, action, children }: { user: User; path: string; action?: ReactNode; children: ReactNode }) {
  return (
    <>
      <header className="top">
        <Link href="/" className="logo">tender.</Link>
        <nav aria-label="Разделы">
          {MENU[user.role].map(([href, name]) => (
            <Link key={href} href={href} aria-current={href === path ? "page" : undefined}>{name}</Link>
          ))}
        </nav>
        <div className="who">
          <span><strong>{user.name}</strong>, {user.role === "buyer" ? "закупщик" : "поставщик"}</span>
          <form action={logoutAction}><button className="link">Выйти</button></form>
          {action}
        </div>
      </header>
      <main>{children}</main>
    </>
  );
}

export function TenderHero({ back, title, stage, facts }: { back: [href: string, text: string]; title: string; stage: string; facts: [string, string][] }) {
  return (
    <section className="hero">
      <Link className="back" href={back[0]}>{back[1]}</Link>
      <div className="title"><h1>{title}</h1><span className="tag">{stage}</span></div>
      <dl className="facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    </section>
  );
}
