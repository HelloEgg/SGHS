import { json } from "@/lib/service-api";
import { paymentKeys } from "@/lib/payment-server";
export const dynamic = "force-dynamic";

export async function GET() {
  return json({ cardEnabled: paymentKeys().enabled });
}
