import type { DB } from "./db";
import { NotFoundError, RuleError } from "./errors";
import type { User } from "./types";

export type Supplier = { id: number; name: string; bin: string; categories: string[]; certificateName: string | null; certificateAt: number | null };

const SELECT = "SELECT id, name, bin, categories, certificate_name, certificate_at FROM suppliers";
const toSupplier = (r: Record<string, unknown>): Supplier => ({
  id: r.id as number,
  name: r.name as string,
  bin: r.bin as string,
  categories: (r.categories as string).split(",").filter(Boolean),
  certificateName: r.certificate_name as string | null,
  certificateAt: r.certificate_at as number | null,
});

export function suppliers(db: DB, user: User): Supplier[] {
  if (user.role !== "buyer") throw new NotFoundError();
  return db.prepare(`${SELECT} ORDER BY name`).all().map(toSupplier);
}
export function myCompany(db: DB, user: User): Supplier {
  const row = user.supplierId === null ? undefined : db.prepare(`${SELECT} WHERE id = ?`).get(user.supplierId);
  if (!row) throw new NotFoundError();
  return toSupplier(row);
}

/** Тип определяем по содержимому, а не по имени файла. */
function fileType(data: Uint8Array): string | null {
  const starts = (...bytes: number[]) => bytes.every((b, i) => data[i] === b);
  if (starts(0x25, 0x50, 0x44, 0x46)) return "application/pdf";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  return null;
}
export function saveCertificate(db: DB, user: User, name: string, data: Uint8Array, now: number) {
  if (user.supplierId === null) throw new NotFoundError();
  if (!data.length) throw new RuleError("Выберите файл справки");
  if (data.length > 5 * 1024 * 1024) throw new RuleError("Файл больше 5 МБ, выберите файл поменьше");
  const type = fileType(data);
  if (!type) throw new RuleError("Подходят только PDF, JPG и PNG");
  db.prepare("UPDATE suppliers SET certificate = ?, certificate_name = ?, certificate_type = ?, certificate_at = ? WHERE id = ?").run(
    data,
    name.slice(0, 200),
    type,
    now,
    user.supplierId,
  );
}
/** Справку открывает закупщик или сам поставщик. */
export function certificate(db: DB, user: User, supplierId: number) {
  if (user.role !== "buyer" && user.supplierId !== supplierId) throw new NotFoundError();
  const row = db.prepare("SELECT certificate, certificate_name, certificate_type FROM suppliers WHERE id = ?").get(supplierId);
  if (!row?.certificate) throw new NotFoundError();
  return { data: row.certificate as Uint8Array<ArrayBuffer>, name: row.certificate_name as string, type: row.certificate_type as string };
}
