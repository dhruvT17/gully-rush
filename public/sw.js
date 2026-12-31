const assetCache='gully-rush-assets-v1'
const shellCache='gully-rush-shell-v1'
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('message',event=>{
  if(event.data.action!=='save')return
  event.waitUntil((async()=>{
    const port=event.ports[0]
    try{
      const shell=await caches.open(shellCache)
      const root=self.registration.scope
      const index=await fetch(root,{cache:'reload'})
      const html=await index.clone().text()
      const entry=html.match(/<script[^>]+src="([^"]+)"/)?.[1]
      if(!entry || !index.ok)throw Error('Missing game entry')
      await shell.add(new URL(entry,root).href)
      await shell.put(root,index)
      const assets=await caches.open(assetCache)
      const keep=new Set(event.data.files.map(url=>new URL(url,root).href))
      for(const req of await assets.keys())if(!keep.has(req.url))await assets.delete(req)
      port.postMessage(true)
    }catch(error){port.postMessage(false)}
  })())
})
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||new URL(req.url).origin!==location.origin)return
  event.respondWith((async()=>{
    const shell=await caches.open(shellCache)
    if(req.mode==='navigate'){
      try{return await fetch(req)}catch{return await shell.match(self.registration.scope)??Response.error()}
    }
    const saved=await shell.match(req)??await (await caches.open(assetCache)).match(req)
    return saved??fetch(req)
  })())
})
