export type NewsSummary = {
  id: string;
  title: string;
  category: string;
  summary: string;
  publishedAt: string;
  image: string | null;
};

export type Article = NewsSummary & {
  body: string;
  photos?: { url: string; alt: string }[];
};

export type AdminNewsPhoto = {
  id: string;
  url: string;
  alt: string;
  size: number;
};
export type AdminNewsArticle = NewsSummary & {
  body: string;
  revision: number;
  photos: AdminNewsPhoto[];
};

export const evergreenArticles: Article[] = [
  {
    id: "membership-guide",
    title: "회원 가입 및 승인 절차 안내",
    category: "공지사항",
    summary:
      "기수와 프로필을 등록하고 서울국제고 동문회 회원이 되는 과정을 안내합니다.",
    publishedAt: "2026-11-30T00:02:00.000Z",
    image: "/images/membership.webp",
    body: "홈페이지의 회원가입에서 로그인한 뒤 이름, 이메일, 서울국제고 기수, 직업과 소개글을 입력해 주세요. 학사·석사·박사 과정의 학교와 전공은 원하는 경우에만 기재하면 됩니다.\n\n신청을 제출하면 동문회 관리자가 가입 정보를 검토합니다. 로그인한 상태에서 내 계정으로 이동하면 현재 승인 상태를 확인할 수 있습니다. 승인이 완료되면 국GPT를 통해 동문회에 관해 질문하거나 관심 분야의 동문을 찾을 수 있습니다.\n\n동문 검색에 프로필을 표시할지는 직접 선택할 수 있습니다. 가입이나 승인 절차에 궁금한 점이 있다면 문의하기를 이용해 주세요.",
  },
  {
    id: "directory-guide",
    title: "국GPT 동문 검색 안내",
    category: "이용안내",
    summary: "기수, 이름, 직업과 전공을 단서로 동문을 찾아보세요.",
    publishedAt: "2026-11-30T00:01:00.000Z",
    image: "/images/directory.webp",
    body: "국GPT는 승인된 동문회 회원이 대화로 동문회 정보를 알아보고 동문을 찾을 수 있는 공간입니다.\n\n‘3기 동문을 찾아줘’, ‘건축을 전공한 동문이 있을까?’처럼 관심 있는 기수나 분야를 질문해 보세요. 검색 결과에는 프로필을 공개한 동문의 이름, 기수, 직업이 표시됩니다. 한 명을 찾은 뒤 ‘이메일 주소는?’ 또는 ‘어느 학교를 졸업했어?’라고 이어서 물어볼 수 있습니다. 각 동문이 공개한 항목만 확인할 수 있습니다.\n\n내 계정에서 이메일과 학력의 공개 여부를 각각 선택할 수 있습니다. 학력을 공개하면 학교와 전공으로도 검색됩니다.",
  },
  {
    id: "donation-guide",
    title: "동문회 기부 참여 안내",
    category: "기부소식",
    summary: "10만 원부터 원하는 금액으로 동문회 기부에 참여하실 수 있습니다.",
    publishedAt: "2026-11-30T00:00:00.000Z",
    image: "/images/giving.webp",
    body: "기부하기에서 10만 원, 100만 원, 500만 원, 1,000만 원을 선택하거나 원하는 금액을 직접 입력해 주세요. 직접 입력하는 경우에도 최소 금액은 10만 원입니다.\n\n기부 약정은 기부 의사를 동문회에 전달하는 절차입니다. 약정만으로 금액이 청구되지는 않습니다. 카드 결제가 제공되는 경우에는 결제창을 거쳐 결제 완료 화면까지 확인해 주세요.\n\n기부 방법이나 접수 상태에 관해 확인이 필요하면 문의하기로 연락해 주세요.",
  },
];
