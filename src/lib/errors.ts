/** Нарушено правило площадки. Текст показываем человеку как есть. */
export class RuleError extends Error {}

/** Записи нет или она не для этого человека. Разницу не сообщаем. */
export class NotFoundError extends Error {}
