import { InteriorPage } from "@/components/InteriorPage";
import { SignInPanel } from "@/components/SignInPanel";
import { AdminConsole } from "@/components/AdminConsole";
import { getMemberContext } from "@/lib/membership";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "동문회 관리",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const { user, isAdmin, signInAvailable } = await getMemberContext();
  return (
    <InteriorPage
      eyebrow="Administration"
      title="동문회 관리"
      description="회원 승인과 동문회 소식, 문의 및 기부 내역을 관리합니다."
    >
      {!user ? (
        <SignInPanel returnTo="/admin" available={signInAvailable} />
      ) : isAdmin ? (
        <AdminConsole />
      ) : (
        <section className="interior-panel member-stack">
          <h2>운영진 전용 페이지입니다</h2>
          <p>내 계정에서 회원 정보와 신청 상태를 확인할 수 있습니다.</p>
          <a className="interior-secondary" href="/account">
            내 계정으로 이동
          </a>
        </section>
      )}
    </InteriorPage>
  );
}
