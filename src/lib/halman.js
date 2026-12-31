/* «حال من» (Hal-e Man) — personal mood / activity / sleep / water / notes.
   Everything lives in localStorage on the user's phone; Rozaneh has no
   server or accounts, so nothing here ever leaves the device (the backup
   export is a file the user saves themselves).

   State model (Reza's design, 2026-12-31): tapping an activity starts it
   at that moment; tapping the same activity again stops it. Durations are
   computed between entries — tap Working at 08:00, tap Sleeping at 15:00,
   and the app knows he worked 7 hours. If he starts something new more
   than 15 minutes after the previous activity stopped, the app asks what
   he was doing in the gap (his choice) and only records what he picks —
   gaps he skips stay unrecorded, never invented.

   This module is pure logic (data + now in, results out) so the harness
   can test it in Node; HalMan.js does the rendering. */
import { toJalaali, toGreg, monthLen } from "./jalaali.js";
import { MONTHS, WEEK } from "../data/calendar.js";
import { fa } from "./format.js";

export const HALMAN_KEY = "rozaneh-halman";
export const GAP_MIN_MS = 15 * 60 * 1000;

/* Mood grid (Zeydi-style, from Reza's screenshot) with Persian labels and
   a positivity score (-2..+2) used only for the report/calendar colours. */
export const MOODS = [
  { id: "love",     emoji: "😍", label: "عاشق",      score: 2 },
  { id: "laugh",    emoji: "😆", label: "خندون",     score: 2 },
  { id: "cool",     emoji: "😎", label: "باحال",     score: 1.5 },
  { id: "good",     emoji: "🙂", label: "خوب",       score: 1 },
  { id: "meh",      emoji: "😐", label: "معمولی",    score: 0 },
  { id: "sad",      emoji: "😢", label: "ناراحت",    score: -1.5 },
  { id: "angry",    emoji: "😡", label: "عصبانی",    score: -2 },
  { id: "sleepy",   emoji: "😴", label: "خواب‌آلود", score: -0.5 },
  { id: "sick",     emoji: "🤒", label: "مریض",      score: -1.5 },
  { id: "hungry",   emoji: "😋", label: "گرسنه",     score: 0.5 },
  { id: "silly",    emoji: "🤪", label: "شیطون",     score: 1.5 },
  { id: "party",    emoji: "🥳", label: "مهمونی",    score: 2 },
  { id: "devil",    emoji: "😈", label: "بدجنس",     score: 0.5 },
  { id: "missing",  emoji: "🥺", label: "دلتنگ",     score: -1 },
  { id: "calm",     emoji: "🧘", label: "آروم",      score: 1.5 },
  { id: "freezing", emoji: "🥶", label: "یخ‌زده",    score: -1 },
  { id: "tired",    emoji: "😫", label: "خسته",      score: -1.5 },
  { id: "hot",      emoji: "🥵", label: "گرمازده",   score: -1 },
  { id: "shocked",  emoji: "😱", label: "شوکه",      score: -1.5 },
  { id: "thinking", emoji: "🤔", label: "متفکر",     score: 0 },
];
export function moodById(id){ return MOODS.find(function(m){ return m.id === id; }) || null; }

/* Activity chips stay in English (Reza: «همون انگلیسی هم باشن بد نیست»).
   Sleeping is required — his own example taps it. */
export const ACTIVITIES = [
  { name: "Watching TV", icon: "📺" }, { name: "Driving", icon: "🚗" },
  { name: "Eating", icon: "🍽️" },     { name: "Showering", icon: "🚿" },
  { name: "Cleaning", icon: "🧹" },   { name: "Shopping", icon: "🛒" },
  { name: "Walking Dog", icon: "🐕" },{ name: "Drinks", icon: "🍻" },
  { name: "Coffee", icon: "☕" },     { name: "Traveling", icon: "✈️" },
  { name: "Studying", icon: "📚" },   { name: "On Call", icon: "📞" },
  { name: "Working", icon: "💻" },    { name: "Gym", icon: "🏋️" },
  { name: "Music", icon: "🎵" },      { name: "Gaming", icon: "🎮" },
  { name: "Friends", icon: "👥" },    { name: "Family", icon: "👨‍👩‍👧" },
  { name: "Resting", icon: "🛋️" },    { name: "Sleeping", icon: "😴" },
];
export function activityIcon(name){
  var a = ACTIVITIES.find(function(x){ return x.name === name; });
  return a ? a.icon : "•";
}

/* ---------- data shape ----------
   { entries: [{t, mood, act, end?}],   // sorted by t; end set when stopped
     water: {"2026-12-31": 5}, waterGoal: 8,
     notes: [{t, text}], lastMood: "good" } */
