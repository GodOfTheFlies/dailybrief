"use client";
import { useState } from "react";
import type { Brief } from "@/lib/schema";
import { StoryCard, type Previous } from "./StoryCard";

type Props = { brief: Brief; categories: { id: string; label: string }[]; previous: Record<string, Previous> };

export function BriefView({ brief, categories, previous }: Props) {
  const [active, setActive] = useState("all");
  const count = (id: string) => brief.items.filter((i) => i.category === id).length;
  const options = [{ id: "all", label: "Tümü", n: brief.items.length }, ...categories.map((c) => ({ ...c, n: count(c.id) })).filter((c) => c.n)];
  const items = active === "all" ? brief.items : brief.items.filter((i) => i.category === active);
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
    </>
  );
}
