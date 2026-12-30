import test from "node:test";
import assert from "node:assert/strict";
import { canonicalUrl, matches, parseFeed, score, selectCandidates, storyId, type RawItem } from "../scripts/lib/news.ts";
import { fold, readJson } from "../scripts/lib/util.ts";

const interests = readJson<any>("config/interests.json");
const now = new Date("2026-03-10T12:00:00Z");
const item = (title: string, o: Partial<RawItem> = {}): RawItem => ({ title, url: `https://x.test/${encodeURIComponent(title)}`, summary: "", publishedAt: new Date("2026-03-10T08:00:00Z"), source: "S" + title, paywall: false, weight: 1, ...o });

test("RSS: CDATA, çift kodlanmış entity ve HTML temizlenir", () => {
  const [i] = parseFeed(`<rss><channel><item><title><![CDATA[A &#8216;b&#8217;]]></title><link>https://x.test/a?a=1&amp;b=2</link><description>&lt;p&gt;Merhaba&lt;/p&gt;</description><pubDate>Tue, 10 Mar 2026 08:00:00 GMT</pubDate></item></channel></rss>`);
  assert.equal(i.title, "A ‘b’"); assert.equal(i.url, "https://x.test/a?a=1&b=2"); assert.equal(i.summary, "Merhaba");
  assert.throws(() => parseFeed("<html><body>engel</body></html>"));
});
test("URL sadeleştirme ve id kararlı", () => {
  assert.equal(canonicalUrl("https://www.x.test/a/?utm_source=q&id=3#z"), "https://x.test/a/?id=3");
  assert.equal(storyId("https://www.x.test/a?utm_source=1", "2026-03-10"), storyId("https://x.test/a", "2026-03-10"));
});
test("anahtar kelime sınırları", () => {
  assert.ok(matches(fold("Fed holds"), "Fed")); assert.ok(!matches(fold("Federated wins"), "Fed"));
  assert.ok(matches(fold("BİST 100 yükseldi"), "BIST*")); assert.ok(matches(fold("Şimşek konuştu"), "Şimşek"));
  assert.ok(matches(fold("Lululemon’s outlook"), "Lululemon"));
});
test("öncelik sırası puana yansır, eşleşmeyen haber genel olur", () => {
  assert.equal(score(item("Bombardier wins order"), interests, now).category, "aviation");
  assert.equal(score(item("Village fair opens"), interests, now).category, "general");
  assert.ok(score(item("Bank of Canada decision"), interests, now).score > score(item("TCMB kararı"), interests, now).score);
});
test("24 saat, tekrar, geçmiş özet ve olası devam", () => {
  const old = item("Bombardier signs large order with NetJets for jets");
  const brief: any = { date: "2026-03-08", items: [{ id: "20260308-aaaaaaaa", title: old.title, url: old.url }] };
  const out = selectCandidates([
    old, item("Bombardier order from NetJets faces delay"),
    item("Boeing delivers 50 jets in February"), item("Boeing delivers 50 jets during February", { url: "https://y.test/1" }),
    item("Airbus old news", { publishedAt: new Date("2026-03-08T08:00:00Z") }), item("Airbus undated", { publishedAt: null }),
  ], interests, [brief], now, "2026-03-10");
  assert.equal(out.length, 2);
  assert.deepEqual(out.find((c) => c.title.includes("delay"))!.possibleFollowUps, [{ id: "20260308-aaaaaaaa", title: old.title }]);
});
test("en fazla 20 aday ve kaynak sınırı", () => {
  const w = "alfa bravo delta echo golf hotel kilo lima mike nova oscar papa romeo sierra tango".split(" ");
  const many = w.map((x, i) => item(`Boeing ${x} ${x}s ${i}q`, { source: "tek" }));
  assert.equal(selectCandidates(many, { ...interests, maxCandidates: 5 }, [], now, "2026-03-10").length, 5);
});
