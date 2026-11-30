import {
  personCriteria,
  readSharedDetails,
  type SearchCriteria,
} from "@/lib/alumni-search";

export type RequestedFields = {
  email: boolean;
  school: boolean;
  major: boolean;
  degree: boolean;
  occupation: boolean;
  cohort: boolean;
  unsupported: boolean;
  degreeLevel?: string;
};

const emailTerm = /이?메\s*일|전자\s*우편|e-?mail/iu;
const schoolTerm =
  /출신\s*학교|졸업\s*학교|학교|대학(?:원)?|어디(?:서|에서)?\s*(?:졸업|공부|나왔)/u;
const majorTerm = /전공|학과/u;
const degreeTerm = /학력|학위|학사|석사|박사/u;
const occupationTerm = /직업|무슨\s*일|어떤\s*일/u;
const cohortTerm = /몇\s*기|기수/u;
const unsupportedTerm =
  /(?:집|자택|거주지)\s*주소|전화\s*번호|휴대폰\s*번호|핸드폰\s*번호/u;
const fieldStart =
  /이?메\s*일|전자\s*우편|e-?mail|(?:어느|어떤|무슨)\s*(?:학교|대학|전공|학과)|(?:출신|졸업(?:한)?)\s*(?:학교|대학)|학교|대학|전공|학과|학력|학위|학사|석사|박사|어디(?:서|에서)?\s*(?:졸업|공부|나왔)|직업|(?:무슨|어떤)\s*일|몇\s*기|기수|(?:집|자택|거주지)\s*주소|(?:전화|휴대폰|핸드폰)\s*번호/iu;
const institution =
  /동문회|운영진|사무국|사무실|교무실|행정실|회원\s*가입|가입|회원\s*정보|로그인|계정|승인|신청|인증|변경|입학|입시|학사\s*일정|교장|교감|개인정보\s*(?:처리|방침)/u;
const reference =
  /^(?:(?:그|이|저)\s*(?:사람|분|동문|선배|후배)(?:님)?|그|본인)(?:\s*(?:은|는|의|이|가|께서는))?$/u;

export function personalFieldQuestion(
  query: string,
  previous: SearchCriteria | null,
) {
  const text = query
    .normalize("NFC")
    .trim()
    .replace(/^(?:(?:그럼|그러면|혹시)\s+)+/u, "");
  const start = text.search(fieldStart);
  if (start < 0 || institution.test(text)) return null;
  const email = emailTerm.test(text);
  const level = text.match(/(?:학사|석사|박사)/u)?.[0];
  const fullEducation = /학력|학위/u.test(text);
  const fields: RequestedFields = {
    email,
    school: schoolTerm.test(text) || fullEducation || !!level,
    major: majorTerm.test(text) || fullEducation || !!level,
    degree: degreeTerm.test(text),
    degreeLevel: level,
    occupation: occupationTerm.test(text),
    cohort: cohortTerm.test(text),
    unsupported: unsupportedTerm.test(text),
  };

  const prefix = text
    .slice(0, start)
    .trim()
    .replace(/(?:어느|어떤|무슨|어디)\s*$/u, "")
    .trim();
  const cohortMatch = text.match(/(?:제\s*)?(\d{1,3})\s*기(?:수)?/u);
  const cohort = cohortMatch ? Number(cohortMatch[1]) : null;
  const subject = prefix
    .replace(/(?:제\s*)?\d{1,3}\s*기(?:수)?/u, "")
    .trim()
    .replace(/[\s]+(이|가|은|는|의|을|를)$/u, "$1");
  const explicit =
    subject && !reference.test(subject)
      ? personCriteria(subject + " 누구야")
      : null;

  // Public school contact and location questions remain in the school guide.
  // School/major filters used to discover alumni remain directory searches.
  if (
    /^(?:우리\s*)?(?:모교|서울국제고(?:등학교)?|국제고|학교)(?:의|는|은)?\s*(?:대표|공식|이?메일|연락|홈페이지|주소|위치|어디(?:에)?\s*(?:있|위치)|어디야)/u.test(
      text,
    ) ||
    /학교\s*(?:대표\s*)?(?:주소|위치|홈페이지|대표\s*메일)/u.test(text)
  )
    return null;
  if (
    !email &&
    /(?:동문|졸업생|선배|후배)(?:들)?(?:을|를|이|은)?\s*(?:찾|검색|추천|있|있을)/u.test(
      text,
    )
  )
    return null;
  const unspecifiedPerson =
    /^(?:모든\s*|전체\s*)?(?:동문|졸업생|선배|후배|회원)(?:들)?(?:의|은|는|이|가|\s*전체)?$/u.test(
      subject,
    );
  if (
    subject &&
    !explicit &&
    !reference.test(subject) &&
    !cohort &&
    !unspecifiedPerson
  )
    return null;

  const asksAboutStudies =
    /출신|졸업|나왔|나오|다녔|공부|전공|학과|학력|학위|학사|석사|박사|대학/u.test(
      text,
    );
  const bareSchoolFollowup =
    /^(?:그럼\s*)?(?:(?:그|이)\s*(?:분|사람|동문)(?:의|은|는)?\s*)?학교(?:는|가|를)?\s*(?:어디(?:야|였어)?|알려\s*줘)?[?!.？。！]*$/u.test(
      text,
    );
  if (
    !explicit &&
    !email &&
    !fields.occupation &&
    !fields.cohort &&
    !fields.unsupported &&
    !asksAboutStudies &&
    !(previous && bareSchoolFollowup)
  )
    return null;
  const base = explicit ?? (unspecifiedPerson ? null : previous);
  const criteria = base && cohort ? { ...base, cohort } : base;
  return { criteria, fields };
}

