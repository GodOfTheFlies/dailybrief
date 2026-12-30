// Yeni widget: data/<ad>.json (updatedAt + status zarfıyla) ve bir bileşen yaz, buraya bir kayıt ekle.
import type { ReactNode } from "react";
import { jobsSchema, type Envelope } from "@/lib/schema";
import { readData } from "@/lib/data";
import { WidgetShell } from "@/components/WidgetShell";
import { JobsWidget } from "./JobsWidget";

type Widget = { id: string; title: string; file: string; emptyText: string; render: (raw: unknown) => { data: Envelope; empty: boolean; body: ReactNode } };

const widgets: Widget[] = [
  {
    id: "jobs", title: "McGill öğrenci ilanları", file: "jobs.json", emptyText: "Şu anda uygun ilan yok.",
    render: (raw) => { const data = jobsSchema.parse(raw); return { data, empty: !data.jobs.length, body: <JobsWidget data={data} /> }; },
  },
];

export function Widgets() {
  return widgets.map((w) => {
    const raw = readData(w.file);
    const r = raw ? w.render(raw) : null;
    return <WidgetShell key={w.id} title={w.title} data={r?.data ?? null} empty={r?.empty ?? true} emptyText={w.emptyText}>{r?.body}</WidgetShell>;
  });
}
