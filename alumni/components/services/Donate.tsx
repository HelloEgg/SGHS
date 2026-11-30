"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { InteriorPage } from "@/components/InteriorPage";
import { errorMessage, postJson, requestJson, won } from "./api";
import { openCardCheckout } from "./toss";
import "./services.css";

type Donation = {
  id: string;
  amount: number;
  status: "pledged" | "paid" | "pending";
  clientKey?: string;
};
const options = [100_000, 1_000_000, 5_000_000, 10_000_000];
const min = options[0];
const max = 999_999_999;

function DonationReceipt({ order }: { order: Donation }) {
  const paid = order.status === "paid";
  return (
    <section className="svc-result" role="status">
      <Check size={28} />
      <h2>
        {paid ? "기부금 결제가 완료되었습니다." : "기부 약정이 접수되었습니다."}
      </h2>
      <p>
        {paid
          ? "서울국제고 동문회를 위해 마음을 나눠 주셔서 고맙습니다."
          : "운영진이 신청한 이메일로 납부 절차를 안내합니다."}
      </p>
      <dl className="svc-receipt">
        <div>
          <dt>{paid ? "결제 금액" : "약정 금액"}</dt>
          <dd>{won(order.amount)}</dd>
        </div>
        <div>
          <dt>접수 번호</dt>
          <dd>{order.id}</dd>
        </div>
      </dl>
      <a className="svc-button" href="/">
        홈으로 <ArrowUpRight size={16} />
      </a>
    </section>
  );
}

