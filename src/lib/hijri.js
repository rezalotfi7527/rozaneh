/* ---------- تقویم قمری (الگوریتم کویتی/جدولی؛ ممکن است ۱ روز با اعلام رسمی فرق کند) ---------- */
import { OCC_HIJRI } from "../data/occasions.js";
export const HEVENTS=OCC_HIJRI;
export const HMONTH=["محرم","صفر","ربیع‌الاول","ربیع‌الثانی","جمادی‌الاول","جمادی‌الثانی","رجب","شعبان","رمضان","شوال","ذی‌القعده","ذی‌الحجه"];
export function toHijri(gy,gm,gd){
  var a=Math.trunc((gm-14)/12);
  var jd=Math.floor((1461*(gy+4800+a))/4)
    +Math.floor((367*(gm-2-12*a))/12)
    -Math.floor((3*Math.floor((gy+4900+a)/100))/4)
    +gd-32075;
  var l=jd-1948440+10632;
  var n=Math.floor((l-1)/10631);
  l=l-10631*n+354;
  var j=Math.floor((10985-l)/5316)*Math.floor((50*l)/17719)+Math.floor(l/5670)*Math.floor((43*l)/15238);
  l=l-Math.floor((30-j)/15)*Math.floor((17719*j)/50)-Math.floor(j/16)*Math.floor((15238*j)/43)+29;
  var hm=Math.floor((24*l)/709);
  var hd=l-Math.floor((709*hm)/24);
  var hy=30*n+j-30;
  return {hy:hy,hm:hm,hd:hd};
}
