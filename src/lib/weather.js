/* Live weather in the todaybar: a compact block (temperature, condition,
   city, air quality) on the left, opposite the date on the right. Tapping the
   temperature/condition opens a 7-day + hourly forecast modal; tapping
   the city opens the city picker (a native <select>, one optgroup per
   province). The city list is the 31 provincial capitals, one per
   province, Tehran first = default, provinces in Persian alphabetical
   order. Fetches Open-Meteo (free, no key) in the browser; the block
   stays hidden and the app keeps working if the network fails. The
   CURRENT temperature comes from wttr.in's observation-based reading,
   not Open-Meteo's model — on 2026-12-26 Open-Meteo said 0.4°C for
   Tehran while wttr.in said 4°C (and weather.com 3.3°C): the model runs
   ~3–4° too cold at night, so the app showed the wrong number. The
   condition label, the 7-day + hourly forecast and the AQI still come
   from Open-Meteo; wttr.in is only the current temperature, with an
   Open-Meteo fallback if it fails.
   There are no weather-driven theme effects — the theme never changes
   with the weather. */
import { $ } from "./dom.js";
import { fa } from "./format.js";
import { toJalaali } from "./jalaali.js";
import { MONTHS } from "../data/calendar.js";

/* 35 Iranian cities: the 31 provincial capitals, plus Golestan's 4
   counties — returned at Reza's request (2026-12-26); all other counties
   were deleted at his request the same day and stay deleted. Tehran
   first, then the provinces in Persian alphabetical order (an explicit
   alphabet-index order: a plain code-unit sort wrongly put پ/چ/ک/گ cities
   at the end of the list, fixed 2026-12-26). Coordinates are from the
   Open-Meteo geocoding API (country IR, highest-population match;
   English re-query when the Persian query failed or matched the wrong
   place). شهرکرد's coordinates are its airport's — the city itself has
   no separate entry in that database (~6 km away, same weather). */
