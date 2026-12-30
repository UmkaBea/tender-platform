import { expect, test } from "vitest";
import { points } from "../src/lib/format";
import { scoreBids } from "../src/lib/scoring";

const weights = { price: 70, days: 20, defer: 10 };
const bid = (id: number, amount: number, days: number, defer: number, updatedAt = id) => ({ id, supplierId: id, amount, days, defer, updatedAt });

test("баллы совпадают с примером из требований", () => {
  const scored = scoreBids([bid(4, 5160000, 21, 0), bid(3, 5520000, 14, 14), bid(1, 5400000, 10, 30), bid(2, 5800000, 9, 30)], weights);
  expect(scored.map((b) => [b.id, points(b.points.total)])).toEqual([[1, "94,9"], [2, "92,3"], [3, "83,0"], [4, "78,6"]]);
});
test("отсрочки нет ни у кого: 0 баллов, без ошибки", () => {
  const scored = scoreBids([bid(1, 100, 5, 0), bid(2, 200, 5, 0)], weights);
  expect(scored.map((b) => b.points)).toEqual([{ price: 70, days: 20, defer: 0, total: 90 }, { price: 35, days: 20, defer: 0, total: 55 }]);
});
test("при равных баллах выше меньшая цена, затем ранняя подача", () => {
  // Весь вес на сроке, поэтому балл одинаковый при разной цене.
  const onlyDays = { price: 0, days: 100, defer: 0 };
  expect(scoreBids([bid(1, 300, 5, 0), bid(2, 200, 5, 0)], onlyDays).map((b) => b.id)).toEqual([2, 1]);
  expect(scoreBids([bid(1, 200, 5, 0, 20), bid(2, 200, 5, 0, 10)], onlyDays).map((b) => b.id)).toEqual([2, 1]);
});
test("без предложений список пуст", () => expect(scoreBids([], weights)).toEqual([]));
