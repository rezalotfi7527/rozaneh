/* Day detail card: the selected day in Jalali, Gregorian and Hijri, plus its
   events (Shamsi, Hijri «قمری», world «جهانی») and the short summary for the
   big occasions. */
import { state } from "../state.js";
import { $ } from "../lib/dom.js";
import { fa } from "../lib/format.js";
import { WEEK, MONTHS, GMONTH, GWEEK, EVENTS, HOLIDAYS, GEVENTS, EVENT_INFO } from "../data/calendar.js";
import { OCC_DATED } from "../data/occasions.js";
import { HMONTH, HEVENTS, toHijri } from "../lib/hijri.js";
import { toGreg } from "../lib/jalaali.js";

export function renderDetail(){
  var g = toGreg(state.sel.jy, state.sel.jm, state.sel.jd);
  var wd = new Date(g.gy, g.gm - 1, g.gd).getDay();
  var key = state.sel.jm + "/" + state.sel.jd, evs = EVENTS[key] || [], isHol = !!HOLIDAYS[key];
  var h = toHijri(g.gy, g.gm, g.gd);
  var html = '<div class="big">' + WEEK[(wd + 1) % 7] + " " + fa(state.sel.jd) + " " + MONTHS[state.sel.jm - 1] + " " + fa(state.sel.jy) + '</div>'
    + '<div class="greg"><b>' + GWEEK[wd] + ", " + g.gd + " " + GMONTH[g.gm - 1] + " " + g.gy + '</b></div>'
    + '<div class="hijri">' + fa(h.hd) + " " + HMONTH[h.hm - 1] + " " + fa(h.hy) + " قمری" + '</div>';
  var all = [];
  evs.forEach(function(e){ all.push({ t: e, tag: isHol ? "تعطیل" : "رویداد", cls: isHol ? "h" : "" }); });
  var hevs = HEVENTS[h.hm + "/" + h.hd] || [];
  hevs.forEach(function(e){ all.push({ t: e, tag: "قمری", cls: "q" }); });
  (GEVENTS[g.gm + "/" + g.gd] || []).forEach(function(e){ all.push({ t: e, tag: "جهانی", cls: "w" }); });
  var dk = g.gy + "-" + String(g.gm).padStart(2, "0") + "-" + String(g.gd).padStart(2, "0");
  (OCC_DATED[dk] || []).forEach(function(e){ all.push({ t: e[0], tag: e[1], cls: e[2] }); });
  if (all.length) {
    html += '<div class="ev">' + all.map(function(e){
      return '<div><span class="tag' + (e.cls ? " " + e.cls : "") + '">' + e.tag + '</span><span>' + e.t + '</span></div>';
    }).join("") + '</div>';
    if (EVENT_INFO[key]) html += '<div class="evsum">' + EVENT_INFO[key] + '</div>';
    if (hevs.length) html += '<div class="evsum">تاریخ قمری محاسبه‌ای است و ممکن است یک روز با اعلام رسمی فرق کند.</div>';
  } else if (wd === 5) {
    html += '<div class="ev"><div><span class="tag h">تعطیل</span><span>جمعه</span></div></div>';
  } else {
    html += '<div class="noev">رویداد خاصی برای این روز ثبت نشده.</div>';
  }
  $("detail").innerHTML = html;
}
