/* Price grid («جیب خالی»): two-column frosted-glass cards, icon beside the
   name, big Oswald price, change as an amount (red = up, green = down), × on
   every card. Change amounts are first computed from the daily % and then
   replaced in the background by the difference of the last two history
   closes (loadChanges, 3 at a time, cached — never breaks the list). */
import { state, saveShown } from "../state.js";
import { $ } from "../lib/dom.js";
import { fmt, chAmt, chAmtText } from "../lib/format.js";
import { ASSETS, GROUPS, HIST_MAP } from "../data/assets.js";
import { fetchHist } from "../lib/history.js";
import { renderAdd } from "./AddPanel.js";

export function renderPrices(){
  var html = "";
  GROUPS.forEach(function(g){
    var items = ASSETS.filter(function(a){ return a.cat === g.cat && state.shown[a.id]; });
    items.forEach(function(a){
      var dg = fmt(a.price).replace(/[^\d]/g, "").length;
      var pc = dg > 10 ? " s12" : dg > 7 ? " s9" : "";
      var ct = chAmtText(chAmt(a));
      html += '<div class="pcard" data-chart="' + a.id + '">'
        + '<button class="rm" data-rm="' + a.id + '" aria-label="Remove ' + a.name + '">×</button>'
        + '<div class="top"><div class="badge">' + a.ic + '</div>'
        + '<div class="nm">' + a.name + '<small>' + a.code + '</small></div></div>'
        + '<div class="ch ' + ct.cls + '" data-ch="' + a.id + '">' + ct.text + '</div>'
        + '<div class="pr' + pc + '">' + fmt(a.price) + (a.unit === "Toman" ? "" : ' <span class="unit">' + a.unit + '</span>') + '</div>'
        + '</div>';
    });
  });
  $("pgrid").innerHTML = html;
  var rms = $("pgrid").querySelectorAll("[data-rm]");
  for (var i = 0; i < rms.length; i++) rms[i].addEventListener("click", function(){
    delete state.shown[this.getAttribute("data-rm")]; saveShown(); renderPrices(); renderAdd(); });
  loadChanges();
}

/* change amounts from history (last two closes): background, 3 at a time, cached — never breaks the list */
export function loadChanges(){
  var grid = $("pgrid"); if (!grid) return;
  var ids = ASSETS.filter(function(a){ return state.shown[a.id] && HIST_MAP[a.id]; }).map(function(a){ return a.id; });
  var i = 0;
  function next(){
    if (i >= ids.length) return;
    var id = ids[i++];
    fetchHist(HIST_MAP[id], id).then(function(pts){
      if (pts.length < 2) return;
      var amt = pts[pts.length - 1].v - pts[pts.length - 2].v;
      var el = grid.querySelector('[data-ch="' + id + '"]');
      if (el) { var ct = chAmtText(amt); el.textContent = ct.text; el.className = "ch " + ct.cls; }
    }).catch(function(){}).then(next);
  }
  next(); next(); next();
}
