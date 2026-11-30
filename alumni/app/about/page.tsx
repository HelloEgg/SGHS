import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import "./about.css";
export const metadata: Metadata = { title: "인사말" };
export default function About() {
  return (
    <main className="about-wrap">
      <div className="about-heading">
        <p className="journal-kicker">
          <span />
          ALUMNI ASSOCIATION
        </p>
        <h1>인사말</h1>
      </div>
      <div className="greeting-grid">
        <figure>
          <img
            src="/images/campus.jpg"
            alt="운동장에서 바라본 서울국제고등학교 교정"
          />
          <figcaption>서울국제고등학교 교정</figcaption>
        </figure>
        <article>
          <h2>동문 여러분, 반갑습니다.</h2>
          <p>
            어떤 동문에게는 아침마다 걷던 운동장이, 또 어떤 동문에게는 교실에서
            친구와 나누던 대화가 서울국제고의 첫 기억일 것입니다. 서로 다른 길을
            걷는 지금도 그 기억은 우리에게 좋은 대화의 시작이 됩니다.
          </p>
          <p>
            이곳에서 오랜 친구의 소식을 만나고, 같은 분야에서 일하는 선후배를
            발견하시길 바랍니다. 나누고 싶은 경험이나 동문회에 바라는 점도
            편하게 들려주세요.
          </p>
          <p className="greeting-sign">서울국제고등학교 동문회</p>
          <a className="article-link" href="/join">
            동문회 가입하기 <ArrowRight size={16} />
          </a>
        </article>
      </div>
    </main>
  );
}
