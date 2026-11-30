"use client";

import { useState } from "react";
import type { DirectorySharing } from "@/lib/member-profile";
import { errorMessage, requestJson } from "./services/api";
import { SharingFields } from "./SharingFields";

export function DirectorySetting({ initial }: { initial: DirectorySharing }) {
  const [sharing, setSharing] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function update(key: keyof DirectorySharing, enabled: boolean) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const saved = await requestJson<DirectorySharing>("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: enabled }),
      });
      setSharing(saved);
      const label = {
        directoryConsent: "동문 찾기 프로필",
        shareEmail: "이메일",
        shareEducation: "학력",
      }[key];
      setMessage(
        `${label} 공개를 ${saved[key] ? "설정했습니다." : "해제했습니다."}`,
      );
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="interior-panel member-stack">
      <SharingFields value={sharing} disabled={busy} onChange={update} />
      {message && (
        <p className="interior-feedback" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
