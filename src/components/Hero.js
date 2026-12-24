/* Hero banner: the month's chosen image, month/year caption, month nav. */
import { state, imgMonthIdx } from "../state.js";
import { $ } from "../lib/dom.js";
import { fa } from "../lib/format.js";
import { MONTHS, SEASONS, MOTIF, GMONTH } from "../data/calendar.js";
import { HERO_IMG } from "../assets.js";
import { toGreg, monthLen } from "../lib/jalaali.js";
import { renderCal } from "./Calendar.js";

export function renderHero(){
  var jy = state.view.jy, jm = state.view.jm, len = monthLen(jy, jm);
  $("scene").innerHTML = '<img src="' + HERO_IMG[imgMonthIdx()] + '" alt="">';
  $("heroMonth").textContent = MONTHS[jm - 1] + " " + fa(jy);
  var g1 = toGreg(jy, jm, 1), g2 = toGreg(jy, jm, len);
  $("heroSub").textContent = SEASONS[jm - 1] + " · " + MOTIF[jm - 1] + " · " + GMONTH[g1.gm - 1] + " " + g1.gy + (g2.gm !== g1.gm ? " – " + GMONTH[g2.gm - 1] : "");
}

export function initHero(){
  $("prevM").addEventListener("click", function(){ state.view.jm--; if (state.view.jm < 1) { state.view.jm = 12; state.view.jy--; } renderCal(); });
  $("nextM").addEventListener("click", function(){ state.view.jm++; if (state.view.jm > 12) { state.view.jm = 1; state.view.jy++; } renderCal(); });
}
