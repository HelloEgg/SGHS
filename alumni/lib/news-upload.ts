import {
  MAX_PHOTOS,
  MAX_PHOTO_BYTES,
  MAX_PHOTO_TOTAL_BYTES,
  MAX_PHOTO_ALT_LENGTH,
  type StoredNewsPhoto,
} from "@/lib/news-photos";
import { newsImageMime } from "@/lib/news-image-validation";
import { field, jsonBody, ServiceError } from "@/lib/service-api";

export type UploadPhoto = {
  metadata: StoredNewsPhoto;
  data: ArrayBuffer;
  digest: string;
};

export async function sha256(bytes: ArrayBuffer | Uint8Array<ArrayBuffer>) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (value) =>
    value.toString(16).padStart(2, "0"),
  ).join("");
}

async function boundedForm(request: Request) {
  // Allow room for five MIME envelopes and the Korean article text.
  const max = MAX_PHOTO_TOTAL_BYTES + 128 * 1024;
  const tooLarge = () =>
    new ServiceError(413, "사진의 전체 크기는 15MB 이하여야 합니다.");
  if (Number(request.headers.get("content-length")) > max) throw tooLarge();
  if (!request.body)
    throw new ServiceError(400, "게시할 내용을 입력해 주세요.");
  let received = 0;
  const stream = request.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        received += chunk.byteLength;
        if (received > max) throw tooLarge();
        controller.enqueue(chunk);
      },
    }),
    { preventCancel: true },
  );
  try {
    return await new Response(stream, {
      headers: { "content-type": request.headers.get("content-type")! },
    }).formData();
  } catch {
    if (received > max) throw tooLarge();
    throw new ServiceError(
      400,
      "첨부 파일을 읽을 수 없습니다. 다시 선택해 주세요.",
    );
  }
}

type Story = { title: string; category: string; summary: string; body: string };

export async function readPublication(request: Request, previous?: Story) {
  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    throw new ServiceError(403, "이 사이트에서 다시 요청해 주세요.");
  const form =
    contentType === "multipart/form-data" ? await boundedForm(request) : null;
  const fields = form
    ? Object.fromEntries(
        ["title", "category", "summary", "body"].map((key) => [
          key,
          form.get(key),
        ]),
      )
    : await jsonBody(request);
  const story = {
    title: field(fields.title ?? previous?.title, "제목", 120),
    category: field(fields.category ?? previous?.category, "분류", 20),
    summary: field(fields.summary ?? previous?.summary, "요약", 200),
    body: field(fields.body ?? previous?.body, "내용", 8000),
  };
  const files = form?.getAll("photos") ?? [];
  const alts = form?.getAll("photoAlts") ?? [];
  if (files.length > MAX_PHOTOS)
    throw new ServiceError(400, "사진은 최대 5장까지 첨부할 수 있습니다.");
  if (alts.length > files.length)
    throw new ServiceError(400, "사진과 설명의 순서를 확인해 주세요.");
  let total = 0;
  const photos: UploadPhoto[] = [];
  for (const [index, file] of files.entries()) {
    if (typeof file === "string" || !file.size)
      throw new ServiceError(400, "사진 파일을 다시 선택해 주세요.");
    total += file.size;
    if (file.size > MAX_PHOTO_BYTES || total > MAX_PHOTO_TOTAL_BYTES)
      throw new ServiceError(
        413,
        "사진은 장당 5MB, 전체 15MB 이하로 첨부해 주세요.",
      );
    const alt = alts[index] ?? "";
    if (typeof alt !== "string" || alt.length > MAX_PHOTO_ALT_LENGTH)
      throw new ServiceError(
        400,
        "각 사진의 설명은 200자 이하로 입력해 주세요.",
      );
    const data = await file.arrayBuffer();
    const mime = newsImageMime(data);
    const declared =
      file.type.toLowerCase() === "image/pjpeg"
        ? "image/jpeg"
        : file.type.toLowerCase();
    if (
      !mime ||
      (declared && declared !== "application/octet-stream" && declared !== mime)
    )
      throw new ServiceError(
        415,
        "정상적인 JPEG, PNG 또는 WebP 사진 파일을 선택해 주세요.",
      );
    photos.push({
      data,
      digest: await sha256(data),
      metadata: {
        id: crypto.randomUUID(),
        mime,
        alt: alt.trim(),
        size: file.size,
      },
    });
  }
  let order: unknown = fields.photoOrder;
  if (form?.has("photoOrder")) {
    const raw = form.get("photoOrder");
    try {
      if (typeof raw !== "string") throw new Error();
      order = JSON.parse(raw);
    } catch {
      throw new ServiceError(400, "사진 순서를 확인해 주세요.");
    }
  }
  return { story, photos, order };
}
