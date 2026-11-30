"use client";

import { useState, type FormEvent } from "react";
import type { Member } from "@/db/schema";
import type { DirectorySharing, Education } from "@/lib/member-profile";
import { EducationFields } from "./EducationFields";
import { SharingFields } from "./SharingFields";
import { postJson } from "./services/api";

export function JoinForm({
  name,
  email,
  previous,
}: {
  name: string;
  email: string;
  previous: Member | null;
}) {
  const [education, setEducation] = useState<Education[]>(
    previous?.education ?? [],
  );
  const [sharing, setSharing] = useState<DirectorySharing>({
    directoryConsent: previous?.directoryConsent ?? false,
    shareEmail: previous?.shareEmail ?? false,
    shareEducation: previous?.shareEducation ?? false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setError("");
    setBusy(true);
    try {
      await postJson("/api/account", {
        name: form.get("name"),
        cohort: Number(form.get("cohort")),
        education,
        job: form.get("job"),
        bio: form.get("bio"),
        ...sharing,
      });
      window.location.assign("/account");
    } catch (failure) {
      setError(
        failure instanceof Error && failure.message
          ? failure.message
          : "신청을 저장하지 못했습니다. 다시 시도해 주세요.",
      );
      setBusy(false);
    }
  }
  return (
    <form
      className="interior-panel interior-form member-stack"
      onSubmit={submit}
    >
      <section className="member-section">
        <h2>기본 정보</h2>
        <div className="interior-grid">
          <label>
            이름
            <input
              name="name"
              autoComplete="name"
              defaultValue={previous?.name ?? name}
              maxLength={60}
              required
            />
          </label>
          <label>
            서울국제고 기수
            <input
              name="cohort"
              type="number"
              placeholder="예) 8"
              min={1}
              max={999}
              defaultValue={previous?.cohort}
              required
            />
          </label>
        </div>
        <label>
          이메일
          <input type="email" value={email} readOnly />
          <span className="member-help">
            로그인 계정의 이메일을 사용합니다.
          </span>
        </label>
        <label>
          직업
          <input
            name="job"
            maxLength={120}
            defaultValue={previous?.job}
            placeholder="직무 또는 활동 분야"
            required
          />
        </label>
        <label>
          소개글
          <textarea
            name="bio"
            rows={4}
            maxLength={1000}
            defaultValue={previous?.bio}
            placeholder="동문들에게 전하고 싶은 소개를 적어 주세요."
            required
          />
        </label>
      </section>
      <section className="member-section">
        <div>
          <h2>
            학력 <small className="member-help">선택</small>
          </h2>
          <p className="member-help">
            학사, 석사, 박사 과정별 졸업 학교와 학과를 입력할 수 있습니다.
          </p>
        </div>
        <EducationFields education={education} setEducation={setEducation} />
      </section>
      <SharingFields
        value={sharing}
        disabled={busy}
        onChange={(key, enabled) => {
          setSharing((current) =>
            key === "directoryConsent" && !enabled
              ? {
                  directoryConsent: false,
                  shareEmail: false,
                  shareEducation: false,
                }
              : { ...current, [key]: enabled },
          );
        }}
      />
      {error && (
        <p className="interior-feedback" role="alert">
          {error}
        </p>
      )}
      <button className="interior-primary" disabled={busy}>
        {busy ? "신청 중…" : "회원 가입 신청"}
      </button>
    </form>
  );
}
