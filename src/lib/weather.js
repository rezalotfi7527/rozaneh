/* Live weather in the hero: a compact overlay like the other calendar app
   (temperature, condition, city, air quality) plus theme effects — rain and
   snow fall in the hero, clouds drift, the sun glows. Fetches Open-Meteo
   (free, no key) in the browser; the overlay stays hidden and the app keeps
   working if the network fails. */
import { $ } from "./dom.js";
import { fa } from "./format.js";

export const CITIES = [
  { name: "تهران", lat: 35.6892, lon: 51.3890 },
  { name: "مشهد", lat: 36.2970, lon: 59.6057 },
  { name: "اصفهان", lat: 32.6577, lon: 51.6776 },
  { name: "شیراز", lat: 29.5918, lon: 52.5837 },
  { name: "تبریز", lat: 38.0800, lon: 46.2919 },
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
  var tempEl = $("wxTemp"), condEl = $("wxCond"), aqiEl = $("wxAqi"), wx = $("wx"), hero = $("hero");
  if (tempEl) tempEl.textContent = fa(Math.round(data.temp)) + "°";
  if (condEl) condEl.textContent = label[0];
  if (aqiEl && typeof data.aqi === "number") {
    var aqi = aqiLabel(data.aqi);
    aqiEl.textContent = "هوا " + aqi[0] + " (AQI " + fa(data.aqi) + ")";
    aqiEl.className = "wx-aqi " + aqi[1];
  }
  if (hero) {
    hero.classList.remove("sunny", "cloudy", "rainy", "snowy");
    hero.classList.add(state);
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
       with no cache the overlay simply stays hidden — never throw. */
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