export function emptyData(){
  return { entries: [], water: {}, waterGoal: 8, notes: [], lastMood: null };
}
export function loadData(){
  try {
    var raw = localStorage.getItem(HALMAN_KEY);
    if (!raw) return emptyData();
    var d = JSON.parse(raw);
    return sanitize(d) || emptyData();
  } catch (e) { return emptyData(); }
}
export function saveData(data){
  try { localStorage.setItem(HALMAN_KEY, JSON.stringify(data)); } catch (e) {}
}
export function sanitize(d){
  if (!d || typeof d !== "object") return null;
  var out = emptyData();
  if (Array.isArray(d.entries)) {
    out.entries = d.entries.filter(function(e){
      return e && typeof e.t === "number" && typeof e.act === "string";
    }).map(function(e){
      var o = { t: e.t, mood: moodById(e.mood) ? e.mood : null, act: e.act };
      if (typeof e.end === "number" && e.end > e.t) o.end = e.end;
      return o;
    }).sort(function(a, b){ return a.t - b.t; });
  }
  if (d.water && typeof d.water === "object") {
    Object.keys(d.water).forEach(function(k){
      var v = d.water[k];
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === "number" && v >= 0) out.water[k] = Math.floor(v);
    });
  }
  if (typeof d.waterGoal === "number") out.waterGoal = Math.min(12, Math.max(4, Math.round(d.waterGoal)));
  if (Array.isArray(d.notes)) {
    out.notes = d.notes.filter(function(n){
      return n && typeof n.t === "number" && typeof n.text === "string" && n.text.trim();
    }).map(function(n){ return { t: n.t, text: n.text }; })
      .sort(function(a, b){ return b.t - a.t; });
  }
  if (moodById(d.lastMood)) out.lastMood = d.lastMood;
  return out;
}

/* ---------- state model ---------- */
export function currentEntry(data){
  var last = data.entries[data.entries.length - 1];
  return last && !last.end ? last : null;
}
/* Tap an activity. Returns {stopped:true} when the tap stopped the running
   activity, or {started:entry, gap:{from,to}|null} when it started one.
   A gap is reported when the previous activity stopped more than
   GAP_MIN_MS ago — the caller asks Reza what filled it. */
export function tapActivity(data, act, moodId, now){
  var cur = currentEntry(data);
  if (cur && cur.act === act) { cur.end = now; return { stopped: true }; }
  var gap = null;
  if (cur) {
    cur.end = now;
  } else {
    var last = data.entries[data.entries.length - 1];
    if (last && last.end && now - last.end > GAP_MIN_MS) gap = { from: last.end, to: now };
  }
  var entry = { t: now, mood: moodById(moodId) ? moodId : null, act: act };
  data.entries.push(entry);
  return { started: entry, gap: gap };
}
/* Reza answered the gap question: record that activity for the gap.
   Mood stays null — he told us what he was doing, not how he felt. */
export function fillGap(data, gap, act){
  var entry = { t: gap.from, mood: null, act: act, end: gap.to };
  var i = data.entries.findIndex(function(e){ return e.t > gap.from; });
  if (i === -1) data.entries.push(entry); else data.entries.splice(i, 0, entry);
  return entry;
}
/* All activity segments with resolved ends (running one ends at now). */
export function segments(data, now){
  return data.entries.map(function(e){
    var end = e.end || now;
    return { act: e.act, mood: e.mood, start: e.t, end: end, dur: Math.max(0, end - e.t) };
  });
}

/* ---------- days ---------- */
export function dayKey(date){
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") +
    "-" + String(date.getDate()).padStart(2, "0");
}
export function dayStart(key){
  var p = key.split("-").map(Number);
  return new Date(p[0], p[1] - 1, p[2]).getTime();
}
export function weekdayFa(date){ return WEEK[(date.getDay() + 1) % 7]; }
export function jalaliLabel(date){
  var j = toJalaali(date.getFullYear(), date.getMonth() + 1, date.getDate());
  return fa(j.jd) + " " + MONTHS[j.jm - 1];
}

/* Sleep per local day (ms), splitting Sleeping segments at midnight so a
   night's sleep counts toward both days it touches; naps add on top. */
export function sleepByDay(data, now){
  var out = {};
  segments(data, now).forEach(function(s){
    if (s.act !== "Sleeping") return;
    var t = s.start;
    while (t < s.end) {
      var d = new Date(t);
      var nextMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
      var chunkEnd = Math.min(s.end, nextMidnight);
      var k = dayKey(d);
      out[k] = (out[k] || 0) + (chunkEnd - t);
      t = chunkEnd;
    }
  });
  return out;
}
export function sleepToday(data, now){
  return sleepByDay(data, now)[dayKey(new Date(now))] || 0;
}

