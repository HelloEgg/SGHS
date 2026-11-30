import { newsDetail } from "@/lib/news-server";
import { endpoint, json } from "@/lib/service-api";
export const dynamic = "force-dynamic";

export const GET = endpoint(
  async (_: Request, { params }: { params: Promise<{ id: string }> }) => {
    const article = await newsDetail((await params).id);
    return article
      ? json({ article })
      : json({ error: "소식을 찾을 수 없습니다." }, 404);
  },
);
