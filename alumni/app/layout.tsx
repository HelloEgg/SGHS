import type { Metadata } from "next";
import { SiteHeader, SiteFooter } from "../components/SiteChrome";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    "https://sghs-alumni-journal.cozy-cod-5480.chatgpt.site",
  ),
  title: {
    default: "서울국제고등학교 동문회",
    template: "%s · 서울국제고등학교 동문회",
  },
  description:
    "서울국제고등학교 동문 소식, 회원 가입, 동문 찾기와 기부 안내를 한곳에서 만나세요.",
  icons: { icon: "/images/sghs.png" },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>
        <a className="skip-link" href="#site-content">
          본문 바로가기
        </a>
        <SiteHeader />
        <div id="site-content" tabIndex={-1}>
          {children}
        </div>
        <SiteFooter />
      </body>
    </html>
  );
}
