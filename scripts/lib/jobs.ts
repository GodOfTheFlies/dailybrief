import type { Job } from "../../lib/schema.ts";
import { fold, plain } from "./util.ts";

export const UNKNOWN = "belirtilmemiş";
export type Posting = { title?: string; externalPath?: string; locationsText?: string; postedOn?: string; bulletFields?: string[] };
export type Detail = { title?: string; jobDescription?: string; startDate?: string; endDate?: string; jobReqId?: string; externalUrl?: string; timeType?: string; location?: string };
type Facet = { facetParameter?: string; descriptor?: string; id?: string; values?: Facet[] };

export const jobId = (p: Posting) =>
  [...(p.bulletFields ?? []), p.externalPath ?? ""].map((s) => /JR[-_]?\d+/i.exec(s)?.[0].toUpperCase().replace(/[-_]/, "")).find(Boolean);

/** Job Family/Category filtresinde "student" geçen değerler. */
export function studentFacets(facets: Facet[] = []): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const walk = (f: Facet, param?: string, name = "") => {
    const p = f.facetParameter ?? param, label = `${name} ${f.facetParameter ?? ""} ${f.values ? f.descriptor ?? "" : ""}`;
    if (f.values) return f.values.forEach((v) => walk(v, p, label));
    if (p && f.id && /family|categor/i.test(label) && /student|etudiant/.test(fold(f.descriptor ?? ""))) (out[p] ??= []).push(f.id);
  };
  facets.forEach((f) => walk(f));
  return out;
}

