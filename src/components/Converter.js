/* Converter (مبدل): converts between all 19 assets plus Toman and Rial
   (1 Toman = 10 Rial) through Toman; the ounce goes through the live dollar
   rate. The from/to/amount selection is persisted (rozaneh-conv). */
import { $ } from "../lib/dom.js";
import { fmtC } from "../lib/format.js";
import { ASSETS, CONV_EXTRA, assetById } from "../data/assets.js";

export function convAsset(id){
  var a = assetById(id); if (a) return a;
  for (var i = 0; i < CONV_EXTRA.length; i++) if (CONV_EXTRA[i].id === id) return CONV_EXTRA[i];
  return null;
}

export function assetToman(a){
  if (a.id === "ounce") { var u = assetById("usd"); return a.price * (u && u.price > 0 ? u.price : 0); }
  return a.price;
}

export function renderConv(){
  var out = $("convOut"); if (!out) return;
  var amt = parseFloat($("convAmt").value); if (!(amt > 0)) amt = 0;
  var f = convAsset($("convFrom").value), t = convAsset($("convTo").value);
  if (!f || !t) { out.textContent = "—"; return; }
  var res = amt * assetToman(f) / assetToman(t);
  var txt = fmtC(res);
  out.className = "conv-out" + (txt.replace(/[^\d]/g, "").length > 10 ? " small" : "");
  out.innerHTML = "<b>" + txt + "</b> " + t.name;
}

export function initConverter(){
  var from = $("convFrom"), to = $("convTo"); if (!from || !to) return;
  var opts = ASSETS.map(function(a){ var lbl = a.name.replace(" (gram)", ""); lbl = lbl.indexOf("(") >= 0 ? lbl : lbl + " (" + a.code + ")"; return '<option value="' + a.id + '">' + lbl + '</option>'; }).join("")
    + CONV_EXTRA.map(function(a){ return '<option value="' + a.id + '">' + a.name + ' (' + a.code + ')</option>'; }).join("");
  from.innerHTML = opts; to.innerHTML = opts;
  var saved = null; try { saved = JSON.parse(localStorage.getItem("rozaneh-conv") || "null"); } catch (e) {}
  from.value = (saved && convAsset(saved.f)) ? saved.f : "gold18";
  to.value = (saved && convAsset(saved.t)) ? saved.t : "usd";
  if (saved && saved.amt) $("convAmt").value = saved.amt;
  function saveConv(){ try { localStorage.setItem("rozaneh-conv", JSON.stringify({ f: $("convFrom").value, t: $("convTo").value, amt: $("convAmt").value })); } catch (e) {} }
  ["convAmt", "convFrom", "convTo"].forEach(function(id){
    $(id).addEventListener("input", function(){ renderConv(); saveConv(); });
    $(id).addEventListener("change", function(){ renderConv(); saveConv(); });
  });
  renderConv();
}
