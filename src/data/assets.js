/* prices snapshot — 23 Azar 1405 / 14 Dec 2026 (nabz, fresh 09:56 Tehran) */
export const INGOT='<svg viewBox="0 0 48 32" width="30" height="22"><defs><linearGradient id="gld" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset=".55" stop-color="#f2c230"/><stop offset="1" stop-color="#c9930a"/></linearGradient></defs><polygon points="10,28 16,6 32,6 38,28" fill="url(#gld)" stroke="#a67c00" stroke-width="1"/><polygon points="16,6 32,6 35,12 13,12" fill="#ffedb0" opacity=".85"/></svg>';
export const ASSETS=[
 {id:"usd",name:"US Dollar",code:"USD",sym:"$",color:"#1a7f4b",ic:"🇺🇸",cat:"fx",price:292655,ch:0,unit:"Toman",core:1},
 {id:"eur",name:"Euro",code:"EUR",sym:"€",color:"#2456a6",ic:"🇪🇺",cat:"fx",price:315500,ch:0,unit:"Toman",core:1},
 {id:"gbp",name:"British Pound",code:"GBP",sym:"£",color:"#5b3a8e",ic:"🇬🇧",cat:"fx",price:374100,ch:0,unit:"Toman",core:1},
 {id:"aed",name:"UAE Dirham",code:"AED",sym:"د.إ",color:"#0e7c66",ic:"🇦🇪",cat:"fx",price:79690,ch:0,unit:"Toman",core:1},
 {id:"gold18",name:"Gold 18K (gram)",code:"GOLD",sym:"Au",color:"#c9930a",ic:INGOT,cat:"gold",price:25232010,ch:0,unit:"Toman",core:1},
 {id:"emami",name:"Emami Coin",code:"COIN",sym:"◉",color:"#b8860b",ic:"🪙",cat:"gold",price:252000000,ch:0,unit:"Toman",core:1},
 {id:"ounce",name:"Gold Ounce",code:"XAU",sym:"oz",color:"#8a6d1f",ic:INGOT,cat:"gold",price:3794.85,ch:0,unit:"USD",core:1},
 {id:"try",name:"Turkish Lira",code:"TRY",sym:"₺",color:"#c0392b",ic:"🇹🇷",cat:"fx",price:5800,ch:0,unit:"Toman"},
 {id:"cny",name:"Chinese Yuan",code:"CNY",sym:"¥",color:"#b03a2e",ic:"🇨🇳",cat:"fx",price:43900,ch:0,unit:"Toman"},
 {id:"cad",name:"Canadian Dollar",code:"CAD",sym:"C$",color:"#a93226",ic:"🇨🇦",cat:"fx",price:203400,ch:0,unit:"Toman"},
 {id:"aud",name:"Australian Dollar",code:"AUD",sym:"A$",color:"#1f618d",ic:"🇦🇺",cat:"fx",price:190600,ch:0,unit:"Toman"},
 {id:"chf",name:"Swiss Franc",code:"CHF",sym:"Fr",color:"#922b21",ic:"🇨🇭",cat:"fx",price:338900,ch:0,unit:"Toman"},
 {id:"rub",name:"Russian Ruble",code:"RUB",sym:"₽",color:"#2e5a88",ic:"🇷🇺",cat:"fx",price:3525,ch:0,unit:"Toman"},
 {id:"half",name:"Half Coin",code:"COIN",sym:"◉",color:"#b8860b",ic:"🪙",cat:"gold",price:135000000,ch:0,unit:"Toman"},
 {id:"quarter",name:"Quarter Coin",code:"COIN",sym:"◉",color:"#b8860b",ic:"🪙",cat:"gold",price:70900000,ch:0,unit:"Toman"},
 {id:"mesghal",name:"Gold Mesghal",code:"GOLD",sym:"Au",color:"#c9930a",ic:INGOT,cat:"gold",price:108750000,ch:0,unit:"Toman"},
 {id:"btc",name:"Bitcoin",code:"BTC",sym:"₿",color:"#f7931a",ic:"₿",cat:"crypto",price:13010226000,ch:0,unit:"Toman",core:1},
 {id:"eth",name:"Ethereum",code:"ETH",sym:"Ξ",color:"#627eea",ic:"Ξ",cat:"crypto",price:405007000,ch:0,unit:"Toman",core:1},
 {id:"usdt",name:"Tether",code:"USDT",sym:"₮",color:"#26a17b",ic:"₮",cat:"crypto",price:296000,ch:0,unit:"Toman",core:1}
];
export const PAGE_BG=["#cdeeda","#fdeec0","#ffe9a8","#ffe3b3","#ffd9a0","#ffe0c2","#ffd9b8","#f2d7c9","#e3d3ea","#d3e4f2","#c9d9ea","#d8efdc"];
export const GROUPS=[{cat:"fx",title:"ارزها"},{cat:"gold",title:"طلا و سکه"},{cat:"crypto",title:"ارز دیجیتال"}];
export const CONV_EXTRA=[{id:"toman",name:"تومان",code:"IRT",price:1,unit:"Toman"},{id:"rial",name:"ریال",code:"IRR",price:0.1,unit:"Rial"}];
export const LIVE_MAP={usd:"usd",eur:"eur",gbp:"gbp",aed:"aed",gold18:"gold_18k",emami:"coin_emami",ounce:"gold_ounce",try:"try",cny:"cny",cad:"cad",aud:"aud",chf:"chf",rub:"rub",half:"coin_half",quarter:"coin_quarter",mesghal:"gold_mesghal"};
export const LIVE_MAP2={usd:"USD_IRR_FREE",eur:"EUR_IRR_FREE",gbp:"GBP_IRR_FREE",gold18:"GOLD_18K_IRR",emami:"COIN_EMAMI_IRR",usdt:"USDT_IRR"};
export const HIST_MAP={usd:"USD_IRR_FREE",eur:"EUR_IRR_FREE",gbp:"GBP_IRR_FREE",aed:"AED_IRR_FREE",try:"TRY_IRR_FREE",cny:"CNY_IRR_FREE",cad:"CAD_IRR_FREE",aud:"AUD_IRR_FREE",chf:"CHF_IRR_FREE",rub:"RUB_IRR_FREE",gold18:"GOLD_18K_IRR",emami:"COIN_EMAMI_IRR",half:"COIN_HALF_IRR",quarter:"COIN_QUARTER_IRR",mesghal:"GOLD_MESGHAL_IRR",ounce:"XAU_USD",btc:"BTC_USD",eth:"ETH_USD",usdt:"USDT_IRR"};
export const HIST_BASE="https://raw.githubusercontent.com/iran-market/iran-market.github.io/main/data/history/";
export function assetById(id){for(var i=0;i<ASSETS.length;i++)if(ASSETS[i].id===id)return ASSETS[i];return null;}
