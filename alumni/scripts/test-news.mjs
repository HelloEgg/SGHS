import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { Miniflare } from "miniflare";

// Run npm run build before this test. All records and objects are temporary.
const server = path.resolve("dist/server");
const js = (await readdir(server, { recursive: true })).filter(
  (file) => file !== "index.js" && /\.m?js$/.test(file),
);
const worker = new Miniflare({
  host: "127.0.0.1",
  port: 0,
  cf: false,
  modulesRoot: server,
  modules: ["index.js", ...js].map((file) => ({ type: "ESModule", path: path.join(server, file) })),
  compatibilityDate: "2026-05-15",
  compatibilityFlags: ["nodejs_compat"],
  d1Databases: ["DB"],
  d1Persist: false,
  r2Buckets: ["BUCKET"],
  r2Persist: false,
  cachePersist: false,
  bindings: { SITES_TRUST_IDENTITY: "true", ADMIN_EMAILS: "admin@example.invalid" },
  outboundService() {
    throw new Error("Unexpected external request during news test");
  },
});

const story = { title: "테스트 소식", category: "공지", summary: "안내 요약", body: "동문회 안내 본문" };
const admin = {
  "oai-authenticated-user-id": "test-admin",
  "oai-authenticated-user-email": "admin@example.invalid",
};
const member = {
  "oai-authenticated-user-id": "test-member",
  "oai-authenticated-user-email": "member@example.invalid",
};
const png = new File([await readFile("public/images/sghs.png")], "school.png", { type: "image/png" });
const jpeg = new File([await readFile("public/images/campus.jpg")], "campus.jpg", { type: "image/jpeg" });

function form(fields, files, order) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  for (const file of files) data.append("photos", file);
  if (order) data.append("photoOrder", JSON.stringify(order));
  return data;
}

