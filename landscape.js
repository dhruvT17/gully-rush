import * as T from 'three'
export function landscape(world,renderer,sun,path,ground){
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
 renderer.setSize(innerWidth,innerHeight)
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 sun.castShadow=true
 sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,far:100})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=.025
 world.add(sun.target)
 world.background=new T.Color(0x95cff5)
 world.fog=new T.FogExp2(0xffefdb,.021)
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1024
 const c=canvas.getContext('2d')
 c.fillStyle='#806e64';c.fillRect(0,0,1024,1024)
 for(let j=0;j<16;j++)for(let i=-1;i<8;i++){
  const x=i*128+(j%2)*64,y=j*64
  c.fillStyle='hsl(29 22% '+(55+Math.random()*14)+'%)'
  c.beginPath();c.roundRect(x+1,y+1,126,62,6);c.fill()
  c.fillStyle='#ffffff48';c.fillRect(x+6,y+2,116,2)
 }
 for(let i=0;i<95000;i++){
  c.fillStyle=i%2?'#ffffff22':'#29191324';c.fillRect(Math.random()*1024,Math.random()*1024,2,2)
 }
 const map=new T.CanvasTexture(canvas)
 map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 const pos=[],uv=[],idx=[]
 for(let i=0;i<=510;i++){
  const d=i-10
  for(const s of [-1,1]){
   pos.push(path(d)+s*3.24,ground(d),-d);uv.push((s+1)/2,i/6)
  }
  const k=i*2
  if(i)idx.push(k-2,k-1,k,k,k-1,k+1)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(idx);geo.computeVertexNormals()
 const road=new T.Mesh(geo,new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.025}))
 road.receiveShadow=true;world.add(road)
 const hills=new T.Group();world.add(hills)
 for(let j=0;j<3;j++){
  const points=[]
  for(let i=-60;i<=60;i++){
   const h=6+j*7+Math.sin(i*.35+j*3)*4+Math.random()*3
   points.push(i*4,h,-55-j*13,i*4,-45,-55-j*13)
  }
  const g=new T.PlaneGeometry(1,1,1,120)
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  hills.add(new T.Mesh(g,new T.MeshBasicMaterial({color:[0x57887d,0x80a3b6,0xb6d3e1][j],side:T.DoubleSide,fog:false})))
 }
 return (x,y,z)=>{
  hills.position.set(x,y,z)
  sun.target.position.set(x,y,z-12)
  sun.position.set(x-16,y+27,z-20)
 }
}

