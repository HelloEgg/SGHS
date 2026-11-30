import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { members } from "@/db/schema";
import { requireAdmin, privateJson } from "@/lib/membership";
import { endpoint, jsonBody } from "@/lib/service-api";

export const dynamic = "force-dynamic";

export const GET = endpoint(async (request: Request) => {
  const auth = await requireAdmin();
  if (auth instanceof Response) return auth;
  const query = new URL(request.url).searchParams;
  const filter = z
    .enum(["pending", "approved", "rejected"])
    .safeParse(query.get("status") || "pending");
  const page = Number(query.get("page") || 1);
  if (
    !filter.success ||
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 1000000
  ) {
    return privateJson({ error: "검색 조건을 확인해 주세요." }, 400);
  }
  const rows = await getDb()
    .select()
    .from(members)
    .where(eq(members.status, filter.data))
    .orderBy(desc(members.createdAt), members.userId)
    .limit(31)
    .offset((page - 1) * 30);
  return privateJson({
    members: rows.slice(0, 30),
    page,
    hasMore: rows.length > 30,
  });
});

export const PATCH = endpoint(async (request: Request) => {
  const auth = await requireAdmin();
  if (auth instanceof Response) return auth;
  const decision = z
    .object({
      userId: z.string().min(1).max(300),
      status: z.enum(["approved", "rejected"]),
    })
    .strict()
    .safeParse(await jsonBody(request));
  if (!decision.success)
    return privateJson(
      { error: "신청 정보와 처리 결과를 확인해 주세요." },
      400,
    );
  const { userId, status } = decision.data;
  const changed = await getDb()
    .update(members)
    .set({
      status,
      reviewedAt: new Date().toISOString(),
      reviewedBy: auth.user.userId,
    })
    .where(and(eq(members.userId, userId), eq(members.status, "pending")))
    .returning({ status: members.status });
  if (!changed.length)
    return privateJson(
      { error: "이미 처리된 신청입니다. 목록을 다시 확인해 주세요." },
      409,
    );
  return privateJson(changed[0]);
});
