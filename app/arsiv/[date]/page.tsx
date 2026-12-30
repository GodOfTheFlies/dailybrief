import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BriefPage } from "@/components/BriefPage";
import { getBriefs } from "@/lib/data";
import { longDate } from "@/lib/format";

type Props = { params: Promise<{ date: string }> };
export const dynamicParams = false;
// Statik export en az bir yol ister; özet yokken yer tutucu 404 üretir.
export const generateStaticParams = () => { const b = getBriefs(); return b.length ? b.map(({ date }) => ({ date })) : [{ date: "yok" }]; };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { date } = await params;
  return { title: /^\d/.test(date) ? longDate(date) : "Arşiv" };
}

export default async function Day({ params }: Props) {
  const { date } = await params;
  const briefs = getBriefs(), i = briefs.findIndex((b) => b.date === date);
  if (i < 0) notFound();
  const older = briefs[i + 1], newer = briefs[i - 1];
  return (
    <main className="pb-12">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-ink py-2 text-sm">
        <h1 className="font-semibold">{longDate(date)}</h1>
        <nav className="flex gap-4 text-accent" aria-label="Günler">
          {older && <Link href={`/arsiv/${older.date}/`} className="hover:underline">Önceki gün</Link>}
          {newer && <Link href={`/arsiv/${newer.date}/`} className="hover:underline">Sonraki gün</Link>}
        </nav>
      </div>
      <BriefPage brief={briefs[i]} />
    </main>
  );
}
