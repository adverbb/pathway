/* The cache contains only the public application shell, never API responses or student data. */
const CACHE="pathway-shell-v11";
const SHELL=["index.html","app.html","demo.html","privacy.html","planner-base.css?v=4","styles.css?v=10","planner.js?v=10","search.js?v=8","academic.js?v=8","account.js?v=5","formats.js","assist.js","catalog-data.js","academic-directory.js","reference-data.js","intelligence.js?v=10","transcript.js?v=9","intelligence-ui.js?v=11","pwa.js","manifest.webmanifest","favicon.svg","icons/icon-192.png","icons/icon-512.png","docs/dashboard.png"];
const scope=new URL(self.registration.scope);
const shellURL=file=>new URL(file,scope).href;
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(shellURL)))));
self.addEventListener("activate",event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith("pathway-shell-")&&key!==CACHE)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener("message",event=>{if(event.data==="SKIP_WAITING")self.skipWaiting()});
self.addEventListener("fetch",event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname)||url.pathname.includes("/api/"))return;
  const relative=url.pathname.slice(scope.pathname.length);
  const isNavigation=request.mode==="navigate";
  const publicPage=relative===""||["index.html","app.html","demo.html","privacy.html"].includes(relative);
  const known=SHELL.includes(relative+url.search);
  if(!publicPage&&!known)return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    if(isNavigation&&publicPage){
      try{const response=await fetch(request);if(response.ok)return response}catch{}
      return (await cache.match(shellURL(relative||"index.html")))||new Response("Pathway is offline. Reconnect to load this page.",{status:503,headers:{"Content-Type":"text/plain"}});
    }
    const cached=await cache.match(request);
    if(cached)return cached;
    return fetch(request);
  })());
});
