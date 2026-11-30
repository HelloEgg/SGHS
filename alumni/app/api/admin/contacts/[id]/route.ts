import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { contacts } from "@/db/services";
import { requireAdmin } from "@/lib/membership";
import { endpoint, json, jsonBody, ServiceError } from "@/lib/service-api";

export const PATCH = endpoint(
  async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
    const auth = await requireAdmin();
    if (auth instanceof Response) return auth;
    const { status } = await jsonBody(request);
    if (status !== "open" && status !== "closed")
      throw new ServiceError(400, "처리 상태를 확인해 주세요.");
    const changed = await getDb()
      .update(contacts)
      .set({ status })
      .where(eq(contacts.id, (await params).id))
      .returning({ id: contacts.id });
    if (!changed.length)
      throw new ServiceError(404, "문의를 찾을 수 없습니다.");
    return json({ ok: true });
  },
);
