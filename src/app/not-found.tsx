import Link from "next/link";

export default function NotFound() {
  return (
    <main>
      <section className="card stack login">
        <h1>Страница не найдена</h1>
        <p>Её нет или у вас нет к ней доступа.</p>
        <Link className="btn main" href="/">На главную</Link>
      </section>
    </main>
  );
}
