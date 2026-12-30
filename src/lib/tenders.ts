import { transaction, type DB } from "./db";
import { NotFoundError, RuleError } from "./errors";
import { parseLocal, parseWhole } from "./format";
import { sameScore, scoreBids } from "./scoring";
import { CATEGORIES, type Bid, type JournalRow, type Question, type Stage, type Tender, type User } from "./types";

type Row = Record<string, unknown>;

const SELECT = `SELECT t.*, u.name AS owner_name, (SELECT COUNT(*) FROM bids b WHERE b.tender_id = t.id) AS bid_count
  FROM tenders t JOIN users u ON u.id = t.owner_id`;

const toTender = (r: Row): Tender => ({
  id: r.id as number,
  title: r.title as string,
  category: r.category as string,
  quantity: r.quantity as string,
  place: r.place as string,
  description: r.description as string,
  budget: r.budget as number,
  deadline: r.deadline as number,
  weights: { price: r.w_price as number, days: r.w_days as number, defer: r.w_defer as number },
  status: r.status as Tender["status"],
  ownerId: r.owner_id as number,
  ownerName: r.owner_name as string,
  publishedAt: r.published_at as number | null,
  decidedAt: r.decided_at as number | null,
  winnerBidId: r.winner_bid_id as number | null,
  reason: r.reason as string,
  bidCount: r.bid_count as number,
});
const toBid = (r: Row): Bid => ({
  id: r.id as number,
  supplierId: r.supplier_id as number,
  amount: r.amount as number,
  days: r.days as number,
  defer: r.defer as number,
  updatedAt: r.updated_at as number,
});

/** Приём закрывается сам: этап считается из срока, фоновая задача не нужна. */
export function stageOf(t: Pick<Tender, "status" | "deadline" | "bidCount">, now: number): Stage {
  if (t.status === "draft") return "draft";
  if (t.status !== "open") return "done";
  if (now < t.deadline) return "open";
  return t.bidCount ? "choice" : "done";
}
export function outcomeOf(t: Tender, now: number): "winner" | "cancelled" | "failed" | null {
  if (t.status === "finished") return "winner";
  if (t.status === "cancelled") return "cancelled";
  return stageOf(t, now) === "done" ? "failed" : null;
}

function find(db: DB, id: number): Tender {
  const row = Number.isSafeInteger(id) ? db.prepare(`${SELECT} WHERE t.id = ?`).get(id) : undefined;
  if (!row) throw new NotFoundError();
  return toTender(row);
}
const log = (db: DB, tenderId: number, user: User, text: string, now: number) =>
  db.prepare("INSERT INTO journal (tender_id, user_id, text, at) VALUES (?, ?, ?, ?)").run(tenderId, user.id, text, now);

function buyerOnly(user: User) {
  if (user.role !== "buyer") throw new NotFoundError();
}
function supplierIdOf(user: User): number {
  if (user.role !== "supplier" || user.supplierId === null) throw new NotFoundError();
  return user.supplierId;
}
function ownerOnly(t: Tender, user: User) {
  buyerOnly(user);
  if (t.ownerId !== user.id) throw new RuleError(`Это может сделать только ответственный: ${t.ownerName}`);
}

/* Закупщик */

export type TenderInput = Record<
  "title" | "category" | "quantity" | "place" | "description" | "budget" | "date" | "time" | "price" | "days" | "defer",
  string
>;

