"use client";

import { useEffect, useState } from "react";
import type { Member } from "@/db/schema";
import type { contacts, donations } from "@/db/services";
import type { NewsSummary } from "@/lib/editorial";
import type { MemberStatus } from "@/lib/member-profile";
import { errorMessage, requestJson } from "./services/api";
import { NewsComposer } from "./NewsComposer";
import { NewsActions, type NewsAction } from "./NewsActions";

type Tab = "members" | "news" | "contacts" | "donations";
type Contact = typeof contacts.$inferSelect;
type Donation = Pick<
  typeof donations.$inferSelect,
  "id" | "name" | "email" | "amount" | "status" | "createdAt"
>;
type Results = {
  members?: Member[];
  contacts?: Contact[];
  donations?: Donation[];
  news?: (NewsSummary & { revision: number })[];
  hasMore: boolean;
};
const tabs: Record<Tab, string> = {
  members: "회원 승인",
  news: "동문회 소식",
  contacts: "문의 내역",
  donations: "기부 내역",
};
const statuses: Record<MemberStatus, string> = {
  pending: "승인 대기",
  approved: "승인",
  rejected: "반려",
};
const paymentStatus: Record<Donation["status"], string> = {
  pledged: "약정 접수",
  pending: "결제 대기",
  paid: "결제 완료",
};
function dateLabel(value: string) {
  if (!value) return "";
  const normalized = value.includes("T")
    ? value
    : value.includes(" ")
      ? value.replace(" ", "T") + "Z"
      : value;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });
}
function Records({ tab }: { tab: Tab }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<MemberStatus>("pending");
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<Results | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [newsAction, setNewsAction] = useState<NewsAction | null>(null);
  const [publishing, setPublishing] = useState(false);
  const reload = () => setRevision((value) => value + 1);
  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setError("");
    setResult(null);
    const params = new URLSearchParams({ page: String(page) });
    if (tab === "members") params.set("status", status);
    requestJson<Results>(`/api/admin/${tab}?${params}`, {
      signal: abort.signal,
    })
      .then((data) => {
        if (!abort.signal.aborted) setResult(data);
      })
      .catch((e) => {
        if (!abort.signal.aborted) setError(errorMessage(e));
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [page, status, revision, tab]);

  async function update(url: string, fields: object, success: string) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      await requestJson(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });
      setNotice(success);
      reload();
    } catch (e) {
      setNotice(errorMessage(e));
      reload();
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="admin-section-head">
        <h2 className="member-title">{tabs[tab]}</h2>
        {tab === "members" && (
          <label>
            신청 상태{" "}
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as MemberStatus);
                setPage(1);
                setNotice("");
              }}
            >
              {Object.entries(statuses).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {tab === "news" && (
        <div hidden={!!newsAction}>
          <NewsComposer
            onSubmitting={setPublishing}
            onPublished={() => {
              setPage(1);
              reload();
            }}
          />
        </div>
      )}
      {notice && (
        <p className="interior-feedback" role="status">
          {notice}
        </p>
      )}
      {error && (
        <div className="interior-feedback" role="alert">
          {error}{" "}
          <button className="interior-secondary" onClick={reload}>
            다시 시도
          </button>
        </div>
      )}
      {loading && (
        <p className="member-help" role="status">
          목록을 불러오는 중입니다.
        </p>
      )}
      {result && (
        <div className="admin-list">
          {!result[tab]?.length && (
            <p className="interior-panel">표시할 내역이 없습니다.</p>
          )}
          {result.members?.map((row) => (
            <article className="interior-panel admin-item" key={row.userId}>
              <h3 className="member-title">
                {row.name}{" "}
                <small className="member-help">
                  {row.cohort}기 · {statuses[row.status]}
                </small>
              </h3>
              <dl className="member-details">
                <div>
                  <dt>이메일</dt>
                  <dd>{row.email}</dd>
                </div>
                <div>
                  <dt>직업</dt>
                  <dd>{row.job}</dd>
                </div>
                {row.education.map((item) => (
                  <div key={item.degree}>
                    <dt>{item.degree}</dt>
                    <dd>
                      {item.school} · {item.major}
                    </dd>
                  </div>
                ))}
                <div>
                  <dt>소개글</dt>
                  <dd>{row.bio}</dd>
                </div>
                <div>
                  <dt>신청일</dt>
                  <dd>{dateLabel(row.createdAt)}</dd>
                </div>
              </dl>
              {row.status === "pending" && (
                <div className="member-row">
                  <button
                    disabled={busy}
                    className="interior-primary"
                    onClick={() =>
                      update(
                        "/api/admin/members",
                        { userId: row.userId, status: "approved" },
                        `${row.name} 회원 신청을 승인했습니다.`,
                      )
                    }
                  >
                    가입 승인
                  </button>
                  <button
                    disabled={busy}
                    className="interior-secondary"
                    onClick={() =>
                      update(
                        "/api/admin/members",
                        { userId: row.userId, status: "rejected" },
                        `${row.name} 회원 신청을 반려했습니다.`,
                      )
                    }
                  >
                    신청 반려
                  </button>
                </div>
              )}
            </article>
          ))}
          {result.news?.map((row) => (
            <article className="interior-panel admin-item" key={row.id}>
              <p className="member-help">
                {row.category} · {dateLabel(row.publishedAt)}
              </p>
              <h3 className="member-title">
                <a href={`/news/${encodeURIComponent(row.id)}`}>
                  {row.title} ↗
                </a>
              </h3>
              <p>{row.summary}</p>
              <NewsActions
                row={row}
                disabled={publishing}
                action={newsAction}
                setAction={(value) => {
                  setNewsAction(value);
                  setNotice("");
                }}
                onComplete={(message, deleted) => {
                  setNotice(message);
                  setNewsAction(null);
                  if (
                    deleted &&
                    page > 1 &&
                    result.news?.length === 1 &&
                    !result.hasMore
                  )
                    setPage((value) => value - 1);
                  reload();
                }}
              />
            </article>
          ))}
          {result.contacts?.map((row) => (
            <article className="interior-panel admin-item" key={row.id}>
              <p className="member-help">
                {row.status === "open" ? "접수" : "처리 완료"} ·{" "}
                {dateLabel(row.createdAt)}
              </p>
              <h3 className="member-title">{row.subject}</h3>
              <p>{row.body}</p>
              <div className="member-row">
                <a
                  className="interior-secondary"
                  href={`mailto:${encodeURIComponent(row.email)}`}
                >
                  {row.name} · {row.email}
                </a>
                <button
                  className="interior-primary"
                  disabled={busy}
                  onClick={() =>
                    update(
                      `/api/admin/contacts/${encodeURIComponent(row.id)}`,
                      { status: row.status === "open" ? "closed" : "open" },
                      "문의 상태를 변경했습니다.",
                    )
                  }
                >
                  {row.status === "open" ? "처리 완료로 표시" : "다시 열기"}
                </button>
              </div>
            </article>
          ))}
          {result.donations?.map((row) => (
            <article className="interior-panel admin-item" key={row.id}>
              <p className="member-help">
                {paymentStatus[row.status]} · {dateLabel(row.createdAt)}
              </p>
              <h3 className="member-title">
                {row.amount.toLocaleString("ko-KR")}원 · {row.name}
              </h3>
              <p>{row.email}</p>
            </article>
          ))}
        </div>
      )}
      {(page > 1 || result?.hasMore) && (
        <div className="member-row" aria-label="목록 페이지">
          <button
            className="interior-secondary"
            disabled={page === 1 || loading || !!newsAction || publishing}
            onClick={() => setPage((value) => value - 1)}
          >
            이전
          </button>
          <span>{page}페이지</span>
          <button
            className="interior-secondary"
            disabled={!result?.hasMore || loading || !!newsAction || publishing}
            onClick={() => setPage((value) => value + 1)}
          >
            다음
          </button>
        </div>
      )}
    </>
  );
}

export function AdminConsole() {
  const [tab, setTab] = useState<Tab>("members");
  return (
    <div className="admin-console">
      <div className="admin-tabs" aria-label="관리 항목">
        {(Object.keys(tabs) as Tab[]).map((item) => (
          <button
            key={item}
            aria-pressed={tab === item}
            onClick={() => setTab(item)}
          >
            {tabs[item]}
          </button>
        ))}
      </div>
      <Records key={tab} tab={tab} />
    </div>
  );
}
