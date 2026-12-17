/* Rozaneh service worker — makes the app open offline after one online visit */
var CACHE='rozaneh-v2';
var ASSETS=['./','index.html','manifest.json','icon.svg'];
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