/** Черновику нужно только название. Для объявления проверяем всё. */
function readInput(input: TenderInput, publish: boolean, now: number) {
  const title = input.title.trim();
  const quantity = input.quantity.trim();
  const place = input.place.trim();
  const budget = parseWhole(input.budget);
  const deadline = parseLocal(input.date, input.time);
  const weights = [input.price, input.days, input.defer].map(parseWhole);
  const total = weights.reduce<number>((sum, w) => sum + (w ?? 0), 0);

  if (!title) throw new RuleError("Напишите название тендера");
  if (title.length > 120) throw new RuleError("Название длиннее 120 знаков, сократите его");
  if (quantity.length > 80 || place.length > 120) throw new RuleError("Сократите количество до 80 знаков, место до 120");
  if (input.description.length > 3000) throw new RuleError("Описание длиннее 3 000 знаков, сократите его");
  if (!(CATEGORIES as readonly string[]).includes(input.category)) throw new RuleError("Выберите категорию");
  if (input.budget.trim() && !budget) throw new RuleError("Укажите бюджет цифрами, например 11 300 000");
  if (weights.some((w) => w === null)) throw new RuleError("Укажите проценты оценки целыми числами");
  if (publish) {
    if (!quantity) throw new RuleError("Укажите количество");
    if (!budget) throw new RuleError("Укажите бюджет цифрами, например 11 300 000");
    if (!place) throw new RuleError("Укажите, куда везти");
    if (!deadline || deadline <= now) throw new RuleError("Срок приёма должен быть позже текущего времени");
    if (total !== 100) throw new RuleError(`Проценты оценки должны дать 100, сейчас ${total}`);
  }
  return [title, input.category, quantity, place, input.description.trim(), budget ?? 0, deadline ?? 0, ...(weights as number[])];
}

