// Hatalı veri yayınlanmasın: workflow'lar commit ve derlemeden önce bunu çalıştırır.
// --strict: bugünkü özeti latest.json ile karşılaştırır (günlük görev bunu kullanır).
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { z } from "zod";
import { briefSchema, headlinesSchema, inboxSchema, jobsSchema, seenJobsSchema, widgetEnvelope, type Brief } from "../lib/schema.ts";
import { ROOT, readJson } from "./lib/util.ts";

const strict = process.argv.includes("--strict");
const errors: string[] = [];
function check<T>(path: string, schema: z.ZodType<T>): T | undefined {
  try {
    const r = schema.safeParse(readJson(path));
    if (r.success) return r.data;
    for (const i of r.error.issues) errors.push(`${path} → ${i.path.join(".") || "(kök)"}: ${i.message}`);
  } catch (e) { errors.push(`${path}: ${e instanceof Error ? e.message : e}`); }
}
const inbox = existsSync(join(ROOT, "data/inbox/latest.json")) ? check("data/inbox/latest.json", inboxSchema) : undefined;
if (!inbox && strict) errors.push("data/inbox/latest.json yok veya hatalı");
for (const f of readdirSync(join(ROOT, "data")).filter((f) => f.endsWith(".json")))
  if (f === "seen-jobs.json") check(`data/${f}`, seenJobsSchema);
  else check(`data/${f}`, f === "jobs.json" ? jobsSchema : widgetEnvelope);

const dir = join(ROOT, "data/briefs");
const briefs: Brief[] = [];
for (const f of (existsSync(dir) ? readdirSync(dir) : []).filter((f) => f !== ".gitkeep")) {
  const b = check(`data/briefs/${f}`, briefSchema);
  if (!b) continue;
  if (f !== `${b.date}.json`) errors.push(`data/briefs/${f}: dosya adı ile date (${b.date}) uyuşmuyor`);
  briefs.push(b);
}
const heads = join(ROOT, "data/headlines");
for (const f of existsSync(heads) ? readdirSync(heads) : []) {
  const h = check(`data/headlines/${f}`, headlinesSchema);
  if (h && f !== `${h.date}.json`) errors.push(`data/headlines/${f}: dosya adı ile date uyuşmuyor`);
}
const owner = new Map<string, string>();
for (const b of briefs) for (const i of b.items) {
  if (owner.has(i.id)) errors.push(`${b.date}: ${i.id} birden fazla kez kullanılmış`);
  owner.set(i.id, b.date);
}
for (const b of briefs) for (const i of b.items)
  if (i.followUpOf && !((owner.get(i.followUpOf) ?? "9") < b.date)) errors.push(`${b.date}: ${i.id} için followUpOf daha eski bir habere işaret etmiyor`);

if (strict && inbox) {
  const brief = briefs.find((b) => b.date === inbox.date);
  if (!brief) errors.push(`data/briefs/${inbox.date}.json yok`);
  const byId = new Map(inbox.candidates.map((c) => [c.id, c]));
  for (const i of brief?.items ?? []) {
    const c = byId.get(i.id);
    if (!c) { errors.push(`${i.id}: latest.json'da böyle bir aday yok`); continue; }
    for (const k of ["url", "source", "publishedAt", "paywall"] as const)
      if (i[k] !== c[k]) errors.push(`${i.id}: ${k} adaydakiyle aynı değil`);
  }
}
if (errors.length) { console.error(errors.map((e) => "✗ " + e).join("\n")); process.exit(1); }
console.log(`✓ Veri geçerli (${briefs.length} özet)`);
