import { beforeEach, describe, expect, test } from "vitest";
import type { DB } from "../src/lib/db";
import { NotFoundError } from "../src/lib/errors";
import { points } from "../src/lib/format";
import { certificate, saveCertificate } from "../src/lib/suppliers";
import * as t from "../src/lib/tenders";
import type { User } from "../src/lib/types";
import { MIN, NOW, freshDb, idOf, input, user } from "./helpers";

let db: DB, asel: User, timur: User, pallet: User, steples: User;
beforeEach(() => {
  db = freshDb();
  [asel, timur, pallet, steples] = ["asel", "timur", "palletprom", "steples"].map((l) => user(db, l));
});
const LATER = NOW + 61 * MIN; // срок из input() уже прошёл
const bid = (amount = "900 000", days = "10", defer = "30") => ({ amount, days, defer });

test("базовый сценарий от объявления до протокола", () => {
  const id = t.saveTender(db, asel, input(), true, NOW);
  expect(t.openTenders(db, pallet, NOW).map((x) => x.id)).toContain(id);
  t.askQuestion(db, pallet, id, "Какой размер?", NOW + MIN);
  t.answerQuestion(db, asel, t.buyerTender(db, asel, id, NOW).questions[0].id, "Девятый", NOW + 2 * MIN);
  expect(t.supplierTender(db, steples, id, NOW + 3 * MIN).questions[0].answer).toBe("Девятый");
  t.submitBid(db, pallet, id, bid(), NOW + 4 * MIN);
  t.submitBid(db, steples, id, bid("800 000"), NOW + 5 * MIN);
  const { bids, stage } = t.buyerTender(db, asel, id, LATER);
  expect(stage).toBe("choice");
  expect(bids!.map((b) => b.supplier)).toEqual(["СтепьЛес", "ПаллетПром"]);
  t.chooseWinner(db, asel, id, bids![0].id, "", LATER);
  expect(t.buyerTender(db, asel, id, LATER).tender).toMatchObject({ status: "finished", reason: "Лучший балл", decidedAt: LATER });
  expect(t.supplierTender(db, steples, id, LATER).result).toBe("won");
  expect(t.supplierTender(db, pallet, id, LATER).result).toBe("lost");
  expect(t.journal(db, asel, LATER, id).map((j) => j.text).reverse()).toEqual([
    "Тендер объявлен", "Задан вопрос", "Дан ответ на вопрос", "Подано предложение", "Подано предложение", "Выбран победитель: СтепьЛес",
  ]);
});

test("данные примера дают баллы из требований", () => {
  const { bids } = t.buyerTender(db, asel, idOf(db, "Паллеты"), NOW);
  expect(bids!.map((b) => [b.supplier, points(b.points.total), b.hasCertificate])).toEqual([
    ["ПаллетПром", "94,9", true], ["СтепьЛес", "92,3", true], ["Восток Тара", "83,0", true], ["Тара Сервис", "78,6", false],
  ]);
});

describe("закрытые цены", () => {
  test("до конца приёма закупщик получает только количество", () => {
    const id = t.saveTender(db, asel, input(), true, NOW);
    t.submitBid(db, pallet, id, bid("912 345"), NOW + MIN);
    const seen = t.buyerTender(db, asel, id, NOW + 2 * MIN);
    expect(seen.bids).toBeNull();
    expect(seen.tender.bidCount).toBe(1);
    const all = JSON.stringify([seen, t.buyerTenders(db, asel), t.journal(db, asel, NOW + 2 * MIN)]);
    expect(all).not.toContain("912345");
    expect(t.journal(db, asel, NOW + 2 * MIN, id)[0]).toMatchObject({ text: "Подано предложение", who: null });
    expect(t.journal(db, asel, LATER, id)[0].who).toBe("ПаллетПром");
  });
  test("у отменённого до срока тендера цены не открываются раньше срока", () => {
    const id = t.saveTender(db, asel, input(), true, NOW);
    t.submitBid(db, pallet, id, bid(), NOW);
    t.cancelTender(db, asel, id, "Закупка не нужна", NOW + MIN);
    expect(t.buyerTender(db, asel, id, NOW + 2 * MIN).bids).toBeNull();
  });
  test("поставщик не видит чужих предложений, их числа и победителя", () => {
    const id = idOf(db, "Паллеты");
    const before = t.buyerTender(db, asel, id, NOW).bids!;
    t.chooseWinner(db, asel, id, before[0].id, "", NOW);
    const seen = JSON.stringify(t.supplierTender(db, steples, id, NOW));
    for (const secret of ["5400000", "5520000", "5160000", "ПаллетПром", `"winnerBidId":${before[0].id}`]) expect(seen).not.toContain(secret);
  });
});