/** Создаёт тендер или меняет свой черновик. Возвращает его номер. */
export function saveTender(db: DB, user: User, input: TenderInput, publish: boolean, now: number, id?: number): number {
  buyerOnly(user);
  const values = readInput(input, publish, now);
  return transaction(db, () => {
    let tenderId = id;
    if (tenderId === undefined) {
      const result = db
        .prepare(
          `INSERT INTO tenders (title, category, quantity, place, description, budget, deadline, w_price, w_days, w_defer, owner_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(...values, user.id);
      tenderId = Number(result.lastInsertRowid);
      if (!publish) log(db, tenderId, user, "Черновик создан", now);
    } else {
      const tender = find(db, tenderId);
      ownerOnly(tender, user);
      if (tender.status !== "draft") throw new RuleError("Тендер уже объявлен, условия менять нельзя");
      db.prepare(
        `UPDATE tenders SET title = ?, category = ?, quantity = ?, place = ?, description = ?, budget = ?, deadline = ?,
         w_price = ?, w_days = ?, w_defer = ? WHERE id = ?`,
      ).run(...values, tenderId);
    }
    if (publish) {
      db.prepare("UPDATE tenders SET status = 'open', published_at = ? WHERE id = ?").run(now, tenderId);
      log(db, tenderId, user, "Тендер объявлен", now);
    }
    return tenderId;
  });
}

export function buyerTenders(db: DB, user: User): Tender[] {
  buyerOnly(user);
  return db.prepare(`${SELECT} ORDER BY t.id DESC`).all().map(toTender);
}

export type ScoredBid = ReturnType<typeof comparison>[number];
function comparison(db: DB, tender: Tender) {
  const rows = db
    .prepare(
      `SELECT b.*, s.name, s.certificate IS NOT NULL AS has_certificate FROM bids b JOIN suppliers s ON s.id = b.supplier_id WHERE b.tender_id = ?`,
    )
    .all(tender.id);
  return scoreBids(
    rows.map((r) => ({ ...toBid(r), supplier: r.name as string, hasCertificate: Boolean(r.has_certificate) })),
    tender.weights,
  );
}

/** До конца приёма bids равно null: закупщик видит только количество. */
export function buyerTender(db: DB, user: User, id: number, now: number) {
  buyerOnly(user);
  const tender = find(db, id);
  const stage = stageOf(tender, now);
  const opened = tender.publishedAt !== null && now >= tender.deadline;
  return { tender, stage, bids: opened ? comparison(db, tender) : null, questions: questionsOf(db, id) };
}

export function answerQuestion(db: DB, user: User, questionId: number, answer: string, now: number): number {
  buyerOnly(user);
  const text = answer.trim();
  if (!text) throw new RuleError("Напишите ответ");
  if (text.length > 1000) throw new RuleError("Ответ длиннее 1 000 знаков, сократите его");
  return transaction(db, () => {
    const question = db.prepare("SELECT tender_id, answer FROM questions WHERE id = ?").get(questionId);
    if (!question) throw new NotFoundError();
    const tender = find(db, question.tender_id as number);
    if (stageOf(tender, now) !== "open") throw new RuleError("Приём закрыт, отвечать на вопросы уже нельзя");
    if (question.answer !== null) throw new RuleError("На этот вопрос уже ответили");
    db.prepare("UPDATE questions SET answer = ? WHERE id = ?").run(text, questionId);
    log(db, tender.id, user, "Дан ответ на вопрос", now);
    return tender.id;
  });
}

export function chooseWinner(db: DB, user: User, tenderId: number, bidId: number, reason: string, now: number) {
  transaction(db, () => {
    const tender = find(db, tenderId);
    ownerOnly(tender, user);
    const stage = stageOf(tender, now);
    if (stage === "open") throw new RuleError("Приём ещё идёт, победителя выбирать рано");
    if (stage !== "choice") throw new RuleError("Тендер уже завершён, решение не изменить");
    const bids = comparison(db, tender);
    const winner = bids.find((b) => b.id === bidId);
    if (!winner) throw new NotFoundError();
    const best = sameScore(winner.points.total, bids[0].points.total);
    const text = reason.trim();
    if (!best && !text) throw new RuleError("Напишите причину, она попадёт в протокол");
    if (text.length > 1000) throw new RuleError("Причина длиннее 1 000 знаков, сократите её");
    db.prepare("UPDATE tenders SET status = 'finished', winner_bid_id = ?, reason = ?, decided_at = ? WHERE id = ?").run(
      bidId,
      best ? "Лучший балл" : text,
      now,
      tenderId,
    );
    log(db, tenderId, user, `Выбран победитель: ${winner.supplier}`, now);
  });
}

export function cancelTender(db: DB, user: User, tenderId: number, reason: string, now: number) {
  const text = reason.trim();
  if (!text) throw new RuleError("Напишите, почему отменяете тендер");
  if (text.length > 1000) throw new RuleError("Причина длиннее 1 000 знаков, сократите её");
  transaction(db, () => {
    const tender = find(db, tenderId);
    ownerOnly(tender, user);
    const stage = stageOf(tender, now);
    if (stage !== "open" && stage !== "choice") throw new RuleError("Отменить можно только тендер, который ещё идёт");
    db.prepare("UPDATE tenders SET status = 'cancelled', reason = ?, decided_at = ? WHERE id = ?").run(text, now, tenderId);
    log(db, tenderId, user, "Тендер отменён", now);
  });
}

/** Имя поставщика в журнале скрыто, пока приём открыт. */
export function journal(db: DB, user: User, now: number, tenderId?: number): JournalRow[] {
  buyerOnly(user);
  const rows = db
    .prepare(
      `SELECT j.id, j.at, j.text, j.tender_id, t.title, t.deadline, u.role, u.name FROM journal j
       JOIN tenders t ON t.id = j.tender_id JOIN users u ON u.id = j.user_id
       WHERE ? IS NULL OR j.tender_id = ? ORDER BY j.at DESC, j.id DESC LIMIT 300`,
    )
    .all(tenderId ?? null, tenderId ?? null);
  return rows.map((r) => ({
    id: r.id as number,
    at: r.at as number,
    text: r.text as string,
    tenderId: r.tender_id as number,
    title: r.title as string,
    who: r.role === "supplier" && now < (r.deadline as number) ? null : (r.name as string),
  }));
}

/* Поставщик */

export function openTenders(db: DB, user: User, now: number): (Tender & { saved: boolean; mine: boolean })[] {
  const supplierId = supplierIdOf(user);
  const flags = (table: "saved" | "bids") =>
    new Set(db.prepare(`SELECT tender_id FROM ${table} WHERE supplier_id = ?`).all(supplierId).map((r) => r.tender_id as number));
  const saved = flags("saved");
  const mine = flags("bids");
  return db
    .prepare(`${SELECT} WHERE t.status = 'open' AND t.deadline > ?`)
    .all(now)
    .map(toTender)
    .map((t) => ({ ...t, bidCount: 0, saved: saved.has(t.id), mine: mine.has(t.id) }));
}

/** Поставщик видит открытый тендер или тот, где участвовал. Чужих предложений в ответе нет. */
export function supplierTender(db: DB, user: User, id: number, now: number) {
  const supplierId = supplierIdOf(user);
  const tender = find(db, id);
  const row = db.prepare("SELECT * FROM bids WHERE tender_id = ? AND supplier_id = ?").get(id, supplierId);
  const bid = row ? toBid(row) : null;
  const stage = stageOf(tender, now);
  if (stage !== "open" && !bid) throw new NotFoundError();
  const result =
    tender.status === "finished" ? (tender.winnerBidId === bid?.id ? "won" : "lost") : tender.status === "cancelled" ? "cancelled" : null;
  const reason = tender.status === "cancelled" ? tender.reason : "";
  return {
    tender: { ...tender, bidCount: 0, winnerBidId: null, reason },
    stage,
    bid,
    result: result as "won" | "lost" | "cancelled" | null,
    questions: questionsOf(db, id),
  };
}
export function myBids(db: DB, user: User, now: number) {
  const supplierId = supplierIdOf(user);
  return db
    .prepare("SELECT tender_id FROM bids WHERE supplier_id = ? ORDER BY updated_at DESC")
    .all(supplierId)
    .map((r) => supplierTender(db, user, r.tender_id as number, now));
}

export function submitBid(
  db: DB,
  user: User,
  tenderId: number,
  input: { amount: string; days: string; defer: string },
  now: number,
) {
  const supplierId = supplierIdOf(user);
  transaction(db, () => {
    const tender = find(db, tenderId);
    if (tender.status === "draft") throw new NotFoundError();
    if (stageOf(tender, now) !== "open") throw new RuleError("Приём закрыт, предложение не принято");
    const amount = parseWhole(input.amount);
    const term = parseWhole(input.days);
    const defer = parseWhole(input.defer);
    if (!amount) throw new RuleError("Укажите сумму цифрами, например 2 200 000");
    if (amount > tender.budget) throw new RuleError("Сумма выше бюджета, уменьшите её");
    if (!term || term > 730) throw new RuleError("Укажите срок поставки от 1 до 730 дней");
    if (defer === null || defer > 365) throw new RuleError("Укажите отсрочку от 0 до 365 дней, 0 если её нет");
    const exists = db.prepare("SELECT 1 FROM bids WHERE tender_id = ? AND supplier_id = ?").get(tenderId, supplierId);
    db.prepare(
      `INSERT INTO bids (tender_id, supplier_id, amount, days, defer, updated_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (tender_id, supplier_id) DO UPDATE SET amount = excluded.amount, days = excluded.days,
       defer = excluded.defer, updated_at = excluded.updated_at`,
    ).run(tenderId, supplierId, amount, term, defer, now);
    log(db, tenderId, user, exists ? "Предложение изменено" : "Подано предложение", now);
  });
}

export function askQuestion(db: DB, user: User, tenderId: number, question: string, now: number) {
  const supplierId = supplierIdOf(user);
  const text = question.trim();
  if (!text) throw new RuleError("Напишите вопрос");
  if (text.length > 1000) throw new RuleError("Вопрос длиннее 1 000 знаков, сократите его");
  transaction(db, () => {
    const tender = find(db, tenderId);
    if (tender.status === "draft") throw new NotFoundError();
    if (stageOf(tender, now) !== "open") throw new RuleError("Приём закрыт, вопрос задать уже нельзя");
    db.prepare("INSERT INTO questions (tender_id, supplier_id, text, asked_at) VALUES (?, ?, ?, ?)").run(tenderId, supplierId, text, now);
    log(db, tenderId, user, "Задан вопрос", now);
  });
}

export function toggleSaved(db: DB, user: User, tenderId: number) {
  const supplierId = supplierIdOf(user);
  if (find(db, tenderId).status === "draft") throw new NotFoundError();
  const removed = db.prepare("DELETE FROM saved WHERE supplier_id = ? AND tender_id = ?").run(supplierId, tenderId);
  if (!removed.changes) db.prepare("INSERT INTO saved (supplier_id, tender_id) VALUES (?, ?)").run(supplierId, tenderId);
}

/** Автор вопроса не указан ни для закупщика, ни для других поставщиков. */
function questionsOf(db: DB, tenderId: number): Question[] {
  return db
    .prepare("SELECT id, text, answer, asked_at FROM questions WHERE tender_id = ? ORDER BY asked_at, id")
    .all(tenderId)
    .map((r) => ({ id: r.id as number, text: r.text as string, answer: r.answer as string | null, askedAt: r.asked_at as number }));
}
