"use client";

import { useState, type FormEvent } from "react";
import type { Education } from "@/lib/member-profile";
import { EducationFields } from "./EducationFields";
import { errorMessage, requestJson } from "./services/api";

export function AccountEducation({ initial }: { initial: Education[] }) {
  const [saved, setSaved] = useState(initial);
  const [education, setEducation] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const data = await requestJson<{ education: Education[] }>(
        "/api/account",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ education }),
        },
      );
      setSaved(data.education);
      setEditing(false);
      setMessage("학력을 저장했습니다.");
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="interior-panel member-stack">
      <h2>내 학력</h2>
      {editing ? (
        <form className="interior-form" onSubmit={submit}>
          <fieldset
            className="member-education-inputs"
            disabled={busy}
            aria-label="학력 수정"
          >
            <EducationFields
              education={education}
              setEducation={setEducation}
            />
            <div className="member-row">
              <button className="interior-primary" type="submit">
                {busy ? "저장 중…" : "학력 저장"}
              </button>
              <button
                className="interior-secondary"
                type="button"
                onClick={() => {
                  setEditing(false);
                  setMessage("");
                }}
              >
                취소
              </button>
            </div>
          </fieldset>
        </form>
      ) : (
        <>
          {saved.length ? (
            <dl className="member-details">
              {saved.map((row) => (
                <div key={row.degree}>
                  <dt>{row.degree}</dt>
                  <dd>
                    {row.school} · {row.major}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="member-help">
              등록한 학력이 없습니다. 학사, 석사, 박사 과정별 학교와 학과를
              추가할 수 있습니다.
            </p>
          )}
          <button
            className="interior-secondary"
            onClick={() => {
              setEducation(
                saved.length
                  ? saved
                  : [{ degree: "학사", school: "", major: "" }],
              );
              setEditing(true);
              setMessage("");
            }}
          >
            {saved.length ? "학력 수정" : "학력 추가"}
          </button>
        </>
      )}
      {message && (
        <p className="interior-feedback" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
