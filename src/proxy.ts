import { NextResponse, type NextRequest } from "next/server";
import { clientIp, pageRequests } from "./lib/limits";

export function proxy(request: NextRequest) {
  const ip = clientIp(request.headers);
  const now = Date.now();
  const wait = pageRequests.wait(ip, now);
  if (wait) {
    return new NextResponse("Слишком много запросов. Повторите через минуту.", {
      status: 429,
      headers: { "Retry-After": String(Math.ceil(wait / 1000)), "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  pageRequests.add(ip, now);
  return NextResponse.next();
}
export const config = { matcher: "/((?!_next/static).*)" };
