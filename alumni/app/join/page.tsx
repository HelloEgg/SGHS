import { InteriorPage } from "@/components/InteriorPage";
import { SignInPanel } from "@/components/SignInPanel";
import { JoinForm } from "@/components/JoinForm";
import { statusText } from "@/lib/member-profile";
import { getMemberContext } from "@/lib/membership";

export const dynamic = "force-dynamic";
export const metadata = { title: "회원 가입" };

export default async function JoinPage() {
  const { user, member, signInAvailable } = await getMemberContext();
  return (
    <InteriorPage
      eyebrow="Membership"
      title="회원 가입"
      description="서울국제고등학교 동문 회원으로 함께해 주세요."
    >
      {!user ? (
        <SignInPanel returnTo="/join" available={signInAvailable} />
      ) : member && member.status !== "rejected" ? (
        <section className="interior-panel member-stack">
          <h2>회원 신청 · {statusText[member.status]}</h2>
          <p>내 계정에서 회원 정보를 확인하실 수 있습니다.</p>
          <a className="interior-primary" href="/account">
            내 계정으로 이동 →
          </a>
        </section>
      ) : (
        <JoinForm
          name={user.fullName ?? ""}
          email={user.email}
          previous={member}
        />
      )}
    </InteriorPage>
  );
}