/* Activity durations (ms) clipped to [fromMs, toMs). */
export function activityDurations(data, fromMs, toMs, now){
  var out = {};
  segments(data, now).forEach(function(s){
    var a = Math.max(s.start, fromMs), b = Math.min(s.end, toMs);
    if (b > a) out[s.act] = (out[s.act] || 0) + (b - a);
  });
  return out;
}

/* ---------- water ---------- */
export function waterCount(data, key){ return data.water[key] || 0; }
export function setWater(data, key, count){
  count = Math.max(0, Math.floor(count));
  if (count === 0) delete data.water[key]; else data.water[key] = count;
  return count;
}
export function setWaterGoal(data, goal){
  data.waterGoal = Math.min(12, Math.max(4, Math.round(goal)));
  return data.waterGoal;
}

/* ---------- notes ---------- */
export function addNote(data, text, now){
  text = String(text || "").trim();
  if (!text) return null;
  var note = { t: now, text: text };
  data.notes.unshift(note);
  return note;
}
export function deleteNote(data, t){
  var i = data.notes.findIndex(function(n){ return n.t === t; });
  if (i === -1) return false;
  data.notes.splice(i, 1);
  return true;
}

/* ---------- report ---------- */
/* Days covered by a report period, oldest first, each {key, date}. */
export function periodDays(period, now){
  var days = [];
  var today = new Date(now);
  if (period === "month") {
    var j = toJalaali(today.getFullYear(), today.getMonth() + 1, today.getDate());
    for (var jd = 1; jd <= j.jd; jd++) {
      var g = toGreg(j.jy, j.jm, jd);
      var d = new Date(g.gy, g.gm - 1, g.gd);
      days.push({ key: dayKey(d), date: d });
    }
  } else { /* week: past 7 days including today */
    for (var i = 6; i >= 0; i--) {
      var d2 = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      days.push({ key: dayKey(d2), date: d2 });
    }
  }
  return days;
}

export function buildReport(data, period, now){
  var days = periodDays(period, now);
  var fromMs = dayStart(days[0].key);
  var toMs = dayStart(days[days.length - 1].key) + 864e5;
  var sleep = sleepByDay(data, now);

  days.forEach(function(day){
    day.sleepMs = sleep[day.key] || 0;
    var start = dayStart(day.key), end = start + 864e5;
    /* Mood stats count waking entries only: the Sleeping entry carries
       whatever mood was last selected at bedtime, and letting it count
       would make every day's mood the bedtime mood. */
    var moods = data.entries.filter(function(e){
      return e.mood && e.act !== "Sleeping" && e.t >= start && e.t < end;
    });
    day.moodCount = moods.length;
    day.moodAvg = moods.length
      ? moods.reduce(function(s, e){ return s + moodById(e.mood).score; }, 0) / moods.length
      : null;
    day.dominantMood = dominantMood(moods);
    day.activities = activityDurations(data, start, end, now);
  });

  var sleepDays = days.filter(function(d){ return d.sleepMs > 0; });
  var avgSleepMs = sleepDays.length
    ? sleepDays.reduce(function(s, d){ return s + d.sleepMs; }, 0) / sleepDays.length
    : null;
  var moodDays = days.filter(function(d){ return d.moodAvg !== null; });
  var best = null, hardest = null;
  moodDays.forEach(function(d){
    if (!best || d.moodAvg > best.moodAvg) best = d;
    if (!hardest || d.moodAvg < hardest.moodAvg) hardest = d;
  });
  if (best && hardest && best === hardest) hardest = null;

  var periodEntries = data.entries.filter(function(e){ return e.t >= fromMs && e.t < toMs; });
  var topMood = dominantMood(periodEntries.filter(function(e){ return e.mood && e.act !== "Sleeping"; }));
  var topMoodCount = topMood
    ? periodEntries.filter(function(e){ return e.mood === topMood.id && e.act !== "Sleeping"; }).length : 0;

  var totals = activityDurations(data, fromMs, toMs, now);
  delete totals.Sleeping; /* sleep has its own stat; it would always top this list */
  var topActivities = Object.keys(totals)
    .map(function(act){ return { act: act, ms: totals[act] }; })
    .sort(function(a, b){ return b.ms - a.ms; })
    .slice(0, 3);

  /* Activities on his best-mood days (days at or above the period's mood
     average), by total duration. */
  var bestDayActivities = [];
  if (moodDays.length) {
    var periodAvg = moodDays.reduce(function(s, d){ return s + d.moodAvg; }, 0) / moodDays.length;
    var goodTotals = {};
    moodDays.filter(function(d){ return d.moodAvg >= periodAvg; }).forEach(function(d){
      Object.keys(d.activities).forEach(function(act){
        if (act !== "Sleeping") goodTotals[act] = (goodTotals[act] || 0) + d.activities[act];
      });
    });
    bestDayActivities = Object.keys(goodTotals)
      .map(function(act){ return { act: act, ms: goodTotals[act] }; })
      .sort(function(a, b){ return b.ms - a.ms; })
      .slice(0, 3);
  }

  /* Insight, only when the data actually supports it: mood on days with
     >= 7h sleep vs days with less (needs >= 2 days in each group). */
  var insight = null;
  var both = days.filter(function(d){ return d.moodAvg !== null && d.sleepMs > 0; });
  var rested = both.filter(function(d){ return d.sleepMs >= 7 * 36e5; });
  var short = both.filter(function(d){ return d.sleepMs < 7 * 36e5; });
  if (rested.length >= 2 && short.length >= 2) {
    var avg = function(arr){ return arr.reduce(function(s, d){ return s + d.moodAvg; }, 0) / arr.length; };
    if (avg(rested) - avg(short) >= 0.5) {
      insight = "روزایی که بالای ۷ ساعت خوابیدی، حالت هم بهتر بوده 😊";
    }
  }

  return {
    period: period, days: days,
    hasData: periodEntries.length > 0 || sleepDays.length > 0,
    avgSleepMs: avgSleepMs, sleepDays: sleepDays.length,
    best: best, hardest: hardest,
    topMood: topMood, topMoodCount: topMoodCount,
    topActivities: topActivities,
    bestDayActivities: bestDayActivities,
    insight: insight,
  };
}
function dominantMood(entries){
  if (!entries.length) return null;
  var counts = {}, lastAt = {};
  entries.forEach(function(e){
    counts[e.mood] = (counts[e.mood] || 0) + 1;
    lastAt[e.mood] = e.t;
  });
  var bestId = Object.keys(counts).sort(function(a, b){
    return counts[b] - counts[a] || lastAt[b] - lastAt[a];
  })[0];
  return moodById(bestId);
}

