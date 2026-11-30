import { getDb } from "@/db";
import { contacts } from "@/db/services";
import {
  emailField,
  endpoint,
  enforceQuota,
  field,
  json,
  jsonBody,
} from "@/lib/service-api";

export const POST = endpoint(async (request: Request) => {
  const data = await jsonBody(request);
  const contact = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    name: field(data.name, "이름", 80),
    email: emailField(data.email),
    subject: field(data.subject, "제목", 160),
    body: field(data.body, "문의 내용", 4000),
  };
  await enforceQuota(request, "contact", 10);
  await getDb().insert(contacts).values(contact);
  return json({ ok: true }, 201);
});
