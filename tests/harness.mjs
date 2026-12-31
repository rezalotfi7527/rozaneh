/* DOM-stub harness: runs the refactored Rozaneh modules in Node (no browser)
   against REAL live price data and asserts the behaviors that matter.
   Usage: node tests/harness.mjs  (exit 0 = all pass) */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createDocument, createLocalStorage, setupStaticStubs, StubEl, sleep } from "./stub-dom.mjs";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

let pass = 0, fail = 0;
function ok(cond, name, extra = ""){
  if (cond) { pass++; console.log("PASS", name); }
  else { fail++; console.log("FAIL", name, extra); }
}
function show(v){
  try { return JSON.stringify(v); } catch { return String(v); }
}
function eq(a, b, name){ ok(a === b, name, `expected ${show(b)}, got ${show(a)}`); }

/* ---------- globals the app expects ---------- */
const doc = createDocument();
globalThis.document = doc;
globalThis.localStorage = createLocalStorage();
setupStaticStubs(doc);

/* ---------- imports (after globals) ---------- */
const { toJalaali, toGreg, monthLen } = await import("../src/lib/jalaali.js");
const { toHijri } = await import("../src/lib/hijri.js");
const { fa, fmt, fmtC, faToLat, chAmtText } = await import("../src/lib/format.js");
const { QUOTES } = await import("../src/data/quotes.js");
const { MONTHS } = await import("../src/data/calendar.js");
const { ASSETS, assetById } = await import("../src/data/assets.js");
const { state } = await import("../src/state.js");
const { renderCal } = await import("../src/components/Calendar.js");
const { renderToday } = await import("../src/components/QuoteCard.js");
const { fillGo, syncGo } = await import("../src/components/GoToDate.js");
const { markTheme, initThemes } = await import("../src/components/Themes.js");
const { renderPrices } = await import("../src/components/PriceGrid.js");
const { renderAdd } = await import("../src/components/AddPanel.js");
const { setTab, openSettings } = await import("../src/components/Tabs.js");
const { initConverter, renderConv } = await import("../src/components/Converter.js");
const { fetchHist } = await import("../src/lib/history.js");
const { applyLive, refreshPrices } = await import("../src/lib/prices.js");
const { openChart, showSel, closeChart, initChartModal } = await import("../src/components/ChartModal.js");

/* ---------- 1. Jalali conversion ---------- */
{
  const j = toJalaali(2026, 12, 23);
  eq(j.jy, 1405, "toJalaali 2026-12-23 year");
  eq(j.jm, 10, "toJalaali 2026-12-23 month (Dey)");
  eq(j.jd, 2, "toJalaali 2026-12-23 day");
  const g = toGreg(1405, 10, 2);
  eq(`${g.gy}-${g.gm}-${g.gd}`, "2026-12-23", "toGreg round-trip");
  eq(monthLen(1405, 1), 31, "Farvardin has 31 days");
  eq(monthLen(1405, 7), 30, "Mehr has 30 days");
  eq(monthLen(1405, 11), 30, "Bahman has 30 days");
}

/* ---------- 2. Hijri conversion (Kuwaiti algorithm) ---------- */
{
  const h = toHijri(2026, 12, 23);
  eq(`${h.hy}-${h.hm}-${h.hd}`, "1448-7-13", "toHijri 2026-12-23 = 13 Rajab 1448");
  const h2 = toHijri(2026, 2, 19);
  // the tabular algorithm is documented to be off by at most 1 day from the
  // official announcement (the app says so under Hijri events); 1 Ramadan
  // 1447 was announced for 2026-02-19, the algorithm gives 2 Ramadan here.
  ok(h2.hy === 1447 && h2.hm === 9 && (h2.hd === 1 || h2.hd === 2), "toHijri 2026-02-19 = 1-2 Ramadan 1447 (within the 1-day tolerance)", `${h2.hy}-${h2.hm}-${h2.hd}`);
  const h3 = toHijri(2026, 3, 20);
  eq(`${h3.hy}-${h3.hm}-${h3.hd}`, "1447-10-1", "toHijri 2026-03-20 = 1 Shawwal 1447 (Eid al-Fitr)");
}

/* ---------- 3. Quotes: 65 poems + 65 sayings, strictly alternating ----------
   Rebuilt 2026-12-24 at the user's request: Hafez no longer dominates, no
   proverbs, every saying carries a real person's name and is not short, and
   poem/saying alternate every other day (even index = poem, odd = saying). */
{
  eq(QUOTES.length, 130, "quote list has 130 entries");
  const counts = {};
  QUOTES.forEach(([, a]) => { counts[a] = (counts[a] || 0) + 1; });
  eq(counts["حافظ"], 20, "20 Hafez (was 45)");
  eq(counts["سعدی"], 22, "22 Saadi (18 verse + 4 Golestan prose)");
  eq(counts["مولوی"], 13, "13 Molavi");
  eq(counts["فردوسی"], 8, "8 Ferdowsi");
  eq(counts["خیام"], 5, "5 Khayyam");
  eq(counts["بیدل دهلوی"], 1, "1 Bidel");
  const poets = new Set(["حافظ", "سعدی", "مولوی", "فردوسی", "خیام", "بیدل دهلوی"]);
  const golestan = ["منت خدای", "هر نفسی که فرو", "دو کس رنج", "هر که با بدان"];
  const isPoem = ([t, a]) => poets.has(a) && !golestan.some((g) => t.includes(g));
  const badAlt = QUOTES.filter((q, i) => (i % 2 === 0) !== isPoem(q));
  eq(badAlt.length, 0, "strict poem/saying alternation by index parity");
  const nPoems = QUOTES.filter((q, i) => i % 2 === 0).length;
  eq(nPoems, 65, "65 poems");
  eq(130 - nPoems, 65, "65 sayings");
  ok(!QUOTES.some(([t, a]) => t.includes("ضرب") || a === "سخن بزرگان" || a === "ضرب‌المثل" || a === "ضرب‌المثل چینی"), "no proverbs, no generic attributions");
  ok(QUOTES.filter((q, i) => i % 2 === 1).every(([, a]) => !!a), "every saying carries a person's name");
  ok(QUOTES.filter((q, i) => i % 2 === 1).every(([t]) => t.length >= 25), "no short sayings");
  eq(QUOTES[98][1], "سعدی", "Dec 24 (idx 98) is Saadi, not Hafez");
  ok(QUOTES[98][0].startsWith("بنی‌آدم اعضای یک پیکرند"), "Dec 24 poem is بنی‌آدم");
  eq(QUOTES[99][1], "پائولو کوئیلو", "Dec 25 (idx 99) is a Coelho saying");
  const hIdx = QUOTES.map((q, i) => (q[1] === "حافظ" ? i : -1)).filter((i) => i >= 0);
  let minGap = 99;
  for (let k = 1; k < hIdx.length; k++) minGap = Math.min(minGap, hIdx[k] - hIdx[k - 1]);
  ok(minGap >= 6, "Hafez poems are at least 6 days apart", "min gap " + minGap);
  ok(!QUOTES.some(([t]) => t.includes("بهترین زمان برای کاشتن درخت")), "the tree-planting proverb is gone");
}

/* ---------- 4. faToLat ---------- */
{
  eq(faToLat("۲۸ آذر ۱۴۰۵ · ساعت 18:58 تهران"), "28 Azar 1405 · 18:58 Tehran", "faToLat Azar");
  eq(faToLat("۱ فروردین ۱۴۰۵ · ساعت 09:00 تهران"), "1 Farvardin 1405 · 09:00 Tehran", "faToLat Farvardin");
  eq(faToLat("۲۹ اسفند ۱۴۰۴ · ساعت 23:59 تهران"), "29 Esfand 1404 · 23:59 Tehran", "faToLat Esfand");
}

/* ---------- 5. Calendar render ---------- */
initThemes();
fillGo();
renderToday();
renderCal();
{
  const grid = doc.getElementById("grid").innerHTML;
  // "today" as a class, not the literal "cell today" (on Fridays the class
  // is "cell fri today sel", so the substring check went stale on Fri 25 Dec)
  ok(/class="[^"]*\btoday\b/.test(grid), "today cell highlighted (cell also carries .sel)");
  ok(grid.includes(`<span class="jd">${fa(state.todayJ.jd)}</span>`), "today cell shows today's Jalali day");
  eq(doc.getElementById("heroMonth").textContent, MONTHS[state.view.jm - 1] + " " + fa(state.view.jy), "hero month caption");
  // detail shows TODAY's Hijri date (computed from the real current date,
  // not hard-coded: the old "13 Rajab" assertion went stale on Dec 24)
  const { HMONTH } = await import("../src/lib/hijri.js");
  const todayH = toHijri(state.now.getFullYear(), state.now.getMonth() + 1, state.now.getDate());
  const todayHijriStr = fa(todayH.hd) + " " + HMONTH[todayH.hm - 1] + " " + fa(todayH.hy) + " قمری";
  ok(doc.getElementById("detail").innerHTML.includes(todayHijriStr), "detail shows today's Hijri date", todayHijriStr);
  ok(doc.getElementById("quoteText").textContent.length > 10, "daily quote rendered");
  // click a day cell -> selection changes and detail follows
  const cells = doc.getElementById("grid").querySelectorAll("[data-d]");
  const cell5 = cells.find((c) => c.getAttribute("data-d") === "5");
  ok(!!cell5, "day-5 cell exists");
  cell5.click();
  eq(state.sel.jd, 5, "clicking a cell selects that day");
  ok(doc.getElementById("detail").innerHTML.includes(fa(5) + " " + MONTHS[state.view.jm - 1]), "detail follows selection");
  // back to today
  state.sel = { jy: state.todayJ.jy, jm: state.todayJ.jm, jd: state.todayJ.jd };
  renderCal();
}

