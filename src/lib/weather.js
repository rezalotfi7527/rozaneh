/* Live weather in the hero: a compact block (temperature, condition,
   city, air quality) overlaid top-left on the hero image. Tapping the
   temperature/condition opens a 7-day + hourly forecast modal. The city
   list is grouped in the picker: استان‌ها (31 provincial capitals, Tehran
   first) then شهرستان‌ها. Fetches Open-Meteo (free, no key) in the browser;
   the block stays hidden and the app keeps working if the network fails.
   There are no weather-driven theme effects — the theme never changes
   with the weather. */
import { $ } from "./dom.js";
import { fa } from "./format.js";
import { toJalaali } from "./jalaali.js";
import { MONTHS } from "../data/calendar.js";

/* 122 Iranian cities and counties, Tehran first = default, the rest in
   Tehran first, then the 31 provincial capitals (`cap: true`), then the 91
   counties — each group in proper Persian alphabetical order (an explicit
   alphabet-index order: a plain code-unit sort wrongly put پ/چ/ک/گ cities
   at the end of the list, fixed 2026-12-26). `cap: true` marks the 31
   provincial capitals
   (grouped under «استان‌ها» in the picker); the rest are counties
   («شهرستان‌ها»). Coordinates are from the Open-Meteo geocoding
   API (country IR, highest-population match; English re-query when the
   Persian query failed or matched the wrong place). شهرکرد's coordinates
   are its airport's — the city itself has no separate entry in that
   database (~6 km away, same weather). تالش uses Hashtpar's coordinates
   (the city itself), خمین was matched via "Khomeyn". */
