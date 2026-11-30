import { NewsList } from "@/components/services/News";
import { newsPage } from "@/lib/news-server";

export const metadata = { title: "동문회 소식" };
export const dynamic = "force-dynamic";
export default async function NewsPage() {
  try {
    const first = await newsPage(12, 0);
    return <NewsList initialPage={{ ...first, page: 1 }} />;
  } catch {
    return (
      <NewsList initialError="소식 목록을 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요." />
    );
  }
}
