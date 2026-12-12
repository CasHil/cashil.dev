// Every date, tech list and link on the site, the CV page and the PDF CV comes from here.
// The locales add only words, keyed by the ids below, so English and Dutch cannot disagree on a fact.

type Month = "01" | "02" | "03" | "04" | "05" | "06" | "07" | "08" | "09" | "10" | "11" | "12";
export type YearMonth = `${number}-${Month}`;

interface Fact {
  id: string;
  start: YearMonth;
  /** Left out while it is still going on. */
  end?: YearMonth;
  skills?: readonly string[];
  url?: string;
}

/** Newest first. */
export const roles = [
  { id: "tikkie", start: "2026-03", skills: ["TypeScript", "React", "AWS", "Java", "Kotlin"] },
  { id: "lageWaard", start: "2025-02", end: "2025-07", url: "https://informatica.cashil.dev" },
  { id: "bitsized", start: "2023-01", end: "2025-02", skills: ["Vue.js", "Meteor", "JavaScript", "MongoDB"] },
  { id: "netcompany", start: "2021-09", end: "2022-06", skills: ["C#", ".NET", "React", "TypeScript"] },
  { id: "bexter", start: "2019-09", end: "2021-05", skills: ["C#", ".NET", "Nuxt.js", "Vue.js", "JavaScript"] },
] as const satisfies readonly Fact[];

/** Newest first. The KTH exchange semester was part of the MSc Computer Science. */
export const degrees = [
  { id: "mscEducation", start: "2024-08", end: "2025-01" },
  { id: "mscComputerScience", start: "2021-09", end: "2024-06" },
  { id: "bsc", start: "2018-09", end: "2021-06" },
] as const satisfies readonly Fact[];

/** The degree the thesis was written for. The CV lists the thesis under it. */
const thesisDegree: DegreeId = "mscComputerScience";

export type RoleId = (typeof roles)[number]["id"];
export type DegreeId = (typeof degrees)[number]["id"];
type LinkedRoleId = Extract<(typeof roles)[number], { url: string }>["id"];

interface EntryCopy {
  title: string;
  subtitle: string;
  /** One bullet per line. */
  text: string;
}

/** The words for every role. A role with a link also needs the link's label. */
export type RoleCopy = { [Id in RoleId]: EntryCopy & (Id extends LinkedRoleId ? { linkLabel: string } : unknown) };
export type DegreeCopy = Record<DegreeId, EntryCopy>;

/** How a language writes dates. */
export interface DateWords {
  /** Short month names, January first. */
  months: readonly [string, string, string, string, string, string, string, string, string, string, string, string];
  /** Between two dates: "Sep 2021 to Jun 2024". */
  to: string;
  /** The end of something still going on: "Mar 2026 to now". */
  now: string;
  /** Before the start year of something still going on: "Since 2026". */
  since: string;
}

export interface Entry extends EntryCopy {
  id: RoleId | DegreeId;
  startDate: string;
  endDate: string;
  current: boolean;
  /** The CV lists the thesis under this entry. */
  hasThesis: boolean;
  skills: readonly string[];
  link?: { label: string; url: string };
}

type AnyFact = (typeof roles)[number] | (typeof degrees)[number];

const factsById = new Map<string, AnyFact>([...roles, ...degrees].map((fact) => [fact.id, fact]));

function formatMonth(date: YearMonth, words: DateWords): string {
  const [year, month] = date.split("-");
  return `${words.months[Number(month) - 1]} ${year}`;
}

function entry(fact: AnyFact, copy: EntryCopy & { linkLabel?: string }, words: DateWords): Entry {
  const end = "end" in fact ? fact.end : undefined;
  const url = "url" in fact ? fact.url : undefined;
  return {
    id: fact.id,
    title: copy.title,
    subtitle: copy.subtitle,
    text: copy.text,
    startDate: formatMonth(fact.start, words),
    endDate: end ? formatMonth(end, words) : words.now,
    current: end === undefined,
    hasThesis: fact.id === thesisDegree,
    skills: "skills" in fact ? fact.skills : [],
    ...(url && copy.linkLabel ? { link: { label: copy.linkLabel, url } } : {}),
  };
}

export function roleEntries(copy: RoleCopy, words: DateWords): Entry[] {
  return roles.map((role) => entry(role, copy[role.id], words));
}

export function degreeEntries(copy: DegreeCopy, words: DateWords): Entry[] {
  return degrees.map((degree) => entry(degree, copy[degree.id], words));
}

/** The years a row of the home page's short version covers: "2025", "2023 to 2025" or "Since 2026". */
export function yearsOf(ids: readonly (RoleId | DegreeId)[], words: DateWords): string {
  const facts = ids.map((id) => factsById.get(id)!);
  const first = Math.min(...facts.map((fact) => Number(fact.start.slice(0, 4))));
  if (facts.some((fact) => !("end" in fact))) return `${words.since} ${first}`;
  const last = Math.max(...facts.map((fact) => Number(("end" in fact ? fact.end : fact.start).slice(0, 4))));
  return first === last ? `${first}` : `${first} ${words.to} ${last}`;
}

export interface ShortVersionRow {
  from: readonly (RoleId | DegreeId)[];
  what: string;
}

export function shortVersion(rows: readonly ShortVersionRow[], words: DateWords): { period: string; what: string }[] {
  return rows.map((row) => ({ period: yearsOf(row.from, words), what: row.what }));
}
