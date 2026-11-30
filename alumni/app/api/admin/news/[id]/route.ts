import { requireAdmin } from "@/lib/membership";
import {
  arrangePhotos,
  editableRecord,
  expectedRevision,
  saveNewsChange,
} from "@/lib/news-changes";
import { adminArticle, publicArticle } from "@/lib/news-server";
import { readPublication } from "@/lib/news-upload";
import { endpoint, json } from "@/lib/service-api";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

export const GET = endpoint(async (_: Request, { params }: Context) => {
  const auth = await requireAdmin();
  if (auth instanceof Response) return auth;
  const article = await adminArticle(await editableRecord((await params).id));
  return json({ article });
});

export const PATCH = endpoint(async (request: Request, { params }: Context) => {
  const auth = await requireAdmin();
  if (auth instanceof Response) return auth;
  const record = await editableRecord(
    (await params).id,
    expectedRevision(request),
  );
  const {
    story,
    photos: uploads,
    order,
  } = await readPublication(request, record);
  const photos = await arrangePhotos(record, uploads, order);
  const changed = await saveNewsChange(record, { ...story, photos }, uploads);
  return json({ article: publicArticle(changed), revision: changed.revision });
});

export const DELETE = endpoint(
  async (request: Request, { params }: Context) => {
    const auth = await requireAdmin();
    if (auth instanceof Response) return auth;
    const record = await editableRecord(
      (await params).id,
      expectedRevision(request),
    );
    await saveNewsChange(record, null);
    return json({ ok: true });
  },
);
