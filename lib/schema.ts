// Script'ler, doğrulama ve arayüz aynı şemayı kullanır.
import { z } from "zod";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD olmalı")
  .refine((d) => { const t = new Date(d + "T00:00:00Z"); return !isNaN(+t) && t.toISOString().slice(0, 10) === d; }, "geçersiz tarih");
const iso = z.iso.datetime({ offset: true });
const url = z.url({ protocol: /^https?$/ });
const text = z.string().trim().min(1);
const storyId = z.string().regex(/^\d{8}-[0-9a-f]{8}$/);

export const categoryIds = ["canada", "him", "aviation", "macro", "deals", "turkiye", "general"] as const;
const category = z.enum(categoryIds);

export const inboxSchema = z.strictObject({
  date: day,
  generatedAt: iso,
  sources: z.array(z.strictObject({ name: text, url, ok: z.boolean(), recent: z.number().int(), error: z.string().optional() })),
  candidates: z.array(z.strictObject({
    id: storyId, title: text, source: text, url, publishedAt: iso, summary: z.string(),
    category, paywall: z.boolean(), score: z.number(),
    possibleFollowUps: z.array(z.strictObject({ id: storyId, title: text })).max(3),
  })).max(20),
});

export const briefSchema = z.strictObject({
  date: day,
  generatedAt: iso,
  items: z.array(z.strictObject({
    id: storyId, title: text.max(200), source: text, url, publishedAt: iso, category, paywall: z.boolean(),
    summary: text.max(700), meaning: text.max(600),
    followUpOf: storyId.optional(),
    /** Kaynak yalnız günü veriyorsa true: arayüz saati göstermez. */
    dateOnly: z.literal(true).optional(),
  })).min(1).max(20),
});

/** Özetlenmeyen haberler: LLM'siz, kaynağın kendi başlığı ve spotu. */
export const headlinesSchema = z.strictObject({
  date: day,
  items: z.array(z.strictObject({ title: text, source: text, url, category, paywall: z.boolean(), summary: z.string().max(300) })).max(60),
});

/** Her widget verisinin ortak zarfı: WidgetShell bunu okur. */
export const widgetEnvelope = z.object({
  updatedAt: iso.nullable(),
  status: z.strictObject({ state: z.enum(["ok", "blocked", "error"]), checkedOn: day, message: z.string() }),
});

const orUnknown = z.union([day, z.literal("belirtilmemiş")]);
export const jobSchema = z.strictObject({
  id: text, title: text, department: text, hoursPerWeek: text, pay: text,
  postedOn: orUnknown, deadline: orUnknown, language: text,
  frenchRequired: z.boolean(), priority: z.enum(["Yüksek", "Orta", "Düşük"]), reason: text,
  needsCheck: z.array(text), url, firstSeen: day,
});
export const jobsSchema = widgetEnvelope.extend({ jobs: z.array(jobSchema) }).strict();
export const seenJobsSchema = z.record(z.string(), z.strictObject({ firstSeen: day, excluded: z.string().optional() }));

export type Inbox = z.infer<typeof inboxSchema>;
export type Brief = z.infer<typeof briefSchema>;
export type Story = Brief["items"][number];
export type Headline = z.infer<typeof headlinesSchema>["items"][number];
export type Job = z.infer<typeof jobSchema>;
export type JobsFile = z.infer<typeof jobsSchema>;
export type SeenJobs = z.infer<typeof seenJobsSchema>;
export type Envelope = z.infer<typeof widgetEnvelope>;
