import type { Metadata } from "next";
import Link from "next/link";
import { getBriefs, getHeadlines } from "@/lib/data";
import { longDate } from "@/lib/format";

export const metadata: Metadata = { title: "Arşiv" };

export default function Archive() {
  const briefs = getBriefs();
  return (
    <main className="max-w-3xl pt-6 pb-16">
      <h1 className="font-serif text-3xl font-semibold">Arşiv</h1>
      {!briefs.length && <p className="mt-4 text-muted">Henüz özet yok.</p>}
      <ul className="mt-4">
        {briefs.map((b) => (
          <li key={b.date} className="border-t border-rule py-3">
            <Link href={`/arsiv/${b.date}/`} className="font-semibold text-accent underline-offset-2 hover:underline">{longDate(b.date)}</Link>
            <p className="font-serif text-lg leading-snug">{b.items[0].title}</p>
            <p className="text-xs text-muted">{b.items.length} özet, {getHeadlines(b).length} başlık</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
