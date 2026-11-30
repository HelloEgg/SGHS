"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  HeartHandshake,
  MessagesSquare,
} from "lucide-react";
import { schoolMotto } from "../lib/school";
import { BrandEntrance } from "./BrandEntrance";
import type { NewsSummary } from "../lib/editorial";

const slides = [
  {
    lines: schoolMotto.lines,
    text: schoolMotto.english,
    action: "동문회 가입하기",
    url: "/join",
    secondary: "동문회 소개",
    other: "/about",
  },
  {
    lines: ["기억에서,", "다시 만남으로."],
    text: "기수와 전공, 관심 분야로 함께할 동문을 찾아보세요.",
    action: "국GPT 열기",
    url: "/gpt",
    guideId: "directory-guide",
  },
  {
    lines: ["모교에,", "마음을 전하다."],
    text: "후배와 동문을 응원하는 마음을 기부로 전해주세요.",
    action: "기부하기",
    url: "/donate",
    guideId: "donation-guide",
  },
];
const services = [
  {
    href: "/gpt",
    label: "국GPT",
    desc: "대화로 찾는 동문과 동문회 정보",
    icon: MessagesSquare,
  },
  {
    href: "/charter",
    label: "동문회 정관",
    desc: "동문회 운영과 회원 활동 안내",
    icon: BookOpen,
  },
  {
    href: "/donate",
    label: "기부하기",
    desc: "동문과 후배를 위한 기부 참여",
    icon: HeartHandshake,
  },
];
function Seal() {
  return (
    <div className="hero-seal" aria-hidden="true">
      <svg viewBox="0 0 140 140">
        <defs>
          <path
            id="seal-ring"
            d="M 70,70 m -52,0 a 52,52 0 1,1 104,0 a 52,52 0 1,1 -104,0"
          />
        </defs>
        <circle
          cx="70"
          cy="70"
          r="66"
          fill="none"
          stroke="currentColor"
          strokeWidth=".75"
        />
        <circle
          cx="70"
          cy="70"
          r="41.5"
          fill="none"
          stroke="currentColor"
          strokeWidth=".6"
        />
        <text textLength="325" lengthAdjust="spacing">
          <textPath href="#seal-ring">
            SGHS ALUMNI ASSOCIATION · SEOUL ·{" "}
          </textPath>
        </text>
      </svg>
      <img src="/images/sghs.png" alt="" />
    </div>
  );
}
function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat("sv-SE", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone: "Asia/Seoul",
      })
        .format(date)
        .replaceAll("-", ".");
}
export function JournalHome({
  articles,
  guides,
}: {
  articles: NewsSummary[] | null;
  guides: Pick<NewsSummary, "id" | "title">[];
}) {
  const [slide, setSlide] = useState(0);
  const home = useRef<HTMLElement>(null);
  const intro = useRef<HTMLDivElement>(null);
  const active = slides[slide];
  const guide = guides.find((item) => item.id === active.guideId);
  const secondaryHref = guide
    ? `/news/${encodeURIComponent(guide.id)}`
    : active.other;
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const size = intro.current?.offsetHeight || 500;
      const p = Math.min(Math.max(window.scrollY / size, 0), 1);
      home.current?.style.setProperty("--journey", String(p));
    };
    const scroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", scroll);
    return () => {
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", scroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <main className="journal-home" ref={home}>
      <section aria-label="동문회 소개" className="journal-hero" ref={intro}>
        <BrandEntrance />
        <div className="hero-photo" />
        <div className="hero-tone" />
        <div className="hero-inner">
          <div className="hero-copy" key={slide}>
            <div className="hero-label">
              <span />
              SGHS ALUMNI ASSOCIATION
            </div>
            <h1>
              {active.lines[0]}
              <br />
              {active.lines[1]}
            </h1>
            <p lang={slide === 0 ? "en" : "ko"}>{active.text}</p>
            <div className="hero-links">
              <a className="hero-primary" href={active.url}>
                {active.action}
                <ArrowUpRight size={17} />
              </a>
              {secondaryHref && (
                <a className="hero-secondary" href={secondaryHref} title={guide?.title}>
                  <span>{guide?.title ?? active.secondary}</span>
                  <ArrowRight size={16} />
                </a>
              )}
            </div>
          </div>
          <Seal />
          <div className="hero-base">
            <a href="#alumni-news" className="explore">
              <span className="scroll-line" />
              SCROLL TO EXPLORE <ArrowDown size={12} />
            </a>
            <div className="hero-controls" aria-label="메인 배너 선택">
              <span className="slide-counter" aria-live="polite">
                0{slide + 1}
                <i /> <em>03</em>
              </span>
              <button
                aria-label="이전 배너"
                onClick={() => setSlide((slide + 2) % 3)}
              >
                <ChevronLeft size={17} />
              </button>
              <button
                aria-label="다음 배너"
                onClick={() => setSlide((slide + 1) % 3)}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        </div>
      </section>
      <section id="alumni-news" className="journal-news section-wrap">
        <div className="section-mast">
          <div>
            <p className="journal-kicker">
              <span />
              ALUMNI JOURNAL
            </p>
            <h2>동문회 소식</h2>
          </div>
          <a href="/news" className="section-link">
            전체 소식 보기 <ArrowUpRight size={16} />
          </a>
        </div>
        <div className="journal-grid">
          {articles?.map((article, index) => (
            <a
              key={article.id}
              href={"/news/" + encodeURIComponent(article.id)}
              className="journal-card"
            >
              <div className="news-image">
                <img
                  src={article.image || "/images/campus.jpg"}
                  alt=""
                  className={"image-" + index}
                />
                <span className={"journal-tag tag-" + index}>
                  {article.category}
                </span>
              </div>
              <div className="journal-meta">
                <span>SGHS JOURNAL</span>
                <i />{" "}
                <time dateTime={article.publishedAt}>
                  {dateLabel(article.publishedAt)}
                </time>
              </div>
              <div className="journal-title">
                <h3>{article.title}</h3>
                <ArrowUpRight size={19} />
              </div>
              <p>{article.summary}</p>
            </a>
          ))}
          {!articles?.length && (
            <p>
              {articles
                ? "아직 게시된 소식이 없습니다."
                : "동문회 소식을 불러오지 못했습니다."}
            </p>
          )}
        </div>
      </section>
      <section className="home-services section-wrap" aria-label="동문 서비스">
        <div className="service-head">
          <h2>동문 서비스</h2>
          <ArrowDownRight size={24} />
        </div>
        <div className="home-service-grid">
          {services.map(({ href, label, desc, icon: Icon }) => (
            <a href={href} key={href}>
              <Icon strokeWidth={1.45} size={25} />
              <div>
                <h3>{label}</h3>
                <p>{desc}</p>
              </div>
              <ArrowUpRight size={17} />
            </a>
          ))}
        </div>
      </section>
    </main>
  );
}
