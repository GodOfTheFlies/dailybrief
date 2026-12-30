import { readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { briefSchema, headlinesSchema, inboxSchema, type Inbox } from "../lib/schema.ts";
import { parseFeed, selectCandidates, type Interests, type RawItem } from "./lib/news.ts";
import { ROOT, UA, readJson, sleep, torontoDay, writeJson } from "./lib/util.ts";

type Feed = { name: string; url: string; paywall: boolean; weight: number; category?: string; ticker?: string };
const interests = readJson<Interests>("config/interests.json");
const config = readJson<{ tickerFeed: string; feeds: Feed[] }>("config/sources.json");
const now = new Date(), date = torontoDay(now);

const feeds: Feed[] = [
  ...config.feeds,
  ...interests.categories.flatMap((c) => c.tickers.map((ticker) => ({
    name: "Yahoo Finance", url: config.tickerFeed.replace("{ticker}", encodeURIComponent(ticker)), paywall: false, weight: 0.65, ticker,
  }))),
];
const byHost = Map.groupBy(feeds, (f) => new URL(f.url).host);
const raw: RawItem[] = [];
const results = new Map<Feed, Inbox["sources"][number]>();

// Farklı siteler paralel, aynı site sırayla ve aralıklı.
await Promise.all([...byHost.values()].map(async (list) => {
  for (const f of list) {
    const name = f.ticker ? `${f.name} ${f.ticker}` : f.name;
    try {
      const r = await fetch(f.url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(20_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const items = parseFeed(await r.text());
      raw.push(...items.map((i) => ({ ...i, source: f.name, paywall: f.paywall, weight: f.weight, category: f.category, ticker: f.ticker })));
      results.set(f, { name, url: f.url, ok: true, recent: items.filter((i) => i.publishedAt && +now - +i.publishedAt < 864e5).length });
    } catch (e) {
      results.set(f, { name, url: f.url, ok: false, recent: 0, error: e instanceof Error ? e.message : String(e) });
      if (/HTTP (403|429)/.test(String(e))) {
        for (const rest of list.slice(list.indexOf(f) + 1)) results.set(rest, { name: rest.ticker ? `${rest.name} ${rest.ticker}` : rest.name, url: rest.url, ok: false, recent: 0, error: "atlandı: site engelledi" });
        break;
      }
    }
    await sleep(500);
  }
}));

const sources = feeds.map((f) => results.get(f)!);
const cutoff = torontoDay(new Date(+now - 7 * 864e5));
const dir = join(ROOT, "data/briefs");
const briefs = (existsSync(dir) ? readdirSync(dir) : []).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f) && f.slice(0, 10) >= cutoff)
  .map((f) => briefSchema.parse(readJson(`data/briefs/${f}`)));

for (const s of sources) console.log(`${s.ok ? "✓" : "✗"} ${s.name} | 24s: ${s.recent}${s.error ? " | " + s.error : ""}`);
if (!sources.some((s) => s.ok)) { console.error("Hiçbir kaynağa ulaşılamadı; önceki veri korunuyor."); process.exit(1); }
const inbox = inboxSchema.parse({ date, generatedAt: now.toISOString(), sources, candidates: selectCandidates(raw, interests, briefs, now, date) });
writeJson("data/inbox/latest.json", inbox);
// Sitede özetlerin altında listelenen geniş başlık havuzu; Claude bunu okumaz.
const wide = selectCandidates(raw, { ...interests, maxCandidates: 60, maxPerCategory: 14, maxPerSource: 14, minGeneral: 10 }, briefs, now, date);
writeJson(`data/headlines/${date}.json`, headlinesSchema.parse({
  date, items: wide.map(({ title, source, url, category, paywall, summary }) => {
    const spot = summary.replace(/\s*The post .*$/, "");
    return { title, source, url, category, paywall, summary: spot.length > 220 ? spot.slice(0, 217).replace(/\s\S*$/, "") + "…" : spot };
  }),
}));
console.log(`${raw.length} öğe → ${inbox.candidates.length} aday (${date})`);
