export const FA="۰۱۲۳۴۵۶۷۸۹";
export function fa(n){return String(n).replace(/[0-9]/g,function(d){return FA[d]})}
export function fmt(n){return n.toLocaleString("en-US",{maximumFractionDigits:n<10000&&n%1?2:0})}
export function chAmt(a){ /* change amount from %: price − price/(1+ch/100) */
  if(!a.ch) return 0;
  return a.price - a.price/(1+a.ch/100);
}
export function chAmtText(amt){
  if(!amt) return {cls:"flat", text:"—"};
  return {cls:amt>0?"up":"dn", text:(amt>0?"↑ ":"↓ ")+fmt(Math.abs(amt))};
}
export function fmtC(n){
  if(!n||n===0)return "0";
  if(n<1)return n.toFixed(6).replace(/0+$/,"").replace(/\.$/,"");
  if(n<10000)return n.toLocaleString("en-US",{maximumFractionDigits:2});
  return n.toLocaleString("en-US",{maximumFractionDigits:0});
}
export function faToLat(s){
  var months={"فروردین":"Farvardin","اردیبهشت":"Ordibehesht","خرداد":"Khordad","تیر":"Tir","مرداد":"Mordad","شهریور":"Shahrivar","مهر":"Mehr","آبان":"Aban","آذر":"Azar","دی":"Dey","بهمن":"Bahman","اسفند":"Esfand"};
  s=String(s||"");
  Object.keys(months).forEach(function(k){ s=s.split(k).join(months[k]); });
  s=s.replace(/[۰-۹]/g,function(d){ return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); });
  s=s.replace("ساعت","").replace("تهران","Tehran").replace(/\s+/g," ").trim();
  return s;
}
