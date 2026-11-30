import { and, asc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { members } from "@/db/schema";
import type { Education } from "@/lib/member-profile";

export type SearchCriteria = {
  cohort: number | null;
  keywords: string[];
  names?: string[];
};

const cohortPattern = /(?:제\s*)?(\d{1,3})\s*기(?:수)?/u;
const identityQuestion = /(?:누구(?:야|지|예요|에요|세요|시죠|인가요|신가요|입니까)?|누군가요|어떤\s*(?:분|사람)(?:이야|인가요|이신가요)?|뭐\s*하는\s*(?:분|사람)(?:이야|인가요)?|몇\s*기(?:야|지|예요|인가요|세요)?|프로필(?:을|이)?(?:\s*(?:궁금해|보여\s*줘|알려\s*줘))?|(?:찾아|소개해|알려)\s*(?:줘|주세요))$/u;
const topicOrRole = /학교|국제고|동문회|교장|교감|선생님|담임|회장|운영진|관리자|담당자|학생회|총무|표어|교훈|슬로건|모토|주소|위치|홈페이지|학사일정|입학|입시|전형|기부|후원|약정|정관|규칙|가입|승인|공지|소식|뉴스|문의|연락|인사말|급식|교복|시간표|이메일|교가|교표|졸업식|학칙|학사일정|교사|교무실/u;
const nonNames = /^(?:동문|졸업생|선배|후배|그분|이분|저분|누구|누가|안녕|고마워|감사|검색|찾아|알려|소개|프로필|정보|이름|직업|기수|전공|학과|그럼|어디|언제|무엇|뭐야|맞아|아니|좋아)/u;
const commonSurnames = "김이박최정강조윤장임한오서신권황안송전홍유고문양손배백허남심노하곽성차주우구민진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제";

function cleanQuestion(query: string) {
  return query.normalize("NFC").trim().replace(/[?!.？。！]+$/u, "").trim();
}

export function looksLikePersonQuestion(query: string) {
  const text = cleanQuestion(query);
  // A directory hit works with any surname. This heuristic is only needed
  // to decide what to say about an ambiguous bare word with zero hits.
  return identityQuestion.test(text) || /\s/u.test(text) ||
    (text.length >= 2 && text.length <= 4 && commonSurnames.includes(text[0]));
}

export function isKeywordLookup(query: string) {
  // "찾아줘" also applies to an occupation or a major. Institutional
  // requests such as finding the school's address use the school guide.
  if (/주소|홈페이지|학교\s*위치|입학\s*전형|표어|교훈|정관|공지|소식/u.test(query)) return false;
  return /(?:찾아\s*(?:봐|줘|주세요)|검색(?:해|해줘|해\s*주세요)?)[?!.？。！]*$/u.test(query.trim()) ||
    (cohortPattern.test(query) && !identityQuestion.test(cleanQuestion(query)));
}

export function personCriteria(query: string): SearchCriteria | null {
  const text = cleanQuestion(query);
  const cohort = text.match(cohortPattern);
  const subject = text.replace(cohortPattern, "").trim().replace(identityQuestion, "").trim()
    .replace(/에\s*대해(?:서)?$/u, "").trim().replace(/\s+(이|가|은|는|의|을|를)$/u, "$1");
  if (topicOrRole.test(subject) || nonNames.test(subject)) return null;
  const honorific = subject.match(/^([가-힣]{2,5})\s*(?:(?:동문|선배|후배)(?:님)?|님|씨)(?:이|가|은|는|을|를|의)?$/u);
  const token = honorific?.[1] ?? subject;
  if (!/^[가-힣]{2,6}$/u.test(token)) return null;

  // Never strip a syllable from a standalone name. In a sentence the final
  // syllable may be either a particle or part of the registered name.
  const hasPredicate = identityQuestion.test(text);
  const uninflected = token.replace(/[이가은는을를의]$/u, "");
  const names = hasPredicate && !honorific && uninflected.length >= 2 && uninflected !== token
    ? [uninflected, token]
    : [token];
  return { cohort: cohort ? Number(cohort[1]) : null, keywords: [], names };
}

export function parseDirectoryQuery(query: string): SearchCriteria {
  const cohortMatch = query.match(cohortPattern);
  const remainder = query.replace(cohortMatch?.[0] ?? "\0", " ");
  const keywords = (remainder.match(/[\p{L}\p{N}]+/gu) ?? [])
    .map((term) =>
      term.replace(
        /(?:으로|에서|에게|하는|하고|이신|하신|인|를|을|에|의|와|과|로|인분)$/u,
        "",
      ),
    )
    .filter(
      (term) =>
        term.length >= 2 &&
        !/^(?:서울국제고|국제고|동문|선배|후배|졸업생|회원|검색|찾아|찾기|누구|있나|있을|있어|알려|부탁|하는|있는|사람|분야|일하|종사|프로필|이름|기수|직업|전공|주세요|중에서|관련|추천|소개해|우리|같은|관련된|학교를|해주세요)/u.test(
          term,
        ),
    )
    .slice(0, 4);
  return {
    cohort: cohortMatch ? Number(cohortMatch[1]) : null,
    keywords: [...new Set(keywords)],
  };
}

function directoryFilter(criteria: SearchCriteria) {
  if (!criteria.cohort && !criteria.keywords.length && !criteria.names?.length) return sql`0`;
  const matches: SQL[] = [
    eq(members.status, "approved"),
    eq(members.directoryConsent, true),
  ];
  if (criteria.cohort) matches.push(eq(members.cohort, criteria.cohort));
  if (criteria.names?.length) matches.push(inArray(members.name, criteria.names));
  for (const keyword of criteria.keywords) {
    const value = keyword.toLowerCase();
    const match = or(
      sql`instr(lower(${members.name}), ${value}) > 0`,
      sql`instr(lower(${members.job}), ${value}) > 0`,
      and(eq(members.shareEducation, true), sql`exists (select 1 from json_each(${members.education}) e where instr(lower(json_extract(e.value, '$.school')), ${value}) > 0 or instr(lower(json_extract(e.value, '$.major')), ${value}) > 0)`),
    );
    if (match) matches.push(match);
  }
  return and(...matches);
}

export async function searchAlumni(criteria: SearchCriteria) {
  return getDb()
    .select({
      name: members.name,
      cohort: members.cohort,
      occupation: members.job,
    })
    .from(members)
    .where(directoryFilter(criteria))
    .orderBy(asc(members.cohort), asc(members.name))
    .limit(8);
}

export async function readSharedDetails(criteria: SearchCriteria, fields: {email: boolean; education: boolean; occupation: boolean; cohort: boolean}) {
  const db = getDb();
  // Count before disclosing details, including people who have hidden a field.
  // This single statement uses one snapshot for matching and consent.
  const candidates = db.select({
    sharedEmail: (fields.email ? sql`case when ${members.shareEmail} then ${members.email} end` : sql`null`).as("shared_email"),
    studies: (fields.education ? sql`case when ${members.shareEducation} then ${members.education} end` : sql`null`).as("studies"),
    occupation: (fields.occupation ? sql`${members.job}` : sql`null`).as("occupation"),
    cohort: (fields.cohort ? sql`${members.cohort}` : sql`null`).as("public_cohort"),
  }).from(members).where(directoryFilter(criteria)).limit(2).as("matched_people");
  const row = await db.select({
    count: sql<number>`count(*)`,
    email: sql<string | null>`case when count(*) = 1 then max(${candidates.sharedEmail}) end`,
    studies: sql<string | null>`case when count(*) = 1 then max(${candidates.studies}) end`,
    occupation: sql<string | null>`case when count(*) = 1 then max(${candidates.occupation}) end`,
    cohort: sql<number | null>`case when count(*) = 1 then max(${candidates.cohort}) end`,
  }).from(candidates).get();
  return {
    count: row?.count ?? 0,
    email: row?.email ?? null,
    occupation: row?.occupation ?? null,
    cohort: row?.cohort ?? null,
    education: (row?.studies ? JSON.parse(row.studies) : []) as Education[],
  };
}