/* ---------- 6. Go-to-date clamp (31 -> 30 for Bahman) ---------- */
{
  doc.getElementById("goMonth").value = "11";
  doc.getElementById("goYear").value = "1405";
  doc.getElementById("goDay").value = "31";
  syncGo();
  eq(doc.getElementById("goDay").value, "30", "Bahman clamps day 31 -> 30");
  eq((doc.getElementById("goDay").innerHTML.match(/<option/g) || []).length, 30, "Bahman has 30 day options");
  doc.getElementById("goMonth").value = "1";
  doc.getElementById("goDay").value = "31";
  syncGo();
  eq(doc.getElementById("goDay").value, "31", "Farvardin keeps day 31");
}

/* ---------- 7. Live prices with REAL data (Dec 17 crypto-bug regression) ---------- */
{
  await refreshPrices();
  const usd = assetById("usd"), btc = assetById("btc"), eth = assetById("eth"), usdt = assetById("usdt");
  ok(usd.price > 200000 && usd.price < 400000, "USD price in sane range", `usd=${usd.price}`);
  ok(btc.price > 1e9 && btc.price < 1e11, "BTC is ~13 billion Toman, never ~297,000", `btc=${btc.price}`);
  ok(btc.price !== usdt.price, "BTC was not overwritten by the USDT price");
  ok(eth.price > 1e8 && eth.price < 1e10, "ETH in sane range", `eth=${eth.price}`);
  ok(usdt.price > 200000 && usdt.price < 400000, "USDT in sane range", `usdt=${usdt.price}`);
  ok(doc.getElementById("asof").textContent.startsWith("Prices in Toman · "), "asof line is the all-Oswald English line");
  ok(doc.getElementById("asof").textContent.includes("Tehran"), "asof line ends with Tehran (faToLat applied)");
  ok(doc.getElementById("pgrid").innerHTML.includes("Bitcoin"), "price grid shows Bitcoin");
  ok(doc.getElementById("pgrid").innerHTML.includes('data-chart="btc"'), "price grid cards are tappable for the chart");
  // direct regression test for the Dec 17 bug: a merged object with an
  // "undefined" key must never touch BTC/ETH (LIVE_MAP has no btc/eth keys)
  const btcBefore = btc.price;
  const okLive = applyLive({ undefined: 297000 }, "test", {}, "");
  eq(okLive, false, "applyLive with no known keys reports failure");
  eq(btc.price, btcBefore, "BTC untouched by a merged['undefined'] value");
  // remove button: clicking × on Euro removes it from the grid
  renderPrices();
  const rms = doc.getElementById("pgrid").querySelectorAll("[data-rm]");
  const rmEur = rms.find((r) => r.getAttribute("data-rm") === "eur");
  ok(!!rmEur, "Euro × button exists");
  rmEur.click();
  ok(!doc.getElementById("pgrid").innerHTML.includes("Euro"), "Euro removed after × click");
  ok(!state.shown.eur, "Euro removed from shown set");
  // add it back via the + Add panel
  renderAdd();
  const adds = doc.getElementById("addPanel").querySelectorAll("[data-add]");
  const addEur = adds.find((a) => a.getAttribute("data-add") === "eur");
  addEur.click();
  ok(state.shown.eur, "Euro re-added from + Add panel");
  ok(doc.getElementById("pgrid").innerHTML.includes("Euro"), "Euro back in grid");
}

/* ---------- 8. Converter ---------- */
{
  initConverter();
  const usd = assetById("usd");
  doc.getElementById("convFrom").value = "usd";
  doc.getElementById("convTo").value = "rial";
  doc.getElementById("convAmt").value = "1";
  renderConv();
  const out1 = doc.getElementById("convOut").innerHTML;
  ok(out1.includes(fmt(usd.price * 10)), "1 USD -> USD*10 Rial", out1);
  doc.getElementById("convFrom").value = "toman";
  doc.getElementById("convTo").value = "rial";
  doc.getElementById("convAmt").value = "10";
  renderConv();
  ok(doc.getElementById("convOut").innerHTML.includes("<b>100</b>"), "10 Toman -> 100 Rial");
  const btc = assetById("btc");
  doc.getElementById("convFrom").value = "btc";
  doc.getElementById("convTo").value = "usd";
  doc.getElementById("convAmt").value = "1";
  renderConv();
  ok(doc.getElementById("convOut").innerHTML.includes(fmtC(btc.price / usd.price)), "1 BTC -> USD at live rate");
}

/* ---------- 9. Chart (real history) + modal keyboard behavior ---------- */
{
  const pts = await fetchHist("USD_IRR_FREE", "usd");
  ok(pts.length > 1000, "USD history has 1000+ points", `pts=${pts.length}`);
  initChartModal();
  const card = new StubEl(doc, "");
  card.setAttribute("data-chart", "usd");
  doc._all.push(card);
  openChart("usd", card);
  await sleep(300);
  ok(doc.getElementById("chartSvg").innerHTML.includes("polyline"), "chart line rendered");
  ok(doc.getElementById("chartStats").innerHTML.includes("کمترین"), "chart stats rendered");
  showSel(0);
  ok(/آذر|دی|بهمن|اسفند|فروردین|اردیبهشت|خرداد|تیر|مرداد|شهریور|مهر|آبان/.test(doc.getElementById("chartSel").innerHTML), "tap-a-day shows a Jalali date");
  // Escape closes and returns focus to the card that opened the modal
  eq(doc.activeElement, doc.getElementById("chartClose"), "focus moves into the modal on open");
  doc.dispatchKey("Escape");
  ok(!doc.getElementById("chartModal").classList.contains("on"), "Escape closes the modal");
  eq(doc.activeElement, card, "focus returns to the card that opened the modal");
  // Tab trap: from the last focusable, Tab wraps to the first
  openChart("usd", card);
  await sleep(100);
  const pills = doc.getElementById("chartModal").querySelectorAll("button");
  doc.activeElement = pills[pills.length - 1];
  doc.dispatchKey("Tab");
  eq(doc.activeElement, doc.getElementById("chartClose"), "Tab from last focusable wraps to first");
  doc.activeElement = doc.getElementById("chartClose");
  doc.dispatchKey("Tab", { shiftKey: true });
  eq(doc.activeElement, pills[pills.length - 1], "Shift+Tab from first wraps to last");
  closeChart();
}

/* ---------- 10. Tabs + theme aria ---------- */
{
  setTab(true);
  eq(doc.getElementById("tabPrice").getAttribute("aria-selected"), "true", "prices tab aria-selected=true");
  eq(doc.getElementById("tabCal").getAttribute("aria-selected"), "false", "calendar tab aria-selected=false");
  ok(doc.getElementById("panelPrice").classList.contains("on"), "prices panel shown");
  setTab(false);
  eq(doc.getElementById("tabCal").getAttribute("aria-selected"), "true", "calendar tab aria-selected=true again");
  // settings panel: gear opens it, back returns to calendar
  openSettings();
  ok(doc.getElementById("panelSet").classList.contains("on"), "settings panel shown after gear");
  ok(!doc.getElementById("panelCal").classList.contains("on"), "calendar panel hidden in settings");
  ok(!doc.getElementById("panelPrice").classList.contains("on"), "prices panel hidden in settings");
  eq(doc.getElementById("tabCal").getAttribute("aria-selected"), "false", "no tab selected while in settings");
  setTab(false);
  ok(!doc.getElementById("panelSet").classList.contains("on"), "settings panel hidden after back to calendar");
  ok(doc.getElementById("panelCal").classList.contains("on"), "calendar panel shown again");
  markTheme();
  const autoBtn = doc.getElementById("themeRow").children.find((b) => b.getAttribute("data-theme") === "auto");
  eq(autoBtn.getAttribute("aria-pressed"), "true", "auto theme button aria-pressed=true");
}

