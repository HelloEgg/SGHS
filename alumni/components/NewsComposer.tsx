"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  MAX_PHOTO_ALT_LENGTH,
  MAX_PHOTO_BYTES,
  MAX_PHOTO_TOTAL_BYTES,
  MAX_PHOTOS,
  PHOTO_MIME_TYPES,
} from "@/lib/news-photos";
import { errorMessage, requestJson } from "./services/api";
import "./news-composer.css";

type DraftPhoto = { id: string; file: File; alt: string };
const mib = 1024 * 1024;
const photoExtensions = [".jpg", ".jpeg", ".jfif", ".png", ".webp"];
const accepted = [...PHOTO_MIME_TYPES, "image/pjpeg", ...photoExtensions].join(
  ",",
);

function isPhotoFile(file: File) {
  const mime = file.type.toLowerCase();
  if (!mime || mime === "application/octet-stream") {
    const name = file.name.toLowerCase();
    return photoExtensions.some((extension) => name.endsWith(extension));
  }
  return (
    mime === "image/pjpeg" || PHOTO_MIME_TYPES.some((type) => type === mime)
  );
}

function Thumbnail({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const nextUrl = URL.createObjectURL(file);
    setUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [file]);
  return url ? <img className="composer-thumbnail" src={url} alt="" /> : null;
}

function validateFiles(files: File[]) {
  if (files.length > MAX_PHOTOS)
    return `사진은 최대 ${MAX_PHOTOS}장까지 첨부할 수 있습니다.`;
  for (const file of files) {
    if (!isPhotoFile(file))
      return `‘${file.name}’의 형식을 확인해 주세요. JPEG(JFIF 포함), PNG, WebP 사진을 첨부할 수 있습니다.`;
    if (!file.size)
      return `‘${file.name}’은 빈 파일입니다. 다른 사진을 선택해 주세요.`;
    if (file.size > MAX_PHOTO_BYTES)
      return `‘${file.name}’이 사진당 ${MAX_PHOTO_BYTES / mib} MiB 제한을 초과했습니다.`;
  }
  const total = files.reduce((sum, file) => sum + file.size, 0);
  return total > MAX_PHOTO_TOTAL_BYTES
    ? `첨부 사진의 합계는 ${MAX_PHOTO_TOTAL_BYTES / mib} MiB 이하여야 합니다.`
    : "";
}

