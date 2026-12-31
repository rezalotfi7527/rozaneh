/* Rozaneh service worker — makes the app open offline after one online visit */
var CACHE='rozaneh-v15';
var ASSETS=['./','index.html','styles.css','manifest.json','icon.svg',
  'src/main.js','src/state.js','src/assets.js',
  'src/lib/dom.js','src/lib/jalaali.js','src/lib/hijri.js','src/lib/format.js',
  'src/lib/history.js','src/lib/prices.js','src/lib/weather.js','src/lib/halman.js',
  'src/data/calendar.js','src/data/quotes.js','src/data/assets.js','src/data/occasions.js',
  'src/components/Hero.js','src/components/Calendar.js','src/components/DayDetail.js',
  'src/components/QuoteCard.js','src/components/GoToDate.js','src/components/Themes.js',
  'src/components/PriceGrid.js','src/components/AddPanel.js','src/components/Tabs.js',
  'src/components/Converter.js','src/components/ChartModal.js','src/components/HalMan.js'];
self.addEventListener('install',function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(ASSETS);}).then(function(){return self.skipWaiting();}));
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){return k!==CACHE;}).map(function(k){return caches.delete(k);}));
  }).then(function(){return self.clients.claim();}));
});
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET')return;
  var url=new URL(e.request.url);
  /* Price sources: try the network first, fall back to the last cached copy offline */
  if(url.hostname.indexOf('raw.githubusercontent.com')>=0){
    e.respondWith(fetch(e.request).then(function(r){
      var c=r.clone();
      caches.open(CACHE).then(function(cache){cache.put(e.request,c);});
      return r;
    }).catch(function(){return caches.match(e.request);}));
    return;
  }
  /* App shell HTML: try the network first so updates reach the installed
     app, fall back to the cached copy offline */
  if(url.pathname==='/'||url.pathname.endsWith('/index.html')||url.pathname.endsWith('/rozaneh/')||url.pathname.endsWith('/rozaneh/index.html')){
    e.respondWith(fetch(e.request).then(function(res){
      var c=res.clone();
      caches.open(CACHE).then(function(cache){cache.put(e.request,c);});
      return res;
    }).catch(function(){return caches.match(e.request);}));
    return;
  }
  /* Other app shell files: serve from cache first, fetch and cache when online */
  e.respondWith(caches.match(e.request).then(function(r){
    return r||fetch(e.request).then(function(res){
      var c=res.clone();
      caches.open(CACHE).then(function(cache){cache.put(e.request,c);});
      return res;
    });
  }));
});
