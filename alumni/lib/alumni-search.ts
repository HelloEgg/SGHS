import { and, asc, eq, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { members } from "@/db/schema";

export type SearchCriteria = { cohort: number | null; keywords: string[] };

export function parseDirectoryQuery(query: string): SearchCriteria {
  const cohortMatch = query.match(/(?:제\s*)?(\d{1,3})\s*기(?:수)?/u);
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

export async function searchAlumni(criteria: SearchCriteria) {
  if (!criteria.cohort && !criteria.keywords.length) return [];
  const matches: SQL[] = [
    eq(members.status, "approved"),
    eq(members.directoryConsent, true),
  ];
  if (criteria.cohort) matches.push(eq(members.cohort, criteria.cohort));
  for (const keyword of criteria.keywords) {
    const value = keyword.toLowerCase();
    const match = or(
      sql`instr(lower(${members.name}), ${value}) > 0`,
      sql`instr(lower(${members.job}), ${value}) > 0`,
      sql`exists (select 1 from json_each(${members.education}) e where instr(lower(json_extract(e.value, '$.school')), ${value}) > 0 or instr(lower(json_extract(e.value, '$.major')), ${value}) > 0)`,
    );
    if (match) matches.push(match);
  }
  return getDb()
    .select({
      name: members.name,
      cohort: members.cohort,
      occupation: members.job,
    })
    .from(members)
    .where(and(...matches))
    .orderBy(asc(members.cohort), asc(members.name))
    .limit(8);
}
