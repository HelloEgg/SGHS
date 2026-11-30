import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { donations } from "@/db/services";
import { paymentKeys } from "@/lib/payment-server";
import {
  emailField,
  endpoint,
  enforceQuota,
  field,
  json,
  jsonBody,
  ServiceError,
} from "@/lib/service-api";

export const POST = endpoint(async (request: Request) => {
  const input = await jsonBody(request);
  const { amount, method, requestId } = input;
  if (
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount < 100000 ||
    amount > 999999999
  )
    throw new ServiceError(
      400,
      "기부 금액은 10만 원 이상 999,999,999원 이하의 정수로 입력해 주세요.",
    );
  if (method !== "pledge" && method !== "card")
    throw new ServiceError(400, "기부 방식을 선택해 주세요.");
  if (
    typeof requestId !== "string" ||
    !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(requestId)
  )
    throw new ServiceError(
      400,
      "신청 번호가 올바르지 않습니다. 화면을 새로 열어 주세요.",
    );
  const name = field(input.name, "이름", 80),
    email = emailField(input.email);
  const config = paymentKeys();
  if (method === "card" && !config.enabled)
    throw new ServiceError(503, "현재는 기부 약정으로 참여하실 수 있습니다.");
  const db = getDb();
  let order = await db
    .select()
    .from(donations)
    .where(eq(donations.requestId, requestId))
    .get();
  if (!order) {
    await enforceQuota(request, "donation", 20);
    await db
      .insert(donations)
      .values({
        id: crypto.randomUUID(),
        name,
        email,
        requestId,
        amount,
        method,
        status: method === "card" ? "pending" : "pledged",
        createdAt: new Date().toISOString(),
      })
      .onConflictDoNothing({ target: donations.requestId });
    order = await db
      .select()
      .from(donations)
      .where(eq(donations.requestId, requestId))
      .get();
  }
  if (
    !order ||
    order.amount !== amount ||
    order.method !== method ||
    order.name !== name ||
    order.email !== email
  )
    throw new ServiceError(
      409,
      "신청 내용이 변경되었습니다. 새로운 신청으로 다시 제출해 주세요.",
    );
  return json({
    id: order.id,
    amount: order.amount,
    status: order.status,
    ...(method === "card" && order.status === "pending"
      ? { clientKey: config.clientKey }
      : {}),
  });
});
