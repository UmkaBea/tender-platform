"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main>
      <section className="card stack login">
        <h1>Ошибка загрузки</h1>
        <p>Не удалось загрузить данные.</p>
        <button className="btn main" onClick={reset}>Обновить</button>
      </section>
    </main>
  );
}