describe("подача предложения", () => {
  let id: number;
  beforeEach(() => { id = t.saveTender(db, asel, input(), true, NOW); });

  test("до срока можно изменить, предложение остаётся одно", () => {
    t.submitBid(db, pallet, id, bid(), NOW);
    t.submitBid(db, pallet, id, bid("850 000"), NOW + MIN);
    expect(t.supplierTender(db, pallet, id, NOW).bid!.amount).toBe(850000);
    expect(t.buyerTender(db, asel, id, LATER).bids).toHaveLength(1);
  });
  test("ровно в срок приём уже закрыт", () => {
    const deadline = NOW + 60 * MIN;
    t.submitBid(db, pallet, id, bid(), deadline - 1);
    expect(() => t.submitBid(db, pallet, id, bid("1"), deadline)).toThrow("Приём закрыт");
    expect(() => t.askQuestion(db, pallet, id, "?", deadline)).toThrow("Приём закрыт");
  });
  test.each([
    [bid("2,2 млн"), "Укажите сумму цифрами"], [bid("0"), "Укажите сумму цифрами"], [bid("1 000 001"), "больше бюджета"],
    [bid("900 000", "0"), "срок поставки"], [bid("900 000", "5", ""), "отсрочку"], [bid("900 000", "5", "-1"), "отсрочку"],
  ])("неверные значения %j", (values, message) => {
    expect(() => t.submitBid(db, pallet, id, values, NOW)).toThrow(message);
    expect(t.supplierTender(db, pallet, id, NOW).bid).toBeNull();
  });
  test("сумма ровно в бюджет подходит", () => t.submitBid(db, pallet, id, bid("1 000 000"), NOW));
});

describe("объявление", () => {
  test.each([
    [{ title: " " }, "название"], [{ quantity: "" }, "количество"], [{ budget: "" }, "бюджет"], [{ budget: "0" }, "бюджет"], [{ place: "" }, "место поставки"],
    [{ time: "10:00" }, "уже прошла"], [{ date: "" }, "дату и время"], [{ price: "60" }, "сейчас 90"], [{ price: "-1" }, "целые числа"],
    [{ category: "Другое" }, "категорию"],
  ])("не объявляется: %j", (over, message) => {
    expect(() => t.saveTender(db, asel, input(over), true, NOW)).toThrow(message);
  });
  test("черновик можно сохранить неполным, потом объявить, после этого условия не меняются", () => {
    const id = t.saveTender(db, asel, input({ budget: "", quantity: "", price: "50" }), false, NOW);
    expect(() => t.supplierTender(db, pallet, id, NOW)).toThrow(NotFoundError);
    expect(() => t.submitBid(db, pallet, id, bid(), NOW)).toThrow(NotFoundError);
    expect(() => t.saveTender(db, timur, input(), true, NOW, id)).toThrow("только ответственному: Асель Н.");
    t.saveTender(db, asel, input(), true, NOW, id);
    expect(() => t.saveTender(db, asel, input({ budget: "5" }), false, NOW, id)).toThrow("менять нельзя");
  });
});

