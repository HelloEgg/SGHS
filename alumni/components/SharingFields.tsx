"use client";

import {
  directoryExplanation,
  type DirectorySharing,
} from "@/lib/member-profile";

export function SharingFields({
  value,
  onChange,
  disabled,
}: {
  value: DirectorySharing;
  onChange: (key: keyof DirectorySharing, enabled: boolean) => void;
  disabled: boolean;
}) {
  return (
    <fieldset className="member-sharing" disabled={disabled}>
      <legend>동문 찾기 공개 설정</legend>
      <label className="member-check">
        <input
          type="checkbox"
          checked={value.directoryConsent}
          onChange={(e) => onChange("directoryConsent", e.target.checked)}
        />
        <span>
          내 프로필 공개
          <span className="member-help">{directoryExplanation}</span>
        </span>
      </label>
      <div className="member-sharing-fields">
        <label className="member-check">
          <input
            type="checkbox"
            checked={value.directoryConsent && value.shareEmail}
            disabled={!value.directoryConsent}
            onChange={(e) => onChange("shareEmail", e.target.checked)}
          />
          <span>
            이메일 공개
            <span className="member-help">
              승인된 동문이 나를 지정해 이메일을 물으면 내 계정 이메일이 답변에
              표시됩니다.
            </span>
          </span>
        </label>
        <label className="member-check">
          <input
            type="checkbox"
            checked={value.directoryConsent && value.shareEducation}
            disabled={!value.directoryConsent}
            onChange={(e) => onChange("shareEducation", e.target.checked)}
          />
          <span>
            학력 공개
            <span className="member-help">
              등록한 학교와 학과로 나를 검색할 수 있고, 내 학력을 묻는 동문에게
              학위·학교·학과가 표시됩니다.
            </span>
          </span>
        </label>
      </div>
    </fieldset>
  );
}
