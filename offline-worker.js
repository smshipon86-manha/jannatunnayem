const uiVersion=26;
const cacheName=`jannatun-nayem-shell-mobile-ui-v${uiVersion}-guest-members-1`;
const scope=new URL(self.registration.scope);
const shell=new URL("index.html",scope).href;
const modules=["vendor/firebase-app.js","vendor/firebase-auth.js","vendor/firebase-firestore.js","vendor/qrcode-generator.js",
 "firebase-config.js","card-balance.js","qr-scanner.js?v=24.2"].map(path=>new URL(path,scope).href);
const interfaceUrl=name=>new URL(`assets/${name}?v=${uiVersion}`,scope).href;
const interfaceAssets=["mobile-ui.css","cemetery-logo-small.webp","cemetery-logo.webp","cemetery-logo-clear.png","card-design.jpg","receipt-design.jpg","receipt-collection-design.jpg"].map(interfaceUrl);
const assets=[shell,...modules,...interfaceAssets];
const logoFallback=interfaceUrl("cemetery-logo.png");

self.addEventListener("install",event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll(assets.map(url=>new Request(url,{cache:"reload"})));
  await self.skipWaiting();
 })());
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{
  for(const name of await caches.keys()){
   if(name.startsWith("jannatun-nayem-shell-")&&name!==cacheName)await caches.delete(name);
  }
  await self.clients.claim();
 })());
});
self.addEventListener("fetch",event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=="GET"||url.origin!==scope.origin)return;
 const navigation=request.mode==="navigate"&&(url.pathname===scope.pathname||url.pathname===new URL(shell).pathname);
 if(navigation||interfaceAssets.includes(url.href)||url.href===logoFallback){
  event.respondWith((async()=>{
   const cache=await caches.open(cacheName);
   const key=navigation?shell:url.href;
   try{
    const response=await fetch(request,{cache:"no-cache"});
    if(response.ok&&(!navigation||response.headers.get("content-type")?.includes("text/html"))){
     await cache.put(key,response.clone()).catch(()=>{});
    }
    return response;
   }catch{
    return await cache.match(key)||Response.error();
   }
  })());
 }else if(modules.includes(url.href)){
  event.respondWith((async()=>{
   const cache=await caches.open(cacheName);
   return await cache.match(url.href)||fetch(request);
  })());
 }
});
