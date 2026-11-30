import { answerChat, type ChatMessage } from "@/lib/alumni-chat";
import { requireApproved } from "@/lib/membership";
import {
  endpoint,
  enforceQuota,
  field,
  json,
  jsonBody,
  ServiceError,
} from "@/lib/service-api";

export const POST = endpoint(async (request: Request) => {
  const auth = await requireApproved();
  if (auth instanceof Response) return auth;
  const data = await jsonBody(request);
  if (
    !Array.isArray(data.messages) ||
    !data.messages.length ||
    data.messages.length > 10
  )
    throw new ServiceError(400, "최근 대화 10개까지 보낼 수 있습니다.");
  const messages: ChatMessage[] = data.messages.map((entry: unknown) => {
    if (
      !entry ||
      typeof entry !== "object" ||
      !("role" in entry) ||
      !("content" in entry) ||
      (entry.role !== "user" && entry.role !== "assistant")
    )
      throw new ServiceError(400, "대화 형식이 올바르지 않습니다.");
    return {
      role: entry.role,
      content: field(
        entry.content,
        "메시지",
        entry.role === "user" ? 1500 : 4000,
      ),
    };
  });
  if (messages[messages.length - 1].role !== "user")
    throw new ServiceError(400, "질문을 입력해 주세요.");
  await enforceQuota(request, "chat", 40, auth.user.userId);
  return json(await answerChat(messages));
});
