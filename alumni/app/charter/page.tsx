import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import "../about/about.css";
export const metadata: Metadata = { title: "동문회 정관" };
const topics = [
  [
    "명칭과 목적",
    "서울국제고등학교 동문회는 동문 간의 교류와 협력을 돕고 모교 및 후배와의 관계를 이어가는 것을 목적으로 합니다.",
  ],
  [
    "회원 가입과 승인",
    "졸업 동문은 이름, 이메일, 기수 등 가입 정보를 제출하여 회원 가입을 신청할 수 있습니다. 관리자는 신청 내용을 확인한 후 가입을 승인하거나 반려합니다.",
  ],
  [
    "회원 활동과 정보 공개",
    "승인된 회원은 국GPT를 이용할 수 있습니다. 동문 검색에는 공개에 동의한 회원의 프로필만 표시합니다. 이메일과 학력은 해당 회원이 항목별로 공개에 동의한 경우에만 다른 승인 회원이 확인할 수 있습니다.",
  ],
  [
    "동문회 소식과 문의",
    "동문회 공지는 홈페이지의 동문회 소식에 게시합니다. 회원과 방문자는 문의하기를 통해 운영에 관한 의견을 전달할 수 있습니다.",
  ],
  [
    "기부 참여",
    "기부는 자발적으로 참여합니다. 기부 약정의 접수와 실제 납부를 구분하여 기록합니다.",
  ],
];
export default function Charter() {
  return (
    <main className="about-wrap charter-page">
      <div className="about-heading">
        <p className="journal-kicker">
          <span />
          ASSOCIATION CHARTER
        </p>
        <h1>동문회 정관</h1>
        <p>동문회 운영과 회원 활동에 관한 안내입니다.</p>
      </div>
      <aside className="charter-notice">
        <strong>정관 초안</strong>
        <span>
          공식 정관 원문을 제공받기 전까지 홈페이지 운영 기준을 정리한 초안을
          게시합니다.
        </span>
      </aside>
      <div className="charter-list">
        {topics.map(([title, body], i) => (
          <section key={title}>
            <span>제{i + 1}조</span>
            <div>
              <h2>{title}</h2>
              <p>{body}</p>
            </div>
          </section>
        ))}
      </div>
      <a href="/contact" className="article-link">
        정관 관련 문의 <ArrowRight size={16} />
      </a>
    </main>
  );
}
