export const mobile=matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints>0
const pad=document.querySelector('#controls')
const rotate=document.querySelector('#rotate')
const pressed=new Map()

function release(id){
  const button=pressed.get(id)
  if(!button)return
  pressed.delete(id)
  if([...pressed.values()].includes(button))return
  button.classList.remove('held')
  window.dispatchEvent(new KeyboardEvent('keyup',{code:button.dataset.key}))
}

export function showControls(playing){
  for(const id of pressed.keys())release(id)
  pad.hidden=!playing || !mobile
}

export function setupTouch(pause,isRiding){
  if(!mobile)return
  document.body.classList.add('touch')
  // The resource prompt can appear before Ride. Use its trusted activation.
  document.addEventListener('click',event=>{
    if(event.isTrusted && !document.fullscreenElement)landscapeMode()
  },{once:true,capture:true})
  const orientation=()=>{
    rotate.hidden=innerWidth>=innerHeight
    if(!rotate.hidden && isRiding())pause()
  }
  window.addEventListener('resize',orientation)
  orientation()
  window.addEventListener('blur',()=>showControls(false))
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && isRiding())pause()
  })
  pad.addEventListener('pointerdown',event=>{
    const button=event.target.closest('[data-key]')
    if(!button)return
    event.preventDefault()
    button.setPointerCapture(event.pointerId)
    pressed.set(event.pointerId,button)
    button.classList.add('held')
    window.dispatchEvent(new KeyboardEvent('keydown',{code:button.dataset.key,cancelable:true}))
  })
  for(const name of ['pointerup','pointercancel','lostpointercapture']){
    pad.addEventListener(name,event=>release(event.pointerId))
  }
  pad.addEventListener('contextmenu',event=>event.preventDefault())
}

let entering=false
export async function landscapeMode(){
  if(!mobile || entering)return
  const root=document.documentElement
  const request=root.requestFullscreen || root.webkitRequestFullscreen
  if(!request)return
  entering=true
  try{
    if(!document.fullscreenElement && !document.webkitFullscreenElement)
      await request.call(root,{navigationUI:'hide'})
    await screen.orientation?.lock?.('landscape')
  }catch{
    // Keep the rotate prompt and allow a retry on Ride.
  }finally{entering=false}
}