export async function sharedFieldReply(
  criteria: SearchCriteria | null,
  fields: RequestedFields,
) {
  const limitNotice =
    "개인의 집 주소와 전화번호는 동문 검색에서 제공하지 않습니다.";
  const studiesRequested = fields.school || fields.major || fields.degree;
  if (
    fields.unsupported &&
    !fields.email &&
    !studiesRequested &&
    !fields.occupation &&
    !fields.cohort
  )
    return limitNotice;
  if (!criteria)
    return "어느 동문의 정보가 궁금하신가요? 이름을 알려주세요. 동명이인이 있다면 기수도 함께 적어주세요.";
  const details = await readSharedDetails(criteria, {
    email: fields.email,
    education: studiesRequested,
    occupation: fields.occupation,
    cohort: fields.cohort,
  });
  if (details.count > 1)
    return "조건에 맞는 동문이 여러 명입니다. 이름과 기수를 함께 알려주세요.";
  if (!details.count)
    return "해당 조건으로 확인할 수 있는 공개 정보가 없습니다.";
  const lines: string[] = [];
  if (fields.cohort) lines.push(`서울국제고 ${details.cohort}기입니다.`);
  if (fields.occupation)
    lines.push("등록한 직업은 ‘" + details.occupation + "’입니다.");
  if (fields.email)
    lines.push(
      details.email
        ? "공개 이메일\n" + details.email
        : "확인할 수 있는 공개 이메일이 없습니다.",
    );
  if (studiesRequested) {
    const studies = details.education.filter(
      (item) => !fields.degreeLevel || item.degree === fields.degreeLevel,
    );
    const entries = studies
      .map((item) =>
        [
          fields.degree && item.degree,
          fields.school && item.school,
          fields.major && item.major,
        ]
          .filter(Boolean)
          .join(" · "),
      )
      .filter(Boolean);
    const label = fields.degree
      ? "학력"
      : fields.school && fields.major
        ? "출신 학교와 전공"
        : fields.school
          ? "출신 학교"
          : "전공";
    lines.push(
      entries.length
        ? "공개 " + label + "\n" + [...new Set(entries)].join("\n")
        : "확인할 수 있는 공개 " + label + " 정보가 없습니다.",
    );
  }
  if (fields.unsupported) lines.push(limitNotice);
  return lines.join("\n\n");
}
