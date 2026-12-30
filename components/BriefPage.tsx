import type { Brief } from "@/lib/schema";
import { getBriefs, getCategories, getHeadlines } from "@/lib/data";
import { BriefView } from "./BriefView";
import type { Previous } from "./StoryCard";

export function BriefPage({ brief }: { brief: Brief }) {
  const wanted = new Set(brief.items.map((i) => i.followUpOf).filter(Boolean));
  const previous: Record<string, Previous> = {};
  for (const b of getBriefs()) for (const i of b.items) if (wanted.has(i.id)) previous[i.id] = { id: i.id, title: i.title, date: b.date };
  return <BriefView key={brief.date} brief={brief} categories={getCategories()} previous={previous} headlines={getHeadlines(brief)} />;
}
