import { env } from "cloudflare:workers";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { newsArticles } from "@/db/services";
import { newsPhotoKey } from "@/lib/news-photos";
import { endpoint, json } from "@/lib/service-api";
export const dynamic = "force-dynamic";

export const GET = endpoint(
  async (
    request: Request,
    { params }: { params: Promise<{ id: string; photoId: string }> },
  ) => {
    const { id, photoId } = await params;
    const missing = () => json({ error: "사진을 찾을 수 없습니다." }, 404);
    const article = await getDb()
      .select({ photos: newsArticles.photos })
      .from(newsArticles)
      .where(and(eq(newsArticles.id, id), eq(newsArticles.deleted, false)))
      .get();
    const photo = article?.photos?.find((item) => item.id === photoId);
    if (!photo) return missing();
    if (!env.BUCKET)
      return json({ error: "사진 저장소에 연결할 수 없습니다." }, 503);
    const object = await env.BUCKET.get(newsPhotoKey(id, photoId));
    if (!object) return missing();
    const headers = {
      "Content-Type": photo.mime,
      "Cache-Control": "public, max-age=0, must-revalidate",
      ETag: object.httpEtag,
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    };
    if (request.headers.get("If-None-Match") === object.httpEtag)
      return new Response(null, { status: 304, headers });
    return new Response(object.body, {
      headers: { ...headers, "Content-Length": String(object.size) },
    });
  },
);
