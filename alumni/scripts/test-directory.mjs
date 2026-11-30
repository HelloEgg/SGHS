import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { Miniflare } from "miniflare";

// Run after npm run build. Load only compiled JS, with a fresh local D1 and
// no keys, env files, or permitted outbound requests.
const server = path.resolve("dist/server");
const modules = (await readdir(server, { recursive: true })).filter(
  (file) => /\.(m?js)$/.test(file) && file !== "index.js",
);
const worker = new Miniflare({
  host: "127.0.0.1",
  port: 0,
  cf: false,
  modulesRoot: server,
  modules: ["index.js", ...modules].map((file) => ({
    type: "ESModule",
    path: path.join(server, file),
  })),
  compatibilityDate: "2026-05-15",
  compatibilityFlags: ["nodejs_compat"],
  d1Databases: ["DB"],
  d1Persist: false,
  cachePersist: false,
  bindings: { SITES_TRUST_IDENTITY: "true" },
  outboundService() {
    outboundAttempts++;
    return new Response("External requests disabled in directory test", {
      status: 503,
    });
  },
});
let outboundAttempts = 0;

try {
  const { origin } = await worker.ready;
  assert.match(origin, /^http:\/\/127\.0\.0\.1:/);
  const db = await worker.getD1Database("DB");
  for (const file of (await readdir("drizzle"))
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    const migration = await readFile(path.join("drizzle", file), "utf8");
    const statements = migration
      .split("--> statement-breakpoint")
      .map((sql) => sql.trim())
      .filter(Boolean);
    await db.batch(statements.map((sql) => db.prepare(sql)));
  }

  const name = "가상린";
  const email = "fictional-alumni@example.invalid";
  const school = "가상별자리대학";
  const education = [{ degree: "학사", school, major: "유리탐사학" }];
  const insert = db.prepare(`INSERT INTO members
    (user_id, name, email, cohort, job, bio, education, directory_consent, status)
    VALUES (?, ?, ?, 9, '가상삽화가', '합성 테스트 계정', ?, ?, 'approved')`);
  await db.batch([
    insert.bind("subject", name, email, JSON.stringify(education), 1),
    insert.bind("reader", "가상독자", "reader@example.invalid", "[]", 0),
  ]);
  async function request(url, method, id, body) {
    const response = await fetch(origin + url, {
      method,
      headers: {
        origin,
        "content-type": "application/json",
        "oai-authenticated-user-id": id,
        "oai-authenticated-user-email":
          id === "subject" ? email : "reader@example.invalid",
      },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    assert.equal(response.status, 200, JSON.stringify(result));
    return result;
  }
  const share = (settings) =>
    request("/api/account", "PATCH", "subject", settings);
  const ask = (content, history = []) =>
    request("/api/chat", "POST", "reader", {
      messages: [...history, { role: "user", content }],
    });
  function assertResult(
    result,
    names,
    { visible = [], privateValues = [] } = {},
  ) {
    assert.equal(result.mode, "directory");
    assert.deepEqual(
      result.profiles.map((profile) => profile.name),
      names,
    );
    const answer = JSON.stringify(result);
    for (const value of visible)
      assert.ok(answer.includes(value), `Missing shared value: ${value}`);
    for (const value of privateValues)
      assert.ok(!answer.includes(value), `Exposed private value: ${value}`);
  }

  const emailQuestion = "가상린 이메일 주소 알려줘";
  const schoolQuestion = "가상린 은 학교 어디 나왔어?";
  assertResult(await ask("가상린 이 누구야?"), [name], { privateValues: [email, school] });
  const hiddenEmail = await ask(emailQuestion);
  assertResult(hiddenEmail, [], {
    visible: ["공개 이메일"],
    privateValues: [email, school],
  });
  const hiddenSchool = await ask(schoolQuestion);
  assertResult(hiddenSchool, [], {
    visible: ["출신 학교"],
    privateValues: [email, school],
  });
  await share({ shareEmail: true });
  assertResult(await ask(emailQuestion), [], {
    visible: [email],
    privateValues: [school],
  });
  assertResult(await ask(schoolQuestion), [], { privateValues: [school] });
  assertResult(await ask(school + " 동문을 찾아줘"), []);

  await share({ shareEmail: false, shareEducation: true });
  assertResult(await ask(emailQuestion), [], { privateValues: [email] });
  const answer = await ask(schoolQuestion);
  assertResult(answer, [], { visible: [school], privateValues: [email] });
  assertResult(await ask(school + " 동문을 찾아줘"), [name]);
  const history = [
    { role: "user", content: schoolQuestion },
    { role: "assistant", content: answer.reply },
  ];
  await share({ directoryConsent: false });
  assertResult(await ask("그분은 학교 어디 나왔어?", history), [], {
    privateValues: [school, email],
  });
  assertResult(await ask(emailQuestion), []);

  assert.equal(
    outboundAttempts,
    0,
    "The directory attempted an external request",
  );
  console.log(
    "Directory regression passed: named lookups, independent sharing, school search, and immediate withdrawal.",
  );
} finally {
  await worker.dispose();
}
