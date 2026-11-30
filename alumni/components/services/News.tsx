"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { InteriorPage } from "@/components/InteriorPage";
import type { Article, NewsSummary } from "@/lib/editorial";
import { errorMessage, requestJson, ServiceError } from "./api";
import "./services.css";

function articleDate(date: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Seoul",
  }).format(new Date(date));
}

type Feed = { news: NewsSummary[]; page: number; hasMore: boolean };

export function NewsList({
  initialPage,
  initialError = "",
}: {
  initialPage?: Feed;
  initialError?: string;
}) {
  const [page, setPage] = useState(1);
  const [feed, setFeed] = useState<Feed | null>(initialPage ?? null);
  const [pending, setPending] = useState(!initialPage && !initialError);
  const [error, setError] = useState(initialError);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!retry && (initialPage || initialError)) return;
    const controller = new AbortController();
    setPending(true);
    setError("");
    setFeed(null);
    requestJson<Feed>(`/api/news?page=${page}&limit=12`, {
      signal: controller.signal,
    })
      .then((result) => {
        if (!controller.signal.aborted) setFeed(result);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(errorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setPending(false);
      });
    return () => controller.abort();
  }, [page, retry, initialPage, initialError]);

  function changePage(value: number) {
    setPage(value);
    setRetry((attempt) => attempt + 1);
  }

  return (
    <InteriorPage
      eyebrow="ALUMNI NEWS"
      title="동문회 소식"
      description="서울국제고 동문회의 공지와 활동 소식을 전합니다."
    >
      {error && (
        <p className="svc-error" role="alert">
          {error}{" "}
          <button
            className="svc-text-button"
            onClick={() => setRetry(retry + 1)}
          >
            다시 시도
          </button>
        </p>
      )}
      {pending && (
        <p className="svc-muted" role="status">
          소식을 불러오는 중입니다.
        </p>
      )}
      <div className="svc-news-grid" aria-busy={pending}>
        {feed?.news.map((item) => (
          <article key={item.id} className="svc-news-card">
            <a href={`/news/${encodeURIComponent(item.id)}`}>
              {item.image && (
                <img className="svc-news-image" src={item.image} alt="" />
              )}
              <div className="svc-news-meta">
                <span>{item.category}</span>
                <time dateTime={item.publishedAt}>
                  {articleDate(item.publishedAt)}
                </time>
              </div>
              <h2>{item.title}</h2>
              <p>{item.summary}</p>
              <span className="svc-read">
                자세히 보기 <ArrowUpRight size={15} aria-hidden="true" />
              </span>
            </a>
          </article>
        ))}
      </div>
      {!pending && !error && feed && !feed.news.length && (
        <p className="svc-muted">아직 등록된 소식이 없습니다.</p>
      )}
      {(page > 1 || feed?.hasMore) && (
        <nav className="svc-pagination" aria-label="소식 페이지">
          <button
            className="svc-outline"
            disabled={pending || page <= 1}
            onClick={() => changePage(page - 1)}
          >
            <ArrowLeft size={15} /> 이전
          </button>
          <span aria-live="polite">{page} 페이지</span>
          <button
            className="svc-outline"
            disabled={pending || !!error || !feed?.hasMore}
            onClick={() => changePage(page + 1)}
          >
            다음 <ArrowRight size={15} />
          </button>
        </nav>
      )}
    </InteriorPage>
  );
}

const guideActions: Record<string, { label: string; url: string }> = {
  "membership-guide": { label: "회원 가입 신청", url: "/join" },
  "directory-guide": { label: "국GPT 열기", url: "/gpt" },
  "donation-guide": { label: "기부하기", url: "/donate" },
};

function ArticlePhoto({
  photo,
  index,
}: {
  photo: { url: string; alt: string };
  index: number;
}) {
  return (
    <figure className="svc-article-photo">
      <img
        src={photo.url}
        alt={photo.alt || `소식 첨부 사진 ${index + 1}`}
        loading={index === 0 ? "eager" : "lazy"}
      />
      {photo.alt && <figcaption aria-hidden="true">{photo.alt}</figcaption>}
    </figure>
  );
}

export function NewsArticle({
  id,
  initialArticle,
  initialError = "",
}: {
  id: string;
  initialArticle?: Article;
  initialError?: string;
}) {
  const [article, setArticle] = useState<Article | undefined>(initialArticle);
  const [error, setError] = useState(initialError);
  const [missing, setMissing] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!retry && (initialArticle || initialError)) return;
    const controller = new AbortController();
    setError("");
    setMissing(false);
    setArticle(undefined);
    requestJson<{ article: Article }>(`/api/news/${encodeURIComponent(id)}`, {
      signal: controller.signal,
    })
      .then((result) => {
        if (!controller.signal.aborted) setArticle(result.article);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ServiceError && err.status === 404) setMissing(true);
        else setError(errorMessage(err));
      });
    return () => controller.abort();
  }, [id, retry, initialArticle, initialError]);
  const photos = article?.photos ?? [];
  const link = article && guideActions[article.id];
  return (
    <InteriorPage
      eyebrow={article?.category || "ALUMNI NEWS"}
      title={
        article?.title || (missing ? "소식을 찾을 수 없습니다" : "동문회 소식")
      }
    >
      {article ? (
        <article className="svc-article">
          <div className="svc-article-byline">
            <strong>서울국제고등학교 동문회</strong>
            <time dateTime={article.publishedAt}>
              {articleDate(article.publishedAt)}
            </time>
          </div>
          {photos.length ? (
            <ArticlePhoto photo={photos[0]} index={0} />
          ) : (
            article.image && (
              <img className="svc-article-image" src={article.image} alt="" />
            )
          )}
          {article.body.split(/\n\s*\n/).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {photos.slice(1).map((photo, index) => (
            <ArticlePhoto key={photo.url} photo={photo} index={index + 1} />
          ))}
          {link && (
            <a className="svc-button" href={link.url}>
              {link.label} <ArrowUpRight size={16} />
            </a>
          )}
        </article>
      ) : missing ? (
        <p className="svc-muted">
          주소를 확인하거나 소식 목록에서 다시 찾아 주세요.
        </p>
      ) : error ? (
        <p className="svc-error" role="alert">
          {error}{" "}
          <button
            className="svc-text-button"
            onClick={() => setRetry(retry + 1)}
          >
            다시 시도
          </button>
        </p>
      ) : (
        <p role="status" className="svc-muted">
          소식을 불러오는 중입니다.
        </p>
      )}
      <a className="svc-back" href="/news">
        <ArrowLeft size={16} /> 소식 목록
      </a>
    </InteriorPage>
  );
}
