/* Generator for src/data/occasions.js — the bundled, offline calendar-occasions
   dataset for Rozaneh. Run: node scripts/gen-occasions.mjs (from the repo root).
   No network needed: it reads the time.ir yearly snapshots stored in
   scripts/timeir-snapshots/ (Jalali 1403–1409, fetched once from time.ir's own
   yearly-calendar endpoint and stripped to the fields used here).

   SOURCES
   - time.ir (official Iranian calendar, Geophysics Institute of the
     University of Tehran, republished at time.ir): PRIMARY source for
     (a) Jalali occasions, (b) Hijri occasions, (c) Gregorian world days
     (incl. Christmas, New Year's Day, Valentine's Day). Where it disagrees
     with the old hand-written lists, time.ir wins.
   - date-holidays (@date/holidays-us, data from Wikipedia): Easter Sunday
     only (Western computus), 2025–2030. Everything US-specific from that
     library was deliberately NOT used (Thanksgiving, July 4th, Memorial
     Day, Labor Day, Halloween, etc. are out of scope for this app).
   - Retained from the old hand-written lists (real occasions time.ir omits;
     originally transcribed from the official Iranian calendar): 33 Jalali,
     5 Hijri, 5 world — listed below with reasons. Deleting them (e.g.
     Student Day, 16 Azar) would make the calendar worse.
   - CORRECTION: «روز تربیت بدنی و ورزش» is 26 Mehr (7/26), not 24 Mehr —
     the old list had it wrong; verified against the official calendar
     (Geophysics Institute / Ministry of Sports sources).

   MOVABLE OCCASIONS (dated map, Gregorian YYYY-MM-DD, 2025–2030/31)
   Only included when the source gives them as computed dates, or when a
   rule is VERIFIED against the source's own dates (the generator asserts
   the rule reproduces the sourced dates before applying it to other years):
   - Chaharshanbe Suri: last Tuesday of Esfand (rule reproduces time.ir's
     1403/12/28 and 1404/12/26). Covers Jalali 1403–1409 → Gregorian
     2025–2031.
   - World Philosophy Day: 3rd Thursday of November (rule reproduces
     time.ir's 2024-11-21), 2025–2030.
   - Programmer's Day: 256th day of the year (rule reproduces time.ir's
     2026-09-13), 2025–2030.
   - Easter Sunday: table from date-holidays, 2025–2030.

   HIJRI ±1 DAY: time.ir's Hijri dates and the app's formula Hijri can
   differ by a day (the app already warns about this). The source's own
   Hijri month/day is used as-is. «شب قدر» is listed by time.ir on 9/18
   and 9/22 and by tradition on 9/19, 9/21, 9/23 — all are kept.
   «شهادت امام محمّد تقی» falls on the last day of Dhu al-Qadah (29 or 30
   by year), so it is kept on both 11/29 and 11/30.

   TITLE NORMALIZATION (mechanical, documented): time.ir sometimes glues
   «روز» to the next word («روزجهانی», «روزملی», «روزبزرگداشت») and uses
   double spaces — a space is inserted and whitespace collapsed. Titles
   joined by «؛» are separate occasions and are split into separate entries
   (the app renders one line per entry). Nothing else is changed. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { toGreg, monthLen } from "../src/lib/jalaali.js";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SNAP = path.join(ROOT, "scripts", "timeir-snapshots");
const OUT = path.join(ROOT, "src", "data", "occasions.js");

function normTitle(t){
  return t.replace(/روزجهانی/g, "روز جهانی")
          .replace(/روزملی/g, "روز ملی")
          .replace(/روزبزرگداشت/g, "روز بزرگداشت")
          .replace(/\s+/g, " ").trim();
}
function splitTitles(t){ return normTitle(t).split("؛").map((s) => s.trim()).filter(Boolean); }
function add(map, key, titles){
  if (!map[key]) map[key] = [];
  for (const t of titles) if (!map[key].includes(t)) map[key].push(t);
}
function sortKeys(map){
  const out = {};
  for (const k of Object.keys(map).sort((a, b) => {
    const [am, ad] = a.split("/").map(Number), [bm, bd] = b.split("/").map(Number);
    return am - bm || ad - bd;
  })) out[k] = map[k];
  return out;
}

/* ---------- 1. time.ir snapshots: union across Jalali 1403–1409 ---------- */
const jalali = {}, hijri = {}, greg = {}, holidayKeys = new Set();
const YEARS = [1403, 1404, 1405, 1406, 1407, 1408, 1409];
for (const y of YEARS) {
  const events = JSON.parse(fs.readFileSync(path.join(SNAP, `${y}.json`), "utf-8"));
  for (const e of events) {
    const titles = splitTitles(e.title);
    if (e.base === 0) {
      add(jalali, `${e.jm}/${e.jd}`, titles);
      if (e.is_holiday) holidayKeys.add(`${e.jm}/${e.jd}`);
    } else if (e.base === 2) {
      add(hijri, `${e.hm}/${e.hd}`, titles);
    } else if (e.base === 1) {
      add(greg, `${e.gm}/${e.gd}`, titles);
    }
  }
}

