"use client";

import { useState, type FormEvent } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { InteriorPage } from "@/components/InteriorPage";
import type { NewsSummary } from "@/lib/editorial";
import { errorMessage, postJson } from "./api";
import "./services.css";

export function Contact({
  guides,
}: {
  guides: Pick<NewsSummary, "id" | "title">[];
}) {
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      await postJson("/api/contact", Object.fromEntries(form.entries()));
      setSubmitted(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }
  return (
    <InteriorPage
      eyebrow="CONTACT"
      title="문의하기"
      description="회원 가입, 동문 활동, 기부에 관한 질문을 동문회 운영진에게 보내 주세요."
    >
      {submitted ? (
        <div className="svc-result" role="status">
          <Check size={26} />
          <h2>문의가 접수되었습니다.</h2>
          <p>운영진이 내용을 확인한 후 입력하신 이메일로 답변드립니다.</p>
          <a className="svc-button" href="/">
            홈으로 <ArrowUpRight size={16} />
          </a>
        </div>
      ) : (
        <div className="svc-columns">
          <form className="svc-form svc-panel" onSubmit={submit}>
            <div className="svc-pair">
              <label>
                이름
                <input
                  name="name"
                  autoComplete="name"
                  required
                  maxLength={80}
                  placeholder="이름을 입력해 주세요"
                />
              </label>
              <label>
                답변받을 이메일
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  placeholder="name@example.com"
                />
              </label>
            </div>
            <label>
              제목
              <input
                name="subject"
                required
                maxLength={160}
                placeholder="문의 제목을 입력해 주세요"
              />
            </label>
            <label>
              문의 내용
              <textarea
                name="body"
                required
                maxLength={4000}
                rows={7}
                placeholder="궁금한 내용을 적어 주세요."
              />
            </label>
            <label className="svc-check">
              <input type="checkbox" required /> 문의 접수와 답변을 위해 이름과
              이메일을 사용하는 데 동의합니다.
            </label>
            {error && (
              <p className="svc-error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="svc-button" disabled={pending}>
              {pending ? "보내는 중…" : "문의 보내기"}{" "}
              <ArrowUpRight size={16} />
            </button>
          </form>
          {guides.length > 0 && (
            <aside className="svc-aside">
              <h2>자주 찾는 안내</h2>
              {guides.map((guide) => (
                <a key={guide.id} href={`/news/${encodeURIComponent(guide.id)}`}>
                  {guide.title} <ArrowUpRight size={16} />
                </a>
              ))}
            </aside>
          )}
        </div>
      )}
    </InteriorPage>
  );
}
