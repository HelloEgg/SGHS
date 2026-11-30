import { NewsArticle } from "@/components/services/News";

export const metadata = { title: "소식 읽기" };
export default async function ArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <NewsArticle key={id} id={id} />;
}
