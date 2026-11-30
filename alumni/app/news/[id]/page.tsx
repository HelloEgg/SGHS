import { NewsArticle } from "@/components/services/News";
import { newsDetail } from "@/lib/news-server";
import { notFound } from "next/navigation";

export const metadata = { title: "소식 읽기" };
export const dynamic = "force-dynamic";
export default async function ArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const article = await newsDetail(id).catch(() => undefined);
  if (article === null) notFound();
  if (!article)
    return (
      <NewsArticle
        key={id}
        id={id}
        initialError="소식을 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요."
      />
    );
  return <NewsArticle key={id} id={id} initialArticle={article} />;
}