export const CITIES = [
  { name: "تهران", lat: 35.6944, lon: 51.4215, cap: true },
  { name: "اراک", lat: 34.0949, lon: 49.6981, cap: true },
  { name: "اردبیل", lat: 38.2498, lon: 48.2933, cap: true },
  { name: "ارومیه", lat: 37.5527, lon: 45.0761, cap: true },
  { name: "اصفهان", lat: 32.6525, lon: 51.6746, cap: true },
  { name: "اهواز", lat: 31.319, lon: 48.6842, cap: true },
  { name: "ایلام", lat: 33.6374, lon: 46.4227, cap: true },
  { name: "بجنورد", lat: 37.4747, lon: 57.329, cap: true },
  { name: "بندرعباس", lat: 27.1865, lon: 56.2808, cap: true },
  { name: "بوشهر", lat: 28.9689, lon: 50.8366, cap: true },
  { name: "بیرجند", lat: 32.8663, lon: 59.2211, cap: true },
  { name: "تبریز", lat: 38.08, lon: 46.2919, cap: true },
  { name: "خرم‌آباد", lat: 33.4878, lon: 48.3558, cap: true },
  { name: "رشت", lat: 37.2761, lon: 49.5886, cap: true },
  { name: "زاهدان", lat: 29.4963, lon: 60.8629, cap: true },
  { name: "زنجان", lat: 36.6764, lon: 48.4963, cap: true },
  { name: "ساری", lat: 36.5633, lon: 53.0601, cap: true },
  { name: "سمنان", lat: 35.5769, lon: 53.392, cap: true },
  { name: "سنندج", lat: 35.315, lon: 46.9988, cap: true },
  { name: "شهرکرد", lat: 32.2946, lon: 50.8377, cap: true },
  { name: "شیراز", lat: 29.6103, lon: 52.5311, cap: true },
  { name: "قزوین", lat: 36.2688, lon: 50.0041, cap: true },
  { name: "قم", lat: 34.6401, lon: 50.8764, cap: true },
  { name: "کرج", lat: 35.8327, lon: 50.9915, cap: true },
  { name: "کرمان", lat: 30.2832, lon: 57.0788, cap: true },
  { name: "کرمانشاه", lat: 34.3142, lon: 47.065, cap: true },
  { name: "گرگان", lat: 36.8427, lon: 54.4439, cap: true },
  { name: "مشهد", lat: 36.2981, lon: 59.6057, cap: true },
  { name: "همدان", lat: 34.7992, lon: 48.5146, cap: true },
  { name: "یاسوج", lat: 30.6682, lon: 51.588, cap: true },
  { name: "یزد", lat: 31.8972, lon: 54.3675, cap: true },
  { name: "آبادان", lat: 30.3392, lon: 48.3043 },
  { name: "آباده", lat: 31.1608, lon: 52.6506 },
  { name: "آستارا", lat: 38.4308, lon: 48.8699 },
  { name: "آمل", lat: 36.4696, lon: 52.3507 },
  { name: "اسلام‌آباد غرب", lat: 34.1089, lon: 46.5299 },
  { name: "اهر", lat: 38.4774, lon: 47.0699 },
  { name: "ایرانشهر", lat: 27.2024, lon: 60.6848 },
  { name: "ایوان", lat: 33.8272, lon: 46.3097 },
  { name: "بابل", lat: 36.551, lon: 52.6786 },
  { name: "بانه", lat: 35.9975, lon: 45.8853 },
  { name: "بروجرد", lat: 33.8973, lon: 48.7516 },
  { name: "بم", lat: 29.106, lon: 58.357 },
  { name: "بندرانزلی", lat: 37.4732, lon: 49.4579 },
  { name: "بندر لنگه", lat: 26.5621, lon: 54.8838 },
  { name: "بوکان", lat: 36.521, lon: 46.2089 },
  { name: "بیجار", lat: 35.8668, lon: 47.6051 },
  { name: "پیرانشهر", lat: 36.701, lon: 45.1413 },
  { name: "تالش", lat: 37.7966, lon: 48.9052 },
  { name: "تایباد", lat: 34.74, lon: 60.7756 },
  { name: "تربت جام", lat: 35.244, lon: 60.6225 },
  { name: "تربت حیدریه", lat: 35.274, lon: 59.2195 },
  { name: "تفرش", lat: 34.6931, lon: 50.016 },
  { name: "تنکابن", lat: 36.8163, lon: 50.8738 },
  { name: "تویسرکان", lat: 34.551, lon: 48.4435 },
  { name: "جاسک", lat: 25.6453, lon: 57.7755 },
  { name: "جلفا", lat: 38.9379, lon: 45.6333 },
  { name: "جهرم", lat: 28.5, lon: 53.5605 },
  { name: "جیرفت", lat: 28.6781, lon: 57.7406 },
  { name: "چابهار", lat: 25.2919, lon: 60.643 },
  { name: "چالوس", lat: 36.655, lon: 51.4204 },
  { name: "خاش", lat: 28.2211, lon: 61.2158 },
  { name: "خمین", lat: 33.6389, lon: 50.08 },
  { name: "خمینی‌شهر", lat: 32.6856, lon: 51.5361 },
  { name: "خواف", lat: 34.5723, lon: 60.144 },
  { name: "خوی", lat: 38.5503, lon: 44.9521 },
  { name: "داراب", lat: 28.7517, lon: 54.5406 },
  { name: "درگز", lat: 37.4445, lon: 59.1081 },
  { name: "دره‌شهر", lat: 33.1445, lon: 47.3799 },
  { name: "دزفول", lat: 32.3811, lon: 48.4058 },
  { name: "دلیجان", lat: 33.9905, lon: 50.6838 },
  { name: "دهلران", lat: 32.6941, lon: 47.2679 },
  { name: "رامسر", lat: 36.918, lon: 50.648 },
  { name: "رفسنجان", lat: 30.4067, lon: 55.9939 },
  { name: "رودسر", lat: 37.137, lon: 50.2917 },
  { name: "زابل", lat: 31.0306, lon: 61.4949 },
  { name: "زرند", lat: 30.8127, lon: 56.564 },
  { name: "ساوه", lat: 35.0213, lon: 50.3566 },
  { name: "سبزوار", lat: 36.2126, lon: 57.6819 },
  { name: "سراب", lat: 37.9408, lon: 47.5367 },
  { name: "سراوان", lat: 27.3709, lon: 62.331 },
  { name: "سرپل ذهاب", lat: 34.4611, lon: 45.8626 },
  { name: "سردشت", lat: 36.1552, lon: 45.4788 },
  { name: "سقز", lat: 36.2499, lon: 46.2735 },
  { name: "سلماس", lat: 38.1973, lon: 44.7653 },
  { name: "سیرجان", lat: 29.4514, lon: 55.6809 },
  { name: "شاهین‌شهر", lat: 32.8579, lon: 51.5529 },
  { name: "شهربابک", lat: 30.1165, lon: 55.1186 },
  { name: "صحنه", lat: 34.4813, lon: 47.6908 },
  { name: "طبس", lat: 33.5959, lon: 56.9244 },
  { name: "فردوس", lat: 34.0185, lon: 58.1722 },
  { name: "فسا", lat: 28.9383, lon: 53.6482 },
  { name: "قائن", lat: 33.7265, lon: 59.1844 },
  { name: "قروه", lat: 35.1664, lon: 47.8056 },
  { name: "قشم", lat: 26.9492, lon: 56.2691 },
  { name: "قوچان", lat: 37.106, lon: 58.5095 },
  { name: "کازرون", lat: 29.6192, lon: 51.6535 },
  { name: "کاشان", lat: 34.0023, lon: 51.4388 },
  { name: "کنگاور", lat: 34.5043, lon: 47.9653 },
  { name: "کیش", lat: 26.5578, lon: 54.0194 },
  { name: "گلپایگان", lat: 33.4537, lon: 50.2884 },
  { name: "گناباد", lat: 34.3529, lon: 58.6837 },
  { name: "لار", lat: 27.6834, lon: 54.3417 },
  { name: "لاهیجان", lat: 37.2042, lon: 50.0092 },
  { name: "ماکو", lat: 39.2899, lon: 44.4603 },
  { name: "محلات", lat: 33.9111, lon: 50.4532 },
  { name: "مراغه", lat: 37.3921, lon: 46.2391 },
  { name: "مرند", lat: 38.4329, lon: 45.7749 },
  { name: "مرودشت", lat: 29.8741, lon: 52.8026 },
  { name: "مریوان", lat: 35.5183, lon: 46.183 },
  { name: "ملایر", lat: 34.3016, lon: 48.8217 },
  { name: "مهاباد", lat: 36.7631, lon: 45.7222 },
  { name: "مهران", lat: 33.1222, lon: 46.1646 },
  { name: "میانه", lat: 37.421, lon: 47.715 },
  { name: "میناب", lat: 27.131, lon: 57.0872 },
  { name: "نجف‌آباد", lat: 32.6346, lon: 51.3653 },
  { name: "نطنز", lat: 33.5112, lon: 51.9181 },
  { name: "نقده", lat: 36.9553, lon: 45.388 },
  { name: "نهاوند", lat: 34.1909, lon: 48.3745 },
  { name: "نهبندان", lat: 31.5419, lon: 60.0365 },
  { name: "نی‌ریز", lat: 29.1988, lon: 54.3278 },
  { name: "نیشابور", lat: 36.2133, lon: 58.7957 },
];

