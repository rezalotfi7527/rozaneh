/* Price chart modal (tap a row): SVG line chart with gradient area fill,
   ranges ۷ روز / ۳۰ روز / ۱ سال / ۵ سال / ۱۰ سال / همه. Tapping or dragging
   moves a dashed line + dot to the nearest day and shows that day's Jalali
   date, price, H/L and change vs the previous day. Escape closes the modal
   and returns focus to the card that opened it; Tab stays inside the modal. */
import { $ } from "../lib/dom.js";
import { fmt, fa, chAmtText } from "../lib/format.js";
import { toJalaali } from "../lib/jalaali.js";
import { MONTHS } from "../data/calendar.js";
import { assetById, HIST_MAP } from "../data/assets.js";
import { chartCache, fetchHist } from "../lib/history.js";

var chartAsset = null, chartRange = 30, chartPts = [];
var chartDs = [], chartCol = "#12805c", chartW = 600, chartH = 220, chartP = 10, chartMN = 0, chartMX = 0;
var lastOpener = null;

export function fmtDateJ(ts){ var d = new Date(ts); var j = toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate()); return fa(j.jd) + " " + MONTHS[j.jm - 1] + " " + fa(j.jy); }

export function openChart(id, opener){
  chartAsset = assetById(id); if (!chartAsset) return;
  lastOpener = opener || null;
  $("chartIcon").innerHTML = chartAsset.ic;
  $("chartName").textContent = chartAsset.name + " (" + chartAsset.code + ")";
  $("chartPrice").textContent = fmt(chartAsset.price) + " " + chartAsset.unit;
  $("chartModal").classList.add("on"); $("chartModal").setAttribute("aria-hidden", "false");
  var cb = $("chartClose"); if (cb) cb.focus();
  var file = HIST_MAP[id];
  if (!file) { $("chartNote").textContent = "برای این دارایی تاریخچه‌ای نیست."; $("chartStats").textContent = ""; $("chartSvg").innerHTML = ""; $("chartSel").textContent = ""; return; }
  if (chartCache[file]) { chartPts = chartCache[file]; drawChart(); return; }
  $("chartNote").textContent = "در حال گرفتن تاریخچه…";
  fetchHist(file, id).then(function(pts){ chartPts = pts; drawChart(); })
  .catch(function(){ $("chartNote").textContent = "نت نشد تاریخچه را بگیرد؛ دوباره تلاش کن."; });
}

export function drawChart(){
  var pts = chartPts, svg = $("chartSvg");
  if (!pts || !pts.length) { $("chartNote").textContent = "تاریخچه‌ای برای این دارایی پیدا نشد."; svg.innerHTML = ""; $("chartStats").textContent = ""; $("chartSel").textContent = ""; return; }
  var lastT = pts[pts.length - 1].t, cut = chartRange > 0 ? lastT - chartRange * 864e5 : 0;
  var sel = pts.filter(function(p){ return p.t >= cut; });
  if (sel.length < 2) sel = pts.slice(-30);
  var step = Math.max(1, Math.ceil(sel.length / 400));
  var ds = []; for (var i = 0; i < sel.length; i += step) ds.push(sel[i]);
  if (ds[ds.length - 1] !== sel[sel.length - 1]) ds.push(sel[sel.length - 1]);
  if (ds.length < 2) { $("chartNote").textContent = "برای این بازه دادهٔ کافی نیست."; $("chartSel").textContent = ""; return; }
  var mn = Math.min.apply(null, ds.map(function(p){ return p.v; })), mx = Math.max.apply(null, ds.map(function(p){ return p.v; }));
  var f = ds[0].v, l = ds[ds.length - 1].v, chg = (l - f) / f * 100, up = chg >= 0, col = up ? "#b3261e" : "#12805c";
  var W = 600, H = 220, P = 10;
  function X(i){ return P + i * (W - 2 * P) / (ds.length - 1); }
  function Y(v){ return H - P - ((v - mn) / ((mx - mn) || 1)) * (H - 2 * P); }
  var line = ds.map(function(p, i){ return X(i).toFixed(1) + "," + Y(p.v).toFixed(1); }).join(" ");
  chartDs = ds; chartCol = col; chartW = W; chartH = H; chartP = P; chartMN = mn; chartMX = mx;
  svg.innerHTML = '<defs><linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity="0.45"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></linearGradient></defs>'
    + '<polygon points="' + P + ',' + H + ' ' + line + ' ' + (W - P) + ',' + H + '" fill="url(#chartFill)"/>'
    + '<polyline points="' + line + '" fill="none" stroke="' + col + '" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>'
    + '<line id="chartV" stroke="#8e8e93" stroke-width="1" stroke-dasharray="4 4" y1="6" y2="' + (H - 6) + '" x1="' + X(ds.length - 1).toFixed(1) + '" x2="' + X(ds.length - 1).toFixed(1) + '"/>'
    + '<circle id="chartDot" cx="' + X(ds.length - 1).toFixed(1) + '" cy="' + Y(l).toFixed(1) + '" r="5" fill="' + col + '" stroke="#1c1c1e" stroke-width="2"/>';
  $("chartStats").innerHTML = "کمترین: <b>" + fmt(mn) + "</b> · بیشترین: <b>" + fmt(mx) + "</b> · تغییر: <b class=\"" + (up ? "up" : "down") + "\">" + (up ? "▲ +" : "▼ ") + chg.toFixed(2) + "%</b>";
  var note = "از " + fmtDateJ(ds[0].t) + " تا " + fmtDateJ(ds[ds.length - 1].t);
  if (chartAsset && (chartAsset.id === "btc" || chartAsset.id === "eth")) note += " · قیمت‌ها به تومان، با نرخ دلار امروز";
  $("chartNote").textContent = note;
  showSel(ds.length - 1);
}

