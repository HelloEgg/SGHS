import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { getChatGPTUser, type ChatGPTUser } from "@/app/chatgpt-auth";
import { getDb } from "@/db";
import { members, type Member } from "@/db/schema";

declare global {
  namespace Cloudflare {
    interface Env {
      ADMIN_EMAILS?: string;
      SITES_TRUST_IDENTITY?: string;
    }
  }
}

export function privateJson(value: unknown, status = 200) {
  return Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
}

export async function getMemberContext() {
  const signInAvailable = env.SITES_TRUST_IDENTITY === "true";
  const user = signInAvailable ? await getChatGPTUser() : null;
  const isAdmin =
    !!user &&
    (env.ADMIN_EMAILS ?? "")
      .split(",")
      .some(
        (email) =>
          email.trim().toLowerCase() === user.email.trim().toLowerCase(),
      );
  const member = user
    ? ((await getDb()
        .select()
        .from(members)
        .where(eq(members.userId, user.userId))
        .get()) ?? null)
    : null;
  return { user, member, isAdmin, signInAvailable };
}

type Authorized = {
  user: ChatGPTUser;
  member: Member | null;
  isAdmin: boolean;
};

export async function requireAdmin(): Promise<Authorized | Response> {
  const context = await getMemberContext();
  if (!context.user) return privateJson({ error: "로그인이 필요합니다." }, 401);
  if (!context.isAdmin)
    return privateJson({ error: "관리자 권한이 필요합니다." }, 403);
  return { ...context, user: context.user };
}

export async function requireApproved(): Promise<Authorized | Response> {
  const context = await getMemberContext();
  if (!context.user) return privateJson({ error: "로그인이 필요합니다." }, 401);
  if (context.member?.status !== "approved")
    return privateJson(
      { error: "승인된 동문 회원만 이용할 수 있습니다." },
      403,
    );
  return { ...context, user: context.user };
}
