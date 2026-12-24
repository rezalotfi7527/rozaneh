/* Old-vs-new render equivalence: runs the ORIGINAL single-file script (from
   the backup) in a vm context and the NEW component modules in this process,
   both against the SAME fixture price data and the SAME stub DOM, then
   compares every rendered surface. Any difference = the refactor changed
   behavior. Usage: node tests/equiv.mjs (exit 0 = identical) */
import fs from "node:fs";
import vm from "node:vm";
import { createDocument, createLocalStorage, setupStaticStubs, StubEl, sleep } from "./stub-dom.mjs";

const ORIG = "/tmp/rozaneh-backup-20261223/index.html";
const FIX = "/tmp/rozaneh-fixtures";

const nabz = JSON.parse(fs.readFileSync(`${FIX}/nabz.json`, "utf-8"));
const popular = JSON.parse(fs.readFileSync(`${FIX}/popular.json`, "utf-8"));
const binance = JSON.parse(fs.readFileSync(`${FIX}/binance.json`, "utf-8"));

function syntheticHistory(){
  const data = [];
  const base = Date.parse("2026-12-23T00:00:00Z");
  for (let i = 29; i >= 0; i--) {
    const t = new Date(base - i * 864e5).toISOString().slice(0, 10);
    const close = 288000 - i * 100;
    data.push({ t, close, high: close + 500, low: close - 500 });
  }
  return { data };
}

function fixtureFetch(url){
  const u = String(url);
  let data;
  if (u.includes("nabz/main/market.json")) data = nabz;
  else if (u.includes("data/popular.json")) data = popular;
  else if (u.includes("data/binance.json")) data = binance;
  else if (u.includes("/data/history/")) {
    // delay history so loadChanges cannot race the comparison
    return new Promise((res) => setTimeout(() => res({ ok: true, json: async () => syntheticHistory() }), 5000));
  } else throw new Error("unexpected fetch: " + u);
  return Promise.resolve({ ok: true, json: async () => data });
}

let pass = 0, fail = 0;
function ok(cond, name, extra = ""){
  if (cond) { pass++; console.log("PASS", name); }
  else { fail++; console.log("FAIL", name, extra); }
}
function compare(name, a, b){
  if (a === b) { pass++; console.log("PASS", name); }
  else {
    fail++;
    console.log("FAIL", name);
    console.log("  OLD:", JSON.stringify(a)?.slice(0, 400));
    console.log("  NEW:", JSON.stringify(b)?.slice(0, 400));
  }
}
/* The occasions dataset was rebuilt 2026-12-25 from time.ir (see
   scripts/gen-occasions.mjs): many more events than the old hand-written
   lists, so the grid's event dots and the detail's event block differ by
   design. Normalize those parts out before comparing, and assert the new
   events separately below. */
// detail HTML = date lines + event block (or "no events" note): keep only
// the date lines, which must be identical.
function stripEvents(html){ return html.split('<div class="ev">')[0].split('<div class="noev">')[0]; }
// grid cells carry a visible or hidden event dot: collapse both to one form.
function normGrid(html){ return html.replace(/<span class="dot"[^>]*><\/span>/g, '<span class="dot"></span>'); }
function countDots(html){ return (html.match(/<span class="dot"><\/span>/g) || []).length; }

function capture(doc){
  const g = (id) => doc.getElementById(id);
  return {
    scene: g("scene").innerHTML,
    heroMonth: g("heroMonth").textContent,
    heroSub: g("heroSub").textContent,
    grid: g("grid").innerHTML,
    detail: g("detail").innerHTML,
    todayFa: g("todayFa").textContent,
    todayGreg: g("todayGreg").textContent,
    quoteText: g("quoteText").textContent,
    quoteWho: g("quoteWho").textContent,
    pgrid: g("pgrid").innerHTML,
    addPanel: g("addPanel").innerHTML,
    asof: g("asof").textContent,
    priceSrc: g("priceSrc").textContent,
    convOut: g("convOut").innerHTML,
    goDay: g("goDay").innerHTML,
    goDayVal: g("goDay").value,
    goMonth: g("goMonth").innerHTML,
    goYear: g("goYear").innerHTML,
  };
}

async function waitAsof(doc, timeoutMs = 15000){
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const t = doc.getElementById("asof").textContent;
    if (t && t.startsWith("Prices in Toman")) return t;
    await sleep(50);
  }
  throw new Error("asof never updated: " + doc.getElementById("asof").textContent);
}

/* ---------- OLD run (vm) ---------- */
const oldHtml = fs.readFileSync(ORIG, "utf-8");
const oldJs = oldHtml.split("<script>\n")[1].split("\n</script>")[0];
const doc1 = createDocument();
setupStaticStubs(doc1);
const sandbox = {
  document: doc1,
  localStorage: createLocalStorage(),
  fetch: fixtureFetch,
  navigator: {},
  window: { addEventListener(){} },
  setInterval: () => 0,
  setTimeout,
  console,
};
vm.createContext(sandbox);
vm.runInContext(oldJs, sandbox);
await waitAsof(doc1);
const oldCap = capture(doc1);

/* ---------- NEW run (ES modules) ---------- */
const doc2 = createDocument();
setupStaticStubs(doc2);
globalThis.document = doc2;
globalThis.localStorage = createLocalStorage();
globalThis.fetch = fixtureFetch;
await import("../src/main.js");
await waitAsof(doc2);
const newCap = capture(doc2);

