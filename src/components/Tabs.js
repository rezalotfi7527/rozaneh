/* Tabs: تقویم / جیب خالی + settings panel. Keeps aria-selected in sync so
   screen readers know which tab is active. */
import { $ } from "../lib/dom.js";

export function setTab(price){
  $("tabCal").classList.toggle("on", !price);
  $("tabPrice").classList.toggle("on", price);
  $("tabCal").setAttribute("aria-selected", String(!price));
  $("tabPrice").setAttribute("aria-selected", String(price));
  $("panelCal").classList.toggle("on", !price);
  $("panelPrice").classList.toggle("on", price);
  $("panelSet").classList.remove("on");
}

export function openSettings(){
  $("panelCal").classList.remove("on");
  $("panelPrice").classList.remove("on");
  $("panelSet").classList.add("on");
  $("tabCal").setAttribute("aria-selected", "false");
  $("tabPrice").setAttribute("aria-selected", "false");
}

export function initTabs(){
  $("tabCal").addEventListener("click", function(){ setTab(false); });
  $("tabPrice").addEventListener("click", function(){ setTab(true); });
  $("gearBtn").addEventListener("click", openSettings);
  $("backCal").addEventListener("click", function(){ setTab(false); });
}
