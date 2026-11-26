const cacheName='teum-app-v1';

async function store(cache,request,response) {
  if(response.ok)await cache.put(request,response.clone());
  return response;
}

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    const shell=await fetch('/');
    const html=await shell.clone().text();
    await store(cache,'/',shell);
    const entries=[...html.matchAll(/(?:src|href)="(\/assets\/[^" ]+)"/g)].map(match=>match[1]);
    await cache.addAll([...new Set(['/manifest.webmanifest','/icons/teum-192.png','/icons/teum-512.png',...entries])]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));

self.addEventListener('message',event=>{
  if(event.data?.type!=='warm-assets'||!Array.isArray(event.data.assets))return;
  const urls=[...new Set(event.data.assets)].filter(value=>{
    try {const url=new URL(value);return url.origin===self.location.origin&&url.pathname.startsWith('/assets/');}
    catch {return false;}
  });
  event.waitUntil(caches.open(cacheName).then(cache=>Promise.allSettled(urls.map(async url=>{
    if(!await cache.match(url))await cache.add(url);
  }))));
});

self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
  if(event.request.mode==='navigate') {
    event.respondWith((async()=>{
      const cache=await caches.open(cacheName);
      try {return await store(cache,'/',await fetch(event.request));}
      catch(error){const entry=await cache.match('/');if(entry)return entry;throw error;}
    })());
  } else if(url.pathname.startsWith('/assets/')||url.pathname.startsWith('/icons/')) {
    event.respondWith((async()=>{
      const cache=await caches.open(cacheName);
      return await cache.match(event.request)??store(cache,event.request,await fetch(event.request));
    })());
  }
});
