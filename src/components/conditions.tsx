import type { Tender } from "@/lib/types";

export function Conditions({ tender }: { tender: Tender }) {
  const { price, days, defer } = tender.weights;
  return (
    <section className="card">
      <h2>Условия</h2>
      <dl className="list">
        <div><dt>Категория</dt><dd>{tender.category}</dd></div>
        <div><dt>Куда везти</dt><dd>{tender.place}</dd></div>
        <div><dt>Как оценивают</dt><dd>Цена {price}%, срок {days}%, отсрочка {defer}%</dd></div>
        {tender.description && <div><dt>Описание</dt><dd className="pre">{tender.description}</dd></div>}
      </dl>
    </section>
  );
}