const MONTHS = "january|february|march|april|may|june|july|august|september|october|november|december|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre".split("|");
export function parseDate(s: string): string | undefined {
  const t = fold(s);
  const make = (y: string, m: number, d: string) => {
    const iso = `${y}-${String(m).padStart(2, "0")}-${d.padStart(2, "0")}`, x = new Date(iso + "T00:00:00Z");
    return !isNaN(+x) && x.toISOString().startsWith(iso) ? iso : undefined;
  };
  let m = /(20\d\d)[-/](\d{1,2})[-/](\d{1,2})/.exec(t);
  if (m) return make(m[1], +m[2], m[3]);
  const month = (w: string) => (MONTHS.findIndex((x) => x === w || (w.length >= 3 && x.startsWith(w))) % 12) + 1;
  m = /([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?,? (20\d\d)/.exec(t);
  if (m && month(m[1])) return make(m[3], month(m[1]), m[2]);
  m = /(\d{1,2})(?:er|st|nd|rd|th)? ([a-z]{3,9})\.?,? (20\d\d)/.exec(t);
  if (m && month(m[2])) return make(m[3], month(m[2]), m[1]);
}

const HIGH: [RegExp, string][] = [
  [/desautels|faculty of management/, "Desautels / işletme fakültesi"],
  [/\bfinanc|accounting|comptab|investment/, "finans"],
  [/\beconom/, "ekonomi"],
  [/data analy|\bdata (scien|assistant|entry and analy)|analyse de donnees|statistic/, "veri analizi"],
];
const LAB = /wet lab|laborator|\blab\b|biolog|biochem|chemi|physiolog|neurosc|clinical|patient|animal|mice|cell cultur|genom|microb|pharmac|oncolog|surgery|anatom/;
const RESEARCH = /research assistant|assistante?s? de recherche/;
const MEDIUM = /office|administrat|clerk|clerical|receptio|bureau|commis|librar|bibliothe|\bit\b|help ?desk|technolog|information|service desk|communicat|event|customer|accueil/;

function classify(title: string, dept: string, body: string): Pick<Job, "priority" | "reason"> {
  const head = `${title} ${dept}`;
  const hit = HIGH.find(([r]) => r.test(head)) ?? (LAB.test(head) ? undefined : HIGH.find(([r]) => r.test(body) && RESEARCH.test(title)));
  if (hit) return { priority: "Yüksek", reason: `Eşleşme: ${hit[1]}` };
  if (LAB.test(head)) return { priority: "Düşük", reason: "Laboratuvar/klinik işi, ilgi alanı dışında" };
  if (RESEARCH.test(title)) return LAB.test(body)
    ? { priority: "Düşük", reason: "Araştırma asistanlığı ama laboratuvar/klinik ağırlıklı" }
    : { priority: "Yüksek", reason: "Eşleşme: araştırma asistanlığı" };
  if (MEDIUM.test(head)) return { priority: "Orta", reason: "Ofis/idari, kütüphane veya IT işi" };
  return { priority: "Orta", reason: "Alanı net değil" };
}

export type Result = { job: Job } | { excluded: string };
export function analyse(p: Posting, d: Detail, id: string, today: string, link: string): Result {
  const title = (d.title ?? p.title ?? "").trim() || UNKNOWN;
  const raw = plain(d.jobDescription), body = fold(raw), t = fold(title);
  const check: string[] = [];

  if (/teaching assistant|\bt\.?a\.?(?=\W|$)|auxiliaire d'enseignement/.test(t)) return { excluded: "TA" };
  if (/course lecturer|charge\(?e?\)? de cours/.test(t)) return { excluded: "course lecturer" };
  if (/teaching assistant position|course lecturer position/.test(body)) check.push("TA/ders verme işi olabilir");

  if (/work[- ]?study|travail[- ]etudes/.test(t)
    || /(must|required|only|eligible|eligib\w+|accepted|approved|admissible)[^.\n]{0,60}(work[- ]?study|travail[- ]etudes)|(work[- ]?study|travail[- ]etudes)[^.\n]{0,60}(required|eligib\w+|only|approved|accepted)/.test(body)) {
    if (/(not|no|without|pas)[^.\n]{0,25}(required|eligib|work[- ]?study)|(asset|preferred|priority)[^.\n]{0,40}work[- ]?study/.test(body)) check.push("Work Study koşulu belirsiz");
    else return { excluded: "Work Study şartı" };
  } else if (/work[- ]?study|travail[- ]etudes/.test(body)) check.push("Work Study geçiyor");

  const grad = /(master'?s?|m\.?sc|m\.?a|mba|ph\.?d|doctora\w+|(?<!under)graduate|maitrise)\b/;
  const undergrad = /undergrad|bachelor|b\.?com|baccalaureat|u[0-3]\b|1er cycle|premier cycle/;
  const required = body.split(/[.\n;]+/).filter((s) => grad.test(s)
    && /must|required|requis|enrol|registered|inscrit|minimum|student in|candidate|currently (pursuing|completing)|obligatoire/.test(s));
  const gradTitle = /(master'?s|ph\.?d|doctoral|(?<!under)graduate) (student|research assistant|candidate)|etudiant\w* (a la maitrise|au doctorat)/.test(t);
  if (gradTitle || required.length) {
    if (!undergrad.test(t + body) && !required.every((s) => /asset|prefer|atout/.test(s))) return { excluded: "yüksek lisans/doktora şartı" };
    if (!undergrad.test(t) ) check.push("Lisansüstü şartı olabilir");
  }

  const near = /(?:deadline|apply (?:by|before)|closing date|posting (?:end|close)|applications? (?:close|due)|date limite|posting period|job posting)[^\n]{0,20}\n?[^\n]{0,60}/g;
  const deadline = parseDate(d.endDate ?? "") ?? [...body.matchAll(near)].map((m) => [...m[0].matchAll(/20\d\d[-/]\d{1,2}[-/]\d{1,2}|[a-z]{3,9}\.? \d{1,2}(?:st|nd|rd|th)?,? 20\d\d|\d{1,2} [a-z]{3,9}\.?,? 20\d\d/g)].map((x) => parseDate(x[0])).filter(Boolean).at(-1)).find(Boolean) ?? UNKNOWN;
  if (deadline !== UNKNOWN && deadline < today) return { excluded: "tarihi geçmiş" };

  const student = /student|etudiant|summer|\bete\b|stagiaire|intern\b/;
  if (!student.test(t + " " + body)) check.push("Öğrenci işi olduğu net değil");
  if (!raw) check.push("İlan detayı okunamadı");

  const field = (re: RegExp) => re.exec(raw)?.[1]?.replace(/\s+/g, " ").trim().slice(0, 90) || undefined;
  const hours = field(/(\d+(?:[.,]\d+)?(?:\s*(?:-|–|to|à)\s*\d+(?:[.,]\d+)?)?\s*(?:hours?|hrs?|heures?|h)\s*(?:\/|per|a|par)\s*(?:week|wk|semaine))/i)
    ?? field(/(?:hours per week|hours\/week|heures par semaine)\s*:?\s*(\d+(?:[.,]\d+)?(?:\s*(?:-|–|to|à)\s*\d+(?:[.,]\d+)?)?)/i);
  const pay = field(/((?:CAD\s*)?\$\s?\d+(?:[.,]\d+)*(?:\s*(?:-|–|to|à)\s*\$?\s?\d+(?:[.,]\d+)*)?(?:\s*(?:\/|per|an|par|de l['’])\s*(?:hour|hr|h|heure|year|annum))?)/i)
    ?? field(/(\d+(?:,\d\d)?\s?\$\s*(?:\/|de l['’]|par)\s*(?:h|heure))/i);
  const dept = field(/(?:hiring unit|faculty\/unit|department|departement|unit|unité)\s*:\s*([^\n]{3,90})/i) ?? UNKNOWN;

  const frLines = body.split(/[.\n;]+/).filter((s) => /\bfrench\b|\bfrancais\b|bilingu/.test(s));
  const frOptional = /asset|prefer|atout|not required|non requis|nice to have|english or french|french or english|anglais ou (le )?francais|francais ou (l'|en )?anglais/;
  const level = /french[^\n]{0,90}?(?:level|scale of 0-4|0 to 4)[^\d\n]{0,20}#?\s*([0-4])\b(?!\s*(?:-|to))/.exec(body)?.[1];
  const frenchRequired = level !== undefined ? +level >= 2
    : frLines.some((s) => !frOptional.test(s) && /must|required|requis|fluen|proficien|bilingu|excellent|good|strong|maitrise|knowledge of french|written and (spoken|oral)|obligatoire/.test(s));
  if (!frenchRequired && frLines.some((s) => !frOptional.test(s)) && level === undefined) check.push("Fransızca koşulu belirsiz");
  const english = /\benglish\b|\banglais\b/.test(body);
  const language = frenchRequired ? (english ? "İngilizce ve Fransızca" : "Fransızca") : english ? "İngilizce" : UNKNOWN;

  const c = classify(t, fold(dept), body);
  return { job: {
    id, title, department: dept, hoursPerWeek: hours ?? UNKNOWN, pay: pay ?? UNKNOWN,
    postedOn: parseDate(d.startDate ?? "") ?? UNKNOWN, deadline, language, frenchRequired, ...c,
    needsCheck: check, url: d.externalUrl && /^https:\/\//.test(d.externalUrl) ? d.externalUrl : link, firstSeen: today,
  } };
}

/** Yalnız tam taramada listeden kalkanları at; yarım taramada eskileri koru. Tarihi geçen her durumda düşer. */
export function mergeJobs(old: Job[], fresh: Job[], listed: Set<string> | null, today: string) {
  const map = new Map(old.map((j) => [j.id, j]));
  for (const j of fresh) map.set(j.id, j);
  return [...map.values()].filter((j) => (j.deadline === UNKNOWN || j.deadline >= today) && (!listed || listed.has(j.id)));
}
