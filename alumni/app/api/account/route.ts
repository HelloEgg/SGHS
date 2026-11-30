import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { members } from "@/db/schema";
import { degrees } from "@/lib/member-profile";
import { getMemberContext, privateJson } from "@/lib/membership";
import { endpoint, jsonBody } from "@/lib/service-api";

export const dynamic = "force-dynamic";

const profileInput = z
  .object({
    name: z.string().trim().min(1).max(60),
    cohort: z.number().int().min(1).max(999),
    education: z
      .array(
        z.object({
          degree: z.enum(degrees),
          school: z.string().trim().min(1).max(100),
          major: z.string().trim().min(1).max(100),
        }),
      )
      .max(3)
      .refine(
        (rows) => new Set(rows.map((row) => row.degree)).size === rows.length,
      ),
    job: z.string().trim().min(1).max(120),
    bio: z.string().trim().min(1).max(1000),
    directoryConsent: z.boolean(),
  })
  .strict();

export const GET = endpoint(async () => {
  const { user, member, isAdmin, signInAvailable } = await getMemberContext();
  return privateJson({
    user: user && { name: user.displayName, email: user.email },
    member,
    isAdmin,
    signInAvailable,
  });
});

export const POST = endpoint(async (request: Request) => {
  const { user, member } = await getMemberContext();
  if (!user) return privateJson({ error: "로그인한 후 신청해 주세요." }, 401);
  const parsed = profileInput.safeParse(await jsonBody(request));
  if (!parsed.success)
    return privateJson(
      {
        error:
          "신청 정보를 확인해 주세요. 학력에는 학교와 학과를 모두 입력해 주세요.",
      },
      400,
    );

  const values = {
    ...parsed.data,
    userId: user.userId,
    email: user.email,
    status: "pending" as const,
  };
  const db = getDb();
  const changed =
    member?.status === "rejected"
      ? await db
          .update(members)
          .set({
            ...values,
            reviewedAt: null,
            reviewedBy: null,
            createdAt: new Date().toISOString(),
          })
          .where(
            and(
              eq(members.userId, user.userId),
              eq(members.status, "rejected"),
            ),
          )
          .returning({ status: members.status })
      : await db
          .insert(members)
          .values(values)
          .onConflictDoNothing()
          .returning({ status: members.status });
  if (!changed.length)
    return privateJson(
      {
        error: "이미 접수된 신청이 있습니다. 내 계정에서 상태를 확인해 주세요.",
      },
      409,
    );
  return privateJson(changed[0], 201);
});

export const PATCH = endpoint(async (request: Request) => {
  const { user, member } = await getMemberContext();
  if (!user) return privateJson({ error: "로그인이 필요합니다." }, 401);
  if (!member) return privateJson({ error: "회원 신청 기록이 없습니다." }, 404);
  const input = z
    .object({ directoryConsent: z.boolean() })
    .strict()
    .safeParse(await jsonBody(request));
  if (!input.success)
    return privateJson({ error: "공개 설정을 확인해 주세요." }, 400);
  await getDb()
    .update(members)
    .set(input.data)
    .where(eq(members.userId, user.userId));
  return privateJson(input.data);
});