/* ---------- 11. CSS / color checks ---------- */
{
  const css = fs.readFileSync(path.join(ROOT, "styles.css"), "utf-8");
  ok(css.includes(":focus-visible"), "styles.css has :focus-visible rules");
  ok(/\.rm\{[^}]*width:44px/.test(css), "× remove hit area is 44px");
  ok(css.includes("#b3261e"), "change-up red is the darker #b3261e");
  ok(!css.includes("#ff453a"), "no bright #ff453a left in CSS");
  const chartJs = fs.readFileSync(path.join(ROOT, "src/components/ChartModal.js"), "utf-8");
  ok(chartJs.includes("#b3261e") && chartJs.includes("#12805c"), "chart line uses the darker red/green");
  ok(!chartJs.includes("#ff453a") && !chartJs.includes("#30d158"), "no bright chart colors left in ChartModal.js");
  const lum = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  ok(contrast("#b3261e", "#ffffff") >= 4.5, "red #b3261e on white >= 4.5:1", contrast("#b3261e", "#ffffff").toFixed(2) + ":1");
  ok(contrast("#12805c", "#ffffff") >= 4.5, "green #12805c on white >= 4.5:1", contrast("#12805c", "#ffffff").toFixed(2) + ":1");
  ok(contrast("#d33a2c", "#ffffff") >= 4.5, "Friday/holiday red #d33a2c on white still >= 4.5:1", contrast("#d33a2c", "#ffffff").toFixed(2) + ":1");
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf-8");
  ok(html.includes('aria-controls="panelCal"') && html.includes('role="tabpanel"'), "tabs/panels carry aria wiring in the shell");
  ok(!html.includes("data:image"), "shell has no embedded images (they live in src/assets.js)");
}

/* ---------- 12. Occasions dataset (sourced from time.ir, 2026-12-25) ---------- */
{
  const { OCC_JALALI, OCC_HIJRI, OCC_GREG, OCC_DATED } = await import("../src/data/occasions.js");
  const detailFor = (jy, jm, jd) => { state.sel = { jy, jm, jd }; renderCal(); return doc.getElementById("detail").innerHTML; };
  // Christmas — the complaint that started this work — renders with the جهانی tag
  const xmas = detailFor(1405, 10, 4); // 25 Dec 2026
  ok(xmas.includes("جشن کریسمس"), "detail shows Christmas (جشن کریسمس) on 25 Dec 2026");
  ok(xmas.includes("جهانی"), "Christmas carries the جهانی tag");
  // Nowruz (holiday tag) and Valentine's Day
  const nowruz = detailFor(1405, 1, 1); // 21 Mar 2026
  ok(nowruz.includes("جشن نوروز"), "detail shows Nowruz on 1 Farvardin");
  ok(nowruz.includes("تعطیل"), "Nowruz carries the تعطیل tag");
  ok(detailFor(1405, 11, 25).includes("جشن ولنتاین"), "detail shows Valentine's Day on 14 Feb 2027");
  // movable (dated) occasions: Chaharshanbe Suri and Easter
  ok(detailFor(1405, 12, 25).includes("چهارشنبه‌سوری"), "detail shows Chaharshanbe Suri on 25 Esfand 1405 (16 Mar 2027)");
  ok(detailFor(1405, 1, 16).includes("عید پاک"), "detail shows Easter (عید پاک) on 5 Apr 2026");
  // dataset-level checks
  ok((OCC_GREG["12/25"] || []).includes("جشن کریسمس"), "dataset: Christmas on 12/25");
  ok((OCC_GREG["1/1"] || []).includes("جشن آغاز سال نو میلادی"), "dataset: New Year's Day on 1/1");
  ok((OCC_JALALI["7/26"] || []).includes("روز تربیت بدنی و ورزش"), "dataset: Physical Education Day on 26 Mehr (7/26)");
  ok(!OCC_JALALI["7/24"], "dataset: no (wrong) Physical Education Day on 24 Mehr");
  ok((OCC_HIJRI["9/1"] || []).includes("آغاز ماه مبارک رمضان"), "dataset: Ramadan start kept");
  // no US holidays (scope correction 2026-12-25): scan every entry
  const allTitles = [...Object.values(OCC_JALALI), ...Object.values(OCC_HIJRI), ...Object.values(OCC_GREG)].flat()
    .concat(Object.values(OCC_DATED).flat().map((e) => e[0]));
  const usWords = ["شکرگزاری", "هالووین", "استقلال آمریکا", "یادبود", "کلمبوس", "کهنه‌سربازان", "رئیس‌جمهور", "مارتین لوتر", "کارگر آمریکا"];
  ok(!usWords.some((w) => allTitles.some((t) => t.includes(w))), "dataset: no US holidays");
  // restore today's selection
  state.sel = { jy: state.todayJ.jy, jm: state.todayJ.jm, jd: state.todayJ.jd };
  renderCal();
}

