import { Donate } from "@/components/services/Donate";
import { newsGuideLinks } from "@/lib/news-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "기부하기" };
export default async function DonationPage() {
  const guides = await newsGuideLinks().catch(() => []);
  const guide = guides.find(({ id }) => id === "donation-guide");
  return <Donate guideTitle={guide?.title} />;
}