export function wmoToFa(code){
  if (code === 0) return ["آفتابی", "sunny"];
  if (code === 1) return ["کمی ابری", "cloudy"];
  if (code === 2) return ["نیمه‌ابری", "cloudy"];
  if (code === 3) return ["ابری", "cloudy"];
  if (code === 45 || code === 48) return ["غبارآلود", "cloudy"];
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].indexOf(code) >= 0) return ["بارانی", "rainy"];
  if ([71, 73, 75, 77, 85, 86].indexOf(code) >= 0) return ["برفی", "snowy"];
  if (code >= 95) return ["رعدوبرق", "rainy"];
  return ["—", "cloudy"];
}

export function aqiLabel(aqi){
  if (aqi <= 50) return ["خوب", "ok"];
  if (aqi <= 100) return ["متوسط", "mid"];
  if (aqi <= 150) return ["ناسالم برای گروه‌های حساس", "mid"];
  if (aqi <= 200) return ["ناسالم", "bad"];
  if (aqi <= 300) return ["خیلی ناسالم", "bad"];
  return ["خطرناک", "bad"];
}

/* ---------- 7-day + hourly forecast (modal, not in the calendar tab) ----------
   One Open-Meteo request carries current + daily + hourly; the forecast is
   parsed from it and cached with the current weather (same 30-min rule). */
var WEEKDAYS = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];
var lastForecast = null, lastForecastCity = null, lastOpener = null;

