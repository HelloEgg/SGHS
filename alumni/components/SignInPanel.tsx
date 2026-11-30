import { chatGPTSignInPath } from "@/app/chatgpt-auth";

export function SignInPanel({
  returnTo,
  available,
}: {
  returnTo: string;
  available: boolean;
}) {
  const registration = returnTo === "/join";
  return (
    <section className="interior-panel member-stack">
      <div>
        <h2>{registration ? "동문 회원 가입 절차" : "동문 계정 로그인"}</h2>
        <p>
          {registration
            ? "ChatGPT 계정으로 로그인하고 이름, 기수, 직업, 소개글을 작성해 주세요. 운영진이 동문 여부를 확인한 뒤 회원 전용 서비스를 이용할 수 있습니다."
            : "가입 신청에 사용한 ChatGPT 계정으로 로그인하면 내 회원 정보와 승인 상태를 확인할 수 있습니다."}
        </p>
      </div>
      {available ? (
        <a
          className="interior-primary"
          href={chatGPTSignInPath(returnTo)}
          target="_top"
        >
          {registration ? "로그인하고 가입 신청" : "ChatGPT 계정으로 로그인"}{" "}
          <span aria-hidden="true">↗</span>
        </a>
      ) : (
        <p className="interior-feedback">
          이 환경에서는 로그인 연결을 준비하고 있습니다. 공개 홈페이지는 계속
          둘러보실 수 있습니다.
        </p>
      )}
    </section>
  );
}
