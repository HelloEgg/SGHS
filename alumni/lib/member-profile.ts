export const degrees = ["학사", "석사", "박사"] as const;
export type Degree = (typeof degrees)[number];
export type Education = { degree: Degree; school: string; major: string };
export type DirectorySharing = {
  directoryConsent: boolean;
  shareEmail: boolean;
  shareEducation: boolean;
};
export type MemberStatus = "pending" | "approved" | "rejected";
export const statusText: Record<MemberStatus, string> = {
  pending: "승인 대기",
  approved: "승인 완료",
  rejected: "재신청 가능",
};
export const directoryExplanation =
  "승인된 동문이 국GPT에서 내 이름, 기수, 직업을 검색하고 확인할 수 있습니다. 프로필 공개를 끄면 이메일과 학력 공개 동의도 함께 해제됩니다.";
