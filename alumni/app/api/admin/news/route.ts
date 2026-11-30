import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { newsArticles } from "@/db/services";
import { requireAdmin } from "@/lib/membership";
import { newsPhotoKey } from "@/lib/news-photos";
import { newsPage, publicArticle } from "@/lib/news-server";
import { readPublication, sha256 } from "@/lib/news-upload";
import { endpoint, json, pageParams, ServiceError } from "@/lib/service-api";

export const dynamic = "force-dynamic";

export const GET = endpoint(async (request: Request) => {
  const auth = await requireAdmin();
  if (auth instanceof Response) return auth;
  const { page, limit, offset } = pageParams(request);
  return json({ ...(await newsPage(limit, offset)), page });
});

type Published = typeof newsArticles.$inferSelect;

function replay(stored: Published, hash: string | null) {
  if (!hash || stored.publishHash !== hash)
    throw new ServiceError(
      409,
      "같은 게시 요청 번호의 내용이 변경되었습니다. 새 요청으로 제출해 주세요.",
    );
  return json({ article: publicArticle(stored) });
}

export const POST = endpoint(async (request: Request) => {
  const auth = await requireAdmin();
  if (auth instanceof Response) return auth;
  const key = request.headers.get("Idempotency-Key");
  if (
    key !== null &&
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      key,
    )
  )
    throw new ServiceError(400, "게시 요청 번호를 확인해 주세요.");
  const { story, photos } = await readPublication(request);
  const id = key?.toLowerCase() ?? crypto.randomUUID();
  const digest = key
    ? await sha256(
        new TextEncoder().encode(
          JSON.stringify([
            story,
            photos.map((photo) => [photo.metadata.alt, photo.digest]),
          ]),
        ),
      )
    : null;
  const db = getDb();
  const findArticle = () =>
    db.select().from(newsArticles).where(eq(newsArticles.id, id)).get();
  if (key) {
    const stored = await findArticle();
    if (stored) return replay(stored, digest);
  }

  const bucket = env.BUCKET;
  if (photos.length && !bucket)
    throw new ServiceError(503, "사진 저장소에 연결할 수 없습니다.");
  // Every attempt has unique object keys. A losing concurrent request can
  // remove its own uploads without affecting the published copy.
  const attemptedKeys: string[] = [];
  const cleanup = async () => {
    if (!bucket || !attemptedKeys.length) return;
    try {
      await bucket.delete(attemptedKeys);
    } catch {
      await bucket.delete(attemptedKeys);
    }
  };
  try {
    for (const photo of photos) {
      const objectKey = newsPhotoKey(id, photo.metadata.id);
      attemptedKeys.push(objectKey);
      await bucket!.put(objectKey, photo.data, {
        httpMetadata: { contentType: photo.metadata.mime },
      });
    }
  } catch {
    await cleanup();
    throw new ServiceError(
      503,
      "사진을 저장하지 못했습니다. 잠시 뒤 다시 게시해 주세요.",
    );
  }

  const record: Published = {
    ...story,
    id,
    publishedAt: new Date().toISOString(),
    photos: photos.length ? photos.map((photo) => photo.metadata) : null,
    publishHash: digest,
  };
  let inserted;
  try {
    inserted = await db
      .insert(newsArticles)
      .values(record)
      .onConflictDoNothing({ target: newsArticles.id })
      .returning({ id: newsArticles.id });
  } catch (error) {
    // A network failure can occur after D1 committed. Reconcile before
    // deleting any objects an already-published article may be using.
    const stored = await findArticle();
    if (
      stored &&
      stored.publishHash === digest &&
      JSON.stringify(stored.photos) === JSON.stringify(record.photos)
    )
      return json({ article: publicArticle(stored) });
    await cleanup();
    if (stored) return replay(stored, digest);
    throw error;
  }
  if (inserted.length) return json({ article: publicArticle(record) }, 201);
  await cleanup();
  const winner = await findArticle();
  if (winner) return replay(winner, digest);
  throw new ServiceError(
    503,
    "게시 상태를 확인할 수 없습니다. 같은 요청으로 다시 시도해 주세요.",
  );
});
