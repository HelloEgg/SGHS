import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { donations } from "@/db/services";
import { ServiceError, setting } from "@/lib/service-api";

export function paymentKeys() {
  const clientKey = setting("TOSS_CLIENT_KEY");
  const secretKey = setting("TOSS_SECRET_KEY");
  return { clientKey, secretKey, enabled: Boolean(clientKey && secretKey) };
}

type Order = typeof donations.$inferSelect;
type Payment = {
  orderId?: unknown;
  paymentKey?: unknown;
  totalAmount?: unknown;
  status?: unknown;
  currency?: unknown;
};

function matches(payment: Payment | null, order: Order, paymentKey: string) {
  return (
    payment?.orderId === order.id &&
    payment.paymentKey === paymentKey &&
    payment.totalAmount === order.amount &&
    payment.currency === "KRW" &&
    payment.status === "DONE"
  );
}

export async function confirmPayment(order: Order, paymentKey: string) {
  if (order.status === "paid") {
    if (order.paymentKey !== paymentKey)
      throw new ServiceError(409, "이미 다른 결제로 처리된 주문입니다.");
    return;
  }
  const { secretKey } = paymentKeys();
  if (!secretKey)
    throw new ServiceError(503, "카드 결제 연결을 확인하고 있습니다.");
  const token = btoa(secretKey + ":");
  const headers = {
    Authorization: `Basic ${token}`,
    "Content-Type": "application/json",
  };
  const attempt = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(order.id + "/" + paymentKey),
  );
  const idempotencyKey = Array.from(new Uint8Array(attempt), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  let verified = false;
  try {
    const result = await fetch(
      "https://api.tosspayments.com/v1/payments/confirm",
      {
        method: "POST",
        headers: { ...headers, "Idempotency-Key": idempotencyKey },
        body: JSON.stringify({
          orderId: order.id,
          amount: order.amount,
          paymentKey,
        }),
        signal: AbortSignal.timeout(15000),
      },
    );
    if (result.ok)
      verified = matches((await result.json()) as Payment, order, paymentKey);
  } catch {
    /* A timeout may occur after settlement. Check the provider's record. */
  }
  if (!verified) {
    let result: Response;
    try {
      result = await fetch(
        `https://api.tosspayments.com/v1/payments/${encodeURIComponent(paymentKey)}`,
        {
          headers,
          signal: AbortSignal.timeout(12000),
        },
      );
    } catch {
      throw new ServiceError(
        503,
        "결제 결과를 확인하고 있습니다. 같은 완료 화면에서 다시 확인해 주세요.",
      );
    }
    verified =
      result.ok && matches((await result.json()) as Payment, order, paymentKey);
    if (!verified)
      throw new ServiceError(
        result.status >= 500 ? 503 : 409,
        "결제 승인을 확인할 수 없습니다. 잠시 뒤 같은 완료 화면에서 다시 확인해 주세요.",
      );
  }
  const db = getDb();
  const changed = await db
    .update(donations)
    .set({
      paymentKey,
      status: "paid",
      paidAt: new Date().toISOString(),
    })
    .where(and(eq(donations.id, order.id), eq(donations.status, "pending")))
    .returning({ id: donations.id });
  if (!changed.length) {
    const completed = await db
      .select()
      .from(donations)
      .where(eq(donations.id, order.id))
      .get();
    if (completed?.status !== "paid" || completed.paymentKey !== paymentKey)
      throw new ServiceError(
        409,
        "주문 상태가 변경되었습니다. 동문회로 문의해 주세요.",
      );
  }
}