/* ---------- mood calendar (current Jalali month) ---------- */
export function moodCalendar(data, now){
  var today = new Date(now);
  var j = toJalaali(today.getFullYear(), today.getMonth() + 1, today.getDate());
  var len = monthLen(j.jy, j.jm);
  var g1 = toGreg(j.jy, j.jm, 1);
  var first = new Date(g1.gy, g1.gm - 1, g1.gd);
  var lead = (first.getDay() + 1) % 7; /* شنبه = column 0 */
  var cells = [];
  for (var jd = 1; jd <= len; jd++) {
    var g = toGreg(j.jy, j.jm, jd);
    var d = new Date(g.gy, g.gm - 1, g.gd);
    var start = d.getTime(), end = start + 864e5;
    /* Mood stats count waking entries only: the Sleeping entry carries
       whatever mood was last selected at bedtime, and letting it count
       would make every day's mood the bedtime mood. */
    var moods = data.entries.filter(function(e){
      return e.mood && e.act !== "Sleeping" && e.t >= start && e.t < end;
    });
    var dom = dominantMood(moods);
    cells.push({
      jd: jd, key: dayKey(d), isToday: jd === j.jd,
      emoji: dom ? dom.emoji : null, score: dom ? dom.score : null,
    });
  }
  return { jy: j.jy, jm: j.jm, monthName: MONTHS[j.jm - 1], lead: lead, cells: cells };
}
/* Colour class for a mood score: p2/p1 (positive), n0 (neutral),
   m1/m2 (negative) — CSS gives each a translucent background. */
export function scoreClass(score){
  if (score === null || score === undefined) return "";
  if (score >= 1.5) return "hm-p2";
  if (score >= 0.5) return "hm-p1";
  if (score > -0.5) return "hm-n0";
  if (score >= -1.5) return "hm-m1";
  return "hm-m2";
}

/* ---------- backup export / import ---------- */
export function serialize(data){
  return JSON.stringify({ app: "rozaneh-halman", version: 1, data: data }, null, 2);
}
export function parseImport(text){
  try {
    var parsed = JSON.parse(text);
    if (!parsed || parsed.app !== "rozaneh-halman" || !parsed.data) return null;
    return sanitize(parsed.data);
  } catch (e) { return null; }
}

/* ---------- Persian formatting ---------- */
export function fmtClock(ms){
  var d = new Date(ms);
  return fa(String(d.getHours()).padStart(2, "0")) + ":" +
    fa(String(d.getMinutes()).padStart(2, "0"));
}
export function fmtDuration(ms){
  var mins = Math.round(ms / 60000);
  if (mins < 1) return "کمتر از یک دقیقه";
  var h = Math.floor(mins / 60), m = mins % 60;
  if (h === 0) return fa(m) + " دقیقه";
  if (m === 0) return fa(h) + " ساعت";
  if (m === 30) return fa(h) + " ساعت و نیم";
  return fa(h) + " ساعت و " + fa(m) + " دقیقه";
}
