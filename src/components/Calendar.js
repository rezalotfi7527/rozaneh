/* Calendar grid: renders the viewed Jalali month, marks today / selected /
   Fridays / holidays / event days. After every render it also refreshes the
   go-to-date selects and the seasonal page background (as the original
   renderCal wrapper did). */
import { state } from "../state.js";
import { $ } from "../lib/dom.js";
import { fa } from "../lib/format.js";
import { HOLIDAYS, dayHasEvent } from "../data/calendar.js";
import { toGreg, monthLen } from "../lib/jalaali.js";
import { renderDetail } from "./DayDetail.js";
import { renderHero } from "./Hero.js";
import { syncGo } from "./GoToDate.js";
import { applyDark } from "./Themes.js";

export function renderCal(){
  var jy = state.view.jy, jm = state.view.jm, len = monthLen(jy, jm);
  renderHero();
  var g1 = toGreg(jy, jm, 1);
  var first = new Date(g1.gy, g1.gm - 1, g1.gd);
  var startCol = (first.getDay() + 1) % 7; /* Sat=0 */
  var html = "", i, d, g, wd, key, isHol;
  for (i = 0; i < startCol; i++) html += '<div class="cell empty"></div>';
  for (d = 1; d <= len; d++) {
    g = toGreg(jy, jm, d); wd = new Date(g.gy, g.gm - 1, g.gd).getDay();
    key = jm + "/" + d; isHol = !!HOLIDAYS[key];
    var cls = "cell" + (wd === 5 ? " fri" : "") + (isHol ? " hol" : "")
      + ((jy === state.todayJ.jy && jm === state.todayJ.jm && d === state.todayJ.jd) ? " today" : "")
      + ((jy === state.sel.jy && jm === state.sel.jm && d === state.sel.jd) ? " sel" : "");
    html += '<button class="' + cls + '" data-d="' + d + '"><span class="jd">' + fa(d) + '</span><span class="gd">' + g.gd + '</span>'
      + (dayHasEvent(jy, jm, d) ? '<span class="dot"></span>' : '<span class="dot" style="visibility:hidden"></span>') + '</button>';
  }
  $("grid").innerHTML = html;
  var cells = $("grid").querySelectorAll("[data-d]");
  for (i = 0; i < cells.length; i++) cells[i].addEventListener("click", function(){
    state.sel = { jy: state.view.jy, jm: state.view.jm, jd: +this.getAttribute("data-d") }; renderCal(); });
  renderDetail();
  syncGo();
  applyDark();
}

export function initCalendar(){
  /* The todaybar «امروز» button was removed (2026-12-26) — the go-to-date
     card's own امروز button is now the only way to jump to today. Guard
     the wiring so boot never throws on the missing element. */
  var gt = $("goToday");
  if (gt) gt.addEventListener("click", function(){
    state.view = { jy: state.todayJ.jy, jm: state.todayJ.jm };
    state.sel = { jy: state.todayJ.jy, jm: state.todayJ.jm, jd: state.todayJ.jd };
    renderCal();
  });
}
