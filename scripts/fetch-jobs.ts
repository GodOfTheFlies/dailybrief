import { jobsSchema, seenJobsSchema, type Job, type JobsFile, type SeenJobs } from "../lib/schema.ts";
import { analyse, jobId, mergeJobs, studentFacets, type Detail, type Posting } from "./lib/jobs.ts";
import { UA, readJson, sleep, torontoDay, writeJson } from "./lib/util.ts";

const SITE = "https://mcgill.wd3.myworkdayjobs.com";
const API = `${SITE}/wday/cxs/mcgill/McGill_Careers`;
const TERMS = ["student", "étudiant", "research assistant", "assistant de recherche", "Desautels", "finance", "management", "economics", "data", "summer", "été"];
const PAGE = 20, MAX_PAGES = 25, WAIT = 3000;

class Blocked extends Error {}
const today = torontoDay();
const prev = readJson<JobsFile>("data/jobs.json", { updatedAt: null, status: { state: "error", checkedOn: "2000-01-01", message: "" }, jobs: [] });
const seen = readJson<SeenJobs>("data/seen-jobs.json", {});
if (prev.status.checkedOn === today) { console.log(`Bugün zaten denendi (${prev.status.state}); tekrar denenmiyor.`); process.exit(0); }

let first = true;
async function request<T>(url: string, body?: unknown): Promise<T> {
  if (!first) await sleep(WAIT);
  first = false;
  const r = await fetch(url, {
    method: body ? "POST" : "GET", signal: AbortSignal.timeout(20_000),
    headers: { "user-agent": UA, accept: "application/json", ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if ([401, 403, 429].includes(r.status)) throw new Blocked(`HTTP ${r.status}`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  if (!r.headers.get("content-type")?.includes("json")) throw new Blocked("JSON yerine sayfa döndü");
  return (await r.json()) as T;
}
type Page = { total?: number; jobPostings?: Posting[]; facets?: Parameters<typeof studentFacets>[0] };
const search = (searchText: string, offset: number, appliedFacets = {}) => request<Page>(`${API}/jobs`, { appliedFacets, limit: PAGE, offset, searchText });

const found = new Map<string, Posting>();
const fresh: Job[] = [];
let status: JobsFile["status"] = { state: "ok", checkedOn: today, message: "" };
let complete = false;
try {
  const probe = await search(TERMS[0], 0);
  if (!Array.isArray(probe.jobPostings)) throw new Error("Beklenmeyen yanıt biçimi");
  const facets = studentFacets(probe.facets);
  const filtered = Object.keys(facets).length > 0;
  // Öğrenci kategorisi varsa tek sorgu bütün öğrenci ilanlarını kapsar; yoksa terimler tek tek aranır.
  let truncated = false;
  for (const term of filtered ? [""] : TERMS) {
    let total = Infinity;
    for (let page = 0; page * PAGE < total; page++) {
      if (page === MAX_PAGES) { truncated = true; break; }
      const res = !filtered && term === TERMS[0] && page === 0 ? probe : await search(term, page * PAGE, facets);
      if (page === 0) total = res.total ?? Infinity; // Workday sonraki sayfalarda total'ı 0 döndürebiliyor.
      const list = res.jobPostings ?? [];
      for (const p of list) { const id = jobId(p); if (id) found.set(id, p); }
      if (list.length < PAGE) break;
    }
  }
  complete = !truncated;
  if ((probe.jobPostings.length && !found.size)) throw new Error("JR numarası okunamadı");
  for (const [id, p] of found) {
    if (seen[id] || !p.externalPath) continue;
    const { jobPostingInfo } = await request<{ jobPostingInfo?: Detail }>(API + p.externalPath);
    const result = analyse(p, jobPostingInfo ?? {}, id, today, `${SITE}/McGill_Careers${p.externalPath}`);
    if ("job" in result) { fresh.push(result.job); seen[id] = { firstSeen: today }; }
    else seen[id] = { firstSeen: today, excluded: result.excluded };
  }
} catch (e) {
  const message = e instanceof Error ? e.message : String(e);
  status = { state: e instanceof Blocked ? "blocked" : "error", checkedOn: today, message };
}
const jobs = mergeJobs(prev.jobs, fresh, complete ? new Set(found.keys()) : null, today);
writeJson("data/jobs.json", jobsSchema.parse({ updatedAt: status.state === "ok" ? new Date().toISOString() : prev.updatedAt, status, jobs }));
writeJson("data/seen-jobs.json", seenJobsSchema.parse(seen));
console.log(`${status.state} ${status.message} | listede ${found.size} | yeni ${fresh.length} | toplam ${jobs.length}`);
