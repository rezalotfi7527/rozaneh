/* Today bar + daily quote: "امروز" in Jalali/Gregorian and one entry from the
   130-item quote list (poems and sayings), picked by day of year. */
import { state } from "../state.js";
import { $ } from "../lib/dom.js";
import { fa } from "../lib/format.js";
import { WEEK, MONTHS, GMONTH, GWEEK } from "../data/calendar.js";
import { QUOTES } from "../data/quotes.js";

export function renderToday(){
  var wd = state.now.getDay();
  $("todayFa").textContent = "امروز: " + WEEK[(wd + 1) % 7] + " " + fa(state.todayJ.jd) + " " + MONTHS[state.todayJ.jm - 1] + " " + fa(state.todayJ.jy);
  $("todayGreg").textContent = GWEEK[wd] + ", " + state.now.getDate() + " " + GMONTH[state.now.getMonth()] + " " + state.now.getFullYear();
  var start = new Date(state.now.getFullYear(), 0, 0);
  var doy = Math.floor((state.now - start) / 86400000);
  var q = QUOTES[doy % QUOTES.length];
  $("quoteText").textContent = q[0];
  $("quoteWho").textContent = "— " + q[1];
}
