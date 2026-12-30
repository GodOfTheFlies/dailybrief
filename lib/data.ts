import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { briefSchema, headlinesSchema, inboxSchema, type Brief, type Headline } from "./schema.ts";

const DATA = join(process.cwd(), "data");
export const readData = (file: string): unknown => {
  const p = join(DATA, file);
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null;
};
/** En yeniden eskiye. */
export const getBriefs = (): Brief[] =>
  (existsSync(join(DATA, "briefs")) ? readdirSync(join(DATA, "briefs")) : [])
    .filter((f) => f.endsWith(".json")).sort().reverse().map((f) => briefSchema.parse(readData(`briefs/${f}`)));
export const getInbox = () => { const d = readData("inbox/latest.json"); return d ? inboxSchema.parse(d) : null; };
export const getCategories = (): { id: string; label: string }[] => {
  const c = JSON.parse(readFileSync(join(process.cwd(), "config/interests.json"), "utf8"));
  return [...c.categories, c.fallbackCategory].map(({ id, label }) => ({ id, label }));
};
/** O günün özetlenmeyen başlıkları; özete giren haberler listeden düşer. */
export const getHeadlines = (brief: Brief): Headline[] => {
  const d = readData(`headlines/${brief.date}.json`);
  const used = new Set(brief.items.map((i) => i.url));
  return d ? headlinesSchema.parse(d).items.filter((h) => !used.has(h.url)) : [];
};
