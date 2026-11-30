import { Contact } from "@/components/services/Contact";
import { newsGuideLinks } from "@/lib/news-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "문의하기" };
export default async function ContactPage() {
  const guides = await newsGuideLinks().catch(() => []);
  return <Contact guides={guides} />;
}
