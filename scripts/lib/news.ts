import { createHash } from "node:crypto";
import { XMLParser } from "fast-xml-parser";
import type { Brief, Inbox } from "../../lib/schema.ts";
import { fold, plain } from "./util.ts";

export type Category = { id: string; label: string; priority: number; keywords: string[]; tickers: string[] };
export type Interests = { maxCandidates: number; maxPerCategory: number; maxPerSource: number; minGeneral: number; exclude: string[]; categories: Category[]; fallbackCategory: { id: string; label: string } };
export type RawItem = { title: string; url: string; summary: string; publishedAt: Date | null; source: string; paywall: boolean; weight: number; category?: string; ticker?: string };
type Candidate = Inbox["candidates"][number];

const DAY = 864e5;
const parser = new XMLParser({ ignoreAttributes: false, processEntities: false, parseTagValue: false, isArray: (n) => n === "item" || n === "entry" });
const val = (x: unknown): string => (x && typeof x === "object" ? String((x as Record<string, unknown>)["#text"] ?? "") : String(x ?? ""));

export function parseFeed(xml: string): Pick<RawItem, "title" | "url" | "summary" | "publishedAt">[] {
  const doc = parser.parse(xml);
  const items = doc?.rss?.channel?.item ?? doc?.feed?.entry ?? doc?.["rdf:RDF"]?.item;
  if (!items && !doc?.rss && !doc?.feed && !doc?.["rdf:RDF"]) throw new Error("RSS değil");
  return (items ?? []).map((i: Record<string, unknown>) => {
    const link = Array.isArray(i.link) ? i.link[0] : i.link;
    const href = typeof link === "object" && link ? (link as Record<string, string>)["@_href"] ?? val(link) : val(link);
    const t = Date.parse(val(i.pubDate ?? i.published ?? i.updated ?? i["dc:date"]).trim());
    const summary = plain(val(i.description ?? i.summary)).replace(/\s+/g, " ");
    return {
      title: plain(val(i.title)).replace(/\s+/g, " "), url: plain(href),
      summary: summary.length > 400 ? summary.slice(0, 397).replace(/\s\S*$/, "") + "…" : summary,
      publishedAt: isNaN(t) ? null : new Date(t),
    };
  }).filter((i: { title: string; url: string }) => i.title && /^https?:\/\//.test(i.url));
}

export const canonicalUrl = (u: string) => {
  const x = new URL(u);
  for (const k of [...x.searchParams.keys()]) if (/^(utm_|\.?tsrc$|cmp$|ref$|src$|ftcamp$|guccounter$)/i.test(k)) x.searchParams.delete(k);
  x.hash = ""; x.protocol = "https:"; x.hostname = x.hostname.replace(/^www\./, "");
  return x.toString().replace(/\/$/, "");
};
export const storyId = (url: string, date: string) =>
  `${date.replaceAll("-", "")}-${createHash("sha256").update(canonicalUrl(url)).digest("hex").slice(0, 8)}`;

const STOP = new Set("the a an and or of to in on for with as at by from is are be its it after over new says say will has have how why what this that than into amid more up down out ve ile bir bu da de icin olarak".split(" "));
export const tokens = (s: string) => new Set(fold(s).replace(/'s\b/g, "").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !STOP.has(w)));
export function similarity(a: Set<string>, b: Set<string>) {
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  return { shared, jaccard: shared / (a.size + b.size - shared || 1), contain: shared / (Math.min(a.size, b.size) || 1) };
}
const sameStory = (a: Set<string>, b: Set<string>) => {
  const s = similarity(a, b);
  return s.shared >= 3 && (s.jaccard >= 0.5 || s.contain >= 0.75);
};

const cache = new Map<string, RegExp>();
/** "word" tam kelime (ve 's), "word*" önek eşleşmesi. */
export function matches(text: string, keyword: string) {
  let re = cache.get(keyword);
  if (!re) {
    const prefix = keyword.endsWith("*");
    const k = fold(prefix ? keyword.slice(0, -1) : keyword).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    cache.set(keyword, (re = new RegExp(`(?<![\\p{L}\\p{N}])${k}${prefix ? "" : "(?![\\p{L}\\p{N}])"}`, "u")));
  }
  return re.test(text);
}

export function score(item: RawItem, interests: Interests, now: Date) {
  const title = fold(item.title), summary = fold(item.summary);
  const ranked = interests.categories.map((c) => {
    const inTitle = c.keywords.filter((k) => matches(title, k)).length;
    const inSummary = c.keywords.filter((k) => !matches(title, k) && matches(summary, k)).length;
    let points = Math.min(inTitle, 3) * 3 + Math.min(inSummary, 3);
    if (item.category === c.id) points += 2;
    if (item.ticker && c.tickers.includes(item.ticker)) points += points ? 2 : 0.5;
    return { id: c.id, points: points * (1.6 - 0.1 * c.priority) };
  }).sort((a, b) => b.points - a.points);
  const [best, ...rest] = ranked;
  const relevance = best.points + 0.3 * rest.reduce((s, r) => s + r.points, 0);
  const age = item.publishedAt ? (now.getTime() - item.publishedAt.getTime()) / DAY : 1;
  return {
    category: best.points >= 1 ? best.id : interests.fallbackCategory.id,
    score: Math.round((relevance * item.weight + (1 - Math.min(age, 1))) * 100) / 100,
  };
}

export function selectCandidates(raw: RawItem[], interests: Interests, recentBriefs: Brief[], now: Date, date: string): Candidate[] {
  const past = recentBriefs.flatMap((b) => b.items.map((i) => ({ id: i.id, title: i.title, url: canonicalUrl(i.url), tokens: tokens(i.title), date: b.date })))
    .filter((p) => p.date < date);
  const pastUrls = new Set(past.map((p) => p.url));
  const scored = raw.flatMap((item) => {
    if (!item.publishedAt) return [];
    let age = now.getTime() - item.publishedAt.getTime();
    if (age < -DAY / 2 || age > DAY) return [];
    // Bazı feed'ler saat dilimini yanlış yazıyor; geleceği "şimdi" say.
    if (age < 0) { item = { ...item, publishedAt: now }; age = 0; }
    if (interests.exclude.some((k) => matches(fold(item.title), k)) || pastUrls.has(canonicalUrl(item.url))) return [];
    return [{ item, tokens: tokens(item.title), ...score(item, interests, now) }];
  }).sort((a, b) => b.score - a.score);

  const urls = new Set<string>();
  const unique: typeof scored = [];
  for (const s of scored) {
    const u = canonicalUrl(s.item.url);
    if (urls.has(u) || unique.some((k) => sameStory(k.tokens, s.tokens))) continue;
    urls.add(u); unique.push(s);
  }
  const perCategory = new Map<string, number>(), perSource = new Map<string, number>();
  const picked: typeof scored = [], overflow: typeof scored = [];
  const take = (s: (typeof scored)[number]) => {
    const c = perCategory.get(s.category) ?? 0, src = perSource.get(s.item.source) ?? 0;
    if (c >= interests.maxPerCategory || src >= interests.maxPerSource || picked.length >= interests.maxCandidates) return void overflow.push(s);
    perCategory.set(s.category, c + 1); perSource.set(s.item.source, src + 1); picked.push(s);
  };
  // İlgi alanları bağlayıcı değil: genel gündeme de yer ayır.
  const general = unique.filter((s) => s.category === interests.fallbackCategory.id)
    .sort((a, b) => b.item.weight - a.item.weight || b.score - a.score).slice(0, interests.minGeneral);
  general.forEach(take);
  unique.filter((s) => !general.includes(s)).forEach(take);
  return [...picked, ...overflow].slice(0, interests.maxCandidates).sort((a, b) => b.score - a.score).map((s) => ({
    id: storyId(s.item.url, date), title: s.item.title, source: s.item.source, url: s.item.url,
    publishedAt: s.item.publishedAt!.toISOString(), summary: s.item.summary,
    category: s.category as Candidate["category"], paywall: s.item.paywall, score: s.score,
    possibleFollowUps: past.map((p) => ({ p, sim: similarity(s.tokens, p.tokens) }))
      .filter(({ sim }) => sim.shared >= 2 && sim.jaccard >= 0.18)
      .sort((a, b) => b.sim.jaccard - a.sim.jaccard).slice(0, 3).map(({ p }) => ({ id: p.id, title: p.title })),
  }));
}
