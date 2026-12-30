import Link from "next/link";
import type { Story } from "@/lib/schema";
import { shortDate, stamp } from "@/lib/format";

export type Previous = { id: string; title: string; date: string };

export function StoryCard({ story, label, previous, lead }: { story: Story; label: string; previous?: Previous; lead?: boolean }) {
  return (
    <article id={story.id} className={`scroll-mt-6 break-inside-avoid border-t border-rule pt-3 pb-5 ${lead ? "sm:col-span-2" : ""}`}>
      <div className="mb-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
        <span className="font-semibold text-accent">{label}</span>
        {story.followUpOf && <span className="bg-accent px-1.5 py-px font-semibold text-paper">Devam</span>}
        {story.paywall && <span className="border border-note px-1.5 font-medium text-note">Paywall</span>}
      </div>
      <h2 className={`font-serif font-semibold text-balance ${lead ? "text-[1.75rem] leading-[1.12] sm:text-4xl" : "text-[1.3rem] leading-snug"}`}>
        <a href={story.url} target="_blank" rel="noopener noreferrer" className="hover:text-accent hover:underline hover:decoration-1 hover:underline-offset-4">{story.title}</a>
      </h2>
      <p className="mt-1.5 text-xs text-muted">{story.source}, <time dateTime={story.publishedAt}>{story.dateOnly ? shortDate(story.publishedAt.slice(0, 10)) : stamp(story.publishedAt)}</time></p>
      <p className={`mt-2 ${lead ? "font-serif text-lg leading-relaxed" : ""}`}>{story.summary}</p>
      <div className="mt-3 bg-raised px-3 py-2.5">
        <h3 className="text-xs font-semibold text-muted">Ne anlama geliyor</h3>
        <p className="mt-0.5 text-sm">{story.meaning}</p>
      </div>
      <div className="mt-2.5 space-y-1 text-sm">
        {previous && (
          <p className="text-muted">Önceki haber: <Link href={`/arsiv/${previous.date}/#${previous.id}`} className="text-accent underline underline-offset-2">{previous.title}</Link></p>
        )}
        <a href={story.url} target="_blank" rel="noopener noreferrer" className="font-medium text-accent underline underline-offset-2">{story.source} haberini aç</a>
      </div>
    </article>
  );
}
