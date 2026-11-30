export const degrees = ["학사", "석사", "박사"] as const;
export type Degree = (typeof degrees)[number];
export type Education = { degree: Degree; school: string; major: string };
export type MemberStatus = "pending" | "approved" | "rejected";
export const statusText: Record<MemberStatus, string> = {
  pending: "승인 대기",
  approved: "승인 완료",
  rejected: "재신청 가능",
};
export const directoryExplanation =
  "승인된 동문이 국GPT에서 이름, 기수, 직업, 학교와 학과로 나를 찾을 수 있습니다. 검색 결과에는 이름, 기수, 직업이 표시됩니다. 내 계정에서 언제든 철회할 수 있습니다.";
