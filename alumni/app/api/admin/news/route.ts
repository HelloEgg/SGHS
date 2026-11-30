import {
  deleteNewsObjects,
  retryNewsCleanup,
  uploadNewsObjects,
} from "@/lib/news-changes";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { newsArticles } from "@/db/services";
import { requireAdmin } from "@/lib/membership";
import { newsPage, publicArticle } from "@/lib/news-server";
import { readPublication, sha256 } from "@/lib/news-upload";
import { endpoint, json, pageParams, ServiceError } from "@/lib/service-api";

export const dynamic = "force-dynamic";

export const GET = endpoint(async (request: Request) => {
  const auth = await requireAdmin();
  if (auth instanceof Response) return auth;
  const { page, limit, offset } = pageParams(request);
  await retryNewsCleanup();
  return json({ ...(await newsPage(limit, offset, true)), page });
});

type Published = typeof newsArticles.$inferSelect;

function replay(stored: Published, hash: string | null) {
  if (stored.deleted)
    throw new ServiceError(
      410,
      "삭제된 소식은 같은 게시 요청으로 다시 발행할 수 없습니다.",
    );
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

  const attemptedKeys = await uploadNewsObjects(id, photos);
  const record: Published = {
    ...story,
    id,
    publishedAt: new Date().toISOString(),
    photos: photos.length ? photos.map((photo) => photo.metadata) : null,
    publishHash: digest,
    revision: 1,
    deleted: false,
    lastChange: null,
    cleanup: null,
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
      !stored.deleted &&
      stored.publishHash === digest &&
      JSON.stringify(stored.photos) === JSON.stringify(record.photos)
    )
      return json({ article: publicArticle(stored) });
    await deleteNewsObjects(attemptedKeys);
    if (stored) return replay(stored, digest);
    throw error;
  }
  if (inserted.length) return json({ article: publicArticle(record) }, 201);
  await deleteNewsObjects(attemptedKeys);
  const winner = await findArticle();
  if (winner) return replay(winner, digest);
  throw new ServiceError(
    503,
    "게시 상태를 확인할 수 없습니다. 같은 요청으로 다시 시도해 주세요.",
  );
});
