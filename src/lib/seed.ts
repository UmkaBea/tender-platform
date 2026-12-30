import { hashPassword } from "./auth";
import type { DB } from "./db";
import { dateInput } from "./format";

/** Пароль всех учёток примера. Компании, люди и БИН вымышлены. */
export const DEMO_PASSWORD = "tender2026";

const BUYERS = [["asel", "Асель Н."], ["timur", "Тимур К."], ["dana", "Дана С."]];
const SUPPLIERS: [login: string, name: string, bin: string, categories: string, certificate: boolean][] = [
  ["palletprom", "ПаллетПром", "000000000001", "Упаковка", true],
  ["steples", "СтепьЛес", "000000000002", "Упаковка,Оборудование", true],
  ["vostok", "Восток Тара", "000000000003", "Упаковка,Техника", true],
  ["taraservis", "Тара Сервис", "000000000004", "Упаковка,Услуги", false],
];
const CERTIFICATE = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 120]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n" +
    "4 0 obj<</Length 52>>stream\nBT /F1 16 Tf 30 60 Td (Demo certificate, not real) Tj ET\nendstream endobj\n" +
    "5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF",
);

type Demo = {
  t: [title: string, category: string, quantity: string, place: string, budget: number, owner: number];
  /** Срок приёма: через сколько дней, в 18:00. Для черновика null. */
  due: number | null;
  /** Сумма, срок, отсрочка по порядку поставщиков. */
  bids?: ([number, number, number] | null)[];
  winner?: { supplier: number; reason: string };
  description?: string;
  questions?: [string, string | null][];
};
const TENDERS: Demo[] = [
  { t: ["Картриджи и бумага", "Оборудование", "120 наборов", "Алматы, офис", 1100000, 3], due: -12, bids: [null, [1040000, 5, 14], [990000, 6, 14], null], winner: { supplier: 3, reason: "Лучший балл" } },
  { t: ["Стеллажи складские", "Оборудование", "40 шт.", "Астана, склад", 11300000, 3], due: null },
  { t: ["Ремонт погрузчиков", "Техника", "6 машин", "Алматы, склад", 3800000, 2], due: null },
  { t: ["Топливо для автопарка", "Топливо", "60 000 литров", "Алматы, автобаза", 18500000, 2], due: 21, bids: [null, null, [18100000, 3, 14], null] },
  { t: ["Уборка склада", "Услуги", "8 000 м² на год", "Астана, склад", 9600000, 3], due: 16, bids: [null, null, null, [9100000, 7, 30]] },
  { t: ["Гофрокороба 600×400", "Упаковка", "9 000 шт.", "Алматы, склад", 3150000, 3], due: 15, bids: [[2980000, 12, 30], [3050000, 9, 14], null, null] },
  {
    t: ["Стрейч-плёнка 500 мм", "Упаковка", "1 200 рулонов", "Алматы, склад", 2400000, 1],
    due: 13,
    bids: [null, [2310000, 8, 14], [2250000, 12, 30], null],
    description: "Прозрачная плёнка для ручной обмотки паллет. Поставка одной или двумя партиями.",
    questions: [
      ["Можно ли поставить двумя партиями?", "Да, вторую не позже 10 дней после первой."],
      ["Какая толщина плёнки нужна?", null],
    ],
  },
  { t: ["Скотч упаковочный", "Упаковка", "2 000 рулонов", "Астана, склад", 860000, 1], due: 10, bids: [[810000, 5, 14], null, null, null] },
  { t: ["Аренда погрузчиков", "Техника", "4 машины на год", "Алматы, склад", 7200000, 2], due: 1, bids: [null, null, [6900000, 4, 30], null] },
  { t: ["Охрана терминала", "Услуги", "3 поста на год", "Алматы, терминал", 14000000, 2], due: -4, bids: [null, [13800000, 10, 30], null, [13200000, 14, 14]] },
  {
    t: ["Паллеты деревянные 1200×800", "Упаковка", "2 000 шт.", "Алматы, склад", 6000000, 1],
    due: -2,
    bids: [[5400000, 10, 30], [5800000, 9, 30], [5520000, 14, 14], [5160000, 21, 0]],
    description: "Новые паллеты, нагрузка до 1 500 кг, влажность дерева не выше 22%.",
    questions: [["Нужна ли термообработка?", "Нет, паллеты только для перевозок внутри страны."]],
  },
];

const HOUR = 3600_000;
const DAY = 24 * HOUR;

export function seed(db: DB, now: number) {
  const addUser = db.prepare("INSERT INTO users (login, password, name, role, supplier_id) VALUES (?, ?, ?, ?, ?)");
  const password = hashPassword(DEMO_PASSWORD);
  for (const [login, name] of BUYERS) addUser.run(login, password, name, "buyer", null);
  SUPPLIERS.forEach(([login, name, bin, categories, hasCertificate], i) => {
    db.prepare(
      "INSERT INTO suppliers (name, bin, categories, certificate, certificate_name, certificate_type, certificate_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(name, bin, categories, ...(hasCertificate ? [CERTIFICATE, "spravka.pdf", "application/pdf", now - 30 * DAY] : [null, null, null, null]));
    addUser.run(login, password, name, "supplier", i + 1);
  });

  const today18 = Date.parse(`${dateInput(now)}T18:00:00+05:00`);
  const log = db.prepare("INSERT INTO journal (tender_id, user_id, text, at) VALUES (?, ?, ?, ?)");
  for (const { t, due, bids = [], winner, description = "", questions = [] } of TENDERS) {
    const [title, category, quantity, place, budget, owner] = t;
    const deadline = due === null ? 0 : today18 + due * DAY;
    const published = due === null ? null : Math.min(deadline - 14 * DAY, now - 3 * DAY) - 8 * HOUR;
    const id = Number(
      db
        .prepare(
          `INSERT INTO tenders (title, category, quantity, place, description, budget, deadline, w_price, w_days, w_defer, status, owner_id, published_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 70, 20, 10, ?, ?, ?)`,
        )
        .run(title, category, quantity, place, description, budget, deadline, due === null ? "draft" : "open", owner, published).lastInsertRowid,
    );
    if (published === null) {
      log.run(id, owner, "Черновик создан", now - 2 * DAY);
      continue;
    }
    log.run(id, owner, "Тендер объявлен", published);
    questions.forEach(([text, answer], i) => {
      const at = published + (i + 1) * 5 * HOUR;
      db.prepare("INSERT INTO questions (tender_id, supplier_id, text, asked_at, answer) VALUES (?, ?, ?, ?, ?)").run(id, i + 1, text, at, answer);
      log.run(id, BUYERS.length + i + 1, "Задан вопрос", at);
      if (answer) log.run(id, owner, "Дан ответ на вопрос", at + HOUR);
    });
    bids.forEach((bid, i) => {
      if (!bid) return;
      const at = published + DAY + i * 3 * HOUR;
      const bidId = db
        .prepare("INSERT INTO bids (tender_id, supplier_id, amount, days, defer, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
        .run(id, i + 1, ...bid, at).lastInsertRowid;
      log.run(id, BUYERS.length + i + 1, "Подано предложение", at);
      if (winner?.supplier === i + 1) {
        const decided = deadline + 16 * HOUR;
        db.prepare("UPDATE tenders SET status = 'finished', winner_bid_id = ?, reason = ?, decided_at = ? WHERE id = ?").run(bidId, winner.reason, decided, id);
        log.run(id, owner, `Выбран победитель: ${SUPPLIERS[i][1]}`, decided);
      }
    });
  }
}