/* ---------- 2. Retained hand-written entries time.ir omits ---------- */
// Jalali: real official-calendar occasions absent from time.ir's yearly
// lists (verified by grepping the raw snapshots). The 7/26 entry corrects
// the old list's wrong 7/24 for روز تربیت بدنی و ورزش (official: 26 Mehr).
const RETAIN_JALALI = {
  "2/2": ["سالروز تأسیس سپاه پاسداران"],
  "2/9": ["روز شوراها"],
  "3/20": ["روز صنایع دستی"],
  "3/27": ["روز جهاد کشاورزی"],
  "3/29": ["درگذشت دکتر علی شریعتی"],
  "3/31": ["شهادت دکتر مصطفی چمران"],
  "4/1": ["روز اصناف"],
  "4/16": ["روز مالیات"],
  "5/9": ["روز اهدای خون"],
  "5/26": ["آغاز بازگشت آزادگان به میهن"],
  "6/4": ["روز کارمند"],
  "6/13": ["روز تعاون"],
  "6/17": ["قیام ۱۷ شهریور"],
  "7/5": ["شکست حصر آبادان"],
  "7/23": ["روز عصای سفید"],
  "7/26": ["روز تربیت بدنی و ورزش"],
  "8/8": ["شهادت محمدحسین فهمیده — روز نوجوان"],
  "8/14": ["روز فرهنگ عمومی"],
  "9/9": ["روز مجلس"],
  "9/12": ["روز قانون اساسی"],
  "9/16": ["روز دانشجو"],
  "9/26": ["روز حمل‌ونقل"],
  "10/5": ["روز ایمنی در برابر زلزله"],
  "10/7": ["تشکیل نهضت سوادآموزی"],
  "10/9": ["روز بصیرت و میثاق امت با ولایت"],
  "10/19": ["قیام ۱۹ دی مردم قم"],
  "10/26": ["فرار شاه از کشور"],
  "11/14": ["روز فناوری فضایی"],
  "11/29": ["قیام مردم تبریز"],
  "12/8": ["روز امور تربیتی"],
  "12/14": ["روز احسان و نیکوکاری"],
  "12/22": ["روز بزرگداشت شهدا"],
};
// Hijri: Islamic New Year and Ramadan start are not listed by time.ir;
// the Qadr nights are kept on the traditional 19/21/23 (time.ir lists
// شب قدر on 9/18 and 9/22 — the ±1-day Hijri difference).
const RETAIN_HIJRI = {
  "1/1": ["آغاز سال هجری قمری"],
  "9/1": ["آغاز ماه مبارک رمضان"],
  "9/19": ["ضربت خوردن امام علی (ع) — شب قدر"],
  "9/21": ["شهادت امام علی (ع) — شب قدر"],
  "9/23": ["شب قدر"],
};
// World: real UN observances time.ir omits.
const RETAIN_GREG = {
  "4/23": ["روز جهانی کتاب"],
  "5/15": ["روز جهانی خانواده"],
  "6/21": ["روز جهانی موسیقی"],
  "8/12": ["روز جهانی جوانان"],
  "9/8": ["روز جهانی سوادآموزی"],
};
for (const [k, v] of Object.entries(RETAIN_JALALI)) add(jalali, k, v);
for (const [k, v] of Object.entries(RETAIN_HIJRI)) add(hijri, k, v);
for (const [k, v] of Object.entries(RETAIN_GREG)) add(greg, k, v);

