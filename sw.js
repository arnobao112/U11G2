/* Cache propre à ce dépôt, y compris si plusieurs PWA partagent un domaine. */
const PREFIX='wmm-scope-'+encodeURIComponent(self.registration.scope)+'-';
const CACHE=PREFIX+'v3.3.4-20261211-1';
const ASSETS=['./','./index.html','./style.css','./engine.js','./app.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./Wellington.html','./team-logo.webp'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data?.type==='SKIP')e.waitUntil(self.skipWaiting());});
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 e.respondWith(caches.open(CACHE).then(async c=>{
  const hit=await c.match(e.request,{ignoreSearch:e.request.mode==='navigate'});if(hit)return hit;
  try{return await fetch(e.request);}catch(err){if(e.request.mode==='navigate'){const fallback=await c.match(new URL('./index.html',self.registration.scope));if(fallback)return fallback;}throw err;}
 }));
});
