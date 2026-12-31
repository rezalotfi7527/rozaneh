/* Tabs: تقویم / حال من / جیب خالی + settings panel. Keeps aria-selected in
   sync so screen readers know which tab is active.
   setTab keeps its original boolean meaning (true = prices, false =
   calendar) and also accepts "halman" for the personal tab. */
import { $ } from "../lib/dom.js";

var TABS = {
  cal:    { tab: "tabCal",    panel: "panelCal" },
  halman: { tab: "tabHalMan", panel: "panelHalMan" },
  price:  { tab: "tabPrice",  panel: "panelPrice" },
};

function show(name){
  Object.keys(TABS).forEach(function(k){
    var on = k === name;
    $(TABS[k].tab).classList.toggle("on", on);
    $(TABS[k].tab).setAttribute("aria-selected", String(on));
    $(TABS[k].panel).classList.toggle("on", on);
  });
  $("panelSet").classList.remove("on");
}

export function setTab(which){
  show(which === true ? "price" : which === false ? "cal" : which);
}

export function openSettings(){
  Object.keys(TABS).forEach(function(k){
    $(TABS[k].panel).classList.remove("on");
    $(TABS[k].tab).setAttribute("aria-selected", "false");
  });
  $("panelSet").classList.add("on");
}

export function initTabs(){
  $("tabCal").addEventListener("click", function(){ setTab(false); });
  $("tabHalMan").addEventListener("click", function(){ setTab("halman"); });
  $("tabPrice").addEventListener("click", function(){ setTab(true); });
  $("gearBtn").addEventListener("click", openSettings);
  $("backCal").addEventListener("click", function(){ setTab(false); });
}
