import { newsPage } from "@/lib/news-server";
import { endpoint, json, pageParams } from "@/lib/service-api";
export const dynamic = "force-dynamic";

export const GET = endpoint(async (request: Request) => {
  const { page, limit, offset } = pageParams(request);
  return json({ ...(await newsPage(limit, offset)), page });
});
