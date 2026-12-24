/* Go to date: Jalali day/month/year selects (years 1300–1500). Changing the
   month/year rebuilds the day options and clamps the day (e.g. 31 → 30 for
   Bahman) instead of resetting the selection. */
import { state } from "../state.js";
import { $ } from "../lib/dom.js";
import { fa } from "../lib/format.js";
import { MONTHS } from "../data/calendar.js";
import { monthLen } from "../lib/jalaali.js";
import { renderCal } from "./Calendar.js";

export function fillGo(){
  var d = $("goDay"), m = $("goMonth"), y = $("goYear"), i;
  if (!d || !m || !y) return;
  m.innerHTML = MONTHS.map(function(n, idx){ return '<option value="' + (idx + 1) + '">' + n + '</option>'; }).join("");
  var yh = ""; for (i = 1300; i <= 1500; i++) yh += '<option value="' + i + '">' + fa(i) + '</option>';
  y.innerHTML = yh;
  m.value = String(state.view.jm); y.value = String(state.view.jy);
  var len = monthLen(state.view.jy, state.view.jm), dh = "";
  for (i = 1; i <= len; i++) dh += '<option value="' + i + '">' + fa(i) + '</option>';
  d.innerHTML = dh; d.value = String(Math.min(state.sel.jd, len));
}

export function syncGo(){
  var d = $("goDay"), m = $("goMonth"), y = $("goYear");
  if (!d || !m || !y) return;
  var jy = +y.value || state.view.jy, jm = +m.value || state.view.jm;
  var len = monthLen(jy, jm), cur = +d.value || state.sel.jd, dh = "";
  for (var i = 1; i <= len; i++) dh += '<option value="' + i + '">' + fa(i) + '</option>';
  d.innerHTML = dh; d.value = String(Math.min(cur, len));
}

export function initGoToDate(){
  if ($("goMonth")) $("goMonth").addEventListener("change", syncGo);
  if ($("goYear")) $("goYear").addEventListener("change", syncGo);
  if ($("goBtn")) $("goBtn").addEventListener("click", function(){
    var jy = +$("goYear").value, jm = +$("goMonth").value, jd = +$("goDay").value;
    jd = Math.min(jd, monthLen(jy, jm));
    state.view = { jy: jy, jm: jm }; state.sel = { jy: jy, jm: jm, jd: jd }; renderCal();
  });
  if ($("goToday2")) $("goToday2").addEventListener("click", function(){
    state.view = { jy: state.todayJ.jy, jm: state.todayJ.jm };
    state.sel = { jy: state.todayJ.jy, jm: state.todayJ.jm, jd: state.todayJ.jd };
    renderCal(); fillGo();
  });
  fillGo();
}
