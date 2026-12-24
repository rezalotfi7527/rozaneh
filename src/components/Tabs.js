/* Tabs: تقویم / جیب خالی. Keeps aria-selected in sync so screen readers know
   which tab is active. */
import { $ } from "../lib/dom.js";

export function setTab(price){
  $("tabCal").classList.toggle("on", !price);
  $("tabPrice").classList.toggle("on", price);
  $("tabCal").setAttribute("aria-selected", String(!price));
  $("tabPrice").setAttribute("aria-selected", String(price));
  $("panelCal").classList.toggle("on", !price);
  $("panelPrice").classList.toggle("on", price);
}

export function initTabs(){
  $("tabCal").addEventListener("click", function(){ setTab(false); });
  $("tabPrice").addEventListener("click", function(){ setTab(true); });
}
