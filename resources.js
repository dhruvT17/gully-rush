import {surfaceFiles} from './surfaces.js'
import * as T from 'three'
import daylight from './materials/daylight.hdr?url'
import mountains from './valley.png'
import town from './Blender/Generated/Hillside.glb?url'
import bike from './Blender/Generated/Enduro.glb?url'
import gear from './Blender/Generated/Equipment.glb?url'
import plaster from './Blender/Generated/Limewash.png?url'
import leaves from './Blender/Generated/Spray.png?url'
import crate from './Blender/Generated/crate.glb?url'
import barrel from './Blender/Generated/barrel.glb?url'
import chevron from './Blender/Generated/chevron.glb?url'
import ramp from './Blender/Generated/ramp_sign.glb?url'
import lunch from './Blender/Generated/tiffin.glb?url'

const files=[...surfaceFiles,daylight,mountains,town,bike,gear,plaster,leaves,crate,barrel,chevron,ramp,lunch]
const cacheName='gully-rush-assets-v1'
const urls=new Map()
T.DefaultLoadingManager.setURLModifier(url=>urls.get(url)??url)

// The standalone HTML already contains all assets. The web build downloads
// the same files once and passes their object URLs to the Three.js loaders.
export async function prepare(panel){
  if(files.every(url=>url.startsWith('data:')))return
  const cache=await window.caches?.open(cacheName).catch(()=>null)
  const cached=cache && (await Promise.all(files.map(url=>cache.match(url)))).every(Boolean)
  const status=document.createElement('p')
  const meter=document.createElement('progress')
  meter.max=files.length
  meter.value=0
  function choices(message){
    panel.innerHTML='<h1>Gully <em>Rush</em></h1><p>'+message+'</p>'
    const play=document.createElement('button')
    play.textContent='Play online'
    panel.append(play)
    const save=document.createElement('button')
    save.className='secondary'
    save.textContent='Download for offline play'
    if(canDownload)panel.append(save)
    return new Promise(resolve=>{
      play.onclick=()=>resolve(false)
      save.onclick=()=>resolve(true)
    })
  }
  let offline=false
  try{offline=cached && localStorage.getItem('gullyRush.offline')==='ready'}catch{}
  const canDownload=cache && navigator.serviceWorker && import.meta.env?.PROD
  const installed=offline
  let first=true
  while(true){
    if(!offline || !first)offline=await choices(first?'Get the tiffin home before it goes cold.':'Download interrupted. Check your connection and retry.')
    first=false
    panel.replaceChildren(status,meter)
    status.textContent=offline?'Preparing offline game…':'Loading game…'
    meter.value=0
    let bytes=0
    try{
      if(offline && !installed){
        await navigator.serviceWorker.register('./sw.js')
        await navigator.serviceWorker.ready
      }
      // Bound simultaneous downloads and wait for every in-flight request
      // before showing Retry so an earlier attempt cannot overwrite its URLs.
      const loadFile=async url=>{
        const saved=await cache?.match(url)
        const response=saved??await fetch(url)
        if(!response.ok)throw Error('Resource unavailable')
        const blob=await response.blob()
        if(!blob.size)throw Error('Empty resource')
        if(offline && !saved)await cache.put(url,new Response(blob,{headers:{'Content-Type':blob.type}}))
        if(urls.has(url))URL.revokeObjectURL(urls.get(url))
        let decoded=blob
        if(url.endsWith('.gz') && new Uint8Array(await blob.slice(0,1).arrayBuffer())[0]===31){
          decoded=await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob()
        }
        urls.set(url,URL.createObjectURL(decoded))
        bytes+=blob.size
        meter.value++
        status.textContent=(offline?'Saving':'Loading')+' · '+(bytes/1e6).toFixed(1)+' MB · '+meter.value+' / '+files.length
      }
      for(let i=0;i<files.length;i+=5){
        const batch=await Promise.allSettled(files.slice(i,i+5).map(loadFile))
        const failure=batch.find(result=>result.status==='rejected')
        if(failure)throw failure.reason
      }
      if(offline && !installed){
        const worker=(await navigator.serviceWorker.ready).active
        const channel=new MessageChannel()
        const confirmed=new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(Error('Offline setup timed out')),20000)
          channel.port1.onmessage=e=>{
            clearTimeout(timer)
            if(e.data)resolve()
            else reject(Error('Offline shell unavailable'))
          }
        })
        worker.postMessage({action:'save',files},[channel.port2])
        await confirmed
        try{localStorage.setItem('gullyRush.offline','ready')}catch{}
      }
      return
    }catch(error){
      console.error(error)
      offline=false
    }
  }
}