// 9/19 and 9/21: the retained title carries the شب قدر label for the same
// occasion time.ir lists bare — drop the bare duplicate so the day does
// not show the same occasion twice.
if (hijri["9/19"]) hijri["9/19"] = hijri["9/19"].filter((t) => t !== "ضربت خوردن حضرت علی (ع)");
if (hijri["9/21"]) hijri["9/21"] = hijri["9/21"].filter((t) => t !== "شهادت حضرت علی (ع)");

// Imam Jawad's martyrdom is on the LAST day of Dhu al-Qadah (29 or 30
// depending on the year); time.ir lists it on 11/29 (1403–1405) and 11/30
// (1406–1409) — keep it on both so it shows whichever the year has.
if (hijri["11/29"]) add(hijri, "11/30", hijri["11/29"]);

/* ---------- 3. Movable occasions: dated map (Gregorian YYYY-MM-DD) ---------- */
const dated = {};
function addDated(iso, title, tag, cls){ (dated[iso] ||= []).push([title, tag, cls]); }
function iso(gy, gm, gd){ return `${gy}-${String(gm).padStart(2, "0")}-${String(gd).padStart(2, "0")}`; }

// Chaharshanbe Suri — last Tuesday of Esfand. Rule check: must reproduce
// time.ir's own dates (1403/12/28 -> 2025-03-18, 1404/12/26 -> 2026-03-17).
function lastTuesdayOfEsfand(jy){
  for (let jd = monthLen(jy, 12); jd >= 1; jd--) {
    const g = toGreg(jy, 12, jd);
    if (new Date(g.gy, g.gm - 1, g.gd).getDay() === 2) return g;
  }
  throw new Error("no Tuesday in Esfand " + jy);
}
{
  const c1403 = lastTuesdayOfEsfand(1403), c1404 = lastTuesdayOfEsfand(1404);
  if (iso(c1403.gy, c1403.gm, c1403.gd) !== "2025-03-18") throw new Error("Chaharshanbe Suri rule fails for 1403");
  if (iso(c1404.gy, c1404.gm, c1404.gd) !== "2026-03-17") throw new Error("Chaharshanbe Suri rule fails for 1404");
  for (const jy of YEARS) {
    const g = lastTuesdayOfEsfand(jy);
    addDated(iso(g.gy, g.gm, g.gd), "چهارشنبه‌سوری", "رویداد", "");
  }
}
// World Philosophy Day — 3rd Thursday of November. Rule check: time.ir
// lists it on 2024-11-21 (the 3rd Thursday of Nov 2024).
function thirdThursdayNov(gy){
  let thursdays = 0;
  for (let d = 1; d <= 30; d++) if (new Date(gy, 10, d).getDay() === 4 && ++thursdays === 3) return d;
  throw new Error("no 3rd Thursday in Nov " + gy);
}
if (thirdThursdayNov(2024) !== 21) throw new Error("Philosophy Day rule fails for 2024");
for (const gy of [2025, 2026, 2027, 2028, 2029, 2030])
  addDated(iso(gy, 11, thirdThursdayNov(gy)), "روز جهانی فلسفه", "جهانی", "w");
