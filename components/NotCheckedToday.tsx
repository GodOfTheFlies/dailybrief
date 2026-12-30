"use client";
import { useEffect, useState } from "react";
import { shortDate, torontoToday } from "@/lib/format";

/** Tarayan makine kapalıysa veri eskir; bunu sessizce geçme. */
export function NotCheckedToday({ checkedOn }: { checkedOn: string }) {
  const [old, setOld] = useState(false);
  useEffect(() => setOld(torontoToday() > checkedOn), [checkedOn]);
  return old ? <p role="status" className="mt-2 border-l-2 border-note pl-2.5 text-sm">Bugün henüz kontrol edilmedi. Son tarama: {shortDate(checkedOn)}.</p> : null;
}
