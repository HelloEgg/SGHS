"use client";

import type { Dispatch, SetStateAction } from "react";
import { degrees, type Education } from "@/lib/member-profile";

export function EducationFields({
  education,
  setEducation,
}: {
  education: Education[];
  setEducation: Dispatch<SetStateAction<Education[]>>;
}) {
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
  return (
    <>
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
    </>
  );
}
