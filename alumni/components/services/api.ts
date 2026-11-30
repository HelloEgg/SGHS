export class ServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function requestJson<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", ...options });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ServiceError(
      "연결할 수 없습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.",
      0,
    );
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || data == null) {
    const message =
      data &&
      typeof data === "object" &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.";
    throw new ServiceError(message, response.status);
  }
  return data as T;
}

export function postJson<T>(url: string, body: unknown) {
  return requestJson<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "잠시 후 다시 시도해 주세요.";
}

export const won = (value: number) =>
  new Intl.NumberFormat("ko-KR").format(value) + "원";
