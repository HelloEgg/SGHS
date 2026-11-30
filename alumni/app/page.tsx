import { JournalHome } from "../components/JournalHome";
import { newsGuideLinks, newsPage } from "@/lib/news-server";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [feed, guides] = await Promise.all([
    newsPage(3, 0).catch(() => null),
    newsGuideLinks().catch(() => []),
  ]);
  return <JournalHome articles={feed?.news ?? null} guides={guides} />;
}
