import { count, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { newsArticles } from "@/db/services";
import { newsPhotoUrl } from "@/lib/news-photos";
import {
  evergreenArticles,
  type Article,
  type NewsSummary,
} from "@/lib/editorial";

export async function newsPage(limit: number, offset: number) {
  const db = getDb();
  const [totals, published] = await db.batch([
    db.select({ total: count() }).from(newsArticles),
    db
      .select({
        id: newsArticles.id,
        title: newsArticles.title,
        category: newsArticles.category,
        summary: newsArticles.summary,
        publishedAt: newsArticles.publishedAt,
        cover: sql<
          string | null
        >`json_extract(${newsArticles.photos}, '$[0].id')`,
      })
      .from(newsArticles)
      .orderBy(desc(newsArticles.publishedAt), desc(newsArticles.id))
      .limit(limit)
      .offset(offset),
  ]);
  const total = totals[0].total;
  const news: NewsSummary[] = published.map(({ cover, ...row }) => ({
    ...row,
    image: cover ? newsPhotoUrl(row.id, cover) : null,
  }));
  const firstGuide = Math.max(0, offset - total);
  for (const article of evergreenArticles.slice(
    firstGuide,
    firstGuide + limit - news.length,
  )) {
    const { body: _body, photos: _photos, ...summary } = article;
    news.push(summary);
  }
  return { news, hasMore: offset + limit < total + evergreenArticles.length };
}

export async function newsDetail(id: string): Promise<Article | null> {
  const guide = evergreenArticles.find((article) => article.id === id);
  if (guide) return guide;
  const item = await getDb()
    .select()
    .from(newsArticles)
    .where(eq(newsArticles.id, id))
    .get();
  return item ? publicArticle(item) : null;
}

export function publicArticle(
  record: typeof newsArticles.$inferSelect,
): Article {
  const { publishHash: _publishHash, photos: stored, ...article } = record;
  const photos =
    stored?.map((photo) => ({
      url: newsPhotoUrl(record.id, photo.id),
      alt: photo.alt,
    })) ?? [];
  return {
    ...article,
    image: photos[0]?.url ?? null,
    ...(photos.length ? { photos } : {}),
  };
}