export const CITIES = [
  { name: "تهران", lat: 35.6944, lon: 51.4215, cap: true, prov: "تهران" },
  { name: "تبریز", lat: 38.08, lon: 46.2919, cap: true, prov: "آذربایجان شرقی" },
  { name: "ارومیه", lat: 37.5527, lon: 45.0761, cap: true, prov: "آذربایجان غربی" },
  { name: "اردبیل", lat: 38.2498, lon: 48.2933, cap: true, prov: "اردبیل" },
  { name: "اصفهان", lat: 32.6525, lon: 51.6746, cap: true, prov: "اصفهان" },
  { name: "کرج", lat: 35.8327, lon: 50.9915, cap: true, prov: "البرز" },
  { name: "ایلام", lat: 33.6374, lon: 46.4227, cap: true, prov: "ایلام" },
  { name: "بوشهر", lat: 28.9689, lon: 50.8366, cap: true, prov: "بوشهر" },
  { name: "شهرکرد", lat: 32.2946, lon: 50.8377, cap: true, prov: "چهارمحال و بختیاری" },
  { name: "بیرجند", lat: 32.8663, lon: 59.2211, cap: true, prov: "خراسان جنوبی" },
  { name: "مشهد", lat: 36.2981, lon: 59.6057, cap: true, prov: "خراسان رضوی" },
  { name: "بجنورد", lat: 37.4747, lon: 57.329, cap: true, prov: "خراسان شمالی" },
  { name: "اهواز", lat: 31.319, lon: 48.6842, cap: true, prov: "خوزستان" },
  { name: "زنجان", lat: 36.6764, lon: 48.4963, cap: true, prov: "زنجان" },
  { name: "سمنان", lat: 35.5769, lon: 53.392, cap: true, prov: "سمنان" },
  { name: "زاهدان", lat: 29.4963, lon: 60.8629, cap: true, prov: "سیستان و بلوچستان" },
  { name: "شیراز", lat: 29.6103, lon: 52.5311, cap: true, prov: "فارس" },
  { name: "قزوین", lat: 36.2688, lon: 50.0041, cap: true, prov: "قزوین" },
  { name: "قم", lat: 34.6401, lon: 50.8764, cap: true, prov: "قم" },
  { name: "سنندج", lat: 35.315, lon: 46.9988, cap: true, prov: "کردستان" },
  { name: "کرمان", lat: 30.2832, lon: 57.0788, cap: true, prov: "کرمان" },
  { name: "کرمانشاه", lat: 34.3142, lon: 47.065, cap: true, prov: "کرمانشاه" },
  { name: "یاسوج", lat: 30.6682, lon: 51.588, cap: true, prov: "کهگیلویه و بویراحمد" },
  { name: "گرگان", lat: 36.8427, lon: 54.4439, cap: true, prov: "گلستان" },
  { name: "گنبد کاووس", lat: 37.25, lon: 55.1672, prov: "گلستان" },
  { name: "بندر ترکمن", lat: 36.7763, lon: 53.9432, prov: "گلستان" },
  { name: "علی‌آباد کتول", lat: 36.94, lon: 54.7672, prov: "گلستان" },
  { name: "آزادشهر", lat: 37.0864, lon: 55.1722, prov: "گلستان" },
  { name: "رشت", lat: 37.2761, lon: 49.5886, cap: true, prov: "گیلان" },
  { name: "خرم‌آباد", lat: 33.4878, lon: 48.3558, cap: true, prov: "لرستان" },
  { name: "ساری", lat: 36.5633, lon: 53.0601, cap: true, prov: "مازندران" },
  { name: "اراک", lat: 34.0949, lon: 49.6981, cap: true, prov: "مرکزی" },
  { name: "بندرعباس", lat: 27.1865, lon: 56.2808, cap: true, prov: "هرمزگان" },
  { name: "همدان", lat: 34.7992, lon: 48.5146, cap: true, prov: "همدان" },
  { name: "یزد", lat: 31.8972, lon: 54.3675, cap: true, prov: "یزد" },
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
    /* current temperature: wttr.in's observation-based reading first
       (Open-Meteo's model runs ~3–4° too cold at night — 2026-12-26 it
       said 0.4°C for Tehran while wttr.in said 4°C). wttr.in must never
       break the refresh: a failed fetch resolves null and we fall back
       to Open-Meteo's current temperature exactly as before. */
    safeFetch("https://wttr.in/" + c.lat + "," + c.lon + "?format=j1").catch(function(){ return null; }),
  ]).then(function(res){
    var w = res[0], a = res[1], wt = res[2];
    var temp = w.current.temperature_2m;
    if (wt && wt.current_condition && wt.current_condition[0]) {
      var wtTemp = parseFloat(wt.current_condition[0].temp_C);
      if (!isNaN(wtTemp)) temp = wtTemp;
    }
    var data = { temp: temp, code: w.current.weather_code, aqi: a.current.us_aqi, city: c.name };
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
    /* one optgroup per province (31 groups, Tehran first, then the
       provinces in Persian alphabetical order); each group holds its
       province's single capital. Option labels are plain city names —
       the chevron lives on the select control itself (styles.css),
       not in the option text. */
    var groups = [];
    CITIES.forEach(function(c){
      var g = null;
      for (var i = 0; i < groups.length; i++) if (groups[i].prov === c.prov) { g = groups[i]; break; }
      if (!g) { g = { prov: c.prov, list: [] }; groups.push(g); }
      g.list.push(c);
    });
    var opts = function(list){ return list.map(function(c){ return '<option value="' + c.name + '">' + c.name + '</option>'; }).join(""); };
    sel.innerHTML = groups.map(function(g){ return '<optgroup label="' + g.prov + '">' + opts(g.list) + '</optgroup>'; }).join("");
    sel.value = currentCity().name;
    /* the select sits in the todaybar right next to #wxTemp/#wxCond (tapping
       those opens the forecast modal): a tap on the select must open ONLY
       the city picker, never the forecast — stop the event here as a guard */
    sel.addEventListener("click", function(e){ e.stopPropagation(); });
    sel.addEventListener("touchstart", function(e){ e.stopPropagation(); });
    sel.addEventListener("change", function(){
      try { localStorage.setItem("rozaneh-wx-city", sel.value); } catch (e) {}
      refreshWeather();
    });
  }
  refreshWeather();
  setInterval(refreshWeather, 30 * 60 * 1000);
  initForecastModal();
}
