import { InteriorPage } from "@/components/InteriorPage";
import { SignInPanel } from "@/components/SignInPanel";
import { DirectorySetting } from "@/components/DirectorySetting";
import { AccountEducation } from "@/components/AccountEducation";
import { chatGPTSignOutPath } from "@/app/chatgpt-auth";
import { getMemberContext } from "@/lib/membership";
import { statusText } from "@/lib/member-profile";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "내 계정",
  robots: { index: false, follow: false },
};

const statusMessage = {
  pending:
    "신청서를 접수했습니다. 운영진이 동문 여부를 확인한 후 이곳에 승인 결과가 표시됩니다.",
  approved:
    "동문 회원으로 승인되었습니다. 국GPT에서 동문을 찾고 동문회 정보를 확인해 보세요.",
  rejected:
    "신청하신 정보로 동문 여부를 확인하기 어려웠습니다. 정보를 확인해 다시 신청하거나 운영진에 문의해 주세요.",
};
export default async function AccountPage() {
  const { user, member, isAdmin, signInAvailable } = await getMemberContext();
  return (
    <InteriorPage
      eyebrow="My account"
      title="내 계정"
      description="회원 정보와 가입 승인 상태를 확인하세요."
    >
      {!user ? (
        <SignInPanel returnTo="/account" available={signInAvailable} />
      ) : (
        <div className="member-stack">
          <section className="interior-panel member-stack">
            <div>
              <h2>
                {member
                  ? `${member.name} 동문 · ${statusText[member.status]}`
                  : "동문 회원 가입"}
              </h2>
              <p>
                {member
                  ? statusMessage[member.status]
                  : `${user.email} 계정으로 로그인했습니다. 동문 가입 신청서를 작성해 주세요.`}
              </p>
            </div>
            <div className="member-row">
              {(!member || member.status === "rejected") && (
                <a className="interior-primary" href="/join">
                  {member ? "정보 수정 후 재신청" : "회원 가입 신청"}
                </a>
              )}
              {member?.status === "approved" && (
                <a className="interior-primary" href="/gpt">
                  국GPT 열기 →
                </a>
              )}
              {member?.status === "rejected" && (
                <a className="interior-secondary" href="/contact">
                  문의하기
                </a>
              )}
              {isAdmin && (
                <a className="interior-secondary" href="/admin">
                  관리자 페이지
                </a>
              )}
              <a
                className="interior-secondary"
                href={chatGPTSignOutPath("/")}
                target="_top"
              >
                로그아웃
              </a>
            </div>
          </section>
          {member && (
            <>
              <section className="interior-panel member-stack">
                <h2>내 회원 정보</h2>
                <dl className="member-details">
                  <div>
                    <dt>이메일</dt>
                    <dd>{member.email}</dd>
                  </div>
                  <div>
                    <dt>기수</dt>
                    <dd>{member.cohort}기</dd>
                  </div>
                  <div>
                    <dt>직업</dt>
                    <dd>{member.job}</dd>
                  </div>
                  <div>
                    <dt>소개글</dt>
                    <dd>{member.bio}</dd>
                  </div>
                </dl>
              </section>
              <AccountEducation initial={member.education} />
              <DirectorySetting
                initial={{
                  directoryConsent: member.directoryConsent,
                  shareEmail: member.shareEmail,
                  shareEducation: member.shareEducation,
                }}
              />
            </>
          )}
        </div>
      )}
    </InteriorPage>
  );
}
