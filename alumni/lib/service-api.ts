import { env } from "cloudflare:workers";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { requestQuotas } from "@/db/services";

export class ServiceError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

export function endpoint<Args extends unknown[]>(
  handle: (...args: Args) => Promise<Response>,
) {
  return async (...args: Args) => {
    try {
      return await handle(...args);
    } catch (error) {
      if (error instanceof ServiceError)
        return json({ error: error.message }, error.status);
      return json(
        { error: "요청을 처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요." },
        500,
      );
    }
  };
}

export async function jsonBody(
  request: Request,
): Promise<Record<string, unknown>> {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    throw new ServiceError(403, "이 사이트에서 다시 요청해 주세요.");
  if (
    request.headers.get("content-type")?.split(";")[0].trim() !==
    "application/json"
  )
    throw new ServiceError(415, "JSON 형식으로 요청해 주세요.");
  if (!request.body) throw new ServiceError(400, "입력값을 확인해 주세요.");
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let raw = "",
    size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 64000) {
      await reader.cancel();
      throw new ServiceError(413, "입력 내용이 너무 깁니다.");
    }
    raw += decoder.decode(value, { stream: true });
  }
  try {
    const data: unknown = JSON.parse(raw + decoder.decode());
    if (data && typeof data === "object" && !Array.isArray(data))
      return data as Record<string, unknown>;
  } catch {
    /* report malformed input below */
  }
  throw new ServiceError(400, "입력 형식을 확인해 주세요.");
}

export function field(value: unknown, label: string, max: number) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max)
    throw new ServiceError(
      400,
      `${label} 항목은 1자 이상 ${max}자 이하로 입력해 주세요.`,
    );
  return value.trim();
}

export function emailField(value: unknown) {
  const email = field(value, "이메일", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new ServiceError(400, "이메일 주소를 확인해 주세요.");
  return email;
}

export function pageParams(request: Request) {
  const params = new URL(request.url).searchParams;
  const page = Number(params.get("page") ?? 1);
  const limit = Number(params.get("limit") ?? 30);
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 100000 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100
  )
    throw new ServiceError(400, "페이지 번호 또는 표시 개수를 확인해 주세요.");
  return { page, limit, offset: (page - 1) * limit };
}

export function setting(key: string) {
  const value = (env as unknown as Record<string, unknown>)[key];
  return typeof value === "string" ? value.trim() : "";
}

// Each actor has a fixed hourly quota. D1 performs the check and increment atomically.
export async function enforceQuota(
  request: Request,
  action: string,
  max: number,
  actor?: string,
) {
  const windowStart = Math.floor(Date.now() / 3600000);
  const identifier =
    actor ?? request.headers.get("cf-connecting-ip") ?? "local";
  const bytes = new TextEncoder().encode(
    [action, identifier, Math.floor(windowStart / 24)].join("\n"),
  );
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const key = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const db = getDb();
  const result = await db
    .insert(requestQuotas)
    .values({ key, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: requestQuotas.key,
      set: {
        windowStart,
        count: sql`case when ${requestQuotas.windowStart} = ${windowStart} then ${requestQuotas.count} + 1 else 1 end`,
      },
      setWhere: sql`${requestQuotas.windowStart} <> ${windowStart} or ${requestQuotas.count} < ${max}`,
    })
    .returning({ count: requestQuotas.count });
  if (!result.length)
    throw new ServiceError(
      429,
      "이용 횟수가 많습니다. 잠시 뒤 다시 이용해 주세요.",
    );
  if (crypto.getRandomValues(new Uint8Array(1))[0] < 4) {
    await db
      .delete(requestQuotas)
      .where(sql`${requestQuotas.windowStart} < ${windowStart - 48}`);
  }
}
