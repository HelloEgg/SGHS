import { env } from "cloudflare:workers";
import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { newsArticles } from "@/db/services";
import {
  newsPhotoKey,
  newsPhotoUrl,
  type StoredNewsPhoto,
} from "@/lib/news-photos";
import {
  evergreenArticles,
  type AdminNewsArticle,
  type Article,
  type NewsSummary,
} from "@/lib/editorial";
import { ServiceError } from "@/lib/service-api";

export type NewsRecord = typeof newsArticles.$inferSelect;
const GUIDE_COVER = "guide-cover";
const guideIds = evergreenArticles.map((article) => article.id);
// Encoded sizes of the three source assets bundled under public/images.
const guideCoverSizes: Record<string, number> = {
  "membership-guide": 76286,
  "directory-guide": 79346,
  "donation-guide": 38790,
};

let guidesReady = false;
async function ensureGuides() {
  if (guidesReady) return;
  await getDb()
    .insert(newsArticles)
    .values(
      evergreenArticles.map((article) => ({
        id: article.id,
        title: article.title,
        category: article.category,
        summary: article.summary,
        body: article.body,
        publishedAt: article.publishedAt,
        photos: article.image
          ? [
              {
                id: GUIDE_COVER,
                mime: "image/webp" as const,
                alt: "",
                size: guideCoverSizes[article.id],
              },
            ]
          : null,
      })),
    )
    .onConflictDoNothing({ target: newsArticles.id });
  // Concurrent cold requests may both insert, safely. Edits and tombstones win.
  guidesReady = true;
}

export function isStoredObject(photo: StoredNewsPhoto) {
  return photo.id !== GUIDE_COVER;
}

function photoUrl(id: string, photoId: string) {
  if (photoId !== GUIDE_COVER) return newsPhotoUrl(id, photoId);
  return evergreenArticles.find((item) => item.id === id)?.image ?? "";
}

export async function newsGuideLinks(): Promise<
  { id: string; title: string }[]
> {
  await ensureGuides();
  return getDb()
    .select({ id: newsArticles.id, title: newsArticles.title })
    .from(newsArticles)
    .where(
      and(inArray(newsArticles.id, guideIds), eq(newsArticles.deleted, false)),
    )
    .orderBy(desc(newsArticles.publishedAt), asc(newsArticles.id));
}

export async function newsPage(limit: number, offset: number, admin = false) {
  await ensureGuides();
  const db = getDb();
  const visible = eq(newsArticles.deleted, false);
  const [totals, published] = await db.batch([
    db.select({ total: count() }).from(newsArticles).where(visible),
    db
      .select({
        id: newsArticles.id,
        title: newsArticles.title,
        category: newsArticles.category,
        summary: newsArticles.summary,
        publishedAt: newsArticles.publishedAt,
        revision: newsArticles.revision,
        cover: sql<
          string | null
        >`json_extract(${newsArticles.photos}, '$[0].id')`,
      })
      .from(newsArticles)
      .where(visible)
      .orderBy(
        asc(inArray(newsArticles.id, guideIds)),
        desc(newsArticles.publishedAt),
        desc(newsArticles.id),
      )
      .limit(limit)
      .offset(offset),
  ]);
  const news = published.map(({ cover, revision, ...row }) => ({
    ...row,
    image: cover ? photoUrl(row.id, cover) : null,
    ...(admin ? { revision } : {}),
  }));
  return { news, hasMore: offset + limit < totals[0].total };
}

export async function findNewsRecord(id: string) {
  await ensureGuides();
  return getDb()
    .select()
    .from(newsArticles)
    .where(eq(newsArticles.id, id))
    .get();
}

export async function newsDetail(id: string): Promise<Article | null> {
  const record = await findNewsRecord(id);
  return record && !record.deleted ? publicArticle(record) : null;
}

export function publicArticle(record: NewsRecord): Article {
  const photos = (record.photos ?? []).map((photo) => ({
    url: photoUrl(record.id, photo.id),
    alt: photo.alt,
  }));
  const summary: NewsSummary = {
    id: record.id,
    title: record.title,
    category: record.category,
    summary: record.summary,
    publishedAt: record.publishedAt,
    image: photos[0]?.url ?? null,
  };
  return {
    ...summary,
    body: record.body,
    ...(photos.length ? { photos } : {}),
  };
}

export async function photoSize(articleId: string, photo: StoredNewsPhoto) {
  if (typeof photo.size === "number") return photo.size;
  if (!env.BUCKET)
    throw new ServiceError(503, "사진 저장소에 연결할 수 없습니다.");
  const head = await env.BUCKET.head(newsPhotoKey(articleId, photo.id));
  return head?.size ?? 0;
}

export async function adminArticle(
  record: NewsRecord,
): Promise<AdminNewsArticle> {
  const article = publicArticle(record);
  const photos = await Promise.all(
    (record.photos ?? []).map(async (photo) => ({
      id: photo.id,
      url: photoUrl(record.id, photo.id),
      alt: photo.alt,
      size: await photoSize(record.id, photo),
    })),
  );
  return { ...article, photos, revision: record.revision };
}
