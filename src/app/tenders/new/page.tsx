import type { Metadata } from "next";
import Link from "@/components/link";
import { saveTenderAction } from "@/app/actions";
import { Shell } from "@/components/shell";
import { TenderForm } from "@/components/tender-form";
import { dateInput } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { CATEGORIES } from "@/lib/types";

export const metadata: Metadata = { title: "Новый тендер" };

export default async function Page() {
  const user = await requireUser("buyer");
  const initial = {
    title: "", category: CATEGORIES[0], quantity: "", place: "", description: "", budget: "",
    date: dateInput(Date.now() + 14 * 86400_000), time: "18:00", price: "70", days: "20", defer: "10",
  };
  return (
    <Shell user={user} path="/tenders">
      <section className="hero"><Link className="back" href="/tenders">Все тендеры</Link><h1>Новый тендер</h1></section>
      <TenderForm action={saveTenderAction.bind(null, undefined)} initial={initial} />
    </Shell>
  );
}
