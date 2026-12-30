"use client";
import { useEffect, useState } from "react";
import { torontoToday } from "@/lib/format";

export function StaleNotice({ date }: { date: string }) {
  const [stale, setStale] = useState(false);
  useEffect(() => setStale(torontoToday() > date), [date]);
  return stale ? <p className="text-sm font-medium text-note">Bugünün özeti henüz yazılmadı. Son baskıyı okuyorsun.</p> : null;
}
