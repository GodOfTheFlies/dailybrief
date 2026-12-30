import type { Envelope } from "@/lib/schema";
import { stamp } from "@/lib/format";
import { NotCheckedToday } from "./NotCheckedToday";

/** Bütün widget'ların ortak çerçevesi: başlık, güncelleme zamanı, boş/hata durumu. */
export function WidgetShell({ title, data, empty, emptyText, children }: {
  title: string; data: Envelope | null; empty: boolean; emptyText: string; children: React.ReactNode;
}) {
  const failed = !data || data.status.state !== "ok";
  return (
    <section className="border-t-2 border-ink pt-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="font-serif text-xl font-semibold">{title}</h2>
        <p className="text-xs text-muted">{data?.updatedAt ? `Güncelleme: ${stamp(data.updatedAt)}` : "Henüz güncellenmedi"}</p>
      </div>
      {failed && (
        <p role="status" className="mt-2 border-l-2 border-alert pl-2.5 text-sm">
          <strong className="font-semibold text-alert">Bugün kontrol edilemedi.</strong>{" "}
          {data?.status.state === "blocked" ? "Kaynak site isteği reddetti." : "Kaynağa ulaşılamadı."}
          {!empty && " Aşağıdakiler son başarılı taramadan."}
        </p>
      )}
      {!failed && data && <NotCheckedToday checkedOn={data.status.checkedOn} />}
      {empty ? !failed && <p className="mt-2 text-sm text-muted">{emptyText}</p> : children}
    </section>
  );
}