export function parseForecast(json){
  if (!json || !json.daily || !json.daily.time) return null;
  var d = json.daily, n = Math.min(7, d.time.length), days = [], i, y, m, dd, j;
  for (i = 0; i < n; i++) {
    var parts = String(d.time[i]).split("-");
    y = +parts[0]; m = +parts[1]; dd = +parts[2];
    j = toJalaali(y, m, dd);
    days.push({
      date: d.time[i],
      weekday: WEEKDAYS[new Date(y, m - 1, dd).getDay()],
      jDay: fa(j.jd), jMonth: MONTHS[j.jm - 1],
      max: d.temperature_2m_max ? d.temperature_2m_max[i] : null,
      min: d.temperature_2m_min ? d.temperature_2m_min[i] : null,
      code: d.weather_code ? d.weather_code[i] : null,
      pop: d.precipitation_probability_max ? d.precipitation_probability_max[i] : null,
    });
  }
  /* hourly: the next 24 hours from "now" in the city's own timezone —
     Open-Meteo's current.time is in that timezone, so a plain string
     compare against the hourly times (same format) is correct. */
  var hours = [];
  if (json.hourly && json.hourly.time) {
    var h = json.hourly, now = (json.current && json.current.time) || "";
    var start = 0;
    while (start < h.time.length && h.time[start] < now) start++;
    for (i = start; i < Math.min(start + 24, h.time.length); i++) {
      hours.push({
        time: h.time[i],
        hour: fa(parseInt(String(h.time[i]).slice(11, 13), 10)),
        temp: h.temperature_2m ? h.temperature_2m[i] : null,
        code: h.weather_code ? h.weather_code[i] : null,
        pop: h.precipitation_probability ? h.precipitation_probability[i] : null,
      });
    }
  }
  return { days: days, hours: hours };
}

export function cacheForecast(fc, city){
  lastForecast = fc || null;
  lastForecastCity = city || null;
}
export function getForecast(){ return { forecast: lastForecast, city: lastForecastCity }; }

export function renderForecast(fc, city){
  if (!fc) return;
  var title = $("fcCity"), daysEl = $("fcDays"), hoursEl = $("fcHours"),
      note = $("fcNote"), hTitle = $("fcHoursTitle");
  if (title) title.textContent = "پیش‌بینی آب‌وهوای " + (city || "");
  if (note) note.hidden = true;
  if (daysEl) {
    daysEl.innerHTML = fc.days.map(function(dy){
      var pop = typeof dy.pop === "number" ? fa(dy.pop) + "٪" : "—";
      var tmp = (typeof dy.max === "number" ? fa(Math.round(dy.max)) + "°" : "—")
        + " / " + (typeof dy.min === "number" ? fa(Math.round(dy.min)) + "°" : "—");
      return '<div class="fcDay"><span class="fcWd">' + dy.weekday + '</span>'
        + '<span class="fcDate">' + dy.jDay + " " + dy.jMonth + '</span>'
        + '<span class="fcLab">' + wmoToFa(dy.code)[0] + '</span>'
        + '<span class="fcPop">☂ ' + pop + '</span>'
        + '<span class="fcTmp">' + tmp + '</span></div>';
    }).join("");
  }
  if (hTitle) hTitle.hidden = !fc.hours.length;
  if (hoursEl) {
    hoursEl.innerHTML = fc.hours.map(function(hh){
      return '<div class="fcHour"><span class="fcH">' + hh.hour + '</span>'
        + '<span class="fcL">' + wmoToFa(hh.code)[0] + '</span>'
        + '<b>' + (typeof hh.temp === "number" ? fa(Math.round(hh.temp)) + "°" : "—") + '</b></div>';
    }).join("");
  }
}

export function openForecast(){
  var modal = $("fcModal");
  if (!modal) return;
  lastOpener = $("wxTemp");
  if (lastForecast) {
    renderForecast(lastForecast, lastForecastCity);
  } else {
    var note = $("fcNote"), daysEl = $("fcDays"), hoursEl = $("fcHours"), hTitle = $("fcHoursTitle");
    if (note) note.hidden = false;
    if (daysEl) daysEl.innerHTML = "";
    if (hoursEl) hoursEl.innerHTML = "";
    if (hTitle) hTitle.hidden = true;
  }
  modal.classList.add("on");
  modal.setAttribute("aria-hidden", "false");
  var cb = $("fcClose");
  if (cb) cb.focus();
}

export function closeForecast(){
  var modal = $("fcModal");
  if (!modal) return;
  modal.classList.remove("on");
  modal.setAttribute("aria-hidden", "true");
  if (lastOpener && document.contains(lastOpener)) lastOpener.focus();
  lastOpener = null;
}

