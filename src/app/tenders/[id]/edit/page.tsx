import type { Metadata } from "next";
import Link from "@/components/link";
import { redirect } from "next/navigation";
import { saveTenderAction } from "@/app/actions";
import { Shell } from "@/components/shell";
import { TenderForm } from "@/components/tender-form";
import { getDb } from "@/lib/db";
import { dateInput, money, timeInput } from "@/lib/format";
import { load, requireUser } from "@/lib/session";
import { buyerTender } from "@/lib/tenders";

export const metadata: Metadata = { title: "Черновик" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("buyer");
  const id = Number((await params).id);
  const { tender: t } = load(() => buyerTender(getDb(), user, id, Date.now()));
  if (t.status !== "draft") redirect(`/tenders/${id}`);
  const { price, days, defer } = t.weights;
  const initial = {
    title: t.title, category: t.category, quantity: t.quantity, place: t.place, description: t.description,
    budget: t.budget ? money(t.budget).replace(/\s₸$/, "") : "",
    date: t.deadline ? dateInput(t.deadline) : "", time: t.deadline ? timeInput(t.deadline) : "18:00",
    price: String(price), days: String(days), defer: String(defer),
  };
  return (
    <Shell user={user} path="/tenders">
      <section className="hero"><Link className="back" href="/tenders">Все тендеры</Link><h1>Черновик</h1></section>
      {t.ownerId === user.id ? <TenderForm action={saveTenderAction.bind(null, id)} initial={initial} /> : (
        <section className="card stack"><h2>{t.title}</h2><p>Изменить черновик может только ответственный: {t.ownerName}</p></section>
      )}
    </Shell>
  );
}
