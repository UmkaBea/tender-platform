import Link from "@/components/link";

export default function NotFound() {
  return (
    <main>
      <section className="card stack login">
        <h1>Страница не найдена</h1>
        <p>Проверьте адрес или права доступа.</p>
        <Link className="btn main" href="/">На главную</Link>
      </section>
    </main>
  );
}
