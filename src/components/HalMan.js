/* «حال من» panel — mood + activity logging, water glasses, notes, weekly /
   monthly report with chart, mood calendar, backup export/import.
   All data stays in localStorage on the phone (see lib/halman.js). */
import { $ } from "../lib/dom.js";
import { fa } from "../lib/format.js";
import { WEEK } from "../data/calendar.js";
import {
  MOODS, ACTIVITIES, activityIcon, moodById,
  loadData, saveData, currentEntry, tapActivity, fillGap,
  dayKey, weekdayFa, jalaliLabel, sleepToday,
  waterCount, setWater, setWaterGoal,
  addNote, deleteNote,
  buildReport, moodCalendar, scoreClass,
  serialize, parseImport, fmtClock, fmtDuration,
} from "../lib/halman.js";

var data = null;
var pendingGap = null;      /* {from,to} waiting for Reza's answer */
var reportPeriod = "week";  /* "week" | "month" */

function esc(s){
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
function save(){ saveData(data); }

/* ---------- current activity ---------- */
function renderNow(){
  var now = Date.now();
  var cur = currentEntry(data);
  var sleep = sleepToday(data, now);
  var html = '<div class="hm-title">حال من</div>';
  if (cur) {
    var mood = moodById(cur.mood);
    html += '<div class="hm-now-line">الان: <b dir="ltr">' + esc(cur.act) + '</b> ' +
      activityIcon(cur.act) + (mood ? ' ' + mood.emoji : '') + '</div>' +
      '<div class="hm-sub">از ساعت ' + fmtClock(cur.t) + ' — ' +
      fmtDuration(now - cur.t) + ' گذشته</div>';
  } else {
    html += '<div class="hm-now-line">الان چیزی ثبت نشده</div>' +
      '<div class="hm-sub">حالت رو انتخاب کن و بگو داری چیکار می‌کنی 👇</div>';
  }
  html += '<div class="hm-sub">خواب امروز: ' +
    (sleep > 0 ? fmtDuration(sleep) : 'هنوز ثبت نشده') + '</div>';
  $("hmNow").innerHTML = html;
}

/* ---------- mood + activity logging ---------- */
function renderLog(){
  var cur = currentEntry(data);
  var html = '<div class="hm-h">۱. الان چه حالی داری؟</div><div class="hm-moods">';
  MOODS.forEach(function(m){
    html += '<button class="hm-mood' + (data.lastMood === m.id ? ' on' : '') +
      '" data-mood="' + m.id + '" aria-pressed="' + (data.lastMood === m.id) + '">' +
      '<span class="hm-emoji">' + m.emoji + '</span>' +
      '<span class="hm-mlabel">' + m.label + '</span></button>';
  });
  html += '</div><div class="hm-h">۲. داری چیکار می‌کنی؟</div><div class="hm-acts">';
  ACTIVITIES.forEach(function(a){
    var on = cur && cur.act === a.name;
    html += '<button class="hm-act' + (on ? ' on' : '') + '" data-act="' + esc(a.name) +
      '" aria-pressed="' + !!on + '"><span>' + a.icon + '</span> ' +
      '<span dir="ltr">' + esc(a.name) + '</span></button>';
  });
  html += '</div>';
  if (cur) {
    html += '<div class="hm-hint">دوباره روی همون فعالیت بزنی، تمومش می‌کنه.</div>';
  }
  if (pendingGap) {
    html += '<div class="hm-gap"><div class="hm-gap-q">از ساعت ' + fmtClock(pendingGap.from) +
      ' تا ' + fmtClock(pendingGap.to) + ' چیکار می‌کردی؟</div><div class="hm-acts">';
    ACTIVITIES.forEach(function(a){
      html += '<button class="hm-act" data-gap="' + esc(a.name) + '"><span>' + a.icon +
        '</span> <span dir="ltr">' + esc(a.name) + '</span></button>';
    });
    html += '</div><button class="hm-skip" data-skip="1">ثبت نشه</button></div>';
  }
  $("hmLog").innerHTML = html;

  $("hmLog").querySelectorAll("[data-mood]").forEach(function(btn){
    btn.addEventListener("click", function(){
      data.lastMood = btn.getAttribute("data-mood");
      var running = currentEntry(data);
      if (running) running.mood = data.lastMood; /* "this is how I feel now" */
      save(); renderLog(); renderNow(); renderReport(); renderMoodCal();
    });
  });
  $("hmLog").querySelectorAll("[data-act]").forEach(function(btn){
    btn.addEventListener("click", function(){
      var res = tapActivity(data, btn.getAttribute("data-act"), data.lastMood, Date.now());
      if (res.gap) pendingGap = res.gap;
      save(); renderAll();
    });
  });
  $("hmLog").querySelectorAll("[data-gap]").forEach(function(btn){
    btn.addEventListener("click", function(){
      if (pendingGap) fillGap(data, pendingGap, btn.getAttribute("data-gap"));
      pendingGap = null;
      save(); renderAll();
    });
  });
  $("hmLog").querySelectorAll("[data-skip]").forEach(function(btn){
    btn.addEventListener("click", function(){
      pendingGap = null; /* the gap stays unrecorded — never invented */
      renderLog();
    });
  });
}

/* ---------- water glasses ---------- */
function glassSvg(filled){
  return '<svg viewBox="0 0 40 48" aria-hidden="true">' +
    '<path class="hm-glass-body" d="M6 4h28l-3.2 40H9.2z"/>' +
    (filled ? '<path class="hm-glass-fill" d="M8.4 15h23.2l-2.4 27H10.8z"/>' : '') +
    '</svg>';
}
function renderWater(){
  var key = dayKey(new Date());
  var count = waterCount(data, key);
  var goal = data.waterGoal;
  var n = Math.max(goal, count);
  var html = '<div class="hm-h">آب امروز 💧</div><div class="hm-glasses">';
  for (var i = 0; i < n; i++) {
    html += '<button class="hm-glass' + (i < count ? ' full' : '') + '" data-glass="' + i +
      '" aria-label="لیوان ' + fa(i + 1) + '">' + glassSvg(i < count) + '</button>';
  }
  html += '</div><div class="hm-water-row">' +
    '<span>' + fa(count) + ' از ' + fa(goal) + ' لیوان' +
    (count >= goal ? ' — آفرین، به هدفت رسیدی 🎉' : '') + '</span>' +
    '<span class="hm-goal">هدف: ' +
    '<button data-goal="-1" aria-label="کم کردن هدف">−</button>' +
    '<b>' + fa(goal) + '</b>' +
    '<button data-goal="1" aria-label="زیاد کردن هدف">+</button></span></div>';
  $("hmWater").innerHTML = html;

  $("hmWater").querySelectorAll("[data-glass]").forEach(function(btn){
    btn.addEventListener("click", function(){
      var i = Number(btn.getAttribute("data-glass"));
      var c = waterCount(data, key);
      /* star-rating style: tapping the last full glass unfills it,
         tapping any other glass fills up to it */
      setWater(data, key, (i + 1 === c) ? i : i + 1);
      save(); renderWater();
    });
  });
  $("hmWater").querySelectorAll("[data-goal]").forEach(function(btn){
    btn.addEventListener("click", function(){
      setWaterGoal(data, data.waterGoal + Number(btn.getAttribute("data-goal")));
      save(); renderWater();
    });
  });
}

/* ---------- notes ---------- */
function renderNotes(){
  var html = "";
  if (!data.notes.length) {
    html = '<div class="hm-sub">هنوز یادداشتی نداری.</div>';
  } else {
    data.notes.forEach(function(n){
      var d = new Date(n.t);
      html += '<div class="hm-note"><div class="hm-note-text">' + esc(n.text) + '</div>' +
        '<div class="hm-note-meta">' + weekdayFa(d) + ' ' + jalaliLabel(d) +
        ' — ساعت ' + fmtClock(n.t) +
        '<button class="hm-note-del" data-del="' + n.t + '" aria-label="حذف یادداشت">×</button>' +
        '</div></div>';
    });
  }
  $("hmNoteList").innerHTML = html;
  $("hmNoteList").querySelectorAll("[data-del]").forEach(function(btn){
    btn.addEventListener("click", function(){
      deleteNote(data, Number(btn.getAttribute("data-del")));
      save(); renderNotes();
    });
  });
}

/* ---------- report ---------- */
function dayLine(day){
  if (!day) return "";
  var mood = day.dominantMood;
  return weekdayFa(day.date) + ' ' + jalaliLabel(day.date) +
    (mood ? ' ' + mood.emoji : '') +
    ' (خواب: ' + (day.sleepMs > 0 ? fmtDuration(day.sleepMs) : 'ثبت نشده') + ')';
}
function renderReport(){
  var now = Date.now();
  var rep = buildReport(data, reportPeriod, now);
  var html = '<div class="hm-h">گزارش ' + (reportPeriod === "week" ? 'هفتگی' : 'ماهانه') + '</div>' +
    '<div class="hm-rep-toggle">' +
    '<button data-rep="week" class="' + (reportPeriod === "week" ? 'on' : '') + '">هفتگی</button>' +
    '<button data-rep="month" class="' + (reportPeriod === "month" ? 'on' : '') + '">ماهانه</button>' +
    '</div>';
  if (!rep.hasData) {
    html += '<div class="hm-sub">هنوز چیزی ثبت نکردی؛ از امروز شروع کن تا گزارشت ساخته بشه 🌱</div>';
    $("hmReport").innerHTML = html;
    wireReportToggle();
    return;
  }
  /* chart: sleep bars + mood indicator per day */
  var maxSleep = Math.max.apply(null, rep.days.map(function(d){ return d.sleepMs; }).concat([36e5]));
  html += '<div class="hm-chart">';
  rep.days.forEach(function(day){
    var h = Math.round((day.sleepMs / maxSleep) * 100);
    var mood = day.dominantMood;
    var indicator = reportPeriod === "week"
      ? '<div class="hm-chart-emoji">' + (mood ? mood.emoji : '·') + '</div>'
      : '<div class="hm-chart-dot ' + scoreClass(day.moodAvg) + '"></div>';
    var label = reportPeriod === "week"
      ? weekdayFa(day.date)
      : fa(day.date.getDate() === 1 || Number(day.key.slice(8)) % 5 === 0 ? Number(day.key.slice(8)) : "");
    html += '<div class="hm-chart-col" title="' + esc(dayLine(day)) + '">' + indicator +
      '<div class="hm-chart-barwrap"><div class="hm-chart-bar" style="height:' + h + '%"></div></div>' +
      '<div class="hm-chart-label">' + label + '</div></div>';
  });
  html += '</div><div class="hm-sub">ستون‌ها خواب هر روزن؛ ' +
    (reportPeriod === "week" ? 'ایموجی بالای هر ستون حالت اون روزه.' : 'نقطهٔ رنگی بالای هر ستون حالت اون روزه.') + '</div>';

  html += '<div class="hm-stats">';
  if (rep.avgSleepMs !== null) {
    html += '<div>میانگین خواب: <b>' + fmtDuration(rep.avgSleepMs) + '</b>' +
      (rep.sleepDays < rep.days.length ? ' <span class="hm-sub">(روزهایی که ثبت کردی)</span>' : '') + '</div>';
  }
  if (rep.best) html += '<div>بهترین روزت: <b>' + dayLine(rep.best) + '</b></div>';
  if (rep.hardest) html += '<div>سخت‌ترین روزت: <b>' + dayLine(rep.hardest) + '</b></div>';
  if (rep.topMood) {
    html += '<div>بیشتر حالت: <b>' + rep.topMood.emoji + ' ' + rep.topMood.label +
      '</b> (' + fa(rep.topMoodCount) + ' بار)</div>';
  }
  if (rep.topActivities.length) {
    html += '<div>بیشتر وقتت اینا بوده: ' + rep.topActivities.map(function(a){
      return '<b dir="ltr">' + esc(a.act) + '</b> ' + activityIcon(a.act) +
        ' (' + fmtDuration(a.ms) + ')';
    }).join('، ') + '</div>';
  }
  if (rep.bestDayActivities.length) {
    html += '<div>روزای خوبت بیشتر اینا رو می‌کردی: ' + rep.bestDayActivities.map(function(a){
      return '<b dir="ltr">' + esc(a.act) + '</b> ' + activityIcon(a.act);
    }).join('، ') + '</div>';
  }
  if (rep.insight) html += '<div class="hm-insight">' + esc(rep.insight) + '</div>';
  html += '</div>';
  $("hmReport").innerHTML = html;
  wireReportToggle();
}
function wireReportToggle(){
  $("hmReport").querySelectorAll("[data-rep]").forEach(function(btn){
    btn.addEventListener("click", function(){
      reportPeriod = btn.getAttribute("data-rep");
      renderReport();
    });
  });
}

/* ---------- mood calendar ---------- */
function renderMoodCal(){
  var cal = moodCalendar(data, Date.now());
  var html = '<div class="hm-h">تقویم حال‌وهوا — ' + cal.monthName + ' ' + fa(cal.jy) + '</div>' +
    '<div class="hm-cal-dow">' + WEEK.map(function(w){ return '<div>' + w + '</div>'; }).join('') + '</div>' +
    '<div class="hm-cal">';
  for (var i = 0; i < cal.lead; i++) html += '<div class="hm-cal-cell empty"></div>';
  cal.cells.forEach(function(c){
    html += '<div class="hm-cal-cell ' + scoreClass(c.score) + (c.isToday ? ' today' : '') + '">' +
      '<span class="hm-cal-day">' + fa(c.jd) + '</span>' +
      (c.emoji ? '<span class="hm-cal-emoji">' + c.emoji + '</span>' : '') + '</div>';
  });
  html += '</div>';
  $("hmCal").innerHTML = html;
}

/* ---------- backup ---------- */
function renderBackup(){
  $("hmBackup").innerHTML =
    '<div class="hm-h">پشتیبان‌گیری</div>' +
    '<div class="hm-sub">اطلاعات «حال من» فقط روی همین گوشیه. ازش یه فایل بگیر تا اگه گوشی عوض کردی، از دست نره.</div>' +
    '<div class="hm-backup-row">' +
    '<button id="hmExport">دانلود پشتیبان</button>' +
    '<button id="hmImportBtn" class="ghost">برگردوندن از فایل</button>' +
    '<input type="file" id="hmImport" accept="application/json,.json" hidden>' +
    '</div><div class="hm-sub" id="hmBackupMsg"></div>';

  $("hmExport").addEventListener("click", function(){
    try {
      var blob = new Blob([serialize(data)], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "rozaneh-halman-backup.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000);
      $("hmBackupMsg").textContent = "فایل پشتیبان دانلود شد ✅";
    } catch (e) {
      $("hmBackupMsg").textContent = "دانلود نشد؛ دوباره امتحان کن.";
    }
  });
  $("hmImportBtn").addEventListener("click", function(){ $("hmImport").click(); });
  $("hmImport").addEventListener("change", function(ev){
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function(){
      var imported = parseImport(String(reader.result || ""));
      if (!imported) {
        $("hmBackupMsg").textContent = "این فایل پشتیبان «حال من» نیست.";
        return;
      }
      if (typeof confirm === "function" &&
          !confirm("اطلاعات فعلی «حال من» با فایل پشتیبان جایگزین بشه؟")) return;
      data = imported;
      pendingGap = null;
      save(); renderAll();
      $("hmBackupMsg").textContent = "پشتیبان برگردونده شد ✅";
    };
    reader.readAsText(file);
  });
}

function renderAll(){
  renderNow(); renderLog(); renderWater(); renderNotes();
  renderReport(); renderMoodCal();
}

export function initHalMan(){
  data = loadData();
  /* notes card: textarea + button stay put across renders so a draft
     being typed is never wiped by a re-render */
  $("hmNotes").innerHTML =
    '<div class="hm-h">یادداشت</div>' +
    '<textarea id="hmNoteText" rows="2" placeholder="هر وقت خواستی یه یادداشت بنویس…"></textarea>' +
    '<button id="hmNoteAdd">ثبت کن</button>' +
    '<div id="hmNoteList"></div>';
  $("hmNoteAdd").addEventListener("click", function(){
    var text = $("hmNoteText").value;
    if (addNote(data, text, Date.now())) {
      $("hmNoteText").value = "";
      save(); renderNotes();
    }
  });
  renderBackup();
  renderAll();
  /* keep "الان" elapsed time fresh; unref so Node tests can exit */
  var timer = setInterval(renderNow, 60 * 1000);
  if (timer && typeof timer.unref === "function") timer.unref();
}
