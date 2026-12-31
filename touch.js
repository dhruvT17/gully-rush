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

export async function landscapeMode(){
  if(!mobile || !document.documentElement.requestFullscreen)return
  try{
    if(!document.fullscreenElement)await document.documentElement.requestFullscreen()
    await screen.orientation?.lock?.('landscape')
  }catch{
    // The rotate prompt handles browsers that require manual rotation.
  }
}
