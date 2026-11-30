import { env } from "cloudflare:workers";
import { and, eq, isNotNull } from "drizzle-orm";
import { getDb } from "@/db";
import { newsArticles } from "@/db/services";
import {
  MAX_PHOTOS,
  MAX_PHOTO_ALT_LENGTH,
  MAX_PHOTO_TOTAL_BYTES,
  newsPhotoKey,
  type StoredNewsPhoto,
} from "@/lib/news-photos";
import {
  findNewsRecord,
  isStoredObject,
  photoSize,
  type NewsRecord,
} from "@/lib/news-server";
import type { UploadPhoto } from "@/lib/news-upload";
import { ServiceError } from "@/lib/service-api";

const stale = () =>
  new ServiceError(
    409,
    "다른 관리자가 이 소식을 변경했습니다. 최신 내용을 불러와 다시 확인해 주세요.",
  );

export function expectedRevision(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    throw new ServiceError(403, "이 사이트에서 다시 요청해 주세요.");
  const header = request.headers.get("If-Match");
  if (!header)
    throw new ServiceError(428, "최신 소식을 다시 불러온 뒤 저장해 주세요.");
  const match = /^(?:"([1-9]\d*)"|([1-9]\d*))$/.exec(header);
  const value = Number(match?.[1] ?? match?.[2]);
  if (!Number.isSafeInteger(value))
    throw new ServiceError(400, "소식 버전이 올바르지 않습니다.");
  return value;
}

export async function editableRecord(id: string, expected?: number) {
  const record = await findNewsRecord(id);
  if (!record || record.deleted)
    throw new ServiceError(404, "소식을 찾을 수 없습니다.");
  if (expected !== undefined && record.revision !== expected) throw stale();
  return record;
}

export async function arrangePhotos(
  record: NewsRecord,
  uploads: UploadPhoto[],
  order: unknown,
) {
  const original = record.photos ?? [];
  const requested =
    order === undefined
      ? [
          ...original.map((photo) => ({ id: photo.id })),
          ...uploads.map((_, upload) => ({ upload })),
        ]
      : order;
  if (!Array.isArray(requested) || requested.length > MAX_PHOTOS)
    throw new ServiceError(
      400,
      "사진은 최대 5장까지 순서를 지정할 수 있습니다.",
    );
  const seen = new Set<string>();
  const photos: StoredNewsPhoto[] = [];
  const invalid = () =>
    new ServiceError(
      400,
      "현재 소식의 사진과 새로 첨부한 사진의 순서를 확인해 주세요.",
    );
  for (const item of requested) {
    if (!item || typeof item !== "object") throw invalid();
    const hasExistingId = "id" in item;
    const hasNewUpload = "upload" in item;
    if (hasExistingId === hasNewUpload) throw invalid();
    let photo: StoredNewsPhoto | undefined;
    if ("id" in item) {
      photo = original.find((existing) => existing.id === item.id);
      if (!photo) throw invalid();
      const alt = "alt" in item ? item.alt : photo.alt;
      if (typeof alt !== "string" || alt.length > MAX_PHOTO_ALT_LENGTH)
        throw invalid();
      photo = { ...photo, alt: alt.trim() };
    } else {
      if (!Number.isInteger(item.upload) || item.upload < 0) throw invalid();
      photo = uploads[item.upload]?.metadata;
    }
    if (!photo || seen.has(photo.id)) throw invalid();
    seen.add(photo.id);
    photos.push(photo);
  }
  if (uploads.some((photo) => !seen.has(photo.metadata.id))) throw invalid();
  const sized = await Promise.all(
    photos.map(async (photo) => ({
      ...photo,
      size: await photoSize(record.id, photo),
    })),
  );
  if (sized.some((photo) => !photo.size))
    throw new ServiceError(
      409,
      "저장소에서 찾을 수 없는 사진이 있습니다. 해당 사진을 삭제하거나 다시 첨부해 주세요.",
    );
  if (sized.reduce((sum, photo) => sum + photo.size, 0) > MAX_PHOTO_TOTAL_BYTES)
    throw new ServiceError(
      413,
      "기존 사진과 새 사진을 합쳐 전체 15MB 이하로 첨부해 주세요.",
    );
  return sized;
}

