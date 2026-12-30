import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const ROOT = join(import.meta.dirname, "../..");
export const UA = "dailybrief-reader/1.0 (personal RSS reader)";
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const torontoDay = (d = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
export const readJson = <T>(path: string, fallback?: T): T => {
  const p = join(ROOT, path);
  if (!existsSync(p) && fallback !== undefined) return fallback;
  return JSON.parse(readFileSync(p, "utf8")) as T;
};
export const writeJson = (path: string, data: unknown) => {
  const p = join(ROOT, path);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p + ".tmp", JSON.stringify(data, null, 2) + "\n");
  renameSync(p + ".tmp", p);
};
const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…", eacute: "é", egrave: "è", agrave: "à", ccedil: "ç", ecirc: "ê", Eacute: "É" };
export const decode = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
  if (e[0] !== "#") return NAMED[e] ?? m;
  const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : +e.slice(1);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
});
/** HTML'i düz metne çevirir; RSS'te çift kodlanmış entity'ler için iki kez çözer. */
export const plain = (s: unknown) =>
  decode(decode(String(s ?? "")).replace(/<\/(p|li|div|h\d)>|<br\s*\/?>/gi, " \n ").replace(/<[^>]*>/g, ""))
    .replace(/[ \t\u00a0]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
/** Türkçe/Fransızca harfleri de eşleyen arama biçimi. */
export const fold = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/ı/g, "i").replace(/[’‘]/g, "'");
