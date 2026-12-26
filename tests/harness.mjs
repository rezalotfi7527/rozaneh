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

console.log(`\nHARNESS: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
