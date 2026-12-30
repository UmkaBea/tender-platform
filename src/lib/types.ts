export type Role = "buyer" | "supplier";
export type User = { id: number; login: string; name: string; role: Role; supplierId: number | null };

export const CATEGORIES = ["Упаковка", "Техника", "Услуги", "Топливо", "Оборудование"] as const;

export type Stage = "draft" | "open" | "choice" | "done";
export const STAGE_NAMES: Record<Stage, string> = {
  draft: "Черновик",
  open: "Приём предложений",
  choice: "Выбор победителя",
  done: "Завершён",
};

export type Weights = { price: number; days: number; defer: number };

export type Tender = {
  id: number;
  title: string;
  category: string;
  quantity: string;
  place: string;
  description: string;
  budget: number;
  deadline: number;
  weights: Weights;
  /** Что записано в базе. Закрытие приёма считается из срока, см. stageOf. */
  status: "draft" | "open" | "finished" | "cancelled";
  ownerId: number;
  ownerName: string;
  publishedAt: number | null;
  decidedAt: number | null;
  winnerBidId: number | null;
  reason: string;
  bidCount: number;
};

export type Bid = {
  id: number;
  supplierId: number;
  amount: number;
  days: number;
  defer: number;
  updatedAt: number;
};
export type Question = { id: number; text: string; answer: string | null; askedAt: number };
export type JournalRow = { id: number; at: number; text: string; who: string | null; tenderId: number; title: string };
