import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/forms";
import { currentUser } from "@/lib/session";
import { loginAction } from "../actions";

export const metadata: Metadata = { title: "Вход" };

export default async function Page() {
  if (await currentUser()) redirect("/");
  return (
    <main>
      <section className="card stack login">
        <strong className="logo ok">tender.</strong>
        <h1>Вход</h1>
        <LoginForm action={loginAction} />
      </section>
    </main>
  );
}
