/* Live weather in the todaybar: a compact block (temperature, condition,
   city, air quality) on the left, opposite the date on the right. Tapping the
   temperature/condition opens a 7-day + hourly forecast modal; tapping
   the city opens the city picker (a native <select>, one optgroup per
   province). The city list is the 5 biggest cities of each of the 31
   provinces (155 total), Tehran first = default, provinces in Persian
   alphabetical order, biggest city first inside each group (the capital
   first). Fetches Open-Meteo (free, no key) in the browser; the block
   stays hidden and the app keeps working if the network fails.
   There are no weather-driven theme effects — the theme never changes
   with the weather. */
import { $ } from "./dom.js";
import { fa } from "./format.js";
import { toJalaali } from "./jalaali.js";
import { MONTHS } from "../data/calendar.js";

/* 155 Iranian cities: the 5 biggest cities of each of the 31 provinces,
   Tehran first, then the provinces in Persian alphabetical order (an
   explicit alphabet-index order: a plain code-unit sort wrongly put
   پ/چ/ک/گ cities at the end of the list, fixed 2026-12-26); inside each
   province group the biggest city first (the capital, `cap: true`, is
   the biggest in every province). Coordinates are from the Open-Meteo
   geocoding API (country IR, highest-population match; English re-query
   when the Persian query failed or matched the wrong place). شهرکرد's
   coordinates are its airport's — the city itself has no separate entry
   in that database (~6 km away, same weather). طبس is assigned to
   خراسان جنوبی (the geocoder still labels it Yazd, stale since 2013).
   دوگنبدان is Gachsaran's centre (the geocoder lists it as Gachsaran).
   علی‌آباد کتول has no city entry in that database, so it uses its own
   Aliabad Airstrip entry (same town, ~9 km from the centre, same
   weather). */
