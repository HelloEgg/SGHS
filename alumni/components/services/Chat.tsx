"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  MessageCircle,
  RotateCcw,
} from "lucide-react";
import { InteriorPage } from "@/components/InteriorPage";
import { errorMessage, postJson, requestJson, ServiceError } from "./api";
import "./services.css";

type Profile = {
  name: string;
  cohort: number;
  occupation: string;
  bio?: string;
};
type Reply = {
  reply: string;
  mode: "ai" | "directory" | "guide";
  profiles: Profile[];
};
type Message = {
  role: "user" | "assistant";
  content: string;
  profiles?: Profile[];
  mode?: Reply["mode"];
};
type Account = {
  user: { name: string; email: string } | null;
  member: { status: "pending" | "approved" | "rejected" } | null;
  signInAvailable: boolean;
};
const suggestions = [
  "3기 동문을 찾아줘",
  "교육 분야에서 일하는 동문이 있을까?",
  "동문회 기부 방법을 알려줘",
];
const sourceLabel = {
  ai: "AI 답변",
  directory: "동문 검색",
  guide: "기본 안내",
};
const officialSources = new Set([
  "https://sghs.sen.hs.kr/",
  "https://www.hischool.go.kr/school/view.do?idx=1477",
]);

function MessageContent({ text }: { text: string }) {
  return (
    <>
      {text.split(/(https?:\/\/[^\s]+)/u).map((part, index) =>
        officialSources.has(part) ? (
          <a key={index} href={part} target="_blank" rel="noreferrer">
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </>
  );
}

function AccessCard({ account }: { account: Account }) {
  const status = account.member?.status;
  const signedIn = !!account.user;
  return (
    <div className="svc-chat-access">
      <div className="svc-chat-mark">
        <MessageCircle size={25} aria-hidden="true" />
      </div>
      <h2>
        {status === "pending"
          ? "회원 가입 승인 대기 중입니다."
          : status === "rejected"
            ? "가입 신청 상태를 확인해 주세요."
            : "동문 회원을 위한 대화 공간"}
      </h2>
      <p>
        {status === "pending"
          ? "운영진의 승인이 완료되면 이곳에서 동문을 찾고 질문할 수 있습니다."
          : status === "rejected"
            ? "내 계정에서 신청 정보를 확인하거나 운영진에게 문의할 수 있습니다."
            : "동문회 가입 승인을 받으면 기수와 분야별로 동문을 찾고, 동문회에 관해 질문할 수 있습니다."}
      </p>
      <div className="svc-actions">
        {signedIn ? (
          <a className="svc-button" href={status ? "/account" : "/join"}>
            {status ? "내 계정" : "회원 가입 신청"} <ArrowUpRight size={16} />
          </a>
        ) : (
          <>
            <a
              className="svc-button"
              href={
                account.signInAvailable
                  ? "/signin-with-chatgpt?return_to=%2Fgpt"
                  : "/account"
              }
              target="_top"
            >
              로그인 <ArrowUpRight size={16} />
            </a>
            <a className="svc-outline" href="/join">
              회원 가입
            </a>
          </>
        )}
      </div>
    </div>
  );
}

export function Chat() {
  const [account, setAccount] = useState<Account | null>(null);
  const [accountError, setAccountError] = useState("");
  const [generation, setGeneration] = useState(0);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const sending = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setAccountError("");
    requestJson<Account>("/api/account", { signal: controller.signal })
      .then(setAccount)
      .catch((err) => {
        if (!controller.signal.aborted) setAccountError(errorMessage(err));
      });
    return () => controller.abort();
  }, [generation]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, pending]);

  async function send(content: string) {
    const question = content.trim();
    if (sending.current || !question || account?.member?.status !== "approved")
      return;
    sending.current = true;
    const nextMessages: Message[] = [
      ...messages,
      { role: "user", content: question },
    ];
    setMessages(nextMessages);
    setError("");
    setText("");
    setPending(true);
    try {
      const history = nextMessages
        .slice(-9)
        .map(({ role, content: item, mode }) => ({
          role,
          // Re-query the directory for follow-ups rather than sending personal
          // details from an earlier answer back in the conversation history.
          content:
            mode === "directory"
              ? "동문 검색 결과\n조회 완료"
              : item.slice(0, role === "user" ? 1500 : 4000),
        }));
      const response = await postJson<Reply>("/api/chat", {
        messages: history,
      });
      setMessages([
        ...nextMessages,
        {
          role: "assistant",
          content: response.reply,
          mode: response.mode,
          profiles: response.profiles,
        },
      ]);
    } catch (err) {
      setMessages(messages);
      setText(question);
      setError(errorMessage(err));
      if (err instanceof ServiceError && [401, 403].includes(err.status)) {
        setAccount(null);
        setGeneration((v) => v + 1);
      }
    } finally {
      setPending(false);
      sending.current = false;
      input.current?.focus();
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(text);
  }

  return (
    <InteriorPage
      eyebrow="ALUMNI ASSISTANT"
      title="국GPT"
      description="궁금한 학교 소식부터 다시 찾고 싶은 동문까지, 대화로 물어보세요."
    >
      <div className="svc-chat-shell">
        <div className="svc-chat-top">
          <strong>
            <MessageCircle size={18} aria-hidden="true" />
            국GPT 채팅
          </strong>
          {messages.length > 0 && (
            <button
              className="svc-text-button"
              disabled={pending}
              onClick={() => {
                setMessages([]);
                setText("");
                setError("");
                input.current?.focus();
              }}
            >
              <RotateCcw size={14} /> 새 대화
            </button>
          )}
        </div>
        {!account ? (
          <div className="svc-chat-access" role="status">
            {accountError ? (
              <>
                <p className="svc-error">{accountError}</p>
                <button
                  className="svc-outline"
                  onClick={() => setGeneration(generation + 1)}
                >
                  다시 확인
                </button>
              </>
            ) : (
              <p>회원 상태를 확인하고 있습니다.</p>
            )}
          </div>
        ) : account.member?.status !== "approved" ? (
          <AccessCard account={account} />
        ) : (
          <>
            <div
              className="svc-chat-log"
              ref={log}
              role="log"
              aria-label="대화 내역"
              aria-live="polite"
              tabIndex={0}
            >
              {messages.length === 0 && (
                <div className="svc-chat-intro">
                  <div className="svc-chat-mark">
                    <MessageCircle size={25} aria-hidden="true" />
                  </div>
                  <h2>무엇이 궁금하신가요?</h2>
                  <p>동문 검색에는 프로필 공개에 동의한 회원만 표시됩니다.</p>
                  <div className="svc-examples">
                    {suggestions.map((item) => (
                      <button key={item} onClick={() => void send(item)}>
                        {item}
                        <ArrowRight size={14} />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((message, i) => (
                <div key={i} className={`svc-message svc-${message.role}`}>
                  <span className="svc-speaker">
                    {message.role === "user"
                      ? "나"
                      : `국GPT · ${message.mode ? sourceLabel[message.mode] : "답변"}`}
                  </span>
                  <p>
                    {message.role === "assistant" ? (
                      <MessageContent text={message.content} />
                    ) : (
                      message.content
                    )}
                  </p>
                  {!!message.profiles?.length && (
                    <ul className="svc-profiles">
                      {message.profiles.map((profile, n) => (
                        <li key={n}>
                          <strong>{profile.name}</strong>
                          <span>
                            {profile.cohort}기
                            {profile.occupation && ` · ${profile.occupation}`}
                          </span>
                          {profile.bio && <p>{profile.bio}</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
              {pending && (
                <span className="svc-muted" role="status">
                  답변을 준비하고 있습니다…
                </span>
              )}
            </div>
            <form className="svc-chat-composer" onSubmit={submit}>
              {error && (
                <p className="svc-error" role="alert">
                  {error}
                </p>
              )}
              <div className="svc-chat-input">
                <textarea
                  ref={input}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  aria-label="국GPT에 보낼 메시지"
                  placeholder="국GPT에 물어보세요…"
                  maxLength={1500}
                  rows={2}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing &&
                      e.nativeEvent.keyCode !== 229
                    ) {
                      e.preventDefault();
                      void send(text);
                    }
                  }}
                />
                <button
                  disabled={pending || !text.trim()}
                  type="submit"
                  aria-label="메시지 보내기"
                >
                  <ArrowUp size={19} />
                </button>
              </div>
              <small>
                질문은 AI 답변 생성을 위해 OpenAI로 전송될 수 있습니다. 이메일
                등 개인 연락처는 입력하지 마세요.
              </small>
            </form>
          </>
        )}
      </div>
    </InteriorPage>
  );
}
