/* + Add panel: lists all 19 assets so a removed (even core) asset can be
   added back. The «+ Add» button toggles the panel. */
import { state, saveShown } from "../state.js";
import { $ } from "../lib/dom.js";
import { fmt } from "../lib/format.js";
import { ASSETS } from "../data/assets.js";
import { renderPrices } from "./PriceGrid.js";

export function renderAdd(){
  var html = "";
  ASSETS.forEach(function(a){
    var inn = !!state.shown[a.id];
    html += '<div class="addrow"><div class="badge">' + a.ic + '</div>'
      + '<div class="nm">' + a.name + ' <span class="cd" style="color:var(--muted);font-size:12px">' + a.code + '</span></div>'
      + '<div class="pr">' + fmt(a.price) + '</div>'
      + '<button data-add="' + a.id + '" class="' + (inn ? "in" : "") + '">' + (inn ? "Added" : "Add") + '</button></div>';
  });
  $("addPanel").innerHTML = html;
  var btns = $("addPanel").querySelectorAll("[data-add]");
  for (var i = 0; i < btns.length; i++) btns[i].addEventListener("click", function(){
    var id = this.getAttribute("data-add");
    if (state.shown[id]) delete state.shown[id]; else state.shown[id] = 1;
    saveShown(); renderPrices(); renderAdd(); });
}

export function initAddPanel(){
  $("addBtn").addEventListener("click", function(){ $("addPanel").classList.toggle("on"); });
}
