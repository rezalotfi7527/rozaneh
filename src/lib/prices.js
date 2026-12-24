/* ---------- live prices: whichever source is fresher wins for the 5 core assets,
   nabz fills the rest; if one source fails the other still updates; fallback snapshot ---------- */
import { $ } from "./dom.js";
import { ASSETS, LIVE_MAP, LIVE_MAP2, assetById } from "../data/assets.js";
import { faToLat } from "./format.js";
import { renderPrices } from "../components/PriceGrid.js";
import { renderAdd } from "../components/AddPanel.js";
import { renderConv } from "../components/Converter.js";

export function applyLive(data, label, chMap, srcLabel){
  var updated=0;
  ASSETS.forEach(function(a){
    if(chMap && typeof chMap[a.id]==="number") a.ch=chMap[a.id];
    var k=LIVE_MAP[a.id]; if(!k) return;
    var v=data && data[k];
    if(typeof v==="number" && v>0){a.price=v; updated++;}
  });
  if(!updated) return false;
  renderConv();
  var asof=$("asof");
  if(asof) asof.textContent="Prices in Toman · "+faToLat(label);
  var src=$("priceSrc");
  if(src) src.textContent="منبع قیمت‌ها: "+(srcLabel||"ایران مارکت (TGJU) + نبض بازار")+" — به‌روز شده: "+label;
  renderPrices(); renderAdd();
  return true;
}
export function refreshPrices(){
  var nabzP=fetch("https://raw.githubusercontent.com/itsyebekhe/nabz/main/market.json",{cache:"no-store"})
    .then(function(r){if(!r.ok) throw new Error("nabz "+r.status); return r.json();})
    .catch(function(){return null;});
  var imP=fetch("https://raw.githubusercontent.com/iran-market/iran-market.github.io/main/data/popular.json",{cache:"no-store"})
    .then(function(r){if(!r.ok) throw new Error("iran-market "+r.status); return r.json();})
    .catch(function(){return null;});
  var cryptoP=fetch("https://raw.githubusercontent.com/iran-market/iran-market.github.io/main/data/binance.json",{cache:"no-store"})
    .then(function(r){if(!r.ok) throw new Error("binance "+r.status); return r.json();})
    .catch(function(){return null;});
  return Promise.all([nabzP,imP,cryptoP]).then(function(res){
    var nabz=res[0], im=res[1], crypto=res[2], merged={}, chMap={}, label="", ok=false, srcLabel="نبض بازار";
    /* هر منبعی تازه‌تر باشد، همان برنده است — نه همیشه ایران‌مارکت.
       مشکل دیروز همین بود: ایران‌مارکت (TGJU) از دیشب ۱۹:۵۹ به‌روز نشده بود،
       ولی نبض بازار امروز ۰۹:۵۶ تازه بود، و با این حال قیمت‌های قدیمی TGJU جایگزین می‌شدند. */
    var nabzTime=null, imTime=null;
    if(nabz && nabz.updated_at){ nabzTime=Date.parse(String(nabz.updated_at).replace(" ","T")+"+03:30"); }
    if(im && im.data && im.data[0] && im.data[0].timestamp){ imTime=Date.parse(im.data[0].timestamp); }
    var imWins = !!(imTime && (!nabzTime || imTime > nabzTime));
    if(nabz){
      Object.keys(nabz).forEach(function(k){if(typeof nabz[k]==="number") merged[k]=nabz[k];});
      label=(nabz.date_shamsi_full||nabz.date_shamsi||"")+(nabz.time?" · ساعت "+nabz.time+" تهران":"");
    }
    if(im && im.data){
      var first=im.data[0];
      im.data.forEach(function(x){
        var id=null;
        Object.keys(LIVE_MAP2).forEach(function(k){if(LIVE_MAP2[k]===x.symbol) id=k;});
        if(id && LIVE_MAP[id] && typeof x.price==="number" && x.price>0 && imWins){
          merged[LIVE_MAP[id]]=x.price;
          if(typeof x.change_pct==="number") chMap[id]=x.change_pct;
        }
      });
      if(imWins && first && first.timestamp_jalali){
        var parts=first.timestamp_jalali.split(" ");
        var hm=parts[1]?parts[1].slice(0,5):"";
        label=(nabz&&nabz.date_shamsi_full?nabz.date_shamsi_full:"۲۳ آذر ۱۴۰۵")+(hm?" · ساعت "+hm+" تهران":"");
        srcLabel="ایران مارکت (TGJU) + نبض بازار";
      }
    }
    /* تتر از popular.json می‌آید (نبض بازار تتر ندارد) و همیشه تازه می‌شود */
    if(im && im.data){
      im.data.forEach(function(x){
        if(x.symbol==="USDT_IRR" && typeof x.price==="number" && x.price>0){
          var u=assetById("usdt"); if(u){u.price=x.price; if(typeof x.change_pct==="number")u.ch=x.change_pct;}
        }
      });
    }
    /* بیت‌کوین و اتریوم از binance.json (به دلار) — با نرخ دلار زنده به تومان */
    var usdRate=(merged.usd && merged.usd>0)?merged.usd:(assetById("usd")||{price:0}).price;
    if(crypto && usdRate>0){
      var cd=crypto.data||crypto;
      if(cd && cd.forEach) cd.forEach(function(x){
        var id=x.symbol==="BINANCE_BTC_USD"?"btc":(x.symbol==="BINANCE_ETH_USD"?"eth":null);
        if(id && typeof x.price==="number" && x.price>0){
          var a=assetById(id); if(a){a.price=Math.round(x.price*usdRate); if(typeof x.change_pct==="number")a.ch=x.change_pct;}
        }
      });
    }
    if(Object.keys(merged).length) ok=applyLive(merged,label,chMap,srcLabel);
    if(!ok){ renderPrices(); renderAdd(); renderConv();
      var asof=$("asof");
      if(asof) asof.textContent="Prices in Toman · 23 Azar 1405 (14 Dec 2026) — Offline";
      var src=$("priceSrc");
      if(src) src.textContent="منبع قیمت‌ها: قیمت‌های ۲۳ آذر ۱۴۰۵ (آفلاین، نسخه ذخیره‌شده).";
    }
  });
}
/* دکمهٔ به‌روزرسانی دستی — با زدن آن قیمت‌ها همان لحظه تازه می‌شوند */
if($("refreshBtn")) $("refreshBtn").addEventListener("click",function(){
  var b=$("refreshBtn");
  b.textContent="…"; b.disabled=true;
  refreshPrices();
  setTimeout(function(){ b.textContent="↻ Refresh"; b.disabled=false; },3000);
});

