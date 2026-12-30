"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main>
      <section className="card stack login">
        <h1>Страница не открылась</h1>
        <p>Попробуйте ещё раз. Если не поможет, перезапустите сервис.</p>
        <button className="btn main" onClick={reset}>Попробовать ещё раз</button>
      </section>
    </main>
  );
}