/* ---------- 13. Weather in the todaybar (left, opposite the date), 31 provincial capitals + Golestan's 4 counties, tappable city picker (2026-12-26) ----------
   Weather sits in the todaybar on the left, opposite the date on the
   right; the whole-theme rain/snow/cloud effects are gone entirely — the
   theme never changes with the weather. City picker: one optgroup per
   province (31 groups; Golestan holds its capital + 4 counties, every
   other group holds its single capital; Tehran first, provinces in
   Persian alphabetical order). The counties were deleted at Reza's
   request (2026-12-26), and Golestan's 4 were returned at his request
   the same day («گلستان برگردون فقط» — Golestan only). The city <select> is a 44px pill with
   a dark chevron, so a finger tap opens the city picker and never the
   forecast modal. LEFT PINNING, v14 (2026-12-26 — v13 got this wrong):
   the wx block takes its OWN FULL-WIDTH LINE (flex-basis:100% +
   width:100%) and its row and AQI pack to the physical LEFT (flex-end
   in RTL) inside it — the row never moves when the AQI text length
   changes from city to city. v13 only aligned the children inside the
   block, but the block itself wrapped onto its own line and sat at the
   RTL main-start (physical right) whenever the AQI was long. CURRENT
   TEMPERATURE (2026-12-26): from wttr.in's observation-based reading
   first (Open-Meteo's model runs ~3–4° too cold at night), with an
   Open-Meteo fallback if wttr.in fails. */
{
  const { wmoToFa, aqiLabel, CITIES, renderWeather, initWeather, refreshWeather } = await import("../src/lib/weather.js");
  eq(wmoToFa(0)[0], "آفتابی", "wmo 0 = آفتابی");
  eq(wmoToFa(0)[1], "sunny", "wmo 0 state sunny");
  eq(wmoToFa(3)[0], "ابری", "wmo 3 = ابری");
  eq(wmoToFa(3)[1], "cloudy", "wmo 3 state cloudy");
  eq(wmoToFa(61)[0], "بارانی", "wmo 61 = بارانی");
  eq(wmoToFa(61)[1], "rainy", "wmo 61 state rainy");
  eq(wmoToFa(71)[0], "برفی", "wmo 71 = برفی");
  eq(wmoToFa(71)[1], "snowy", "wmo 71 state snowy");
  eq(wmoToFa(45)[0], "غبارآلود", "wmo 45 = غبارآلود");
  eq(wmoToFa(45)[1], "cloudy", "wmo 45 state cloudy");
  eq(aqiLabel(30)[0], "خوب", "AQI 30 = خوب");
  eq(aqiLabel(160)[0], "ناسالم", "AQI 160 = ناسالم");
  // the capitals-only list, in CITIES order
  const PROV_ORDER = ["تهران", "آذربایجان شرقی", "آذربایجان غربی", "اردبیل", "اصفهان", "البرز", "ایلام", "بوشهر", "چهارمحال و بختیاری", "خراسان جنوبی", "خراسان رضوی", "خراسان شمالی", "خوزستان", "زنجان", "سمنان", "سیستان و بلوچستان", "فارس", "قزوین", "قم", "کردستان", "کرمان", "کرمانشاه", "کهگیلویه و بویراحمد", "گلستان", "گیلان", "لرستان", "مازندران", "مرکزی", "هرمزگان", "همدان", "یزد"];
  const EXPECTED = {
    "تهران": ["تهران"],
    "آذربایجان شرقی": ["تبریز"],
    "آذربایجان غربی": ["ارومیه"],
    "اردبیل": ["اردبیل"],
    "اصفهان": ["اصفهان"],
    "البرز": ["کرج"],
    "ایلام": ["ایلام"],
    "بوشهر": ["بوشهر"],
    "چهارمحال و بختیاری": ["شهرکرد"],
    "خراسان جنوبی": ["بیرجند"],
    "خراسان رضوی": ["مشهد"],
    "خراسان شمالی": ["بجنورد"],
    "خوزستان": ["اهواز"],
    "زنجان": ["زنجان"],
    "سمنان": ["سمنان"],
    "سیستان و بلوچستان": ["زاهدان"],
    "فارس": ["شیراز"],
    "قزوین": ["قزوین"],
    "قم": ["قم"],
    "کردستان": ["سنندج"],
    "کرمان": ["کرمان"],
    "کرمانشاه": ["کرمانشاه"],
    "کهگیلویه و بویراحمد": ["یاسوج"],
    "گلستان": ["گرگان", "گنبد کاووس", "بندر ترکمن", "علی‌آباد کتول", "آزادشهر"],
    "گیلان": ["رشت"],
    "لرستان": ["خرم‌آباد"],
    "مازندران": ["ساری"],
    "مرکزی": ["اراک"],
    "هرمزگان": ["بندرعباس"],
    "همدان": ["همدان"],
    "یزد": ["یزد"]
  };
  eq(CITIES[0].name, "تهران", "default city is Tehran");
  eq(CITIES.length, 35, "35 cities in total (31 capitals + Golestan's 4 counties)");
  eq(CITIES.filter((c) => c.cap).length, 31, "31 provincial capitals");
  ok(CITIES.every((c) => c.cap || (c.prov === "گلستان" && ["گنبد کاووس", "بندر ترکمن", "علی‌آباد کتول", "آزادشهر"].includes(c.name))),
    "every entry is a capital or one of Golestan's 4 returned counties");
  eq(new Set(CITIES.map((c) => c.prov)).size, 31, "31 provinces");
  eq(JSON.stringify([...new Set(CITIES.map((c) => c.prov))]), JSON.stringify(PROV_ORDER),
    "province groups in order (Tehran first, then alphabetical)");
  // proper Persian alphabetical order of the province names after Tehran
  // (2026-12-26 fix: a plain code-unit sort wrongly put پ/چ/ک/گ at the end)
  const FA_ALPHA = "آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی";
  const faKey = (n) => [...n.replace(/[‌ ]/g, "").replace(/ي/g, "ی").replace(/ك/g, "ک")]
    .map((ch) => FA_ALPHA.indexOf(ch));
  const faCmp = (a, b) => {
    const ka = faKey(a), kb = faKey(b);
    for (let i = 0; i < Math.max(ka.length, kb.length); i++) {
      const d = (ka[i] ?? -1) - (kb[i] ?? -1);
      if (d) return d;
    }
    return 0;
  };
  const sortedProperly = (arr) => arr.every((n, i) => i === 0 || faCmp(arr[i - 1], n) <= 0);
  ok(sortedProperly(PROV_ORDER.slice(1)), "province names after Tehran in proper Persian alphabetical order");
  for (const prov of PROV_ORDER) {
    const group = CITIES.filter((c) => c.prov === prov).map((c) => c.name);
    const expectedLen = prov === "گلستان" ? 5 : 1;
    eq(group.length, expectedLen, prov + " has exactly " + expectedLen + " city/cities");
    eq(JSON.stringify(group), JSON.stringify(EXPECTED[prov]), prov + " lists its capital (Golestan: + 4 counties)");
    const cap = CITIES.find((c) => c.prov === prov && c.cap);
    ok(!!cap, prov + " has a capital");
    eq(group[0], cap.name, "capital is first in " + prov);
  }
  ok(CITIES.some((c) => c.name === "زاهدان"), "Zahedan is in the list");
  ok(CITIES.some((c) => c.name === "قم"), "Qom is in the list");
  ok(CITIES.some((c) => c.name === "تبریز"), "Tabriz is in the list");
  // Golestan's 4 counties are back (returned at Reza's request, 2026-12-26),
  // with the exact coordinates from the live v12 file — and no cap field
  const GOLESTAN_COUNTIES = [
    { name: "گنبد کاووس", lat: 37.25, lon: 55.1672 },
    { name: "بندر ترکمن", lat: 36.7763, lon: 53.9432 },
    { name: "علی‌آباد کتول", lat: 36.94, lon: 54.7672 },
    { name: "آزادشهر", lat: 37.0864, lon: 55.1722 },
  ];
  for (const gc of GOLESTAN_COUNTIES) {
    const found = CITIES.find((c) => c.name === gc.name);
    ok(!!found, gc.name + " (Golestan county) is in the list");
    eq(found.lat, gc.lat, gc.name + " latitude");
    eq(found.lon, gc.lon, gc.name + " longitude");
    eq(found.prov, "گلستان", gc.name + " is in Golestan");
    ok(!found.cap, gc.name + " has no cap field (only capitals carry cap: true)");
  }
  // the other counties are still gone (deleted at Reza's request, 2026-12-26)
  ok(!CITIES.some((c) => c.name === "کاشان"), "Kashan (a county) is gone from the list");
  ok(!CITIES.some((c) => c.name === "خمینی‌شهر"), "Khomeyni Shahr (a county) is gone from the list");
  ok(!CITIES.some((c) => c.name === "قائن"), "Qaen (a county) is gone from the list");
  ok(!CITIES.some((c) => c.name === "چابهار"), "Chabahar (a county) is gone from the list");
  ok(CITIES.every((c) => c.lat >= 25 && c.lat <= 40 && c.lon >= 44 && c.lon <= 64),
    "every city inside Iran bounds (lat 25-40, lon 44-64)");
  renderWeather({ temp: 7, code: 45, aqi: 160, city: "تهران" });
  eq(doc.getElementById("wxTemp").textContent, "۷°", "weather renders ۷°");
  eq(doc.getElementById("wxCond").textContent, "غبارآلود", "weather renders غبارآلود");
  ok(doc.getElementById("wxAqi").textContent.includes("ناسالم"), "weather renders ناسالم AQI");
  eq(doc.getElementById("wx").hidden, false, "weather block unhidden after render");
  // no theme effects anymore: renderWeather sets no body state class
  renderWeather({ temp: 2, code: 71, aqi: 40, city: "مشهد" });
  ok(!["sunny", "cloudy", "rainy", "snowy"].some((s) => doc.body.classList.contains(s)),
    "renderWeather sets no body state class anymore");
  // city picker: exactly 31 province optgroups; Golestan has 5 options
  // (capital + 4 counties), every other province 1 (its capital), in order
  const realFetch13 = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes("air-quality")) return { ok: true, json: async () => ({ current: { us_aqi: 124 } }) };
    return { ok: true, json: async () => ({
      current: { time: "2026-12-26T15:30", temperature_2m: 7, weather_code: 45 },
      daily: { time: ["2026-12-26"], temperature_2m_max: [8], temperature_2m_min: [2], weather_code: [45], precipitation_probability_max: [10] },
      hourly: { time: ["2026-12-26T15:00"], temperature_2m: [7], weather_code: [45], precipitation_probability: [10] },
    }) };
  };
  try {
    initWeather();
    await sleep(100);
    const selHtml = doc.getElementById("wxCity").innerHTML;
    eq((selHtml.match(/<optgroup/g) || []).length, 31, "select has exactly 31 optgroups");
    const labels = [...selHtml.matchAll(/<optgroup label="([^"]+)">/g)].map((m) => m[1]);
    eq(JSON.stringify(labels), JSON.stringify(PROV_ORDER), "optgroup labels are the 31 province names in order");
    const names = (s) => [...s.matchAll(/value="([^"]+)"/g)].map((m) => m[1]);
    eq(names(selHtml).length, 35, "35 options in total");
    eq(names(selHtml)[0], "تهران", "Tehran is the first option overall");
    for (const prov of PROV_ORDER) {
      const open = selHtml.indexOf('<optgroup label="' + prov + '">');
      ok(open !== -1, "optgroup present for " + prov);
      const inner = selHtml.slice(open, selHtml.indexOf("</optgroup>", open));
      const expectedLen = prov === "گلستان" ? 5 : 1;
      eq(names(inner).length, expectedLen, prov + " optgroup has " + expectedLen + " option(s)");
      eq(JSON.stringify(names(inner)), JSON.stringify(EXPECTED[prov]), prov + " optgroup lists its capital (Golestan: + 4 counties)");
    }
    ok(!selHtml.includes("⌄"), "no fake chevron in any option label");
  } finally {
    globalThis.fetch = realFetch13;
  }
  // tap fix: the todaybar city select is a 44px pill with a dark chevron;
  // openForecast stays bound only to temp/condition; the select stops propagation
  const wxSrc = fs.readFileSync(path.join(ROOT, "src/lib/weather.js"), "utf-8");
  const css = fs.readFileSync(path.join(ROOT, "styles.css"), "utf-8");
  const selRuleStart = css.indexOf(".todaybar .wx-row select{");
  const selRule = selRuleStart === -1 ? null : ["", css.slice(selRuleStart + ".todaybar .wx-row select{".length, css.indexOf("}", selRuleStart))];
  ok(!!selRule, "todaybar city select rule exists");
  ok(selRule[1].includes("min-height:44px"), "city select min-height is 44px");
  ok(selRule[1].includes("padding:6px 12px 6px 30px"), "city select has generous padding");
  ok(selRule[1].includes("rgba(23,32,43,.08)"), "city select has a translucent dark-tint background for light glass");
  ok(selRule[1].includes("rgba(23,32,43,.22)"), "city select has a dark border for light glass");
  ok(selRule[1].includes("data:image/svg+xml"), "city select has a real chevron on the control");
  ok(selRule[1].includes("stroke='%236b7684'"), "city select chevron is dark");
  ok(selRule[1].includes("color:var(--ink)"), "city select uses dark ink text");
  ok(!selRule[1].includes("color:#fff"), "city select has no white text");
  ok(!selRule[1].includes("text-shadow"), "city select has no text-shadow on light glass");
  ok(selRule[1].includes("border-radius:999px"), "city select is a pill");
  ok(selRule[1].includes("appearance:none"), "city select hides the native arrow (custom chevron shows)");
  ok(!wxSrc.includes("⌄"), "no fake chevron anywhere in weather.js");
  eq(wxSrc.split('addEventListener("click", openForecast)').length - 1, 2,
    "openForecast bound exactly twice (temp + condition)");
  ok(wxSrc.includes('t.addEventListener("click", openForecast)'), "openForecast bound to wxTemp");
  ok(wxSrc.includes('c.addEventListener("click", openForecast)'), "openForecast bound to wxCond");
  ok(wxSrc.includes('sel.addEventListener("click", function(e){ e.stopPropagation(); })'),
    "select stops click propagation");
  ok(wxSrc.includes('sel.addEventListener("touchstart", function(e){ e.stopPropagation(); })'),
    "select stops touchstart propagation");
  // layout: the wx block moved out of the hero into the todaybar, on the
  // left opposite the date on the right (date first in RTL); the effects
  // layer is gone from the shell entirely
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf-8");
  const heroSlice = html.slice(html.indexOf('<div class="hero"'), html.indexOf('class="todaybar"'));
  ok(!heroSlice.includes('id="wx"'), "weather block moved out of the hero");
  const tbSlice = html.slice(html.indexOf('class="todaybar"'), html.indexOf('class="cal"'));
  ok(tbSlice.includes('id="wx"'), "todaybar contains the weather block");
  ok(tbSlice.indexOf('id="todayFa"') < tbSlice.indexOf('id="wx"'), "date first (right in RTL), weather second (left)");
  ok(!html.includes('id="wxFx"'), "no effects layer anywhere in the shell");
  ok(!html.includes('today-left'), "today-left wrapper removed");
  ok(!html.includes('id="goToday"'), "todaybar امروز button removed");
  ok(html.includes('id="goToday2"'), "go-to-date card امروز button still present");
  const wxRuleStart = css.indexOf(".todaybar .wx{");
  const wxRule = wxRuleStart === -1 ? "" : css.slice(wxRuleStart, css.indexOf("}", wxRuleStart));
  ok(wxRuleStart !== -1, "todaybar weather rule exists");
  ok(wxRule.includes("color:var(--ink)"), "todaybar weather uses dark ink text");
  ok(!wxRule.includes("text-shadow"), "todaybar weather has no text-shadow");
  ok(!wxRule.includes("color:#fff"), "todaybar weather has no white text");
  ok(!wxRule.includes("position:absolute"), "todaybar weather is in normal flow, not overlaid");
  ok(css.includes(".todaybar .wx-row{display:flex;align-items:center;justify-content:flex-end;gap:6px;font-size:14px;font-weight:700"), "todaybar weather row is 14px/700 and packs its items to the physical left");
  // LEFT PINNING, v14 (2026-12-26 — v13 got this wrong): the wx block is
  // a column flex whose children pack to the physical LEFT (flex-end in
  // RTL — never flex-start, the physical right), so the row sits at the
  // same left edge whether the AQI text is long (Tehran: «هوا ناسالم
  // برای گروه‌های حساس») or short (Qom: «هوا متوسط»); the AQI pill
  // starts at that same left edge and extends rightward. v13 only
  // aligned the children *inside* the block, but the block itself wraps
  // onto its own line below the date and sat at the RTL main-start
  // (physical RIGHT) whenever the AQI was long — Reza's 20:49 screenshot
  // proved it. So the block now takes its OWN FULL-WIDTH LINE
  // (flex-basis:100% + width:100%): its left edge IS the todaybar's left
  // edge by construction, whatever the AQI length.
  const wxRuleStart2 = css.indexOf(".todaybar .wx{");
  const wxRule2 = wxRuleStart2 === -1 ? "" : css.slice(wxRuleStart2, css.indexOf("}", wxRuleStart2));
  ok(wxRule2.includes("display:flex"), "wx block is a flex container");
  ok(wxRule2.includes("flex-direction:column"), "wx block stacks row over AQI");
  ok(wxRule2.includes("align-items:flex-end"), "wx block packs its children to the physical left");
  ok(!wxRule2.includes("flex-start"), "wx block packs nothing to the RTL start (physical right)");
  ok(wxRule2.includes("flex-basis:100%"), "wx block takes its own full-width line (flex-basis:100%)");
  ok(wxRule2.includes("width:100%"), "wx block spans the whole todaybar width (width:100%)");
  const rowRuleStart = css.indexOf(".todaybar .wx-row{");
  const rowRule = rowRuleStart === -1 ? "" : css.slice(rowRuleStart, css.indexOf("}", rowRuleStart));
  ok(rowRule.includes("justify-content:flex-end"), "wx row packs temp/condition/city to the physical left");
  ok(!rowRule.includes("justify-content:flex-start"), "wx row packs nothing to the RTL start (physical right)");
  const aqiRuleStart = css.indexOf(".todaybar .wx-aqi{");
  const aqiRule = aqiRuleStart === -1 ? "" : css.slice(aqiRuleStart, css.indexOf("}", aqiRuleStart));
  ok(!aqiRule.includes("width:"), "AQI pill has no width rule — it cannot stretch the row's position");
  ok(!aqiRule.includes("margin-left:auto"), "AQI pill has no auto margin pushing it right");
  ok(css.includes(".todaybar .wx-row select{font-family:Vazirmatn,system-ui,sans-serif;font-size:14px"), "todaybar city select uses Vazirmatn explicitly");
  // BLACK SELECT FIX (2026-12-26): the closed select rendered as a solid
  // black pill with white text on Reza's Android even though the CSS said
  // light tint — his phone is in system dark mode and the old
  // <meta name="color-scheme" content="light dark"> let the browser draw
  // native form controls dark. The app never follows system dark (its dark
  // theme is only the force-dark class), so the page must declare light
  // only. The select's fill is also a separate background-color now, so
  // the fill cannot be dropped together with the chevron image.
  const rootRule = css.slice(css.indexOf(":root{"), css.indexOf("}", css.indexOf(":root{")));
  ok(rootRule.includes("color-scheme:light"), ":root declares color-scheme: light for native controls");
  ok(html.includes('<meta name="color-scheme" content="light">'), "meta color-scheme is light only");
  ok(!html.includes('content="light dark"'), "no 'light dark' color-scheme meta left");
  ok(selRule[1].includes("background-color:rgba(23,32,43,.08)"), "city select has its own explicit light background-color");
  ok(selRule[1].includes('background-image:url("data:image/svg+xml'), "city select chevron is a separate background-image");
  ok(selRule[1].includes("background-repeat:no-repeat"), "city select chevron does not repeat");
  ok(selRule[1].includes("background-position:left 10px center"), "city select chevron sits at the left");
  ok(selRule[1].includes("background-size:12px"), "city select chevron is 12px");
  ok(!/background:rgba/.test(selRule[1]), "city select has no background shorthand left (fill cannot be dropped with the image)");
  ok(css.includes("html.force-dark{color-scheme:dark"), "force-dark keeps dark native controls for the app's own dark theme");
  ok(css.includes("html.force-dark .todaybar .wx-row select{background-color:rgba(255,255,255,.14)"), "force-dark select override still lightens the pill");
  ok(css.includes("font-size:12px;font-weight:700;color:#d33a2c"), "AQI pill stays 12px");
  ok(!css.includes(".hero .wx"), "no hero weather rules left in CSS");
  ok(!css.includes(".wxfx"), "no .wxfx rules left in CSS");
  ok(!css.includes("wxrain") && !css.includes("wxSnow") && !css.includes("wxcloud") && !css.includes("wxdrift"),
    "no weather-effect rules/keyframes left in CSS");
  ok(!css.includes("body.sunny"), "no body state-class rules left in CSS");
  ok(!css.includes(".today-left"), "today-left rule removed");
  ok(!css.includes(".todaybtn{"), "dead .todaybtn rule removed");
  // CURRENT TEMPERATURE (2026-12-26): Open-Meteo's model runs ~3–4° too
  // cold at night (Tehran 0.4°C at 20:45 while wttr.in said 4°C and
  // weather.com 3.3°C), so the current temp comes from wttr.in's
  // observation-based JSON first, with an Open-Meteo fallback. The
  // condition label, forecast and AQI still come from Open-Meteo.
  const omJson = {
    current: { time: "2026-12-26T20:45", temperature_2m: 0.4, weather_code: 1 },
    daily: { time: ["2026-12-26"], temperature_2m_max: [4], temperature_2m_min: [-1], weather_code: [1], precipitation_probability_max: [0] },
    hourly: { time: ["2026-12-26T20:00"], temperature_2m: [0.7], weather_code: [1], precipitation_probability: [0] },
  };
  const realFetchWx = globalThis.fetch;
  try {
    // wttr.in answers: its temp wins over Open-Meteo's
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.includes("wttr.in")) return { ok: true, json: async () => ({ current_condition: [{ temp_C: "4" }] }) };
      if (u.includes("air-quality")) return { ok: true, json: async () => ({ current: { us_aqi: 118 } }) };
      return { ok: true, json: async () => omJson };
    };
    await refreshWeather();
    eq(doc.getElementById("wxTemp").textContent, "۴°", "current temp comes from wttr.in (4°), not Open-Meteo (0.4°)");
    eq(doc.getElementById("wxCond").textContent, "کمی ابری", "condition label still comes from Open-Meteo WMO code");
    // wttr.in fails: Open-Meteo temp is the fallback, refresh still works
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.includes("wttr.in")) throw new Error("wttr.in down");
      if (u.includes("air-quality")) return { ok: true, json: async () => ({ current: { us_aqi: 118 } }) };
      return { ok: true, json: async () => omJson };
    };
    await refreshWeather();
    eq(doc.getElementById("wxTemp").textContent, "۰°", "wttr.in failure falls back to Open-Meteo temp (0.4° → ۰°)");
    // wttr.in answers without a usable temp: same fallback
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.includes("wttr.in")) return { ok: true, json: async () => ({}) };
      if (u.includes("air-quality")) return { ok: true, json: async () => ({ current: { us_aqi: 118 } }) };
      return { ok: true, json: async () => omJson };
    };
    await refreshWeather();
    eq(doc.getElementById("wxTemp").textContent, "۰°", "wttr.in without temp_C falls back to Open-Meteo temp");
  } finally {
    globalThis.fetch = realFetchWx;
  }
}

