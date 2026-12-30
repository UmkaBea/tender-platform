import type { Metadata } from "next";
import { certificateAction } from "@/app/actions";
import { CertificateForm } from "@/components/forms";
import { Shell } from "@/components/shell";
import { getDb } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { load, requireUser } from "@/lib/session";
import { myCompany } from "@/lib/suppliers";

export const metadata: Metadata = { title: "Моя компания" };

export default async function Page() {
  const user = await requireUser("supplier");
  const company = load(() => myCompany(getDb(), user));
  return (
    <Shell user={user} path="/company">
      <h1>{company.name}</h1>
      <div className="split">
        <section className="card">
          <h2>О компании</h2>
          <dl className="list"><div><dt>БИН</dt><dd>{company.bin}</dd></div><div><dt>Категории</dt><dd>{company.categories.join(", ")}</dd></div></dl>
        </section>
        <section className="card stack">
          <h2>Справка об отсутствии налоговой задолженности</h2>
          {company.certificateAt ? <p><a href={`/certificate/${company.id}`}>{company.certificateName}</a>, загружена {dateTime(company.certificateAt)}</p>
            : <p className="warn">Справка не загружена. Заказчик увидит отметку «Нет справки».</p>}
          <CertificateForm key={company.certificateAt} action={certificateAction} has={Boolean(company.certificateAt)} />
        </section>
      </div>
    </Shell>
  );
}
