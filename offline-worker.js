const cacheName="jannatun-nayem-shell-19-30-v1";
const scope=new URL(self.registration.scope);
const shell=new URL("index.html",scope).href;
const modules=["firebase-app","firebase-auth","firebase-firestore"].map(name=>new URL("vendor/"+name+".js",scope).href);
const assets=[shell,...modules];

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
 }else if(modules.includes(url.href)){
  event.respondWith((async()=>{
   const cache=await caches.open(cacheName);
   return await cache.match(url.href)||fetch(request);
  })());
 }
});
