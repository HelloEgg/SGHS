import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { donations } from "@/db/services";
import { confirmPayment } from "@/lib/payment-server";
import {
  endpoint,
  field,
  json,
  jsonBody,
  ServiceError,
} from "@/lib/service-api";

export const POST = endpoint(async (request: Request) => {
  const data = await jsonBody(request);
  const id = field(data.orderId, "주문번호", 64);
  const paymentKey = field(data.paymentKey, "결제번호", 200);
  const order = await getDb()
    .select()
    .from(donations)
    .where(eq(donations.id, id))
    .get();
  if (!order || order.method !== "card" || data.amount !== order.amount)
    throw new ServiceError(400, "주문번호와 결제 금액을 확인해 주세요.");
  await confirmPayment(order, paymentKey);
  return json({ id: order.id, amount: order.amount, status: "paid" });
});
