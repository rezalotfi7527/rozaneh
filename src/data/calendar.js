import { toGreg } from "../lib/jalaali.js";
import { OCC_JALALI, OCC_GREG, OCC_DATED, OCC_HOLIDAYS } from "./occasions.js";
import { toHijri, HEVENTS } from "../lib/hijri.js";

/* ---------- data ---------- */
export const MONTHS=["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"];
export const SEASONS=["بهار","بهار","بهار","تابستان","تابستان","تابستان","پاییز","پاییز","پاییز","زمستان","زمستان","زمستان"];
export const MOTIF=["شکوفه و آغاز دوباره","گل و عطر بهار","گرمای ملایم و روزهای بلند","آفتاب و میوه‌های تابستان","اوج گرما و دریا","خنکای آخر تابستان","برگ‌های طلایی و مدرسه","باران پاییزی","سرمای اول و شب‌های بلند","برف و سکوت زمستان","سرمای عمیق و امید بهار","بوی بهار و خانه‌تکانی"];
/* sky top, sky bottom, hill far, hill near, accent */
export const THEMES=[
 ["#7ec8e3","#e8f7e9","#8fce9b","#4e9e5f","#f6a8c1"],["#6fc3df","#fdf3d8","#7cc47f","#3f9155","#ef7aa0"],
 ["#5fb6dd","#fef6d8","#93c96e","#55883f","#f4c542"],["#3fa7d6","#ffeec2","#e3c878","#b98a3e","#ffb703"],
 ["#2f9bc4","#ffe9b8","#d9b96a","#a67c3a","#ff8c42"],["#4aa3c7","#fdeeda","#c9a86a","#8a6d3f","#e07a3f"],
 ["#e8a15c","#fdeeda","#c97b4a","#8a4f2c","#d95d39"],["#c97b5a","#f3e2d3","#a05a44","#6e3f30","#e8a15c"],
 ["#8a7a9e","#e8dfe8","#6e5a7e","#463a55","#d9a05b"],["#7fa8c9","#eef4fa","#cfe0ee","#9db8cc","#ffffff"],
 ["#6d94b8","#e6eef6","#b9cfe2","#87a5bd","#ffffff"],["#8fc1d4","#eaf6ec","#a8cdb0","#6d9e78","#f6d8a8"]];
export const WEEK=["شنبه","یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنجشنبه","جمعه"];
export const GMONTH=["January","February","March","April","May","June","July","August","September","October","November","December"];
export const GWEEK=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
export const HOLIDAYS=OCC_HOLIDAYS;
export const EVENTS=OCC_JALALI;
/* خلاصهٔ کوتاه — فقط برای چند رویداد بزرگ، نه همهٔ رویدادها */
export const EVENT_INFO={
"1/1":"آغاز سال نو شمسی؛ هفت‌سین، دید و بازدید و عیدی.",
"1/13":"روز طبیعت؛ بیرون رفتن به طبیعت و گره زدن سبزهٔ سفرهٔ هفت‌سین.",
"9/30":"بلندترین شب سال؛ دورهمی خانواده با انار، هندوانه و شاهنامه‌خوانی.",
"11/22":"سالروز پیروزی انقلاب اسلامی در ۲۲ بهمن ۱۳۵۷.",
"3/14":"سالروز رحلت امام خمینی (ره) در ۱۴ خرداد ۱۳۶۸."
};
export const GEVENTS=OCC_GREG;
export function dayHasEvent(jy,jm,jd){var g=toGreg(jy,jm,jd),h=toHijri(g.gy,g.gm,g.gd);var dk=g.gy+"-"+String(g.gm).padStart(2,"0")+"-"+String(g.gd).padStart(2,"0");return !!(EVENTS[jm+"/"+jd]||HEVENTS[h.hm+"/"+h.hd]||GEVENTS[g.gm+"/"+g.gd]||OCC_DATED[dk]);}