export function Donate({ guideTitle }: { guideTitle?: string }) {
  const [choice, setChoice] = useState<number | "custom">(min);
  const [custom, setCustom] = useState("");
  const [cardEnabled, setCardEnabled] = useState(false);
  const [configError, setConfigError] = useState(false);
  const [method, setMethod] = useState<"card" | "pledge">("pledge");
  const [receipt, setReceipt] = useState<Donation | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const lastRequest = useRef({ signature: "", id: "" });
  const amount = choice === "custom" ? Number(custom) : choice;

  useEffect(() => {
    const controller = new AbortController();
    requestJson<{ cardEnabled: boolean }>("/api/donations/config", {
      signal: controller.signal,
    })
      .then((data) => setCardEnabled(data.cardEnabled))
      .catch(() => {
        if (!controller.signal.aborted) setConfigError(true);
      });
    return () => controller.abort();
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError("");
    if (!Number.isSafeInteger(amount) || amount < min || amount > max) {
      setError(
        `기부 금액은 ${won(min)} 이상 ${won(max)} 이하의 정수로 입력해 주세요.`,
      );
      return;
    }
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") || "").trim();
    const email = String(data.get("email") || "").trim();
    const signature = JSON.stringify([name, email, amount, method]);
    if (signature !== lastRequest.current.signature)
      lastRequest.current = { signature, id: crypto.randomUUID() };
    setPending(true);
    try {
      const order = await postJson<Donation>("/api/donations", {
        name,
        email,
        amount,
        method,
        requestId: lastRequest.current.id,
      });
      if (order.status === "pending") {
        if (!order.clientKey)
          throw new Error("결제창을 준비하지 못했습니다. 다시 시도해 주세요.");
        await openCardCheckout(
          order.clientKey,
          order.id,
          order.amount,
          name,
          email,
        );
      } else setReceipt(order);
    } catch (err) {
      setError(
        err &&
          typeof err === "object" &&
          "code" in err &&
          err.code === "USER_CANCEL"
          ? "결제창을 닫았습니다. 다시 결제를 진행할 수 있습니다."
          : errorMessage(err),
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <InteriorPage
      eyebrow="GIVING"
      title="기부하기"
      description="서울국제고 동문회의 활동에 함께해 주세요. 기부는 10만 원부터 참여할 수 있습니다."
    >
      {receipt ? (
        <DonationReceipt order={receipt} />
      ) : (
        <div className="svc-columns">
          <form className="svc-form svc-panel" onSubmit={submit}>
            <fieldset>
              <legend>기부 금액</legend>
              <div className="svc-amounts">
                {options.map((value) => (
                  <label
                    key={value}
                    className={choice === value ? "active" : ""}
                  >
                    <input
                      name="amount-choice"
                      type="radio"
                      checked={choice === value}
                      onChange={() => setChoice(value)}
                    />
                    {value / 10000 >= 1000
                      ? (value / 10000).toLocaleString("ko-KR")
                      : value / 10000}
                    만 원
                  </label>
                ))}
                <label className={choice === "custom" ? "active" : ""}>
                  <input
                    name="amount-choice"
                    type="radio"
                    checked={choice === "custom"}
                    onChange={() => setChoice("custom")}
                  />
                  직접 입력
                </label>
              </div>
              {choice === "custom" && (
                <label className="svc-custom">
                  기부 금액 (원)
                  <input
                    type="number"
                    inputMode="numeric"
                    min={min}
                    max={max}
                    step={1}
                    placeholder="100000"
                    value={custom}
                    required
                    onChange={(e) => setCustom(e.target.value)}
                  />
                </label>
              )}
            </fieldset>
            <div className="svc-pair">
              <label>
                기부자 이름
                <input
                  name="name"
                  autoComplete="name"
                  required
                  maxLength={80}
                  placeholder="이름을 입력해 주세요"
                />
              </label>
              <label>
                이메일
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
            <fieldset>
              <legend>참여 방법</legend>
              {configError && (
                <p role="status" className="svc-muted">
                  카드 결제 가능 여부를 확인할 수 없어 약정 신청만 표시합니다.
                </p>
              )}
              <label
                className={`svc-method ${method === "pledge" ? "active" : ""}`}
              >
                <input
                  type="radio"
                  name="method"
                  checked={method === "pledge"}
                  onChange={() => setMethod("pledge")}
                />
                <span>
                  <strong>기부 약정</strong>
                  <small>약정 접수 후 이메일로 납부 안내를 받습니다.</small>
                </span>
              </label>
              {cardEnabled && (
                <label
                  className={`svc-method ${method === "card" ? "active" : ""}`}
                >
                  <input
                    type="radio"
                    name="method"
                    checked={method === "card"}
                    onChange={() => setMethod("card")}
                  />
                  <span>
                    <strong>카드 결제</strong>
                    <small>토스페이먼츠 결제창에서 결제를 진행합니다.</small>
                  </span>
                </label>
              )}
            </fieldset>
            <label className="svc-check">
              <input type="checkbox" required /> 기부 접수와 납부 안내를 위해
              이름과 이메일을 사용하는 데 동의합니다.
            </label>
            {error && (
              <p className="svc-error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="svc-button" disabled={pending}>
              {pending
                ? "처리 중…"
                : method === "pledge"
                  ? "기부 약정 신청"
                  : "카드로 결제하기"}{" "}
              <ArrowRight size={16} />
            </button>
          </form>
          <aside className="svc-giving-aside" aria-live="polite">
            <p>선택한 기부 금액</p>
            <strong>
              {won(Number.isSafeInteger(amount) && amount > 0 ? amount : 0)}
            </strong>
            {guideTitle && (
              <a href="/news/donation-guide">
                {guideTitle} <ArrowUpRight size={16} />
              </a>
            )}
          </aside>
        </div>
      )}
    </InteriorPage>
  );
}

export function ConfirmDonation() {
  const [order, setOrder] = useState<Donation | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setError("");
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get("orderId");
    const paymentKey = params.get("paymentKey");
    const amount = Number(params.get("amount"));
    if (
      !orderId ||
      !paymentKey ||
      !Number.isSafeInteger(amount) ||
      amount < min ||
      amount > max
    ) {
      setError(
        "결제 확인에 필요한 정보가 없습니다. 운영진에게 결제 상태를 문의해 주세요.",
      );
      return;
    }
    postJson<Donation>("/api/donations/confirm", {
      orderId,
      paymentKey,
      amount,
    })
      .then((result) => {
        if (result.status !== "paid")
          throw new Error("승인 결과를 확인하지 못했습니다.");
        if (active) setOrder(result);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [retry]);
  return (
    <InteriorPage eyebrow="GIVING" title="기부 결제 확인">
      {order ? (
        <DonationReceipt order={order} />
      ) : (
        <section className="svc-result">
          {error ? (
            <>
              <h2>결제 상태를 확인해 주세요.</h2>
              <p className="svc-error" role="alert">
                {error}
              </p>
              <div className="svc-actions">
                <button
                  className="svc-button"
                  onClick={() => setRetry(retry + 1)}
                >
                  상태 다시 확인
                </button>
                <a className="svc-outline" href="/contact">
                  운영진에게 문의
                </a>
              </div>
            </>
          ) : (
            <p role="status">결제 승인 결과를 확인하고 있습니다.</p>
          )}
        </section>
      )}
    </InteriorPage>
  );
}

export function FailedDonation() {
  const [reason, setReason] = useState("");
  useEffect(() => {
    const args = new URLSearchParams(window.location.search);
    const code = args.get("code");
    if (code === "PAY_PROCESS_CANCELED")
      setReason("결제 진행 중 창을 닫았습니다.");
    else if (code === "REJECT_CARD_COMPANY")
      setReason(
        "카드사에서 승인을 거절했습니다. 카드 상태나 결제 한도를 확인해 주세요.",
      );
    else
      setReason(
        "결제 수단을 확인한 후 다시 시도하거나 운영진에게 문의해 주세요.",
      );
  }, []);
  return (
    <InteriorPage eyebrow="GIVING" title="결제를 완료하지 못했습니다">
      <section className="svc-result">
        {reason && <p>{reason}</p>}
        <div className="svc-actions">
          <a className="svc-button" href="/donate">
            기부하기로 돌아가기 <ArrowRight size={16} />
          </a>
          <a className="svc-outline" href="/contact">
            문의하기
          </a>
        </div>
      </section>
    </InteriorPage>
  );
}