/* ---------- 14. Forecast: 7-day + hourly in a modal (2026-12-26) ----------
   Tapping the todaybar weather opens the forecast modal; the calendar tab
   itself gets nothing new. Data comes from the same Open-Meteo request as
   the current weather (daily + hourly fields). */
{
  const { parseForecast, openForecast, closeForecast, initForecastModal, cacheForecast, getForecast, refreshWeather } = await import("../src/lib/weather.js");
  // fake Open-Meteo response: "now" 2026-12-26T15:30 (a Saturday), 7 daily
  // entries, 48 hourly entries from midnight
  const dailyTime = [], dailyMax = [], dailyMin = [], dailyCode = [], dailyPop = [];
  const base = new Date(2026, 11, 26);
  for (let i = 0; i < 7; i++) {
    const d = new Date(base.getTime() + i * 864e5);
    dailyTime.push(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"));
    dailyMax.push(8 - i); dailyMin.push(2 - i);
    dailyCode.push([3, 61, 0, 71, 2, 1, 3][i]);
    dailyPop.push([10, 80, 0, 60, null, 20, 5][i]);
  }
  const hourlyTime = [], hourlyTemp = [], hourlyCode = [], hourlyPop = [];
  for (let i = 0; i < 48; i++) {
    const d = new Date(base.getTime() + i * 36e5);
    hourlyTime.push(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") + "T" + String(d.getHours()).padStart(2, "0") + ":00");
    hourlyTemp.push(2 + (i % 5)); hourlyCode.push(i % 3 === 0 ? 61 : 3); hourlyPop.push(10);
  }
  const fcJson = {
    current: { time: "2026-12-26T15:30", temperature_2m: 2, weather_code: 3 },
    daily: { time: dailyTime, temperature_2m_max: dailyMax, temperature_2m_min: dailyMin, weather_code: dailyCode, precipitation_probability_max: dailyPop },
    hourly: { time: hourlyTime, temperature_2m: hourlyTemp, weather_code: hourlyCode, precipitation_probability: hourlyPop },
  };
  const parsed = parseForecast(fcJson);
  eq(parsed.days.length, 7, "forecast parses 7 days");
  eq(parsed.days[0].weekday, "شنبه", "2026-12-26 is a Saturday (شنبه)");
  eq(parsed.days[0].jDay, "۵", "2026-12-26 is 5 Dey");
  eq(parsed.days[0].jMonth, "دی", "2026-12-26 is in Dey");
  eq(parsed.days[1].weekday, "یکشنبه", "next day is یکشنبه");
  eq(parsed.days[1].code, 61, "day 2 code 61 (rainy)");
  eq(parsed.hours.length, 24, "forecast takes the next 24 hours");
  eq(parsed.hours[0].time, "2026-12-26T16:00", "first hour is 16:00 (first >= now 15:30)");
  eq(parsed.hours[0].hour, "۱۶", "first hour label is ۱۶");
  eq(parsed.hours[23].time, "2026-12-27T15:00", "last hour is 15:00 next day");
  eq(parseForecast({ daily: { time: ["2026-12-26"], temperature_2m_max: [5], temperature_2m_min: [1], weather_code: [0], precipitation_probability_max: [0] } }).hours.length, 0, "no hourly array → no hours, no throw");
  eq(parseForecast(null), null, "parseForecast(null) → null, no throw");
  // modal markup lives outside the calendar tab
  const html14 = fs.readFileSync(path.join(ROOT, "index.html"), "utf-8");
  ok(html14.includes('id="fcModal"'), "forecast modal exists in the shell");
  ok(html14.includes('id="fcClose"') && html14.includes('id="fcDays"') && html14.includes('id="fcHours"'), "forecast modal has close, days and hours elements");
  ok(html14.includes("برای دیدن پیش‌بینی به اینترنت نیاز است"), "offline note text exists in the shell");
  const calPanel = html14.slice(html14.indexOf('id="panelCal"'), html14.indexOf('id="panelSet"'));
  ok(!calPanel.includes("fcDays") && !calPanel.includes("fcModal"), "no forecast markup inside the calendar tab");
  // open / render / close with cached data
  initForecastModal();
  cacheForecast(parsed, "تهران");
  openForecast();
  ok(doc.getElementById("fcModal").classList.contains("on"), "forecast modal opens");
  ok(doc.getElementById("fcCity").textContent.includes("تهران"), "forecast header names the city");
  const daysHtml = doc.getElementById("fcDays").innerHTML;
  ok(daysHtml.includes("شنبه") && daysHtml.includes("بارانی"), "7-day list renders weekday + WMO label");
  ok(daysHtml.includes("۵ دی"), "7-day list renders the Jalali date");
  ok((daysHtml.match(/class="fcDay"/g) || []).length === 7, "7 day rows rendered");
  const hoursHtml = doc.getElementById("fcHours").innerHTML;
  ok((hoursHtml.match(/class="fcHour"/g) || []).length === 24, "24 hourly blocks rendered");
  ok(hoursHtml.includes("۱۶"), "hourly strip starts at ۱۶");
  // tapping the temperature opens the forecast
  closeForecast();
  doc.getElementById("wxTemp").click();
  ok(doc.getElementById("fcModal").classList.contains("on"), "tapping the temperature opens the forecast");
  // Escape closes it
  doc.dispatchKey("Escape");
  ok(!doc.getElementById("fcModal").classList.contains("on"), "Escape closes the forecast modal");
  // backdrop click closes it
  openForecast();
  doc.getElementById("fcModal").click();
  ok(!doc.getElementById("fcModal").classList.contains("on"), "backdrop click closes the forecast modal");
  // offline with no cached forecast: a short note, no throw
  cacheForecast(null, null);
  openForecast();
  ok(doc.getElementById("fcModal").classList.contains("on"), "modal still opens offline with no cache");
  eq(doc.getElementById("fcNote").hidden, false, "offline note is shown with no cached forecast");
  closeForecast();
  // city change refreshes the forecast for the new city (stubbed fetch)
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes("air-quality")) return { ok: true, json: async () => ({ current: { us_aqi: 124 } }) };
    return { ok: true, json: async () => fcJson };
  };
  try {
    localStorage.setItem("rozaneh-wx-city", "مشهد");
    await refreshWeather();
    const got = getForecast();
    eq(got.city, "مشهد", "city change refreshes the forecast for the new city");
    ok(got.forecast && got.forecast.days.length === 7, "refreshed forecast has 7 days");
    const cached = JSON.parse(localStorage.getItem("rozaneh-wx-cache"));
    ok(cached.forecast && cached.forecast.days.length === 7, "forecast is cached with the current weather");
  } finally {
    globalThis.fetch = realFetch;
    localStorage.removeItem("rozaneh-wx-city");
  }
}

