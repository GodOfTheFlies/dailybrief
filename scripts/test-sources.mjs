// Kaynak erişim testi. LLM yok, engel aşma yok: dürüst bir User-Agent ile tek istek atar.
const UA = "dailybrief-reader/1.0 (personal RSS reader)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const feeds = {
  "FT home": "https://www.ft.com/rss/home",
  "FT companies": "https://www.ft.com/companies?format=rss",
  "FT markets": "https://www.ft.com/markets?format=rss",
  "FT world economy": "https://www.ft.com/global-economy?format=rss",
  "FT M&A": "https://www.ft.com/mergers-acquisitions?format=rss",
  "FT private equity": "https://www.ft.com/private-equity?format=rss",
  "FT Canada": "https://www.ft.com/canada?format=rss",
  "FT Turkey": "https://www.ft.com/turkey?format=rss",
  "FT airlines": "https://www.ft.com/airlines?format=rss",
  "Globe business": "https://www.theglobeandmail.com/arc/outboundfeeds/rss/category/business/",
  "Globe economy": "https://www.theglobeandmail.com/arc/outboundfeeds/rss/category/business/economy/",
  "Globe investing": "https://www.theglobeandmail.com/arc/outboundfeeds/rss/category/investing/",
  "Yahoo ticker": "https://feeds.finance.yahoo.com/rss/2.0/headline?s=PET.TO,BBD-B.TO,AC.TO&region=US&lang=en-US",
  "Yahoo rssindex": "https://finance.yahoo.com/news/rssindex",
  "Yahoo topstories": "https://finance.yahoo.com/rss/topstories",
  "Yahoo news/rss": "https://finance.yahoo.com/news/rss",
  "ALT Bank of Canada press": "https://www.bankofcanada.ca/content_type/press-releases/feed/",
  "ALT StatCan Daily": "https://www150.statcan.gc.ca/n1/dai-quo/ssi/homepage/rel-com/all_subjects-eng.xml",
  "ALT CBC business": "https://www.cbc.ca/webfeed/rss/rss-business",
  "ALT Financial Post": "https://financialpost.com/feed/",
  "ALT BNN": "https://www.bnnbloomberg.ca/arc/outboundfeeds/rss/category/business/",
  "ALT Fed": "https://www.federalreserve.gov/feeds/press_all.xml",
  "ALT CNBC top": "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114",
  "ALT CNBC economy": "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258",
  "ALT Bloomberg markets": "https://feeds.bloomberg.com/markets/news.rss",
  "ALT FlightGlobal": "https://www.flightglobal.com/rss",
  "ALT AeroTime": "https://www.aerotime.aero/feed",
  "ALT OilPrice": "https://oilprice.com/rss/main",
  "ALT Retail Dive": "https://www.retaildive.com/feeds/news/",
  "ALT TCMB": "https://www.tcmb.gov.tr/wps/wcm/connect/tr/tcmb+tr/bottom+menu/diger/rss",
  "ALT Bloomberg HT": "https://www.bloomberght.com/rss",
  "ALT AA ekonomi": "https://www.aa.com.tr/tr/rss/default?cat=ekonomi",
  "ALT Hurriyet Daily News": "https://www.hurriyetdailynews.com/rss/economy",
  "ALT Google News": "https://news.google.com/rss/search?q=%22Pet+Valu%22+when:7d&hl=en-CA&gl=CA&ceid=CA:en",
};
const get = (u, o = {}) => fetch(u, { ...o, headers: { "user-agent": UA, ...o.headers }, signal: AbortSignal.timeout(20000) });
const hosts = Map.groupBy(Object.entries(feeds), ([, u]) => new URL(u).host);
await Promise.all([...hosts.values()].map(async (list) => {
for (const [name, url] of list) {
  try {
    const r = await get(url);
    const t = await r.text();
    const items = (t.match(/<(item|entry)[\s>]/g) || []).length;
    const dates = [...t.matchAll(/<(?:pubDate|updated|published|dc:date)>([^<]+)/g)].map((m) => Date.parse(m[1])).filter(Boolean);
    const day = dates.filter((d) => Date.now() - d < 864e5).length;
    const newest = dates.length ? new Date(Math.max(...dates)).toISOString().slice(0, 16) : "-";
    const it = t.split(/<(?:item|entry)[\s>]/)[1] || "";
    const title = (it.match(/<title[^>]*>([\s\S]*?)<\/title>/) || [])[1]?.trim().slice(0, 70);
    console.log(`${r.ok && items ? "OK  " : "FAIL"} ${name} | http ${r.status} | ${items} öğe | 24s:${day} | en yeni ${newest} | ${title ?? t.slice(0, 80).replace(/\s+/g, " ")}${r.redirected ? " | -> " + r.url : ""}`);
  } catch (e) { console.log(`FAIL ${name} | ${e.cause?.code ?? e.message}`); }
  await sleep(700);
}
}));
console.log("\n--- McGill Workday ---");
const base = "https://mcgill.wd3.myworkdayjobs.com";
try {
  const rb = await get(base + "/robots.txt"); console.log("robots.txt", rb.status, "\n" + (await rb.text()).slice(0, 700));
  if ([403, 429].includes(rb.status)) throw new Error("engellendi, durduruldu: http " + rb.status);
  await sleep(3000);
  const r = await get(base + "/wday/cxs/mcgill/McGill_Careers/jobs", { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: 0, searchText: "student" }) });
  const t = await r.text(); console.log("POST http", r.status, r.headers.get("content-type"));
  const j = JSON.parse(t);
  console.log("total", j.total, "gelen", j.jobPostings?.length);
  console.log("facets", JSON.stringify(j.facets).slice(0, 6000));
  console.log("ilanlar", JSON.stringify(j.jobPostings?.slice(0, 6), null, 1));
  await sleep(3000);
  const d = await get(base + "/wday/cxs/mcgill/McGill_Careers" + j.jobPostings[0].externalPath, { headers: { accept: "application/json" } });
  console.log("DETAY http", d.status, (await d.text()).slice(0, 7000));
} catch (e) { console.log("FAIL workday", e.cause?.code ?? e.message); }
