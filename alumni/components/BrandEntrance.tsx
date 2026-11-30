"use client";
import { useEffect, useRef } from "react";
import { schoolMotto } from "../lib/school";
import { ArrowDown } from "lucide-react";

// The first visit opens on the school mark. Scroll, the entry button and
// keyboard navigation all reveal the same main page.
export function BrandEntrance() {
  const ref = useRef<HTMLDivElement>(null);
  const enter = useRef<() => void>(() => {});
  useEffect(() => {
    const layer = ref.current;
    const hero = layer?.parentElement;
    const content = hero?.querySelector<HTMLElement>(".hero-inner");
    if (!layer || !content) return;
    let seen = false;
    try {
      seen = sessionStorage.getItem("sghs-entered") === "1";
    } catch {}
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (seen || window.scrollY > 12 || reduced.matches) return;
    layer.hidden = false;
    content.inert = true;
    let frame = 0;
    let completed = false;
    let largestScroll = 0;
    let entryTime: number | null = null;
    const distance = Math.min(170, window.innerHeight * 0.23);
    const finish = () => {
      completed = true;
      layer.hidden = true;
      content.inert = false;
      try {
        sessionStorage.setItem("sghs-entered", "1");
      } catch {}
      if (entryTime !== null)
        content.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });
    };
    const draw = (now: number) => {
      frame = 0;
      if (completed) return;
      largestScroll = Math.max(largestScroll, window.scrollY);
      const progress = Math.min(
        1,
        Math.max(
          largestScroll / distance,
          entryTime === null ? 0 : (now - entryTime) / 560,
        ),
      );
      layer.style.setProperty("--entry", String(progress));
      if (progress >= 1) finish();
      else if (entryTime !== null) frame = requestAnimationFrame(draw);
    };
    const queue = () => {
      if (!frame && !completed) frame = requestAnimationFrame(draw);
    };
    enter.current = () => {
      entryTime = performance.now();
      queue();
    };
    window.addEventListener("scroll", queue, { passive: true });
    return () => {
      window.removeEventListener("scroll", queue);
      cancelAnimationFrame(frame);
      content.inert = false;
    };
  }, []);
  return (
    <div hidden className="brand-entrance" ref={ref}>
      <img src="/images/sghs.png" alt="서울국제고등학교 로고" />
      <div className="entry-brand">
        <span>SGHS ALUMNI ASSOCIATION</span>
        <strong>{schoolMotto.korean}</strong>
        <p lang="en">{schoolMotto.english}</p>
      </div>
      <button
        type="button"
        className="entry-scroll"
        onClick={() => enter.current()}
      >
        스크롤하여 입장 <ArrowDown size={15} />
      </button>
    </div>
  );
}
