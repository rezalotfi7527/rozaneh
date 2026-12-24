/* Single store: the app's mutable state lives here so components share one
   source of truth instead of script-level globals. */
import { toJalaali } from "./lib/jalaali.js";
import { ASSETS } from "./data/assets.js";

export const state = {
  now: new Date(),
  todayJ: null,
  view: null,
  sel: null,
  /* null = خودکار فصلی، 0 بهار، 1 تابستان، 2 پاییز، 3 زمستان */
  themeSeason: null,
  shown: {},
};

state.todayJ = toJalaali(state.now.getFullYear(), state.now.getMonth() + 1, state.now.getDate());
state.view = { jy: state.todayJ.jy, jm: state.todayJ.jm };
state.sel = { jy: state.todayJ.jy, jm: state.todayJ.jm, jd: state.todayJ.jd };

try {
  var _ts = localStorage.getItem("rozaneh-theme");
  if (_ts === "spring") state.themeSeason = 0;
  else if (_ts === "summer") state.themeSeason = 1;
  else if (_ts === "autumn") state.themeSeason = 2;
  else if (_ts === "winter") state.themeSeason = 3;
} catch (e) {}

/* شمارهٔ ماهِ عکس‌ها: در حالت خودکار همان ماهِ در حال نمایش؛ با انتخاب فصل در تم‌ها، ماهِ اول همان فصل */
export function imgMonthIdx(){ return state.themeSeason === null ? state.view.jm - 1 : state.themeSeason * 3; }

/* ارزهای نمایشی — saved list; crypto added 26 Azar 1405: show BTC/ETH/USDT once for users who saved their list before */
try {
  var _sv = localStorage.getItem("rozaneh-shown");
  if (_sv) { state.shown = JSON.parse(_sv); }
  else { ASSETS.forEach(function (a) { if (a.core) state.shown[a.id] = 1; }); }
} catch (e) { ASSETS.forEach(function (a) { if (a.core) state.shown[a.id] = 1; }); }
try {
  if (!localStorage.getItem("rozaneh-crypto-added")) {
    ["btc", "eth", "usdt"].forEach(function (id) { state.shown[id] = 1; });
    localStorage.setItem("rozaneh-crypto-added", "1");
    saveShown();
  }
} catch (e) {}

export function saveShown(){ try { localStorage.setItem("rozaneh-shown", JSON.stringify(state.shown)); } catch (e) {} }
