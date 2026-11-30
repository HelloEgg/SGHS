import { getDb } from "@/db";
import { newsArticles } from "@/db/services";
import { requireAdmin } from "@/lib/membership";
import { newsPage } from "@/lib/news-server";
import { endpoint, field, json, jsonBody, pageParams } from "@/lib/service-api";
export const dynamic = "force-dynamic";

export const GET = endpoint(async (request: Request) => {
  const auth = await requireAdmin();
  if (auth instanceof Response) return auth;
  const { page, limit, offset } = pageParams(request);
  return json({ ...(await newsPage(limit, offset)), page });
});

export const POST = endpoint(async (request: Request) => {
  const auth = await requireAdmin();
  if (auth instanceof Response) return auth;
  const data = await jsonBody(request);
  const article = {
    id: crypto.randomUUID(),
    publishedAt: new Date().toISOString(),
    title: field(data.title, "제목", 120),
    category: field(data.category, "분류", 20),
    summary: field(data.summary, "요약", 200),
    body: field(data.body, "내용", 8000),
  };
  await getDb().insert(newsArticles).values(article);
  return json({ article: { ...article, image: null } }, 201);
});