// Programmer's Day — 256th day of the year. Rule check: time.ir lists it
// on 2026-09-13 (2026 is not a leap year: day 256 = Sep 13).
function day256(gy){
  const leap = (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0;
  return iso(gy, 9, leap ? 12 : 13);
}
if (day256(2026) !== "2026-09-13") throw new Error("Programmer's Day rule fails for 2026");
for (const gy of [2025, 2026, 2027, 2028, 2029, 2030])
  addDated(day256(gy), "روز گرامیداشت برنامه نویسان", "جهانی", "w");
// Easter Sunday — Western computus, from date-holidays (@date/holidays-us),
// verified 2025–2030. (Christmas is a fixed date and comes from time.ir.)
const EASTER = { 2025: "2025-04-20", 2026: "2026-04-05", 2027: "2027-03-28", 2028: "2028-04-16", 2029: "2029-04-01", 2030: "2030-04-21" };
for (const [gy, d] of Object.entries(EASTER)) addDated(d, "عید پاک", "جهانی", "w");

/* ---------- 4. Holidays: union of time.ir's base-0 is_holiday keys ---------- */
// Stable across all 7 years except 12/30, which is a holiday only in leap
// years (1403, 1408) — the key only applies when Esfand has 30 days.
const holidays = {};
for (const k of [...holidayKeys].sort((a, b) => {
  const [am, ad] = a.split("/").map(Number), [bm, bd] = b.split("/").map(Number);
  return am - bm || ad - bd;
})) holidays[k] = 1;

/* ---------- 5. Write src/data/occasions.js ---------- */
const J = sortKeys(jalali), H = sortKeys(hijri), G = sortKeys(greg);
const D = {};
for (const k of Object.keys(dated).sort()) D[k] = dated[k];
const counts = {
  jalali: Object.values(J).flat().length, jalaliKeys: Object.keys(J).length,
  hijri: Object.values(H).flat().length, hijriKeys: Object.keys(H).length,
  greg: Object.values(G).flat().length, gregKeys: Object.keys(G).length,
  dated: Object.values(D).flat().length, datedKeys: Object.keys(D).length,
};
const header = `/* Occasions (رویدادها) — GENERATED by scripts/gen-occasions.mjs, do not edit by hand.
   Sources: time.ir official Iranian calendar snapshots, Jalali 1403–1409
   (scripts/timeir-snapshots/); Easter Sunday 2025–2030 from date-holidays
   (@date/holidays-us). Retained real occasions time.ir omits are documented
   in the generator. Bundled static data — works offline (precached by the
   service worker). No runtime fetch for events.
   Counts: Jalali ${counts.jalali} entries on ${counts.jalaliKeys} days; Hijri ${counts.hijri} on ${counts.hijriKeys};
   world ${counts.greg} on ${counts.gregKeys}; dated (movable) ${counts.dated} on ${counts.datedKeys} dates.
   Regenerate: node scripts/gen-occasions.mjs */
`;
const body = `export const OCC_JALALI=${JSON.stringify(J)};
export const OCC_HIJRI=${JSON.stringify(H)};
export const OCC_GREG=${JSON.stringify(G)};
export const OCC_DATED=${JSON.stringify(D)};
export const OCC_HOLIDAYS=${JSON.stringify(holidays)};
`;
fs.writeFileSync(OUT, header + body, "utf-8");
console.log("wrote", OUT);
console.log("Jalali:", counts.jalali, "entries /", counts.jalaliKeys, "days");
console.log("Hijri:", counts.hijri, "entries /", counts.hijriKeys, "days");
console.log("World:", counts.greg, "entries /", counts.gregKeys, "days");
console.log("Dated:", counts.dated, "entries /", counts.datedKeys, "dates");
console.log("Holidays:", Object.keys(holidays).join(", "));
console.log("Christmas 2026-12-25 (12/25):", JSON.stringify(G["12/25"]));
console.log("Nowruz (1/1):", JSON.stringify(J["1/1"]));
console.log("Chaharshanbe Suri dates:", Object.entries(D).filter(([, v]) => v[0][0] === "چهارشنبه‌سوری").map(([k]) => k).join(", "));
console.log("Easter dates:", Object.entries(D).filter(([, v]) => v[0][0] === "عید پاک").map(([k]) => k).join(", "));
