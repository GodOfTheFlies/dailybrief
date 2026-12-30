import { BriefPage } from "@/components/BriefPage";
import { StaleNotice } from "@/components/StaleNotice";
import { getBriefs, getInbox } from "@/lib/data";
import { longDate, stamp } from "@/lib/format";
import { Widgets } from "@/widgets/registry";

export default function Home() {
  const brief = getBriefs()[0], inbox = getInbox();
  const down = [...new Set(inbox?.sources.filter((s) => !s.ok).map((s) => s.name))];
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-ink py-2">
        <h1 className="text-sm font-semibold">{brief ? longDate(brief.date) : "Henüz özet yok"}</h1>
        {brief && <StaleNotice date={brief.date} />}
      </div>
      <div className="grid gap-x-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <main>{brief ? <BriefPage brief={brief} /> : <p className="py-10 text-muted">İlk özet yazıldığında burada görünecek.</p>}</main>
        <aside className="space-y-8 pt-4 pb-6 lg:border-l lg:border-rule lg:pl-8"><Widgets /></aside>
      </div>
      <footer className="border-t border-ink py-5 text-xs text-muted">
        {inbox && <p>Kaynaklar {stamp(inbox.generatedAt)} saatinde tarandı. {down.length ? `Ulaşılamayan: ${down.join(", ")}.` : "Hepsine ulaşıldı."}</p>}
        <p className="mt-1">Özetler RSS spotlarından yapay zekâ ile yazılır. Yatırım tavsiyesi değildir. Saatler Toronto saatidir.</p>
      </footer>
    </>
  );
}
