"use client";
import { useState } from "react";
import type { Brief, Headline } from "@/lib/schema";
import { StoryCard, type Previous } from "./StoryCard";

type Props = { brief: Brief; categories: { id: string; label: string }[]; previous: Record<string, Previous>; headlines: Headline[] };

export function BriefView({ brief, categories, previous, headlines }: Props) {
  const [active, setActive] = useState("all");
  const count = (id: string) => [...brief.items, ...headlines].filter((i) => i.category === id).length;
  const options = [{ id: "all", label: "Tümü", n: brief.items.length + headlines.length }, ...categories.map((c) => ({ ...c, n: count(c.id) })).filter((c) => c.n)];
  const items = active === "all" ? brief.items : brief.items.filter((i) => i.category === active);
  const more = active === "all" ? headlines : headlines.filter((h) => h.category === active);
  const label = (id: string) => categories.find((c) => c.id === id)?.label ?? id;
  return (
    <>
      <div role="group" aria-label="Kategori filtresi" className="flex flex-wrap gap-x-4 gap-y-1 py-3 text-sm">
        {options.map((o) => (
          <button key={o.id} type="button" aria-pressed={active === o.id} onClick={() => setActive(o.id)}
            className={`border-b-2 py-1 ${active === o.id ? "border-accent font-semibold text-accent" : "border-transparent text-muted hover:text-ink"}`}>
            {o.label} <span className="tabular-nums">{o.n}</span>
          </button>
        ))}
      </div>
      <div className="grid gap-x-7 sm:grid-cols-2">
        {items.map((s, i) => (
          <StoryCard key={s.id} story={s} label={label(s.category)} previous={s.followUpOf ? previous[s.followUpOf] : undefined} lead={i === 0} />
        ))}
      </div>
      {more.length > 0 && (
        <section className="mt-4 border-t-2 border-ink pt-3 pb-8">
          <h2 className="font-serif text-2xl font-semibold">Diğer başlıklar</h2>
          <p className="text-sm text-muted">{more.length} haber, özetlenmeden ve kaynağın kendi dilinde.</p>
          <ul className="mt-3 gap-x-7 sm:columns-2">
            {more.map((h) => (
              <li key={h.url} className="break-inside-avoid border-t border-rule py-2.5">
                <a href={h.url} target="_blank" rel="noopener noreferrer" className="leading-snug font-semibold hover:text-accent hover:underline">{h.title}</a>
                {h.summary && <p className="mt-0.5 text-sm text-muted">{h.summary}</p>}
                <p className="mt-1 text-xs text-muted"><span className="font-semibold text-accent">{label(h.category)}</span>, {h.source}{h.paywall && ", Paywall"}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