for (const k of Object.keys(oldCap)) {
  // the daily-quote list was rebuilt 2026-12-24 (65 poems + 65 sayings,
  // alternating, no proverbs) — the text differs by design, like the chart
  // colors below; assert it renders instead of comparing it.
  if (k === "quoteText" || k === "quoteWho") continue;
  // the occasions dataset was rebuilt 2026-12-25 from time.ir — the grid
  // dots and the detail's event block differ by design; compare the
  // event-independent parts (see stripEvents/normGrid above).
  if (k === "grid") { compare("initial grid (event dots normalized)", normGrid(oldCap[k]), normGrid(newCap[k])); continue; }
  if (k === "detail") { compare("initial detail (events stripped)", stripEvents(oldCap[k]), stripEvents(newCap[k])); continue; }
  compare("initial " + k, oldCap[k], newCap[k]);
}
ok(newCap.quoteText.length > 10, "new daily quote renders");
ok(newCap.quoteWho.length > 0, "new daily quote has an author");
// the new dataset must contain Christmas, which the old hand-written lists
// were missing entirely (render-level check lives in the harness, section
// 12, since the equiv run's "today" depends on the VM clock).
const { OCC_GREG } = await import("../src/data/occasions.js");
ok((OCC_GREG["12/25"] || []).includes("جشن کریسمس"), "dataset: Christmas (جشن کریسمس) on 12/25");
ok((OCC_GREG["1/1"] || []).includes("جشن آغاز سال نو میلادی"), "dataset: New Year's Day on 1/1");
ok(countDots(newCap.grid) > countDots(oldCap.grid), "new grid has more event dots than old (" + countDots(newCap.grid) + " vs " + countDots(oldCap.grid) + ")");

/* ---------- interaction 1: click day 5 ---------- */
{
  const c1 = doc1.getElementById("grid").querySelectorAll("[data-d]").find((c) => c.getAttribute("data-d") === "5");
  const c2 = doc2.getElementById("grid").querySelectorAll("[data-d]").find((c) => c.getAttribute("data-d") === "5");
  c1.click(); c2.click();
  compare("click day 5: grid (event dots normalized)", normGrid(doc1.getElementById("grid").innerHTML), normGrid(doc2.getElementById("grid").innerHTML));
  compare("click day 5: detail (events stripped)", stripEvents(doc1.getElementById("detail").innerHTML), stripEvents(doc2.getElementById("detail").innerHTML));
  // day 5 of Dey 1405: the new dataset adds the Bam earthquake (from
  // time.ir); the old list only had the safety day.
  ok(doc2.getElementById("detail").innerHTML.includes("بم"), "day 5 detail shows the Bam earthquake (زلزلهٔ بم) from time.ir");
  compare("click day 5: sel", sandbox.sel.jd, (await import("../src/state.js")).state.sel.jd);
}

/* ---------- interaction 2: go-to-date clamp (Bahman 31 -> 30) ---------- */
{
  for (const doc of [doc1, doc2]) {
    doc.getElementById("goMonth").value = "11";
    doc.getElementById("goYear").value = "1405";
    doc.getElementById("goDay").value = "31";
  }
  sandbox.syncGo();
  const { syncGo } = await import("../src/components/GoToDate.js");
  syncGo();
  compare("go-to-date Bahman: goDay options", doc1.getElementById("goDay").innerHTML, doc2.getElementById("goDay").innerHTML);
  compare("go-to-date Bahman: goDay value", doc1.getElementById("goDay").value, doc2.getElementById("goDay").value);
}

/* ---------- interaction 3: remove Euro with ×, re-add from panel ---------- */
{
  const rm1 = doc1.getElementById("pgrid").querySelectorAll("[data-rm]").find((r) => r.getAttribute("data-rm") === "eur");
  const rm2 = doc2.getElementById("pgrid").querySelectorAll("[data-rm]").find((r) => r.getAttribute("data-rm") === "eur");
  rm1.click(); rm2.click();
  compare("remove Euro: pgrid", doc1.getElementById("pgrid").innerHTML, doc2.getElementById("pgrid").innerHTML);
  const add1 = doc1.getElementById("addPanel").querySelectorAll("[data-add]").find((a) => a.getAttribute("data-add") === "eur");
  const add2 = doc2.getElementById("addPanel").querySelectorAll("[data-add]").find((a) => a.getAttribute("data-add") === "eur");
  add1.click(); add2.click();
  compare("re-add Euro: pgrid", doc1.getElementById("pgrid").innerHTML, doc2.getElementById("pgrid").innerHTML);
}

/* ---------- interaction 4: chart (fixture history, 5s delay) ---------- */
{
  const card1 = new StubEl(doc1, "");
  card1.setAttribute("data-chart", "usd");
  const card2 = new StubEl(doc2, "");
  card2.setAttribute("data-chart", "usd");
  sandbox.openChart("usd", card1);
  const { openChart } = await import("../src/components/ChartModal.js");
  openChart("usd", card2);
  await sleep(6000);
  // the chart SVG differs ONLY by the intentional fix-5 colors
  // (#ff453a -> #b3261e, #30d158 -> #12805c); normalize them to compare
  // geometry and data, then assert the new colors separately.
  const newSvgNorm = doc2.getElementById("chartSvg").innerHTML
    .replaceAll("#b3261e", "#ff453a").replaceAll("#12805c", "#30d158");
  compare("chart: svg (geometry/data, colors normalized)", doc1.getElementById("chartSvg").innerHTML, newSvgNorm);
  ok(doc2.getElementById("chartSvg").innerHTML.includes("#b3261e"), "chart: new line uses darker red #b3261e");
  compare("chart: stats", doc1.getElementById("chartStats").innerHTML, doc2.getElementById("chartStats").innerHTML);
  compare("chart: sel", doc1.getElementById("chartSel").innerHTML, doc2.getElementById("chartSel").innerHTML);
  compare("chart: note", doc1.getElementById("chartNote").textContent, doc2.getElementById("chartNote").textContent);
}

console.log(`\nEQUIV: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
