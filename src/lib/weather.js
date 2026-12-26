/* Live weather in the todaybar: a compact block (temperature, condition,
   city, air quality) plus theme effects that cover the WHOLE page — rain
   and snow fall across the theme, clouds drift, the sun glows. Fetches
   Open-Meteo (free, no key) in the browser; the block stays hidden and the
   app keeps working if the network fails. */
import { $ } from "./dom.js";
import { fa } from "./format.js";

/* 31 provincial capitals (Tehran first = default) + 10 counties.
   Coordinates are from the Open-Meteo geocoding API (country IR, highest
   population match). شهرکرد's coordinates are its airport's — the city
   itself has no separate entry in that database (~6 km away, same weather). */
export const CITIES = [
  { name: "تهران", lat: 35.6944, lon: 51.4215 },
  { name: "کرج", lat: 35.8327, lon: 50.9915 },
  { name: "مشهد", lat: 36.2981, lon: 59.6057 },
  { name: "اصفهان", lat: 32.6525, lon: 51.6746 },
  { name: "شیراز", lat: 29.6103, lon: 52.5311 },
  { name: "تبریز", lat: 38.08, lon: 46.2919 },
  { name: "قم", lat: 34.6401, lon: 50.8764 },
  { name: "اهواز", lat: 31.319, lon: 48.6842 },
  { name: "کرمانشاه", lat: 34.3142, lon: 47.065 },
  { name: "رشت", lat: 37.2761, lon: 49.5886 },
  { name: "یزد", lat: 31.8972, lon: 54.3675 },
  { name: "کرمان", lat: 30.2832, lon: 57.0788 },
  { name: "بندرعباس", lat: 27.1865, lon: 56.2808 },
  { name: "اردبیل", lat: 38.2498, lon: 48.2933 },
  { name: "سنندج", lat: 35.315, lon: 46.9988 },
  { name: "همدان", lat: 34.7992, lon: 48.5146 },
  { name: "اراک", lat: 34.0949, lon: 49.6981 },
  { name: "قزوین", lat: 36.2688, lon: 50.0041 },
  { name: "زنجان", lat: 36.6764, lon: 48.4963 },
  { name: "بوشهر", lat: 28.9689, lon: 50.8366 },
  { name: "ساری", lat: 36.5633, lon: 53.0601 },
  { name: "گرگان", lat: 36.8427, lon: 54.4439 },
  { name: "ارومیه", lat: 37.5527, lon: 45.0761 },
  { name: "ایلام", lat: 33.6374, lon: 46.4227 },
  { name: "خرم‌آباد", lat: 33.4878, lon: 48.3558 },
  { name: "یاسوج", lat: 30.6682, lon: 51.588 },
  { name: "بیرجند", lat: 32.8663, lon: 59.2211 },
  { name: "بجنورد", lat: 37.4747, lon: 57.329 },
  { name: "سمنان", lat: 35.5769, lon: 53.392 },
  { name: "شهرکرد", lat: 32.2946, lon: 50.8377 },
  { name: "زاهدان", lat: 29.4963, lon: 60.8629 },
  { name: "آمل", lat: 36.4696, lon: 52.3507 },
  { name: "بابل", lat: 36.551, lon: 52.6786 },
  { name: "کاشان", lat: 34.0023, lon: 51.4388 },
  { name: "نیشابور", lat: 36.2133, lon: 58.7957 },
  { name: "سبزوار", lat: 36.2126, lon: 57.6819 },
  { name: "دزفول", lat: 32.3811, lon: 48.4058 },
  { name: "آبادان", lat: 30.3392, lon: 48.3043 },
  { name: "مراغه", lat: 37.3921, lon: 46.2391 },
  { name: "خوی", lat: 38.5503, lon: 44.9521 },
  { name: "ساوه", lat: 35.0213, lon: 50.3566 },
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

function buildFx(state){
  var fx = $("wxFx");
  if (!fx) return;
  var html = "", i;
  if (state === "rainy") {
    for (i = 0; i < 42; i++) {
      html += '<div class="wxdrop" style="left:' + (Math.random() * 100).toFixed(1) + '%;animation-duration:' + (0.55 + Math.random() * 0.5).toFixed(2) + 's;animation-delay:' + (-Math.random() * 1.2).toFixed(2) + 's"></div>';
    }
  } else if (state === "snowy") {
    for (i = 0; i < 46; i++) {
      var s = (3 + Math.random() * 5).toFixed(1);
      html += '<div class="wxflake" style="left:' + (Math.random() * 100).toFixed(1) + '%;width:' + s + 'px;height:' + s + 'px;animation-duration:' + (3 + Math.random() * 3.5).toFixed(2) + 's;animation-delay:' + (-Math.random() * 5).toFixed(2) + 's"></div>';
    }
  } else if (state === "cloudy") {
    html = '<div class="wxcloud c1"></div><div class="wxcloud c2"></div>';
  }
  fx.innerHTML = html;
}

export function renderWeather(data){
  if (!data) return;
  var label = wmoToFa(data.code), state = label[1];
  var tempEl = $("wxTemp"), condEl = $("wxCond"), aqiEl = $("wxAqi"), wx = $("wx");
  if (tempEl) tempEl.textContent = fa(Math.round(data.temp)) + "°";
  if (condEl) condEl.textContent = label[0];
  if (aqiEl && typeof data.aqi === "number") {
    var aqi = aqiLabel(data.aqi);
    aqiEl.textContent = "هوا " + aqi[0] + " (AQI " + fa(data.aqi) + ")";
    aqiEl.className = "wx-aqi " + aqi[1];
  }
  /* the weather state lives on <body> now, so the effects cover the whole
     theme (the fixed #wxFx layer), not just the hero banner */
  var body = document.body;
  if (body) {
    body.classList.remove("sunny", "cloudy", "rainy", "snowy");
    body.classList.add(state);
  }
  buildFx(state);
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

function refreshWeather(){
  var c = currentCity();
  return Promise.all([
    safeFetch("https://api.open-meteo.com/v1/forecast?latitude=" + c.lat + "&longitude=" + c.lon + "&current=temperature_2m,weather_code&timezone=auto"),
    safeFetch("https://air-quality-api.open-meteo.com/v1/air-quality?latitude=" + c.lat + "&longitude=" + c.lon + "&current=us_aqi&timezone=auto"),
  ]).then(function(res){
    var w = res[0], a = res[1];
    var data = { temp: w.current.temperature_2m, code: w.current.weather_code, aqi: a.current.us_aqi, city: c.name };
    try { localStorage.setItem("rozaneh-wx-cache", JSON.stringify({ t: Date.now(), data: data })); } catch (e) {}
    renderWeather(data);
  }).catch(function(){
    /* Offline or the source failed: show the last cached values if any;
       with no cache the block simply stays hidden — never throw. */
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem("rozaneh-wx-cache") || "null"); } catch (e) {}
    if (cached && cached.data) renderWeather(cached.data);
  });
}

export function initWeather(){
  var sel = $("wxCity");
  if (sel) {
    sel.innerHTML = CITIES.map(function(c){ return '<option value="' + c.name + '">' + c.name + ' ⌄</option>'; }).join("");
    sel.value = currentCity().name;
    sel.addEventListener("change", function(){
      try { localStorage.setItem("rozaneh-wx-city", sel.value); } catch (e) {}
      refreshWeather();
    });
  }
  refreshWeather();
  setInterval(refreshWeather, 30 * 60 * 1000);
}