export function initForecastModal(){
  var cb = $("fcClose");
  if (cb) cb.addEventListener("click", closeForecast);
  var modal = $("fcModal");
  if (modal) modal.addEventListener("click", function(e){ if (e.target === modal) closeForecast(); });
  /* tapping the temperature/condition opens the forecast; the city <select>
     is a separate element, so it still opens the city picker */
  var t = $("wxTemp"), c = $("wxCond");
  if (t) t.addEventListener("click", openForecast);
  if (c) c.addEventListener("click", openForecast);
  /* Escape closes the modal; Tab cycles inside it (chart-modal pattern) */
  document.addEventListener("keydown", function(e){
    var m = $("fcModal");
    if (!m || !m.classList.contains("on")) return;
    if (e.key === "Escape") { e.preventDefault(); closeForecast(); return; }
    if (e.key === "Tab") {
      var f = m.querySelectorAll("button");
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
}

export function renderWeather(data){
  if (!data) return;
  var label = wmoToFa(data.code);
  var tempEl = $("wxTemp"), condEl = $("wxCond"), aqiEl = $("wxAqi"), wx = $("wx");
  if (tempEl) tempEl.textContent = fa(Math.round(data.temp)) + "°";
  if (condEl) condEl.textContent = label[0];
  if (aqiEl && typeof data.aqi === "number") {
    var aqi = aqiLabel(data.aqi);
    aqiEl.textContent = "هوا " + aqi[0] + " (AQI " + fa(data.aqi) + ")";
    aqiEl.className = "wx-aqi " + aqi[1];
  }
  if (wx) wx.hidden = false;
  var sel = $("wxCity");
  if (sel && data.city) { try { sel.value = data.city; } catch (e) {} }
}

function currentCity(){
  var name = null;
  try { name = localStorage.getItem("rozaneh-wx-city"); } catch (e) {}
  for (var i = 0; i < CITIES.length; i++) if (CITIES[i].name === name) return CITIES[i];
  return CITIES[0];
}

/* A fetch that throws synchronously (e.g. a test stub that rejects unknown
   URLs) must not crash boot: run it inside a promise and catch everything. */
function safeFetch(url){
  return Promise.resolve().then(function(){ return fetch(url, { cache: "no-store" }); })
    .then(function(r){ if (!r.ok) throw new Error("wx " + r.status); return r.json(); });
}

export function refreshWeather(){
  var c = currentCity();
  return Promise.all([
    safeFetch("https://api.open-meteo.com/v1/forecast?latitude=" + c.lat + "&longitude=" + c.lon + "&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max&hourly=temperature_2m,weather_code,precipitation_probability&forecast_days=7&timezone=auto"),
    safeFetch("https://air-quality-api.open-meteo.com/v1/air-quality?latitude=" + c.lat + "&longitude=" + c.lon + "&current=us_aqi&timezone=auto"),
  ]).then(function(res){
    var w = res[0], a = res[1];
    var data = { temp: w.current.temperature_2m, code: w.current.weather_code, aqi: a.current.us_aqi, city: c.name };
    var fc = parseForecast(w);
    cacheForecast(fc, c.name);
    try { localStorage.setItem("rozaneh-wx-cache", JSON.stringify({ t: Date.now(), data: data, forecast: fc })); } catch (e) {}
    renderWeather(data);
    var modal = $("fcModal");
    if (modal && modal.classList.contains("on") && fc) renderForecast(fc, c.name);
  }).catch(function(){
    /* Offline or the source failed: show the last cached values if any;
       with no cache the block simply stays hidden — never throw. */
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem("rozaneh-wx-cache") || "null"); } catch (e) {}
    if (cached && cached.data) renderWeather(cached.data);
    if (cached && cached.forecast) cacheForecast(cached.forecast, cached.data ? cached.data.city : null);
  });
}

export function initWeather(){
  var sel = $("wxCity");
  if (sel) {
    /* two optgroups: استان‌ها (31 provincial capitals, Tehran first) then
       شهرستان‌ها (91 counties); within each group the CITIES order is kept
       (Tehran first, the rest in Persian alphabetical order) */
    var caps = CITIES.filter(function(c){ return c.cap; });
    var counties = CITIES.filter(function(c){ return !c.cap; });
    var opts = function(list){ return list.map(function(c){ return '<option value="' + c.name + '">' + c.name + ' ⌄</option>'; }).join(""); };
    sel.innerHTML = '<optgroup label="استان‌ها">' + opts(caps) + '</optgroup>'
      + '<optgroup label="شهرستان‌ها">' + opts(counties) + '</optgroup>';
    sel.value = currentCity().name;
    sel.addEventListener("change", function(){
      try { localStorage.setItem("rozaneh-wx-city", sel.value); } catch (e) {}
      refreshWeather();
    });
  }
  refreshWeather();
  setInterval(refreshWeather, 30 * 60 * 1000);
  initForecastModal();
}
