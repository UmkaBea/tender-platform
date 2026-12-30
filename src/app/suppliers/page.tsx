import type { Metadata } from "next";
import { Shell } from "@/components/shell";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { suppliers } from "@/lib/suppliers";

export const metadata: Metadata = { title: "Поставщики" };

export default async function Page() {
  const user = await requireUser("buyer");
  return (
    <Shell user={user} path="/suppliers">
      <h1>Поставщики</h1>
      <div className="card scroll">
        <table style={{ minWidth: 680 }}>
          <thead><tr><th scope="col">Компания</th><th scope="col">БИН</th><th scope="col">Категории</th><th scope="col">Справка об отсутствии налоговой задолженности</th></tr></thead>
          <tbody>
            {suppliers(getDb(), user).map((s) => (
              <tr key={s.id}><th scope="row">{s.name}</th><td>{s.bin}</td><td>{s.categories.join(", ")}</td><td>{s.certificateName ? <a href={`/certificate/${s.id}`}>Открыть</a> : <span className="warn">Нет справки</span>}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