/* ---------- 15. «حال من» personal section (2026-12-31) ----------
   New tab next to تقویم / جیب خالی: Zeydi-style mood emoji grid + English
   activity chips, state/duration model (tap Working 08:00, tap Sleeping
   15:00 → 7h of work), gap-fill question (his choice), sleep = sum of
   Sleeping durations split at midnight, water glasses that fill blue with
   an adjustable goal, notes anytime, weekly/monthly report (mood + sleep
   + activities) with chart, mood calendar, backup export/import.
   NOT included (he rejected each): diary, countdown, streaks, sleep goal. */
{
  const H = await import("../src/lib/halman.js");
  const { initHalMan } = await import("../src/components/HalMan.js");
  const HOUR = 36e5, MIN = 6e4;
  const at = (y, mo, d, h, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();

  eq(H.MOODS.length, 20, "20 mood emojis");
  ok(H.MOODS.every((m) => m.emoji && m.label && typeof m.score === "number"), "every mood has emoji, Persian label, score");
  eq(H.ACTIVITIES.length, 20, "20 activities");
  ok(H.ACTIVITIES.some((a) => a.name === "Sleeping"), "Sleeping activity exists (his example taps it)");
  ok(H.ACTIVITIES.every((a) => /^[\x20-\x7E]+$/.test(a.name)), "activity names stay in English");

  // state/duration model: his exact example, Working 08:00 → Sleeping 15:00
  {
    const d = H.emptyData();
    const t8 = at(2026, 12, 30, 8), t15 = at(2026, 12, 30, 15);
    let r = H.tapActivity(d, "Working", "good", t8);
    eq(r.gap, null, "first ever tap asks no gap question");
    eq(H.currentEntry(d).act, "Working", "Working is the current activity");
    r = H.tapActivity(d, "Sleeping", "tired", t15);
    eq(r.gap, null, "switching directly asks no gap question");
    const segs = H.segments(d, t15);
    eq(segs[0].dur, 7 * HOUR, "Working 08:00→15:00 = 7 hours");
    eq(H.currentEntry(d).act, "Sleeping", "Sleeping is now current");
    // wake up: tap Coffee at 16:00 → nap duration computed
    H.tapActivity(d, "Coffee", "good", at(2026, 12, 30, 16));
    eq(H.segments(d, at(2026, 12, 30, 16))[1].dur, 1 * HOUR, "afternoon nap = 1 hour");
    // tap the same activity again stops it
    r = H.tapActivity(d, "Coffee", "good", at(2026, 12, 30, 16, 30));
    eq(r.stopped, true, "tapping the running activity stops it");
    eq(H.currentEntry(d), null, "nothing running after stop");
    eq(H.segments(d, at(2026, 12, 30, 20))[2].dur, 30 * MIN, "stopped duration does not grow");
    // restart within 15 minutes: no gap question
    r = H.tapActivity(d, "Music", "calm", at(2026, 12, 30, 16, 40));
    eq(r.gap, null, "restart within 15 minutes asks no gap question");
    H.tapActivity(d, "Music", "calm", at(2026, 12, 30, 17)); // stop Music
    // long gap: start something at 20:00, 3h after stopping → gap question
    r = H.tapActivity(d, "Eating", "hungry", at(2026, 12, 30, 20));
    ok(r.gap && r.gap.from === at(2026, 12, 30, 17) && r.gap.to === at(2026, 12, 30, 20),
      "gap of 3h is reported for the fill question");
    H.fillGap(d, r.gap, "Resting");
    const resting = H.segments(d, at(2026, 12, 30, 20)).find((s) => s.act === "Resting");
    eq(resting.dur, 3 * HOUR, "gap filled with Resting = 3 hours");
    eq(resting.mood, null, "gap entry carries no invented mood");
    eq(H.currentEntry(d).act, "Eating", "the new activity started at tap time, gap or not");
    // skipped gap stays unrecorded
    const d2 = H.emptyData();
    H.tapActivity(d2, "Working", "good", at(2026, 12, 30, 8));
    H.tapActivity(d2, "Working", "good", at(2026, 12, 30, 15)); // stop
    const r2 = H.tapActivity(d2, "Coffee", "good", at(2026, 12, 30, 18));
    ok(!!r2.gap, "skipped-gap setup reports the gap");
    eq(H.segments(d2, at(2026, 12, 30, 18)).reduce((s, x) => s + x.dur, 0), 7 * HOUR,
      "skipped gap is never invented (only the 7h of work count)");
  }

  // sleep: whole night counts toward the wake-up day (his choice
  // 2026-12-31) + afternoon nap on its own day
  {
    const d = H.emptyData();
    H.tapActivity(d, "Sleeping", "sleepy", at(2026, 12, 29, 23));
    H.tapActivity(d, "Coffee", "good", at(2026, 12, 30, 7)); // wake
    H.tapActivity(d, "Sleeping", "sleepy", at(2026, 12, 30, 15));
    H.tapActivity(d, "Music", "calm", at(2026, 12, 30, 16)); // nap ends
    const byDay = H.sleepByDay(d, at(2026, 12, 30, 20));
    eq(byDay["2026-12-29"] || 0, 0, "nothing counts toward the night it started (Dec 29)");
    eq(byDay["2026-12-30"], 9 * HOUR, "whole night 23:00→07:00 (8h) + nap (1h) = 9h on wake day Dec 30");
    eq(H.sleepToday(d, at(2026, 12, 30, 20)), 9 * HOUR, "sleepToday sums last night + nap");
    // his own example: Dec 31 nap 1h, night 23:00→05:00 = 6h on Jan 1
    const d2 = H.emptyData();
    H.tapActivity(d2, "Sleeping", "sleepy", at(2026, 12, 31, 15));
    H.tapActivity(d2, "Coffee", "good", at(2026, 12, 31, 16));
    H.tapActivity(d2, "Sleeping", "sleepy", at(2026, 12, 31, 23));
    H.tapActivity(d2, "Coffee", "good", at(2027, 1, 1, 5));
    const byDay2 = H.sleepByDay(d2, at(2027, 1, 1, 9));
    eq(byDay2["2026-12-31"], 1 * HOUR, "Dec 31 keeps only the 1h nap");
    eq(byDay2["2027-01-01"], 6 * HOUR, "Jan 1 gets the whole 6h night");
  }

  // water glasses + adjustable goal
  {
    const d = H.emptyData();
    eq(d.waterGoal, 8, "water goal defaults to 8");
    H.setWater(d, "2026-12-31", 5);
    eq(H.waterCount(d, "2026-12-31"), 5, "water count stored per day");
    eq(H.waterCount(d, "2026-12-30"), 0, "other days start empty (daily reset)");
    eq(H.setWaterGoal(d, 10), 10, "goal adjustable");
    eq(H.setWaterGoal(d, 99), 12, "goal clamped to 12");
    eq(H.setWaterGoal(d, 1), 4, "goal clamped to 4");
  }

  // notes: anytime, newest first, delete
  {
    const d = H.emptyData();
    H.addNote(d, "یادداشت اول", at(2026, 12, 30, 9));
    H.addNote(d, "یادداشت دوم", at(2026, 12, 30, 10));
    eq(d.notes.length, 2, "two notes kept (not one-per-day)");
    eq(d.notes[0].text, "یادداشت دوم", "notes newest first");
    eq(H.addNote(d, "   ", at(2026, 12, 30, 11)), null, "empty note rejected");
    ok(H.deleteNote(d, at(2026, 12, 30, 9)), "note deleted by timestamp");
    eq(d.notes.length, 1, "one note left after delete");
  }

  // report on seeded data: 7 days, rested days feel better
  {
    const d = H.emptyData();
    const now = at(2026, 12, 31, 12);
    // Dec 25..30: sleep 8h + good mood on 25/26/27, sleep 5h + tired/sad on
    // 28/29, sleep 8h + laugh on 30; today Working since 08:00.
    // (Sleep starts 23:00 the night before, so wake hour = sleepH - 1.)
    [[25, 8, "good"], [26, 8, "good"], [27, 8, "calm"], [28, 5, "tired"], [29, 5, "sad"], [30, 8, "laugh"]]
      .forEach(([day, sleepH, mood]) => {
        H.tapActivity(d, "Sleeping", "sleepy", at(2026, 12, day - 1, 23));
        H.tapActivity(d, "Working", mood, at(2026, 12, day, sleepH - 1));
        H.tapActivity(d, "Working", mood, at(2026, 12, day, sleepH - 1 + 7)); // stop work
      });
    H.tapActivity(d, "Working", "good", at(2026, 12, 31, 8));
    const rep = H.buildReport(d, "week", now);
    eq(rep.days.length, 7, "weekly report covers 7 days");
    eq(rep.hasData, true, "seeded report has data");
    ok(rep.avgSleepMs > 6.5 * HOUR && rep.avgSleepMs < 7.5 * HOUR, "average sleep ≈ 7h", H.fmtDuration(rep.avgSleepMs));
    ok(rep.best && rep.best.key === "2026-12-30", "best day is Dec 30 (laugh + 8h sleep)", rep.best && rep.best.key);
    ok(rep.hardest && (rep.hardest.key === "2026-12-28" || rep.hardest.key === "2026-12-29"),
      "hardest day is a short-sleep day", rep.hardest && rep.hardest.key);
    eq(rep.topMood.id, "good", "most common mood is good");
    ok(rep.topActivities.length && rep.topActivities[0].act === "Working", "Working tops activities by duration");
    ok(!rep.topActivities.some((a) => a.act === "Sleeping"), "Sleeping excluded from activity ranking (own stat)");
    ok(rep.bestDayActivities.some((a) => a.act === "Working"), "best-day activities include Working");
    ok(!!rep.insight && rep.insight.includes("۷ ساعت"), "insight line supported by the data", rep.insight || "none");
    const repM = H.buildReport(d, "month", now);
    eq(repM.days.length, 10, "monthly report covers Dey 1..10 (Dec 31 = 10 Dey)");
    const empty = H.buildReport(H.emptyData(), "week", now);
    eq(empty.hasData, false, "empty report has no data (gentle empty state, no fake numbers)");
    eq(empty.avgSleepMs, null, "empty report average sleep is null");
    eq(empty.insight, null, "empty report has no insight");
  }

  // mood calendar + score colours
  {
    const d = H.emptyData();
    const now = at(2026, 12, 31, 12); // 10 Dey 1405
    H.tapActivity(d, "Coffee", "laugh", at(2026, 12, 30, 9));
    H.tapActivity(d, "Coffee", "laugh", at(2026, 12, 30, 10));
    H.tapActivity(d, "Working", "angry", at(2026, 12, 31, 8));
    const cal = H.moodCalendar(d, now);
    eq(cal.monthName, "دی", "mood calendar is Dey");
    eq(cal.cells.length, 30, "Dey has 30 cells");
    eq(cal.cells[8].emoji, "😆", "9 Dey (Dec 30) shows laugh emoji");
    eq(cal.cells[9].emoji, "😡", "10 Dey (Dec 31) shows angry emoji");
    eq(cal.cells[9].isToday, true, "today cell flagged");
    eq(cal.cells[0].emoji, null, "day without entries stays plain");
    eq(H.scoreClass(2), "hm-p2", "score +2 → strong positive class");
    eq(H.scoreClass(0), "hm-n0", "score 0 → neutral class");
    eq(H.scoreClass(-2), "hm-m2", "score -2 → strong negative class");
    eq(H.scoreClass(null), "", "no score → no colour class");
  }

  // backup export/import round-trip
  {
    const d = H.emptyData();
    H.tapActivity(d, "Working", "good", at(2026, 12, 31, 8));
    H.setWater(d, "2026-12-31", 5);
    H.setWaterGoal(d, 10);
    H.addNote(d, "سلام", at(2026, 12, 31, 9));
    const back = H.parseImport(H.serialize(d));
    ok(!!back, "export parses back");
    eq(back.entries.length, 1, "round-trip keeps entries");
    eq(back.water["2026-12-31"], 5, "round-trip keeps water");
    eq(back.waterGoal, 10, "round-trip keeps goal");
    eq(back.notes[0].text, "سلام", "round-trip keeps notes");
    eq(H.parseImport("not json"), null, "garbage import rejected");
    eq(H.parseImport('{"app":"other","data":{}}'), null, "foreign file rejected");
  }

  eq(H.fmtDuration(7 * HOUR), "۷ ساعت", "fmtDuration 7h");
  eq(H.fmtDuration(7.5 * HOUR), "۷ ساعت و نیم", "fmtDuration 7.5h");
  eq(H.fmtDuration(45 * MIN), "۴۵ دقیقه", "fmtDuration 45m");
  eq(H.fmtClock(at(2026, 12, 31, 15, 5)), "۱۵:۰۵", "fmtClock Persian digits");

  // shell + service worker wiring
  const html15 = fs.readFileSync(path.join(ROOT, "index.html"), "utf-8");
  ok(html15.includes('id="tabHalMan"') && html15.includes("حال من"), "حال من tab exists in the shell");
  ok(html15.includes('id="panelHalMan"') && html15.includes('aria-controls="panelHalMan"'),
    "حال من panel + aria wiring in the shell");
  const sw15 = fs.readFileSync(path.join(ROOT, "sw.js"), "utf-8");
  ok(sw15.includes("rozaneh-v16"), "service worker cache bumped to v16");
  ok(sw15.includes("src/lib/halman.js") && sw15.includes("src/components/HalMan.js"),
    "new files precached for offline");
  const css15 = fs.readFileSync(path.join(ROOT, "styles.css"), "utf-8");
  ok(css15.includes(".hm-glass-fill") && css15.includes("#2f9be8"), "water glasses fill blue");
  ok(css15.includes(".hm-mood.on") && css15.includes(".hm-act.on"), "selected mood/activity highlighted");
  ok(css15.includes(".hm-cal-cell.hm-p2") && css15.includes(".hm-cal-cell.hm-m2"), "mood calendar colour classes exist");

  // tab switching with three tabs; original boolean semantics unchanged
  setTab("halman");
  eq(doc.getElementById("tabHalMan").getAttribute("aria-selected"), "true", "حال من tab aria-selected=true");
  eq(doc.getElementById("tabCal").getAttribute("aria-selected"), "false", "calendar tab deselected");
  ok(doc.getElementById("panelHalMan").classList.contains("on"), "حال من panel shown");
  ok(!doc.getElementById("panelCal").classList.contains("on"), "calendar panel hidden");
  openSettings();
  ok(!doc.getElementById("panelHalMan").classList.contains("on"), "settings hides حال من panel");
  eq(doc.getElementById("tabHalMan").getAttribute("aria-selected"), "false", "no tab selected in settings (حال من too)");
  setTab(false);
  ok(doc.getElementById("panelCal").classList.contains("on"), "back to calendar still works");
  setTab(true);
  ok(doc.getElementById("panelPrice").classList.contains("on"), "prices tab still works");
  setTab(false);

  // DOM render with seeded data (relative to real now)
  {
    const now = Date.now();
    const seed = H.emptyData();
    H.tapActivity(seed, "Sleeping", "sleepy", now - 26 * HOUR);
    H.tapActivity(seed, "Coffee", "good", now - 18 * HOUR);
    H.tapActivity(seed, "Working", "good", now - 2 * HOUR);
    H.setWater(seed, H.dayKey(new Date(now)), 5);
    H.addNote(seed, "یادداشت آزمایشی", now - HOUR);
    seed.lastMood = "good";
    localStorage.setItem(H.HALMAN_KEY, JSON.stringify(seed));
    initHalMan();
    const logHtml = doc.getElementById("hmLog").innerHTML;
    ok(logHtml.includes("😍") && logHtml.includes("عاشق"), "mood grid renders emojis + Persian labels");
    ok(logHtml.includes("Working") && logHtml.includes("Sleeping"), "activity chips render in English");
    ok(doc.getElementById("hmNow").innerHTML.includes("Working"), "current activity shown");
    const waterHtml = doc.getElementById("hmWater").innerHTML;
    eq((waterHtml.match(/hm-glass full/g) || []).length, 5, "5 glasses filled");
    eq((waterHtml.match(/data-glass=/g) || []).length, 8, "8 glasses for goal 8");
    ok(doc.getElementById("hmNoteList").innerHTML.includes("یادداشت آزمایشی"), "note listed");
    const repHtml = doc.getElementById("hmReport").innerHTML;
    ok(repHtml.includes("hm-chart-bar"), "report chart bars render");
    ok(repHtml.includes("میانگین خواب"), "report average sleep renders");
    ok(doc.getElementById("hmCal").innerHTML.includes("hm-cal-cell"), "mood calendar renders");
    ok(doc.getElementById("hmBackup").innerHTML.includes("دانلود پشتیبان"), "backup export button renders");
    // tap a glass → fills one more
    const glasses = doc.getElementById("hmWater").querySelectorAll("[data-glass]");
    glasses[5].click();
    eq((doc.getElementById("hmWater").innerHTML.match(/hm-glass full/g) || []).length, 6,
      "tapping an empty glass fills it");
    // tap a mood → becomes selected
    const moods = doc.getElementById("hmLog").querySelectorAll("[data-mood]");
    moods.find((b) => b.getAttribute("data-mood") === "laugh").click();
    ok(doc.getElementById("hmLog").innerHTML.includes('data-mood="laugh"'), "mood grid re-renders after tap");
    eq(JSON.parse(localStorage.getItem(H.HALMAN_KEY)).lastMood, "laugh", "selected mood persisted");
    // tap a different activity → it becomes current
    const acts = doc.getElementById("hmLog").querySelectorAll("[data-act]");
    acts.find((b) => b.getAttribute("data-act") === "Music").click();
    ok(doc.getElementById("hmNow").innerHTML.includes("Music"), "tapping an activity starts it");
    // tap it again → stops
    const acts2 = doc.getElementById("hmLog").querySelectorAll("[data-act]");
    acts2.find((b) => b.getAttribute("data-act") === "Music").click();
    ok(doc.getElementById("hmNow").innerHTML.includes("ثبت نشده"), "tapping it again stops it");
    localStorage.removeItem(H.HALMAN_KEY);
  }
}

console.log(`\nHARNESS: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