export function NewsComposer({ onPublished }: { onPublished: () => void }) {
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const picker = useRef<HTMLInputElement>(null);
  const replaceId = useRef<string | null>(null);
  const requestId = useRef<string | null>(null);

  function changed() {
    requestId.current = null;
    setError("");
    setStatus("");
  }

  function openPicker(id: string | null) {
    if (!picker.current || inFlight.current) return;
    replaceId.current = id;
    picker.current.multiple = id === null;
    picker.current.click();
  }

  function selectFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.currentTarget.files ?? []);
    const replacing = replaceId.current;
    event.currentTarget.value = "";
    replaceId.current = null;
    if (!selected.length || inFlight.current) return;
    const unchanged = photos.filter((photo) => photo.id !== replacing);
    const invalid = validateFiles([
      ...unchanged.map((photo) => photo.file),
      ...selected,
    ]);
    if (invalid) {
      setError(invalid);
      setStatus("");
      return;
    }

    const additions = selected.map((file) => ({
      id: crypto.randomUUID(),
      file,
      alt: "",
    }));
    changed();
    setPhotos(
      replacing
        ? photos.map((photo) => (photo.id === replacing ? additions[0] : photo))
        : [...photos, ...additions],
    );
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    for (const { file, alt } of photos) {
      data.append("photos", file);
      data.append("photoAlts", alt.trim());
    }
    requestId.current ??= crypto.randomUUID();
    inFlight.current = true;
    setSaving(true);
    setError("");
    setStatus(
      photos.length
        ? `사진 ${photos.length}장과 소식을 게시하고 있습니다…`
        : "소식을 게시하고 있습니다…",
    );
    try {
      await requestJson("/api/admin/news", {
        method: "POST",
        headers: { "Idempotency-Key": requestId.current },
        body: data,
      });
      form.reset();
      setPhotos([]);
      requestId.current = null;
      setStatus("동문회 소식을 게시했습니다.");
      onPublished();
    } catch (err) {
      setStatus("");
      setError(errorMessage(err));
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <details className="interior-panel news-composer">
      <summary>새 소식 작성</summary>
      <form
        className="interior-form"
        onSubmit={publish}
        onChange={(event) => {
          if (event.nativeEvent.target !== picker.current) changed();
        }}
      >
        <fieldset className="composer-fields" disabled={saving}>
          <label>
            제목
            <input name="title" maxLength={120} required />
          </label>
          <label>
            분류
            <input
              name="category"
              defaultValue="동문회 소식"
              maxLength={20}
              required
            />
          </label>
          <label>
            요약
            <textarea name="summary" maxLength={200} rows={2} required />
          </label>
          <label>
            본문
            <textarea name="body" maxLength={8000} rows={7} required />
          </label>
          <fieldset className="composer-attachments">
            <legend>
              첨부 사진 <small>(선택)</small>
            </legend>
            <p id="news-photo-help" className="member-help">
              JPEG(JFIF 포함), PNG, WebP · 최대 {MAX_PHOTOS}장 · 사진당{" "}
              {MAX_PHOTO_BYTES / mib} MiB, 전체 {MAX_PHOTO_TOTAL_BYTES / mib}{" "}
              MiB 이하. 첫 번째 사진은 소식 목록의 대표 사진으로 표시됩니다.
            </p>
            <input
              type="file"
              ref={picker}
              className="composer-file-picker"
              multiple
              accept={accepted}
              onChange={selectFiles}
              aria-label="첨부할 사진 파일"
              tabIndex={-1}
            />
            {photos.length > 0 && (
              <ol className="composer-photos">
                {photos.map((photo, index) => (
                  <li key={photo.id}>
                    <div className="composer-photo-head">
                      <Thumbnail file={photo.file} />
                      <div>
                        <strong>
                          {index === 0 ? "대표 사진" : `사진 ${index + 1}`}
                        </strong>
                        <span>{photo.file.name}</span>
                        <div className="composer-photo-actions">
                          <button
                            type="button"
                            aria-label={`사진 ${index + 1} 교체`}
                            onClick={() => openPicker(photo.id)}
                          >
                            교체
                          </button>
                          <button
                            type="button"
                            aria-label={`사진 ${index + 1} 삭제`}
                            onClick={() => {
                              changed();
                              setPhotos(
                                photos.filter((item) => item.id !== photo.id),
                              );
                            }}
                          >
                            삭제
                          </button>
                        </div>
                      </div>
                    </div>
                    <label>
                      사진 {index + 1} 대체 설명 (선택)
                      <input
                        type="text"
                        maxLength={MAX_PHOTO_ALT_LENGTH}
                        value={photo.alt}
                        placeholder="사진에 담긴 장면을 설명해 주세요"
                        onChange={(event) =>
                          setPhotos(
                            photos.map((item) =>
                              item.id === photo.id
                                ? { ...item, alt: event.target.value }
                                : item,
                            ),
                          )
                        }
                      />
                    </label>
                  </li>
                ))}
              </ol>
            )}
            <button
              className="interior-secondary"
              type="button"
              onClick={() => openPicker(null)}
              disabled={photos.length >= MAX_PHOTOS}
              aria-describedby="news-photo-help"
            >
              사진 추가 ({photos.length}/{MAX_PHOTOS})
            </button>
          </fieldset>
        </fieldset>
        {error && (
          <p role="alert" className="interior-feedback">
            {error}
          </p>
        )}
        <button className="interior-primary" type="submit" disabled={saving}>
          {saving ? "게시 중…" : "공개 게시"}
        </button>
        {status && (
          <p role="status" className="interior-feedback">
            {status}
          </p>
        )}
      </form>
    </details>
  );
}
