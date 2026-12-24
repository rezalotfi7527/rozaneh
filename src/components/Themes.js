/* Themes: automatic (seasonal) plus spring/summer/autumn/winter/dark/light.
   Dark is only applied when the «تیره» button is tapped — never from the
   system setting. The page background follows the viewed month (or the
   chosen season's first month); the seasonal pastel stays behind the photo. */
import { state, imgMonthIdx } from "../state.js";
import { $ } from "../lib/dom.js";
import { PAGE_BG } from "../data/assets.js";
import { BG_IMG } from "../assets.js";
import { renderCal } from "./Calendar.js";

export function applyDark(){
  var dm = "auto"; try { dm = localStorage.getItem("rozaneh-dark") || "auto"; } catch (e) {}
  var root = document.documentElement;
  root.classList.remove("force-dark", "force-light");
  if (dm === "dark") { root.classList.add("force-dark"); root.style.removeProperty("--bg"); document.body.style.backgroundImage = ""; }
  else {
    if (dm === "light") root.classList.add("force-light");
    /* پس‌زمینهٔ صفحه با ماه/فصل عوض می‌شود، نه مشکی — عکس انتخاب‌شدهٔ همان ماه (یا فصل انتخاب‌شده)؛
       رنگ فصلی PAGE_BG پشت عکس می‌ماند تا اگر عکس لود نشد، صفحه همان رنگ را داشته باشد */
    try {
      var _bm = imgMonthIdx();
      root.style.setProperty("--bg", PAGE_BG[_bm]);
      document.body.style.backgroundImage = 'url("' + BG_IMG[_bm] + '")';
      document.body.style.backgroundSize = "cover";
      document.body.style.backgroundPosition = "center top";
      document.body.style.backgroundAttachment = "fixed";
      document.body.style.backgroundRepeat = "no-repeat";
    } catch (e) {}
  }
}

export function markTheme(){
  var cur = "auto"; try { cur = localStorage.getItem("rozaneh-theme") || "auto"; } catch (e) {}
  var dm = "auto"; try { dm = localStorage.getItem("rozaneh-dark") || "auto"; } catch (e) {}
  var btns = document.querySelectorAll("#themeRow button");
  for (var i = 0; i < btns.length; i++) {
    var v = btns[i].getAttribute("data-theme");
    var on = v === cur || (v === "dark" && dm === "dark") || (v === "light" && dm === "light");
    btns[i].classList.toggle("on", on);
    btns[i].setAttribute("aria-pressed", String(on));
  }
}

export function initThemes(){
  var row = $("themeRow"); if (!row) return;
  var btns = row.querySelectorAll("button");
  for (var i = 0; i < btns.length; i++) btns[i].addEventListener("click", function(){
    var v = this.getAttribute("data-theme");
    try {
      if (v === "dark") { localStorage.setItem("rozaneh-dark", "dark"); }
      else if (v === "light") { localStorage.setItem("rozaneh-dark", "light"); }
      else { localStorage.setItem("rozaneh-theme", v); localStorage.setItem("rozaneh-dark", "auto"); }
    } catch (e) {}
    if (v === "spring") state.themeSeason = 0;
    else if (v === "summer") state.themeSeason = 1;
    else if (v === "autumn") state.themeSeason = 2;
    else if (v === "winter") state.themeSeason = 3;
    else if (v === "auto") state.themeSeason = null;
    applyDark(); markTheme(); renderCal();
  });
  applyDark(); markTheme();
}
