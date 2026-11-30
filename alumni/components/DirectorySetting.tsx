"use client";

import { useState } from "react";
import { directoryExplanation } from "@/lib/member-profile";
import { requestJson } from "./services/api";

export function DirectorySetting({ consent }: { consent: boolean }) {
  const [enabled, setEnabled] = useState(consent);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function toggle() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const data = await requestJson<{ directoryConsent: boolean }>(
        "/api/account",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ directoryConsent: !enabled }),
        },
      );
      setEnabled(data.directoryConsent);
      setMessage(
        data.directoryConsent
          ? "동문 찾기 공개에 동의했습니다."
          : "동문 찾기 공개 동의를 철회했습니다.",
      );
    } catch {
      setMessage("설정을 저장하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="member-stack">
      <label className="member-check">
        <input
          type="checkbox"
          checked={enabled}
          disabled={busy}
          onChange={toggle}
        />
        <span>
          동문 찾기에 내 프로필 공개
          <span className="member-help">{directoryExplanation}</span>
        </span>
      </label>
      {message && (
        <p className="interior-feedback" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
