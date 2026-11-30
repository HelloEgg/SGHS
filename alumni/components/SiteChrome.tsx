"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronDown, Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";

const links = [
  ["동문회 소식", "/news"],
  ["국GPT", "/gpt"],
  ["기부하기", "/donate"],
  ["문의하기", "/contact"],
];
function Brand() {
  return (
    <a href="/" className="brand" aria-label="서울국제고등학교 동문회 홈">
      <img src="/images/sghs.png" alt="" width="46" height="26" />
      <span>
        <b>서울국제고등학교 동문회</b>
        <small>SGHS ALUMNI ASSOCIATION</small>
      </span>
    </a>
  );
}
export function SiteHeader() {
  const path = usePathname();
  const [mobile, setMobile] = useState(false);
  const [about, setAbout] = useState(false);
  const [identity, setIdentity] = useState({ signedIn: false, admin: false });
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!header.current?.contains(e.target as Node)) {
        setAbout(false);
        setMobile(false);
      }
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAbout(false);
        setMobile(false);
      }
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", esc);
    };
  }, []);
  useEffect(() => {
    fetch("/api/account", { cache: "no-store" })
      .then((r) =>
        r.ok
          ? (r.json() as Promise<{ user: unknown; isAdmin: boolean }>)
          : null,
      )
      .then((data) => {
        if (data) setIdentity({ signedIn: !!data.user, admin: !!data.isAdmin });
      })
      .catch(() => {});
  }, [path]);
  return (
    <header className="site-head" ref={header}>
      <div className="head-inner">
        <Brand />
        <nav
          aria-label="주 메뉴"
          id="main-nav"
          className={mobile ? "main-nav open" : "main-nav"}
        >
          <div className="nav-drop">
            <button
              type="button"
              onClick={() => setAbout(!about)}
              aria-expanded={about}
              className={
                path === "/about" || path === "/charter" ? "current" : ""
              }
            >
              동문회 소개 <ChevronDown size={13} />
            </button>
            {about && (
              <div className="nav-drop-menu">
                <a href="/about">인사말</a>
                <a href="/charter">동문회 정관</a>
              </div>
            )}
          </div>
          {links.map(([name, url]) => (
            <a
              key={url}
              href={url}
              className={
                path === url || path.startsWith(url + "/") ? "current" : ""
              }
            >
              {name}
            </a>
          ))}
        </nav>
        <div className="head-actions">
          {identity.signedIn ? (
            <>
              <a className="login-link" href="/account">
                내 계정
              </a>
              {identity.admin && (
                <a className="join-link" href="/admin">
                  관리자 <ArrowUpRight size={14} />
                </a>
              )}
            </>
          ) : (
            <>
              <a className="login-link" href="/account">
                로그인
              </a>
              <a className="join-link" href="/join">
                회원가입 <ArrowUpRight size={14} strokeWidth={2} />
              </a>
            </>
          )}
          <button
            type="button"
            className="nav-toggle"
            aria-label={mobile ? "메뉴 닫기" : "메뉴 열기"}
            aria-expanded={mobile}
            aria-controls="main-nav"
            onClick={() => setMobile(!mobile)}
          >
            {mobile ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
    </header>
  );
}
export function SiteFooter() {
  return (
    <footer className="site-foot">
      <div className="foot-inner">
        <Brand />
        <div className="foot-nav">
          <a href="/about">인사말</a>
          <a href="/charter">정관</a>
          <a href="/contact">문의하기</a>
          <a href="/account">회원 페이지</a>
        </div>
      </div>
      <div className="foot-bottom">
        © {new Date().getFullYear()} SGHS Alumni Association
      </div>
    </footer>
  );
}
