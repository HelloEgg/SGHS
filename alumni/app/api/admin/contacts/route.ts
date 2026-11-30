import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import { contacts } from "@/db/services";
import { requireAdmin } from "@/lib/membership";
import { endpoint, json, pageParams } from "@/lib/service-api";
export const dynamic = "force-dynamic";

export const GET = endpoint(async (request: Request) => {
  const auth = await requireAdmin();
  if (auth instanceof Response) return auth;
  const { page, limit, offset } = pageParams(request);
  const rows = await getDb()
    .select()
    .from(contacts)
    .orderBy(desc(contacts.createdAt), desc(contacts.id))
    .offset(offset)
    .limit(limit + 1);
  return json({
    contacts: rows.slice(0, limit),
    page,
    hasMore: rows.length > limit,
  });
});
