import { expect, test } from "vitest";
import { dateInput, dateTime, days, leftText, money, parseLocal, parseWhole, timeInput } from "../src/lib/format";
import { NOW } from "./helpers";

test("сумма читается с пробелами и без, сокращения не принимаются", () => {
  for (const ok of ["2200000", "2 200 000", "2\u00a0200\u00a0000", " 2 200 000 ₸"]) expect(parseWhole(ok)).toBe(2200000);
  for (const bad of ["2,2 млн", "2.5", "-5", "", "1e6"]) expect(parseWhole(bad)).toBeNull();
});
test("сумма пишется полностью", () => expect(money(5400000)).toBe("5\u00a0400\u00a0000\u00a0₸"));
test("время по Казахстану туда и обратно", () => {
  const ms = parseLocal("2027-01-12", "18:00")!;
  expect(ms).toBe(Date.UTC(2027, 0, 12, 13, 0));
  expect([dateInput(ms), timeInput(ms), dateTime(ms, NOW)]).toEqual(["2027-01-12", "18:00", "12 января, 18:00"]);
  expect(parseLocal("2027-02-31", "10:00")).toBeNull();
  expect(parseLocal("", "10:00")).toBeNull();
});
test("склонения", () => {
  expect([1, 2, 5, 11, 21, 0].map(days)).toEqual(["1 день", "2 дня", "5 дней", "11 дней", "21 день", "Нет"]);
  expect(leftText(parseLocal("2026-12-31", "09:00")!, NOW)).toBe("Остался 1 день");
  expect(leftText(parseLocal("2026-12-30", "18:00")!, NOW)).toBe("Сегодня до 18:00");
});
