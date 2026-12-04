const cacheName="jannatun-nayem-shell-mobile-ui-v1";
const scope=new URL(self.registration.scope);
const shell=new URL("index.html",scope).href;
const modules=["firebase-app","firebase-auth","firebase-firestore"].map(name=>new URL("vendor/"+name+".js",scope).href);
const interfaceAssets=["mobile-ui.css","cemetery-logo-small.webp","cemetery-logo.webp"]
 .map(name=>new URL("assets/"+name,scope).href);
const assets=[shell,...modules,...interfaceAssets];
const logoFallback=new URL("assets/cemetery-logo.png",scope).href;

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
 if(request.mode==="navigate"&&(url.pathname===scope.pathname||url.pathname===new URL(shell).pathname)){
  event.respondWith((async()=>{
   const cache=await caches.open(cacheName);
   try{
    const response=await fetch(request);
    if(response.ok&&response.headers.get("content-type")?.includes("text/html")){
     await cache.put(shell,response.clone()).catch(()=>{});
    }
    return response;
   }catch(error){
    return await cache.match(shell)||Response.error();
   }
  })());
 }else if(modules.includes(url.href)||interfaceAssets.includes(url.href)||url.href===logoFallback){
  event.respondWith((async()=>{
   const cache=await caches.open(cacheName);
   const saved=await cache.match(url.href);
   if(saved)return saved;
   const response=await fetch(request);
   if(response.ok&&url.href===logoFallback)await cache.put(url.href,response.clone()).catch(()=>{});
   return response;
  })());
 }
});
