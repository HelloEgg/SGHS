import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import { donations } from "@/db/services";
import { requireAdmin } from "@/lib/membership";
import { endpoint, json, pageParams } from "@/lib/service-api";
export const dynamic = "force-dynamic";

export const GET = endpoint(async (request: Request) => {
  const auth = await requireAdmin();
  if (auth instanceof Response) return auth;
  const { page, limit, offset } = pageParams(request);
  const rows = await getDb()
    .select({
      id: donations.id,
      name: donations.name,
      email: donations.email,
      amount: donations.amount,
      status: donations.status,
      createdAt: donations.createdAt,
      paidAt: donations.paidAt,
    })
    .from(donations)
    .orderBy(desc(donations.createdAt), desc(donations.id))
    .offset(offset)
    .limit(limit + 1);
  return json({
    donations: rows.slice(0, limit),
    page,
    hasMore: rows.length > limit,
  });
});
