"use client";

import { useEffect, useRef, useState } from "react";
import type { AdminNewsArticle, NewsSummary } from "@/lib/editorial";
import { NewsComposer } from "./NewsComposer";
import { errorMessage, requestJson, ServiceError } from "./services/api";

export type NewsAction = { id: string; mode: "edit" | "delete" };

function EditNews({
  id,
  onCancel,
  onSaved,
}: {
  id: string;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [article, setArticle] = useState<AdminNewsArticle | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    setError("");
    setArticle(null);
    requestJson<{ article: AdminNewsArticle }>(
      `/api/admin/news/${encodeURIComponent(id)}`,
      { signal: abort.signal },
    )
      .then((data) => {
        if (!abort.signal.aborted) setArticle(data.article);
      })
      .catch((err) => {
        if (!abort.signal.aborted) setError(errorMessage(err));
      });
    return () => abort.abort();
  }, [id, attempt]);
  const reload = () => setAttempt((value) => value + 1);
  if (article)
    return (
      <NewsComposer
        article={article}
        key={article.revision}
        onCancel={onCancel}
        onReload={reload}
        onPublished={onSaved}
      />
    );
  return (
    <div className="news-action-box">
      {error ? (
        <p className="interior-feedback" role="alert">
          {error}
        </p>
      ) : (
        <p className="member-help" role="status">
          수정할 글과 첨부 사진을 불러오는 중입니다.
        </p>
      )}
      <div className="member-row">
        {error && (
          <button type="button" className="interior-secondary" onClick={reload}>
            다시 시도
          </button>
        )}
        <button type="button" className="interior-secondary" onClick={onCancel}>
          취소
        </button>
      </div>
    </div>
  );
}

function DeleteNews({
  row,
  onCancel,
  onDeleted,
  onRefresh,
}: {
  row: NewsSummary & { revision: number };
  onCancel: () => void;
  onDeleted: () => void;
  onRefresh: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState("");
  const deleting = useRef(false);
  async function remove() {
    if (deleting.current || stale) return;
    deleting.current = true;
    setPending(true);
    setError("");
    try {
      await requestJson(`/api/admin/news/${encodeURIComponent(row.id)}`, {
        method: "DELETE",
        headers: { "If-Match": `"${row.revision}"` },
      });
      onDeleted();
    } catch (err) {
      setError(errorMessage(err));
      setStale(
        err instanceof ServiceError &&
          (err.status === 404 || err.status === 409),
      );
    } finally {
      deleting.current = false;
      setPending(false);
    }
  }
  return (
    <div
      className="news-delete-confirm"
      role="group"
      aria-label="소식 삭제 확인"
    >
      <p>
        <strong>‘{row.title}’ 소식을 삭제할까요?</strong>
      </p>
      <p className="member-help">
        삭제하면 이 글과 첨부 사진이 공개 사이트에서 사라집니다.
      </p>
      {error && (
        <p className="interior-feedback" role="alert">
          {error}
        </p>
      )}
      <div className="member-row">
        <button
          type="button"
          className="interior-secondary"
          onClick={onCancel}
          disabled={pending}
        >
          취소
        </button>
        {stale ? (
          <button
            type="button"
            className="interior-secondary"
            onClick={onRefresh}
          >
            목록 새로고침
          </button>
        ) : (
          <button
            type="button"
            className="interior-primary news-danger"
            disabled={pending}
            onClick={remove}
          >
            {pending ? "삭제 중…" : "삭제 확정"}
          </button>
        )}
      </div>
    </div>
  );
}

export function NewsActions({
  row,
  action,
  disabled,
  setAction,
  onComplete,
}: {
  row: NewsSummary & { revision: number };
  action: NewsAction | null;
  disabled: boolean;
  setAction: (value: NewsAction | null) => void;
  onComplete: (message: string, deleted?: boolean) => void;
}) {
  const cancel = () => setAction(null);
  if (action?.id === row.id) {
    if (action.mode === "edit")
      return (
        <EditNews
          id={row.id}
          onCancel={cancel}
          onSaved={() => onComplete("동문회 소식을 수정했습니다.")}
        />
      );
    return (
      <DeleteNews
        row={row}
        onCancel={cancel}
        onDeleted={() =>
          onComplete(`‘${row.title}’ 소식을 삭제했습니다.`, true)
        }
        onRefresh={() => onComplete("")}
      />
    );
  }
  return (
    <div className="member-row">
      <button
        type="button"
        className="interior-secondary"
        aria-label={`‘${row.title}’ 수정`}
        disabled={disabled || !!action}
        onClick={() => setAction({ id: row.id, mode: "edit" })}
      >
        수정
      </button>
      <button
        type="button"
        className="interior-secondary"
        aria-label={`‘${row.title}’ 삭제`}
        disabled={disabled || !!action}
        onClick={() => setAction({ id: row.id, mode: "delete" })}
      >
        삭제
      </button>
    </div>
  );
}
