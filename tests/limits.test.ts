import { expect, test } from "vitest";
import { Limiter, clientIp } from "../src/lib/limits";

test("после лимита ждём конца окна, другие адреса не затронуты", () => {
  const limiter = new Limiter(3, 1000);
  for (let i = 0; i < 3; i++) {
    expect(limiter.wait("a", 100)).toBe(0);
    limiter.add("a", 100);
  }
  expect(limiter.wait("a", 600)).toBe(500);
  expect(limiter.wait("b", 600)).toBe(0);
  expect(limiter.wait("a", 1100)).toBe(0);
});
test("число адресов в памяти ограничено", () => {
  const limiter = new Limiter(1, 1000, 2);
  for (const key of ["a", "b", "c"]) limiter.add(key, 0);
  expect(limiter.wait("a", 1)).toBe(0);
  expect(limiter.wait("c", 1)).toBeGreaterThan(0);
});
test("подставленный клиентом адрес не учитывается", () => {
  expect(clientIp(new Headers({ "x-forwarded-for": "1.1.1.1, 2.2.2.2" }))).toBe("2.2.2.2");
  expect(clientIp(new Headers())).toBe("local");
});