export const CITIES = [
  { name: "تهران", lat: 35.6944, lon: 51.4215, cap: true, prov: "تهران" },
  { name: "اسلامشهر", lat: 35.5522, lon: 51.235, prov: "تهران" },
  { name: "شهریار", lat: 35.6588, lon: 51.0577, prov: "تهران" },
  { name: "شهر قدس", lat: 35.7214, lon: 51.109, prov: "تهران" },
  { name: "ملارد", lat: 35.6659, lon: 50.9767, prov: "تهران" },
  { name: "تبریز", lat: 38.08, lon: 46.2919, cap: true, prov: "آذربایجان شرقی" },
  { name: "مراغه", lat: 37.3921, lon: 46.2391, prov: "آذربایجان شرقی" },
  { name: "مرند", lat: 38.4329, lon: 45.7749, prov: "آذربایجان شرقی" },
  { name: "میانه", lat: 37.421, lon: 47.715, prov: "آذربایجان شرقی" },
  { name: "اهر", lat: 38.4774, lon: 47.0699, prov: "آذربایجان شرقی" },
  { name: "ارومیه", lat: 37.5527, lon: 45.0761, cap: true, prov: "آذربایجان غربی" },
  { name: "خوی", lat: 38.5503, lon: 44.9521, prov: "آذربایجان غربی" },
  { name: "بوکان", lat: 36.521, lon: 46.2089, prov: "آذربایجان غربی" },
  { name: "مهاباد", lat: 36.7631, lon: 45.7222, prov: "آذربایجان غربی" },
  { name: "میاندوآب", lat: 36.9667, lon: 46.1096, prov: "آذربایجان غربی" },
  { name: "اردبیل", lat: 38.2498, lon: 48.2933, cap: true, prov: "اردبیل" },
  { name: "مشگین‌شهر", lat: 38.399, lon: 47.682, prov: "اردبیل" },
  { name: "خلخال", lat: 37.6184, lon: 48.5293, prov: "اردبیل" },
  { name: "گرمی", lat: 39.0215, lon: 48.0801, prov: "اردبیل" },
  { name: "پارس‌آباد", lat: 39.6482, lon: 47.9174, prov: "اردبیل" },
  { name: "اصفهان", lat: 32.6525, lon: 51.6746, cap: true, prov: "اصفهان" },
  { name: "کاشان", lat: 34.0023, lon: 51.4388, prov: "اصفهان" },
  { name: "خمینی‌شهر", lat: 32.6856, lon: 51.5361, prov: "اصفهان" },
  { name: "نجف‌آباد", lat: 32.6346, lon: 51.3653, prov: "اصفهان" },
  { name: "شاهین‌شهر", lat: 32.8579, lon: 51.5529, prov: "اصفهان" },
  { name: "کرج", lat: 35.8327, lon: 50.9915, cap: true, prov: "البرز" },
  { name: "فردیس", lat: 35.7292, lon: 50.9848, prov: "البرز" },
  { name: "نظرآباد", lat: 35.9541, lon: 50.6061, prov: "البرز" },
  { name: "محمدشهر", lat: 35.763, lon: 50.9171, prov: "البرز" },
  { name: "ماهدشت", lat: 35.7282, lon: 50.8134, prov: "البرز" },
  { name: "ایلام", lat: 33.6374, lon: 46.4227, cap: true, prov: "ایلام" },
  { name: "دهلران", lat: 32.6941, lon: 47.2679, prov: "ایلام" },
  { name: "ایوان", lat: 33.8272, lon: 46.3097, prov: "ایلام" },
  { name: "مهران", lat: 33.1222, lon: 46.1646, prov: "ایلام" },
  { name: "دره‌شهر", lat: 33.1445, lon: 47.3799, prov: "ایلام" },
  { name: "بوشهر", lat: 28.9689, lon: 50.8366, cap: true, prov: "بوشهر" },
  { name: "برازجان", lat: 29.2699, lon: 51.2188, prov: "بوشهر" },
  { name: "گناوه", lat: 29.5791, lon: 50.517, prov: "بوشهر" },
  { name: "کنگان", lat: 27.8343, lon: 52.0631, prov: "بوشهر" },
  { name: "خورموج", lat: 28.6543, lon: 51.38, prov: "بوشهر" },
  { name: "شهرکرد", lat: 32.2946, lon: 50.8377, cap: true, prov: "چهارمحال و بختیاری" },
  { name: "بروجن", lat: 31.9652, lon: 51.2873, prov: "چهارمحال و بختیاری" },
  { name: "فارسان", lat: 32.2569, lon: 50.5609, prov: "چهارمحال و بختیاری" },
  { name: "فرخ‌شهر", lat: 32.2717, lon: 50.9801, prov: "چهارمحال و بختیاری" },
  { name: "لردگان", lat: 31.5134, lon: 50.8267, prov: "چهارمحال و بختیاری" },
  { name: "بیرجند", lat: 32.8663, lon: 59.2211, cap: true, prov: "خراسان جنوبی" },
  { name: "قائن", lat: 33.7265, lon: 59.1844, prov: "خراسان جنوبی" },
  { name: "طبس", lat: 33.5959, lon: 56.9244, prov: "خراسان جنوبی" },
  { name: "فردوس", lat: 34.0185, lon: 58.1722, prov: "خراسان جنوبی" },
  { name: "نهبندان", lat: 31.5419, lon: 60.0365, prov: "خراسان جنوبی" },
  { name: "مشهد", lat: 36.2981, lon: 59.6057, cap: true, prov: "خراسان رضوی" },
  { name: "نیشابور", lat: 36.2133, lon: 58.7957, prov: "خراسان رضوی" },
  { name: "سبزوار", lat: 36.2126, lon: 57.6819, prov: "خراسان رضوی" },
  { name: "تربت حیدریه", lat: 35.274, lon: 59.2195, prov: "خراسان رضوی" },
  { name: "کاشمر", lat: 35.2383, lon: 58.4656, prov: "خراسان رضوی" },
  { name: "بجنورد", lat: 37.4747, lon: 57.329, cap: true, prov: "خراسان شمالی" },
  { name: "شیروان", lat: 37.3967, lon: 57.9295, prov: "خراسان شمالی" },
  { name: "اسفراین", lat: 37.0765, lon: 57.5101, prov: "خراسان شمالی" },
  { name: "آشخانه", lat: 37.5615, lon: 56.9213, prov: "خراسان شمالی" },
  { name: "جاجرم", lat: 36.9501, lon: 56.38, prov: "خراسان شمالی" },
  { name: "اهواز", lat: 31.319, lon: 48.6842, cap: true, prov: "خوزستان" },
  { name: "دزفول", lat: 32.3811, lon: 48.4058, prov: "خوزستان" },
  { name: "آبادان", lat: 30.3392, lon: 48.3043, prov: "خوزستان" },
  { name: "اندیمشک", lat: 32.4615, lon: 48.3537, prov: "خوزستان" },
  { name: "خرمشهر", lat: 30.4408, lon: 48.1843, prov: "خوزستان" },
  { name: "زنجان", lat: 36.6764, lon: 48.4963, cap: true, prov: "زنجان" },
  { name: "ابهر", lat: 36.1468, lon: 49.218, prov: "زنجان" },
  { name: "خرمدره", lat: 36.2078, lon: 49.1953, prov: "زنجان" },
  { name: "قیدار", lat: 36.1195, lon: 48.5909, prov: "زنجان" },
  { name: "هیدج", lat: 36.2563, lon: 49.1326, prov: "زنجان" },
  { name: "سمنان", lat: 35.5769, lon: 53.392, cap: true, prov: "سمنان" },
  { name: "شاهرود", lat: 36.4182, lon: 54.9763, prov: "سمنان" },
  { name: "دامغان", lat: 36.1679, lon: 54.3429, prov: "سمنان" },
  { name: "گرمسار", lat: 35.2182, lon: 52.3409, prov: "سمنان" },
  { name: "مهدی‌شهر", lat: 35.7107, lon: 53.3539, prov: "سمنان" },
  { name: "زاهدان", lat: 29.4963, lon: 60.8629, cap: true, prov: "سیستان و بلوچستان" },
  { name: "زابل", lat: 31.0306, lon: 61.4949, prov: "سیستان و بلوچستان" },
  { name: "ایرانشهر", lat: 27.2024, lon: 60.6848, prov: "سیستان و بلوچستان" },
  { name: "چابهار", lat: 25.2919, lon: 60.643, prov: "سیستان و بلوچستان" },
  { name: "سراوان", lat: 27.3709, lon: 62.331, prov: "سیستان و بلوچستان" },
  { name: "شیراز", lat: 29.6103, lon: 52.5311, cap: true, prov: "فارس" },
  { name: "مرودشت", lat: 29.8741, lon: 52.8026, prov: "فارس" },
  { name: "جهرم", lat: 28.5, lon: 53.5605, prov: "فارس" },
  { name: "فسا", lat: 28.9383, lon: 53.6482, prov: "فارس" },
  { name: "کازرون", lat: 29.6192, lon: 51.6535, prov: "فارس" },
  { name: "قزوین", lat: 36.2688, lon: 50.0041, cap: true, prov: "قزوین" },
  { name: "الوند", lat: 36.1893, lon: 50.0643, prov: "قزوین" },
  { name: "تاکستان", lat: 36.0706, lon: 49.6957, prov: "قزوین" },
  { name: "محمدیه", lat: 36.2237, lon: 50.1825, prov: "قزوین" },
  { name: "آبیک", lat: 36.0399, lon: 50.531, prov: "قزوین" },
  { name: "قم", lat: 34.6401, lon: 50.8764, cap: true, prov: "قم" },
  { name: "قنوات", lat: 34.6133, lon: 51.0256, prov: "قم" },
  { name: "جعفریه", lat: 34.7747, lon: 50.5169, prov: "قم" },
  { name: "کهک", lat: 34.3938, lon: 50.8643, prov: "قم" },
  { name: "دستجرد", lat: 34.5514, lon: 50.2478, prov: "قم" },
  { name: "سنندج", lat: 35.315, lon: 46.9988, cap: true, prov: "کردستان" },
  { name: "سقز", lat: 36.2499, lon: 46.2735, prov: "کردستان" },
  { name: "مریوان", lat: 35.5183, lon: 46.183, prov: "کردستان" },
  { name: "بانه", lat: 35.9975, lon: 45.8853, prov: "کردستان" },
  { name: "قروه", lat: 35.1664, lon: 47.8056, prov: "کردستان" },
  { name: "کرمان", lat: 30.2832, lon: 57.0788, cap: true, prov: "کرمان" },
  { name: "سیرجان", lat: 29.4514, lon: 55.6809, prov: "کرمان" },
  { name: "رفسنجان", lat: 30.4067, lon: 55.9939, prov: "کرمان" },
  { name: "جیرفت", lat: 28.6781, lon: 57.7406, prov: "کرمان" },
  { name: "بم", lat: 29.106, lon: 58.357, prov: "کرمان" },
  { name: "کرمانشاه", lat: 34.3142, lon: 47.065, cap: true, prov: "کرمانشاه" },
  { name: "اسلام‌آباد غرب", lat: 34.1089, lon: 46.5299, prov: "کرمانشاه" },
  { name: "کنگاور", lat: 34.5043, lon: 47.9653, prov: "کرمانشاه" },
  { name: "سرپل ذهاب", lat: 34.4611, lon: 45.8626, prov: "کرمانشاه" },
  { name: "هرسین", lat: 34.2721, lon: 47.5861, prov: "کرمانشاه" },
  { name: "یاسوج", lat: 30.6682, lon: 51.588, cap: true, prov: "کهگیلویه و بویراحمد" },
  { name: "دوگنبدان", lat: 30.3586, lon: 50.7981, prov: "کهگیلویه و بویراحمد" },
  { name: "دهدشت", lat: 30.7934, lon: 50.5651, prov: "کهگیلویه و بویراحمد" },
  { name: "لیکک", lat: 30.8949, lon: 50.0931, prov: "کهگیلویه و بویراحمد" },
  { name: "چرام", lat: 30.7556, lon: 50.7452, prov: "کهگیلویه و بویراحمد" },
  { name: "گرگان", lat: 36.8427, lon: 54.4439, cap: true, prov: "گلستان" },
  { name: "گنبد کاووس", lat: 37.25, lon: 55.1672, prov: "گلستان" },
  { name: "بندر ترکمن", lat: 36.7763, lon: 53.9432, prov: "گلستان" },
  { name: "علی‌آباد کتول", lat: 36.94, lon: 54.7672, prov: "گلستان" },
  { name: "آزادشهر", lat: 37.0864, lon: 55.1722, prov: "گلستان" },
  { name: "رشت", lat: 37.2761, lon: 49.5886, cap: true, prov: "گیلان" },
  { name: "بندرانزلی", lat: 37.4732, lon: 49.4579, prov: "گیلان" },
  { name: "لاهیجان", lat: 37.2042, lon: 50.0092, prov: "گیلان" },
  { name: "لنگرود", lat: 37.1955, lon: 50.1526, prov: "گیلان" },
  { name: "تالش", lat: 37.7966, lon: 48.9052, prov: "گیلان" },
  { name: "خرم‌آباد", lat: 33.4878, lon: 48.3558, cap: true, prov: "لرستان" },
  { name: "بروجرد", lat: 33.8973, lon: 48.7516, prov: "لرستان" },
  { name: "دورود", lat: 33.4922, lon: 49.0616, prov: "لرستان" },
  { name: "الیگودرز", lat: 33.404, lon: 49.6918, prov: "لرستان" },
  { name: "کوهدشت", lat: 33.5333, lon: 47.61, prov: "لرستان" },
  { name: "ساری", lat: 36.5633, lon: 53.0601, cap: true, prov: "مازندران" },
  { name: "آمل", lat: 36.4696, lon: 52.3507, prov: "مازندران" },
  { name: "بابل", lat: 36.551, lon: 52.6786, prov: "مازندران" },
  { name: "قائم‌شهر", lat: 36.4667, lon: 52.8676, prov: "مازندران" },
  { name: "بهشهر", lat: 36.6923, lon: 53.5526, prov: "مازندران" },
  { name: "اراک", lat: 34.0949, lon: 49.6981, cap: true, prov: "مرکزی" },
  { name: "ساوه", lat: 35.0213, lon: 50.3566, prov: "مرکزی" },
  { name: "خمین", lat: 33.6389, lon: 50.08, prov: "مرکزی" },
  { name: "محلات", lat: 33.9111, lon: 50.4532, prov: "مرکزی" },
  { name: "دلیجان", lat: 33.9905, lon: 50.6838, prov: "مرکزی" },
  { name: "بندرعباس", lat: 27.1865, lon: 56.2808, cap: true, prov: "هرمزگان" },
  { name: "میناب", lat: 27.131, lon: 57.0872, prov: "هرمزگان" },
  { name: "بندر لنگه", lat: 26.5621, lon: 54.8838, prov: "هرمزگان" },
  { name: "قشم", lat: 26.9492, lon: 56.2691, prov: "هرمزگان" },
  { name: "کیش", lat: 26.5578, lon: 54.0194, prov: "هرمزگان" },
  { name: "همدان", lat: 34.7992, lon: 48.5146, cap: true, prov: "همدان" },
  { name: "ملایر", lat: 34.3016, lon: 48.8217, prov: "همدان" },
  { name: "نهاوند", lat: 34.1909, lon: 48.3745, prov: "همدان" },
  { name: "اسدآباد", lat: 34.7824, lon: 48.1201, prov: "همدان" },
  { name: "تویسرکان", lat: 34.551, lon: 48.4435, prov: "همدان" },
  { name: "یزد", lat: 31.8972, lon: 54.3675, cap: true, prov: "یزد" },
  { name: "میبد", lat: 32.2501, lon: 54.0166, prov: "یزد" },
  { name: "اردکان", lat: 32.31, lon: 54.0175, prov: "یزد" },
  { name: "بافق", lat: 31.6035, lon: 55.4025, prov: "یزد" },
  { name: "مهریز", lat: 31.5843, lon: 54.4428, prov: "یزد" },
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
    /* one optgroup per province (31 groups, Tehran first, then the
       provinces in Persian alphabetical order); each group lists that
       province's 5 biggest cities, biggest first (the capital first).
       Option labels are plain city names — the chevron lives on the
       select control itself (styles.css), not in the option text. */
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