describe("выбор победителя", () => {
  let id: number, bids: t.ScoredBid[];
  beforeEach(() => { id = idOf(db, "Паллеты"); bids = t.buyerTender(db, asel, id, NOW).bids!; });

  test("не лучший балл только с причиной", () => {
    expect(() => t.chooseWinner(db, asel, id, bids[3].id, "  ", NOW)).toThrow("Укажите обоснование");
    t.chooseWinner(db, asel, id, bids[3].id, "Минимальная цена", NOW);
    expect(t.buyerTender(db, asel, id, NOW).tender).toMatchObject({ winnerBidId: bids[3].id, reason: "Минимальная цена" });
  });
  test("второй раз выбрать нельзя", () => {
    t.chooseWinner(db, asel, id, bids[0].id, "", NOW);
    expect(() => t.chooseWinner(db, asel, id, bids[1].id, "Другой", NOW)).toThrow("уже завершён");
    expect(() => t.cancelTender(db, asel, id, "Передумали", NOW)).toThrow("нельзя отменить");
    expect(t.buyerTender(db, asel, id, NOW).tender.winnerBidId).toBe(bids[0].id);
  });
  test("выбирает только ответственному, предложение должно быть из этого тендера", () => {
    expect(() => t.chooseWinner(db, timur, id, bids[0].id, "", NOW)).toThrow("только ответственному");
    const other = t.buyerTender(db, asel, idOf(db, "Охрана"), NOW).bids![0];
    expect(() => t.chooseWinner(db, asel, id, other.id, "", NOW)).toThrow(NotFoundError);
  });
  test("пока идёт приём, выбирать рано", () => {
    const open = idOf(db, "Стрейч");
    const row = db.prepare("SELECT id FROM bids WHERE tender_id = ?").get(open)!;
    expect(() => t.chooseWinner(db, asel, open, row.id as number, "", NOW)).toThrow("после окончания приёма");
  });
});

test("без предложений тендер не состоялся", () => {
  const id = t.saveTender(db, asel, input(), true, NOW);
  const { tender, stage } = t.buyerTender(db, asel, id, LATER);
  expect([stage, t.outcomeOf(tender, LATER)]).toEqual(["done", "failed"]);
});

test("чужая роль не получает данных", () => {
  const id = idOf(db, "Паллеты");
  for (const call of [
    () => t.buyerTender(db, pallet, id, NOW), () => t.buyerTenders(db, pallet), () => t.journal(db, pallet, NOW),
    () => t.saveTender(db, pallet, input(), true, NOW), () => t.chooseWinner(db, pallet, id, 1, "", NOW), () => t.cancelTender(db, pallet, id, "x", NOW),
    () => t.openTenders(db, asel, NOW), () => t.supplierTender(db, asel, id, NOW), () => t.submitBid(db, asel, id, bid(), NOW),
    () => t.supplierTender(db, pallet, idOf(db, "Охрана"), NOW), () => t.buyerTender(db, asel, NaN, NOW),
  ]) expect(call).toThrow(NotFoundError);
});

test("закладка ставится и снимается", () => {
  const id = idOf(db, "Стрейч");
  const saved = () => t.openTenders(db, pallet, NOW).find((x) => x.id === id)!.saved;
  t.toggleSaved(db, pallet, id);
  expect(saved()).toBe(true);
  t.toggleSaved(db, pallet, id);
  expect(saved()).toBe(false);
});

test("справка: тип по содержимому, чужую поставщик не откроет", () => {
  const tara = user(db, "taraservis");
  expect(() => saveCertificate(db, tara, "a.pdf", Buffer.from("<script>"), NOW)).toThrow("PDF, JPG, PNG");
  saveCertificate(db, tara, "a.pdf", Buffer.from("%PDF-1.4"), NOW);
  expect(certificate(db, asel, tara.supplierId!).type).toBe("application/pdf");
  expect(() => certificate(db, pallet, tara.supplierId!)).toThrow(NotFoundError);
});
