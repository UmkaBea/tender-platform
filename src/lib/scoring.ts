import type { Bid, Weights } from "./types";

export type Points = { price: number; days: number; defer: number; total: number };

/**
 * Лучшее предложение по каждому критерию получает весь его вес, остальные долю от него.
 * Порядок: балл, затем меньшая цена, затем более раннее время подачи.
 */
export function scoreBids<T extends Bid>(bids: T[], weights: Weights): (T & { points: Points })[] {
  if (!bids.length) return [];
  const minAmount = Math.min(...bids.map((b) => b.amount));
  const minDays = Math.min(...bids.map((b) => b.days));
  const maxDefer = Math.max(...bids.map((b) => b.defer));
  return bids
    .map((b) => {
      const price = (weights.price * minAmount) / b.amount;
      const days = (weights.days * minDays) / b.days;
      const defer = maxDefer ? (weights.defer * b.defer) / maxDefer : 0;
      return { ...b, points: { price, days, defer, total: price + days + defer } };
    })
    .sort((a, b) =>
      sameScore(a.points.total, b.points.total)
        ? a.amount - b.amount || a.updatedAt - b.updatedAt
        : b.points.total - a.points.total,
    );
}

export const sameScore = (a: number, b: number) => Math.abs(a - b) < 1e-9;