try {
  const { origin } = await worker.ready;
  const db = await worker.getD1Database("DB");
  const bucket = await worker.getR2Bucket("BUCKET");
  const legacyId = randomUUID(),
    legacyPhoto = randomUUID();
  const legacyKey = `news/${legacyId}/${legacyPhoto}`;
  const journal = JSON.parse(await readFile("drizzle/meta/_journal.json", "utf8"));
  for (const { tag } of journal.entries) {
    const sql = await readFile(`drizzle/${tag}.sql`, "utf8");
    await db.batch(
      sql
        .split("--> statement-breakpoint")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => db.prepare(s)),
    );
    // This is the schema and R2 metadata used by the original publishing code.
    if (tag === "0002_news_photos") {
      await db
        .prepare(
          `INSERT INTO news_articles
        (id, title, category, summary, body, published_at, photos) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          legacyId,
          story.title,
          story.category,
          story.summary,
          story.body,
          "2099-01-01T00:00:00.000Z",
          JSON.stringify([{ id: legacyPhoto, alt: "기존 사진", mime: jpeg.type }]),
        )
        .run();
      await bucket.put(legacyKey, await jpeg.arrayBuffer(), { httpMetadata: { contentType: jpeg.type } });
    }
  }
  await db
    .prepare(
      `INSERT INTO members (user_id,name,email,cohort,job,bio,education,status)
    VALUES (?, '검증회원', ?, 1, '테스트', '테스트 계정', '[]','approved')`,
    )
    .bind(member["oai-authenticated-user-id"], member["oai-authenticated-user-email"])
    .run();

  async function request(route, { method = "GET", body, headers = {}, status = 200 } = {}) {
    headers = { ...headers, origin, connection: "close" };
    if (body instanceof FormData) {
      // A fixed-size upload allows early error responses on loopback workerd.
      const multipart = new Response(body);
      headers["Content-Type"] = multipart.headers.get("Content-Type");
      body = await multipart.arrayBuffer();
    } else if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(body);
    }
    const response = await fetch(origin + route, { method, headers, body });
    const text = await response.text();
    const allowed = Array.isArray(status) ? status : [status];
    assert.ok(
      allowed.includes(response.status),
      `${method} ${route}: expected ${allowed}, received ${response.status} ${text.slice(0, 250)}`,
    );
    return text ? JSON.parse(text) : null;
  }
  const editPath = (id) => "/api/admin/news/" + id;
  const settings = async (id) => (await request(editPath(id), { headers: admin })).article;
  const detail = async (id) => (await request("/api/news/" + id)).article;
  const feed = async () => (await request("/api/news?limit=100")).news;
  const edit = (id, revision, body, status = 200) =>
    request(editPath(id), {
      method: "PATCH",
      headers: { ...admin, "If-Match": `"${revision}"` },
      body,
      status,
    });
  const remove = (id, revision, status = 200) =>
    request(editPath(id), {
      method: "DELETE",
      headers: { ...admin, "If-Match": `"${revision}"` },
      status,
    });
  const objects = async (id) =>
    (await bucket.list({ prefix: `news/${id}/` })).objects.map((o) => o.key).sort();
  async function mainMarkup(route) {
    const response = await fetch(origin + route);
    assert.equal(response.status, 200);
    const main = (await response.text()).match(/<main\b[^>]*>[\s\S]*?<\/main>/i);
    assert.ok(main, `Missing main content on ${route}`);
    return main[0];
  }
  async function assertAbsent(id) {
    await request("/api/news/" + id, { status: 404 });
    await request(editPath(id), { headers: admin, status: 404 });
    assert.ok(!(await feed()).some((article) => article.id === id));
    const moderation = await request("/api/admin/news?limit=100", { headers: admin });
    assert.ok(!moderation.news.some((article) => article.id === id));
  }

  const original = await settings(legacyId);
  assert.equal(original.revision, 1);
  assert.equal(original.photos[0].size, jpeg.size);
  for (const [headers, status] of [
    [{}, 401],
    [member, 403],
  ]) {
    await request(editPath(legacyId), { headers, status });
    for (const method of ["PATCH", "DELETE"]) {
      await request(editPath(legacyId), { method, headers: { ...headers, "If-Match": '"1"' }, status });
    }
  }
  for (const method of ["PATCH", "DELETE"]) {
    await request(editPath(legacyId), { method, headers: admin, status: 428 });
  }
  assert.deepEqual(await settings(legacyId), original);
  console.log("PASS legacy article migration, photo size, admin permissions and required revision");

  const newText = { ...story, title: "수정된 제목", category: "활동", summary: "새 요약", body: "새 본문" };
  await edit(legacyId, original.revision, newText);
  const changed = await settings(legacyId);
  assert.equal(changed.revision, 2);
  const publishedEdit = await detail(legacyId);
  for (const [key, value] of Object.entries(newText)) assert.equal(publishedEdit[key], value);
  assert.ok((await mainMarkup("/")).includes(newText.title));
  assert.deepEqual(changed.photos, original.photos);
  assert.equal(changed.publishedAt, original.publishedAt);
  await edit(legacyId, original.revision, story, 409);
  await remove(legacyId, original.revision, 409);
  await edit(legacyId, changed.revision, form(newText, [png], [{ upload: 0 }, { id: randomUUID() }]), 400);
  assert.deepEqual(await settings(legacyId), changed);
  assert.deepEqual(await objects(legacyId), [legacyKey]);
  console.log(
    "PASS text editing preserves photos and date; stale and invalid edits preserve the current publication and storage",
  );

  const addPhoto = form(newText, [png], [{ upload: 0 }, { id: legacyPhoto, alt: "둘째 사진" }]);
  addPhoto.append("photoAlts", "새 대표 사진");
  await edit(legacyId, changed.revision, addPhoto);
  const added = await settings(legacyId);
  const [newCover, retained] = added.photos;
  assert.deepEqual(
    added.photos.map((p) => p.alt),
    ["새 대표 사진", "둘째 사진"],
  );
  assert.equal(retained.url, original.photos[0].url);
  assert.equal((await feed()).find((a) => a.id === legacyId).image, newCover.url);
  const bytes = await fetch(origin + newCover.url);
  assert.equal(bytes.headers.get("Content-Type"), png.type);
  assert.deepEqual(new Uint8Array(await bytes.arrayBuffer()), new Uint8Array(await png.arrayBuffer()));

  await edit(legacyId, added.revision, {
    ...newText,
    photoOrder: [{ id: retained.id }, { id: newCover.id }],
  });
  const reordered = await settings(legacyId);
  assert.deepEqual(
    reordered.photos.map((p) => p.url),
    [retained.url, newCover.url],
  );
  assert.equal((await detail(legacyId)).image, retained.url);
  assert.equal((await feed()).find((a) => a.id === legacyId).image, retained.url);

  await edit(legacyId, reordered.revision, form(newText, [jpeg], [{ upload: 0 }, { id: newCover.id }]));
  const replaced = await settings(legacyId);
  assert.deepEqual(
    replaced.photos.map((p) => p.url),
    [replaced.image, newCover.url],
  );
  assert.notEqual(replaced.image, retained.url);
  assert.equal(await bucket.head(legacyKey), null);
  await request(retained.url, { status: 404 });
  await edit(legacyId, replaced.revision, { ...newText, photoOrder: [] });
  const cleared = await settings(legacyId);
  assert.equal((await detail(legacyId)).image, null);
  assert.deepEqual(cleared.photos, []);
  assert.deepEqual(await objects(legacyId), []);
  console.log(
    "PASS ordered additions, cover swaps, individual replacement, removal of all photos and R2 cleanup",
  );

  // Two editors start on the same revision. Only the winner's upload may survive.
  const results = await Promise.all(
    ["첫 편집자", "둘째 편집자"].map((title, i) =>
      edit(
        legacyId,
        cleared.revision,
        form({ ...newText, title }, [i ? jpeg : png], [{ upload: 0 }]),
        [200, 409],
      ),
    ),
  );
  assert.equal(results.filter((result) => result.article).length, 1);
  assert.equal(results.filter((result) => typeof result.error === "string").length, 1);
  const winner = await settings(legacyId);
  assert.equal(winner.revision, cleared.revision + 1);
  assert.deepEqual(await objects(legacyId), [`news/${legacyId}/${winner.photos[0].id}`]);
  await remove(legacyId, winner.revision);
  await assertAbsent(legacyId);
  assert.ok(!(await mainMarkup("/")).includes(winner.title));
  await request(winner.image, { status: 404 });
  assert.deepEqual(await objects(legacyId), []);
  console.log(
    "PASS racing editors, final deletion across both feeds and detail endpoints, and removal of remaining media",
  );

  const guideId = "membership-guide";
  const guide = await settings(guideId);
  assert.ok(guide.photos[0]?.url);
  await edit(guideId, guide.revision, { ...newText, title: "가입 안내 개정" });
  const revisedGuide = await settings(guideId);
  assert.equal((await detail(guideId)).title, "가입 안내 개정");
  assert.ok((await mainMarkup("/contact")).includes("가입 안내 개정"));
  assert.equal(revisedGuide.photos[0].url, guide.photos[0].url);
  assert.equal((await feed()).filter((a) => a.id === guideId).length, 1);
  await remove(guideId, revisedGuide.revision);
  await assertAbsent(guideId);
  await assertAbsent(guideId); // Re-reading the feed must not re-seed the deleted guide.
  assert.ok(!(await mainMarkup("/contact")).includes("/news/" + guideId));
  assert.ok((await feed()).some((a) => a.id === "directory-guide"));

  const publicationId = randomUUID();
  const publish = (status) =>
    request("/api/admin/news", {
      method: "POST",
      headers: { ...admin, "Idempotency-Key": publicationId },
      body: story,
      status,
    });
  const published = (await publish(201)).article;
  assert.equal(published.id, publicationId);
  await publish(200);
  await remove(publicationId, (await settings(publicationId)).revision);
  await publish(410);
  await assertAbsent(publicationId);
  const multipart = await request("/api/admin/news", {
    method: "POST",
    headers: admin,
    body: form(story, [jpeg]),
    status: 201,
  });
  assert.equal((await detail(multipart.article.id)).photos.length, 1);
  console.log(
    "PASS built-in guide editing/deletion, permanent tombstones across reads and POST retries, JSON and photo publication",
  );
} finally {
  await worker.dispose();
}
