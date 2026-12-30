const OFFSET = 5 * 3600_000; // Казахстан, UTC+5 без перехода на летнее время
const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const DAY = 86400_000;
const pad = (n: number) => String(n).padStart(2, "0");
const local = (ms: number) => new Date(ms + OFFSET);

export const money = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, "\u00a0") + "\u00a0₸";
export const points = (n: number) => n.toFixed(1).replace(".", ",");

export function plural(n: number, one: string, few: string, many: string) {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return one;
  return d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
}
export const count = (n: number, one: string, few: string, many: string) => `${n} ${plural(n, one, few, many)}`;
export const days = (n: number) => (n ? count(n, "день", "дня", "дней") : "Нет");
export const bidsText = (n: number) => count(n, "предложение", "предложения", "предложений");

export function dateTime(ms: number, now = Date.now()) {
  const d = local(ms);
  const year = d.getUTCFullYear() === local(now).getUTCFullYear() || Math.abs(ms - now) < 180 * DAY ? "" : ` ${d.getUTCFullYear()}`;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}${year}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** Календарных дней до срока по местному времени. */
export function daysLeft(deadline: number, now: number) {
  return Math.floor((deadline + OFFSET) / DAY) - Math.floor((now + OFFSET) / DAY);
}
export function leftText(deadline: number, now: number) {
  const n = daysLeft(deadline, now);
  if (n <= 0) return `Сегодня до ${dateTime(deadline).slice(-5)}`;
  return `${plural(n, "Остался", "Осталось", "Осталось")} ${count(n, "день", "дня", "дней")}`;
}

/** Значения для полей даты и времени. */
export const dateInput = (ms: number) => local(ms).toISOString().slice(0, 10);
export const timeInput = (ms: number) => local(ms).toISOString().slice(11, 16);
export function parseLocal(date: string, time: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const ms = Date.parse(`${date}T${time}:00+05:00`);
  return Number.isNaN(ms) || dateInput(ms) !== date ? null : ms;
}

/** «2 200 000» и «2200000» подходят, «2,2 млн» нет. */
export function parseWhole(value: string): number | null {
  const digits = value.replace(/[\s\u00a0\u202f]/g, "").replace(/₸$/, "");
  return /^\d{1,12}$/.test(digits) ? Number(digits) : null;
}
