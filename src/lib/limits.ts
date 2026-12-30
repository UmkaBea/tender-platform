/** Счётчик запросов в памяти процесса: не больше max за window с одного адреса. */
export class Limiter {
  private hits = new Map<string, { count: number; until: number }>();
  constructor(private max: number, private window: number, private keys = 10_000) {}

  /** Сколько миллисекунд осталось ждать, 0 — можно. */
  wait(key: string, now: number): number {
    const hit = this.hits.get(key);
    return hit && hit.until > now && hit.count >= this.max ? hit.until - now : 0;
  }
  add(key: string, now: number) {
    const hit = this.hits.get(key);
    if (hit && hit.until > now) {
      hit.count++;
      return;
    }
    if (this.hits.size >= this.keys) this.clean(now);
    this.hits.delete(key);
    this.hits.set(key, { count: 1, until: now + this.window });
  }
  /** Память ограничена: убираем истёкшие записи, а если их нет, самую старую. */
  private clean(now: number) {
    for (const [key, hit] of this.hits) if (hit.until <= now) this.hits.delete(key);
    if (this.hits.size >= this.keys) this.hits.delete(this.hits.keys().next().value!);
  }
}

const MIN = 60_000;
// Считаем по адресу, а не по логину: иначе посторонний мог бы заблокировать вход чужой учётной записи.
export const loginFailures = new Limiter(10, 15 * MIN);
export const loginAttempts = new Limiter(60, 15 * MIN);
export const pageRequests = new Limiter(400, MIN);
export const changes = new Limiter(40, MIN);

/** Адрес клиента дописывает веб-прокси сервера, поэтому берём последний. */
export const clientIp = (headers: Headers) => headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
