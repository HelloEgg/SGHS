"use client";

import { useState, type FormEvent } from "react";
import type { Member } from "@/db/schema";
import {
  degrees,
  directoryExplanation,
  type Education,
} from "@/lib/member-profile";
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const addEducation = () => {
    const degree = degrees.find(
      (item) => !education.some((row) => row.degree === item),
    );
    if (degree)
      setEducation((current) => [
        ...current,
        { degree, school: "", major: "" },
      ]);
  };
  function updateEducation(index: number, data: Partial<Education>) {
    setEducation((rows) =>
      rows.map((row, i) => (i === index ? { ...row, ...data } : row)),
    );
  }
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
        directoryConsent: form.has("directoryConsent"),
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
        {education.map((row, i) => (
          <div key={i} className="member-education">
            <label>
              학위
              <select
                value={row.degree}
                onChange={(event) =>
                  updateEducation(i, {
                    degree: event.target.value as Education["degree"],
                  })
                }
              >
                {degrees.map((degree) => (
                  <option
                    key={degree}
                    value={degree}
                    disabled={
                      degree !== row.degree &&
                      education.some((item) => item.degree === degree)
                    }
                  >
                    {degree}
                  </option>
                ))}
              </select>
            </label>
            <div className="interior-grid">
              <label>
                졸업 학교
                <input
                  value={row.school}
                  onChange={(event) =>
                    updateEducation(i, { school: event.target.value })
                  }
                  maxLength={100}
                  required
                />
              </label>
              <label>
                학과
                <input
                  value={row.major}
                  onChange={(event) =>
                    updateEducation(i, { major: event.target.value })
                  }
                  maxLength={100}
                  required
                />
              </label>
            </div>
            <button
              type="button"
              className="interior-secondary"
              onClick={() =>
                setEducation((rows) => rows.filter((_, j) => j !== i))
              }
            >
              {row.degree} 삭제
            </button>
          </div>
        ))}
        {education.length < degrees.length && (
          <button
            type="button"
            className="interior-secondary"
            onClick={addEducation}
          >
            ＋ 학력 추가
          </button>
        )}
      </section>
      <label className="member-check">
        <input
          type="checkbox"
          name="directoryConsent"
          defaultChecked={previous?.directoryConsent ?? false}
        />
        <span>
          동문 찾기 공개 동의 <small className="member-help">선택</small>
          <span className="member-help">{directoryExplanation}</span>
        </span>
      </label>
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
