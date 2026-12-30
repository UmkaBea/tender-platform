import { getDb } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import { currentUser } from "@/lib/session";
import { certificate } from "@/lib/suppliers";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return new Response("Войдите, чтобы открыть справку", { status: 401 });
  try {
    const file = certificate(getDb(), user, Number((await params).id));
    return new Response(file.data, {
      headers: {
        "Content-Type": file.type,
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (error instanceof NotFoundError) return new Response("Справка не найдена", { status: 404 });
    throw error;
  }
}
