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
const { setTab } = await import("../src/components/Tabs.js");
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

/* ---------- 3. Quotes: exact list, order and counts ---------- */
{
  eq(QUOTES.length, 130, "quote list has 130 entries");
  const counts = {};
  QUOTES.forEach(([, a]) => { counts[a] = (counts[a] || 0) + 1; });
  eq(counts["حافظ"], 45, "45 Hafez");
  eq(counts["سعدی"], 33, "33 Saadi");
  eq(counts["مولوی"], 22, "22 Molavi");
  eq(counts["فردوسی"], 7, "7 Ferdowsi");
  eq(counts["خیام"], 5, "5 Khayyam");
  eq(counts["بیدل دهلوی"], 1, "1 Bidel");
  const prose = QUOTES.length - (45 + 33 + 22 + 7 + 5 + 1);
  eq(prose, 17, "17 prose sayings/proverbs");
  eq(QUOTES[0][0], "تا مرد سخن نگفته باشد\nعیب و هنرش نهفته باشد", "first quote unchanged");
  eq(QUOTES[0][1], "سعدی", "first quote author unchanged");
  eq(QUOTES[129][1], "حافظ", "last quote author unchanged");
  ok(QUOTES.some(([t]) => t.includes("بهترین زمان برای کاشتن درخت")), "glued proverb entry present");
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
  ok(grid.includes("cell today"), "today cell highlighted (cell also carries .sel)");
  ok(grid.includes(`<span class="jd">${fa(state.todayJ.jd)}</span>`), "today cell shows today's Jalali day");
  eq(doc.getElementById("heroMonth").textContent, MONTHS[state.view.jm - 1] + " " + fa(state.view.jy), "hero month caption");
  ok(doc.getElementById("detail").innerHTML.includes("۱۳ رجب ۱۴۴۸ قمری"), "detail shows Hijri date 13 Rajab 1448");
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

console.log(`\nHARNESS: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