/* tap / drag on the chart: show that day's price, H/L and change vs the previous day */
function chartX(i){ return chartP + i * (chartW - 2 * chartP) / (chartDs.length - 1); }
function chartY(v){ return chartH - chartP - ((v - chartMN) / ((chartMX - chartMN) || 1)) * (chartH - 2 * chartP); }

export function showSel(i){
  if (!chartDs.length) return;
  i = Math.max(0, Math.min(chartDs.length - 1, i));
  var p = chartDs[i], svg = $("chartSvg");
  var vline = svg.querySelector("#chartV"), dot = svg.querySelector("#chartDot");
  if (vline) { vline.setAttribute("x1", chartX(i).toFixed(1)); vline.setAttribute("x2", chartX(i).toFixed(1)); }
  if (dot) { dot.setAttribute("cx", chartX(i).toFixed(1)); dot.setAttribute("cy", chartY(p.v).toFixed(1)); }
  var unit = chartAsset ? chartAsset.unit : "Toman";
  if ($("chartPrice")) $("chartPrice").textContent = fmt(p.v) + (unit === "Toman" ? "" : " " + unit);
  var prev = i > 0 ? chartDs[i - 1] : null;
  var ct = prev ? chAmtText(p.v - prev.v) : null;
  var hl = "";
  if (typeof p.h === "number" && typeof p.l === "number") hl = ' · <span class="lab">H:</span> ' + fmt(p.h) + ' <span class="lab">L:</span> ' + fmt(p.l);
  var selEl = $("chartSel");
  if (selEl) selEl.innerHTML = '<span class="lab">' + fmtDateJ(p.t) + ' ·</span> ' + fmt(p.v) + ' ' + (unit === "Toman" ? "تومان" : unit) + hl + (ct ? ' · <span class="' + (ct.cls === "up" ? "chup" : "chdn") + '">' + ct.text + '</span>' : '');
}

function chartPick(e){
  if (!chartDs.length) return;
  var svg = $("chartSvg"), r = svg.getBoundingClientRect();
  var x = (e.clientX - r.left) / r.width * chartW;
  var i = Math.round((x - chartP) / (chartW - 2 * chartP) * (chartDs.length - 1));
  showSel(i);
}

export function closeChart(){
  $("chartModal").classList.remove("on");
  $("chartModal").setAttribute("aria-hidden", "true");
  if (lastOpener && document.contains(lastOpener)) lastOpener.focus();
  lastOpener = null;
}

export function initChartModal(){
  $("pgrid").addEventListener("click", function(e){
    var t = e.target;
    if (t.closest && t.closest("[data-rm]")) return;
    var card = t.closest ? t.closest("[data-chart]") : null;
    if (card) openChart(card.getAttribute("data-chart"), card);
  });
  $("chartClose").addEventListener("click", closeChart);
  $("chartModal").addEventListener("click", function(e){ if (e.target === $("chartModal")) closeChart(); });
  $("chartPills").addEventListener("click", function(e){
    var b = e.target.closest ? e.target.closest("[data-days]") : null; if (!b) return;
    chartRange = +b.getAttribute("data-days");
    var btns = $("chartPills").querySelectorAll("button");
    for (var i = 0; i < btns.length; i++) btns[i].classList.toggle("on", btns[i] === b);
    drawChart();
  });
  $("chartSvg").addEventListener("pointerdown", function(e){ if (this.setPointerCapture) this.setPointerCapture(e.pointerId); chartPick(e); });
  $("chartSvg").addEventListener("pointermove", function(e){ if (e.buttons) chartPick(e); });
  /* Escape closes the modal; Tab cycles inside it */
  document.addEventListener("keydown", function(e){
    var modal = $("chartModal");
    if (!modal || !modal.classList.contains("on")) return;
    if (e.key === "Escape") { e.preventDefault(); closeChart(); return; }
    if (e.key === "Tab") {
      var f = modal.querySelectorAll("button");
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
}
