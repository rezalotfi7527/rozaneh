import { assetById, HIST_BASE } from "../data/assets.js";

/* In-memory history cache, shared with the chart modal. */
export const chartCache = {};

export function fetchHist(file,id){
  if(chartCache[file])return Promise.resolve(chartCache[file]);
  return fetch(HIST_BASE+file+".json",{cache:"force-cache"}).then(function(r){if(!r.ok)throw new Error("hist "+r.status);return r.json();}).then(function(j){
    var pts=(j.data||[]).map(function(p){return{t:Date.parse(p.t),v:p.close,h:p.high,l:p.low};}).filter(function(p){return p.t&&typeof p.v==="number"&&p.v>0;});
    if(id==="btc"||id==="eth"){var u=assetById("usd");var rate=u&&u.price>0?u.price:0;if(rate>0)pts.forEach(function(p){p.v=Math.round(p.v*rate);if(typeof p.h==="number")p.h=Math.round(p.h*rate);if(typeof p.l==="number")p.l=Math.round(p.l*rate);});}
    chartCache[file]=pts; return pts;
  });
}