export async function deleteNewsObjects(keys: string[]) {
  if (!keys.length) return;
  if (!env.BUCKET)
    throw new ServiceError(503, "사진 저장소에 연결할 수 없습니다.");
  try {
    await env.BUCKET.delete(keys);
  } catch {
    await env.BUCKET.delete(keys);
  }
}

export async function uploadNewsObjects(id: string, photos: UploadPhoto[]) {
  if (!photos.length) return [];
  if (!env.BUCKET)
    throw new ServiceError(503, "사진 저장소에 연결할 수 없습니다.");
  const attempted: string[] = [];
  try {
    for (const photo of photos) {
      const key = newsPhotoKey(id, photo.metadata.id);
      attempted.push(key);
      await env.BUCKET.put(key, photo.data, {
        httpMetadata: { contentType: photo.metadata.mime },
      });
    }
    return attempted;
  } catch {
    await deleteNewsObjects(attempted);
    throw new ServiceError(
      503,
      "사진을 저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.",
    );
  }
}

type Cleanup = Pick<NewsRecord, "id" | "revision" | "cleanup">;

async function finishCleanup(record: Cleanup) {
  if (!record.cleanup?.length || !env.BUCKET) return;
  try {
    await deleteNewsObjects(record.cleanup);
    await getDb()
      .update(newsArticles)
      .set({ cleanup: null })
      .where(
        and(
          eq(newsArticles.id, record.id),
          eq(newsArticles.revision, record.revision),
        ),
      );
  } catch {
    // The article already changed. Keys remain durably queued on its D1 row
    // until the next admin request after object storage becomes available.
  }
}

export async function retryNewsCleanup() {
  if (!env.BUCKET) return;
  const pending = await getDb()
    .select({
      id: newsArticles.id,
      revision: newsArticles.revision,
      cleanup: newsArticles.cleanup,
    })
    .from(newsArticles)
    .where(isNotNull(newsArticles.cleanup))
    .limit(5);
  await Promise.all(pending.map(finishCleanup));
}

type Edit = {
  title: string;
  category: string;
  summary: string;
  body: string;
  photos: StoredNewsPhoto[];
};

export async function saveNewsChange(
  record: NewsRecord,
  edit: Edit | null,
  uploads: UploadPhoto[] = [],
) {
  const kept = new Set(edit?.photos.map((photo) => photo.id));
  const removed = (record.photos ?? [])
    .filter((photo) => isStoredObject(photo) && !kept.has(photo.id))
    .map((photo) => newsPhotoKey(record.id, photo.id));
  const cleanup = [...new Set([...(record.cleanup ?? []), ...removed])];
  const lastChange = crypto.randomUUID();
  const values = {
    ...(edit ?? { title: "", category: "", summary: "", body: "" }),
    photos: edit?.photos?.length ? edit.photos : null,
    deleted: edit === null,
    revision: record.revision + 1,
    lastChange,
    cleanup: cleanup.length ? cleanup : null,
  };
  const staged = await uploadNewsObjects(record.id, uploads);
  let changed: NewsRecord | undefined;
  try {
    [changed] = await getDb()
      .update(newsArticles)
      .set(values)
      .where(
        and(
          eq(newsArticles.id, record.id),
          eq(newsArticles.revision, record.revision),
          eq(newsArticles.deleted, false),
        ),
      )
      .returning();
  } catch (error) {
    // Recover the outcome of a lost D1 response before touching staged photos.
    const current = await findNewsRecord(record.id);
    if (current?.lastChange === lastChange) changed = current;
    else {
      const referenced = new Set(
        (current?.photos ?? []).map((photo) =>
          newsPhotoKey(record.id, photo.id),
        ),
      );
      await deleteNewsObjects(staged.filter((key) => !referenced.has(key)));
      throw error;
    }
  }
  if (!changed) {
    await deleteNewsObjects(staged);
    throw stale();
  }
  await finishCleanup(changed);
  return changed;
}
