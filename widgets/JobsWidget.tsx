"use client";
import { useEffect, useState } from "react";
import type { Job, JobsFile } from "@/lib/schema";
import { shortDate, torontoToday } from "@/lib/format";

const KEY = "applied-jobs";
const RANK = { Yüksek: 0, Orta: 1, Düşük: 2 };
const dated = (d: string) => d !== "belirtilmemiş";
const show = (d: string) => (dated(d) ? shortDate(d) : d);
const byPriority = (a: Job, b: Job) => RANK[a.priority] - RANK[b.priority]
  || (dated(a.deadline) ? a.deadline : "9999").localeCompare(dated(b.deadline) ? b.deadline : "9999") || a.title.localeCompare(b.title);

function JobRow({ job, applied, onToggle }: { job: Job; applied: boolean; onToggle: () => void }) {
  return (
    <li className="border-t border-rule py-2.5">
      <a href={job.url} target="_blank" rel="noopener noreferrer" className="leading-snug font-semibold hover:text-accent hover:underline">{job.title}</a>
      <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
        <span className={`px-1.5 py-px font-semibold ${job.priority === "Yüksek" ? "bg-accent text-paper" : "bg-raised"}`}>{job.priority}</span>
        {job.frenchRequired && <span className="border border-alert px-1.5 text-alert">FR gerekli</span>}
        {job.needsCheck.length > 0 && <span className="border border-note px-1.5 text-note">Kontrol et</span>}
      </div>
      <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs [&_dt]:text-muted">
        <dt>Bölüm</dt><dd>{job.department}</dd>
        <dt>Saat/hafta</dt><dd>{job.hoursPerWeek}</dd>
        <dt>Ücret</dt><dd>{job.pay}</dd>
        <dt>Yayın</dt><dd>{show(job.postedOn)}</dd>
        <dt>Son başvuru</dt><dd className="font-semibold">{show(job.deadline)}</dd>
        <dt>Dil</dt><dd>{job.language}</dd>
        <dt>Neden</dt><dd>{job.reason}</dd>
        {job.needsCheck.length > 0 && <><dt>Kontrol et</dt><dd>{job.needsCheck.join("; ")}</dd></>}
      </dl>
      <button type="button" onClick={onToggle} className="mt-2 border border-rule px-2.5 py-1 text-xs font-medium hover:border-accent hover:text-accent">{applied ? "Geri al" : "Başvurdum"}</button>
    </li>
  );
}

export function JobsWidget({ data }: { data: JobsFile }) {
  const [applied, setApplied] = useState<string[]>([]);
  const [today, setToday] = useState(data.status.checkedOn);
  useEffect(() => {
    setToday(torontoToday());
    try {
      const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      if (Array.isArray(v)) setApplied(v.filter((x) => typeof x === "string"));
    } catch {}
  }, []);
  const toggle = (id: string) => {
    const next = applied.includes(id) ? applied.filter((x) => x !== id) : [...applied, id];
    setApplied(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  };

  const week = new Date(new Date(today + "T12:00:00Z").getTime() + 7 * 864e5).toISOString().slice(0, 10);
  const valid = data.jobs.filter((j) => !dated(j.deadline) || j.deadline >= today).sort(byPriority);
  const open = valid.filter((j) => !applied.includes(j.id));
  // "Yeni": son başarılı taramada ilk kez görülenler.
  const latest = data.jobs.reduce((m, j) => (j.firstSeen > m ? j.firstSeen : m), "");
  const fresh = open.filter((j) => j.firstSeen === latest && j.firstSeen === data.status.checkedOn);
  const soon = open.filter((j) => dated(j.deadline) && j.deadline <= week);
  const rest = open.filter((j) => !fresh.includes(j) && !soon.includes(j));
  const done = valid.filter((j) => applied.includes(j.id));
  const list = (jobs: Job[]) => <ul>{jobs.map((j) => <JobRow key={j.id} job={j} applied={applied.includes(j.id)} onToggle={() => toggle(j.id)} />)}</ul>;
  const section = (title: string, jobs: Job[]) => (
    <div className="mt-4">
      <h3 className="mb-1.5 text-sm font-semibold">{title} ({jobs.length})</h3>
      {jobs.length ? list(jobs) : <p className="text-sm text-muted">İlan yok.</p>}
    </div>
  );
  const folded = (title: string, jobs: Job[]) => jobs.length > 0 && (
    <details className="mt-4"><summary className="cursor-pointer text-sm font-semibold">{title} ({jobs.length})</summary><div className="mt-1.5">{list(jobs)}</div></details>
  );
  return <>{section("Yeni", fresh)}{section("Son tarihi 7 gün içinde olanlar", soon)}{folded("Diğer açık ilanlar", rest)}{folded("Başvurduklarım", done)}</>;
}
