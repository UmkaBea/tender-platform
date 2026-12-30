import type { Metadata } from "next";
import Link from "@/components/link";
import { Shell } from "@/components/shell";
import { getDb } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { journal } from "@/lib/tenders";

export const metadata: Metadata = { title: "Журнал" };

export default async function Page() {
  const user = await requireUser("buyer");
  const now = Date.now();
  return (
    <Shell user={user} path="/journal">
      <h1>Журнал</h1>
      <div className="card scroll">
        <table style={{ minWidth: 760 }}>
          <thead><tr><th scope="col">Дата</th><th scope="col">Тендер</th><th scope="col">Событие</th><th scope="col">Участник</th></tr></thead>
          <tbody>
            {journal(getDb(), user, now).map((j) => (
              <tr key={j.id}><td style={{ whiteSpace: "nowrap" }}>{dateTime(j.at, now)}</td><th scope="row"><Link href={`/tenders/${j.tenderId}`}>{j.title}</Link></th><td>{j.text}</td><td>{j.who ?? "Скрыт до окончания приёма"}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
