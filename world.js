import * as T from 'three'

// Each stretch shares one draw per primitive, including all colour variations.
export function buildTown(world, path, ground) {
  const box = new T.BoxGeometry()
  const sphere = new T.IcosahedronGeometry(0.5, 0)
  const pine = new T.ConeGeometry(0.5, 1, 7)
  const pot = new T.CylinderGeometry(0.5, 0.34, 1, 10)
  const material = new T.MeshStandardMaterial({ roughness: 0.87, flatShading: true })
  const batches = new Map()
  const dummy = new T.Object3D()
  const tint = new T.Color()
  const brown = 0x64351f, cream = 0xffebc6, blue = 0x116569
  const flags = [0xd73522, 0xeeb51e, 0x16799a, 0xffefc8, 0x238958]
  function add(shape,x,y,z,w,h,l,color,rx=0,ry=0,rz=0) {
    const key = shape.id + '/' + Math.floor(-z/42)
    if (!batches.has(key)) batches.set(key, {shape, parts:[]})
    dummy.position.set(x,y,z)
    dummy.rotation.set(rx,ry,rz)
    dummy.scale.set(w,h,l)
    dummy.updateMatrix()
    batches.get(key).parts.push([dummy.matrix.clone(),color])
  }
  function plant(x,y,z,hue) {
    add(pot,x,y+.18,z,.38,.36,.38,0xbb5333)
    add(pot,x,y+.32,z,.43,.08,.43,0xcf7842)
    for(let i=0;i<5;i++){
      const a=i*2.51
      const dx=Math.cos(a)*.14,dz=Math.sin(a)*.14
      add(sphere,x+dx,y+.45,z+dz,.28,.36,.3,i%2?0x56812e:0x759333)
      add(sphere,x+dx,y+.61+dx*.4,z+dz,.15,.15,.15,hue)
    }
  }
  function home(d,s,i){
    const z=-d,y=ground(d),x=path(d)+4.53*s
    const plaster=[0xffe3b0,0xecaa48,0xc2dec4,0xeea182,0xfaecd2][i%5]
    const trim=i%3?blue:0x9d4328
    const roof=i%2?0xa43e2e:0x50545c
    const h=5.7+(i%3)*.33
    const part=(offset,up,along,w,height,length,color,angle=0)=>
      add(box,x-s*offset,y+up,z+along,w,height,length,color,0,0,s*angle)
    part(-2,h/2-.8,0,4,h+1.6,6.9,plaster)
    part(-1.96,-.12,0,4.12,1.15,6.97,0xa44a33)
    part(.65,-.41,0,1.65,1,6.99,0x937f69)
    part(.63,.07,0,1.68,.12,7,0xdabb91)
    part(-1.96,h,0,5.08,.17,7.46,roof)
    part(.52,h-.15,0,.14,.19,7.43,brown)
    for(let k=-3;k<=3;k++) part(.18,h-.24,k,.61,.16,.14,brown)
    for(let k=-2;k<=2;k+=2){
      part(.045,4,k,.14,1.76,1.31,trim)
      part(.14,4,k,.08,1.54,1.08,0x182e35)
      part(.2,4,k,.07,1.58,.07,0xd79556)
      part(.2,4.23,k,.07,.07,1.09,0xd79556)
      part(.17,3.12,k,.42,.11,1.48,brown)
    }
    part(.49,2.94,0,1.14,.19,6.73,brown)
    part(.98,3.85,0,.13,.11,6.72,0x87432c)
    for(let j=-10;j<=10;j++)part(.98,3.4,j*.315,.068,.88,.065,brown)
    for (const side of [-1,1]) {
      part(.98,4.26,side*3.22,.135,2.52,.135,brown)
      part(.07,5.28,side*3,.2,.22,.28,brown)
      part(-2,3.97,side*3.49,1.4,1.7,.1,trim)
      part(-2,3.97,side*3.56,1.17,1.45,.08,0x192f37)
      part(-2,3.97,side*3.62,.08,1.45,.06,cream)
      plant(x-s*1.18,y+.14,z+side*2.96,side===1?0xe92c6c:0xffad16)
    }
    if(i%3===1) {
      part(.09,1.38,0,.21,2.54,1.9,brown)
      part(.21,1.36,0,.09,2.38,1.64,trim)
      part(.28,1.36,0,.07,2.38,.06,brown)
      for(const side of [-1,1]) {
        part(.08,1.63,side*2,.2,1.29,1.16,trim)
        part(.2,1.63,side*2,.08,1.06,.92,0x25373b)
        part(.23,1.63,side*2,.08,1.08,.07,cream)
        part(.2,.94,side*2,.51,.12,1.48,brown)
      }
      return
    }
    part(.04,1.41,0,.12,2.45,5.57,0x341f1c)
    const stripe=i%2?0xd4452e:0xef9a17
    for(let j=-7;j<=7;j++) {
      const color=j%2?cream:stripe
      part(.81,2.62,j*.422,1.76,.08,.424,color,.26)
      part(1.64,2.27,j*.422,.08,.28,.424,color)
    }
    for (const side of [-1,1]){
      part(.65,.59,side*1.63,1,.88,2.16,brown)
      for(let k=-2;k<=2;k++)part(1.16,.61,side*1.63+k*.415,.045,.84,.389,0xab6232)
      part(.65,1.04,side*1.63,1.12,.09,2.21,0xe1a460)
      for(let j=0;j<16;j++){
        const col=j%8
        add(sphere,x-s*(.97-.22*Math.floor(j/8)),y+1.18,z+side*1.63+(col-3.5)*.25,.28,.27,.27,side===1?0xffa317:0xe44a27)
      }
    }
  }
  for(let d=-7;d<=499;d++){
    const x=path(d),y=ground(d),z=-d
    const yaw=-Math.atan(path(d+.5)-path(d-.5))
    const pitch=Math.atan(ground(d+.5)-ground(d-.5))
    for(const s of [-1,1]){
      add(box,x+3.06*s,y-.32,z,.39,1.12,1.054,Math.abs(d%4)<2?0xad422f:0xf8e3b9,pitch,yaw)
      if(d%7)continue
      const i=Math.floor(d/7)+3+(s===1?4:0)
      if((s===1 && i%11<7)||(s===-1 && i%13>10)){
        add(sphere,x+12*s,y-9,z,21,16,23,0x60945b)
        for(let n=0;n<4;n++){
          const h=2+Math.abs(Math.sin(i*9+n))*5
          const tx=x+s*(5+1.8*n),tz=z+Math.sin(i+n)*3
          add(box,tx,y-1,tz,.22,5,.22,brown)
          for(let k=0;k<3;k++)add(pine,tx,y+h*(.14+k*.21),tz,3.3-k*.73,h*.58,3.3-k*.73,[0x1c5548,0x307257,0x487b46][k])
        }
      } else home(d,s,i)
    }
    if((d-9)%23===0){
      for(const s of [-1,1]){
        add(box,x+3.52*s,y+2,z,.11,6,.11,brown)
        add(box,x+3.52*s,y+4.87,z,1.03,.1,.12,brown)
      }
      for(let i=-8;i<=8;i++){
        const dx=i*.41
        const level=y+3.55+.096*dx*dx
        const angle=Math.atan(dx*.192)
        add(box,x+dx,level,z,.5,.022,.026,0x422d24,0,0,angle)
        add(box,x+dx,level-.234,z,.337,.45,.03,flags[(i+50+d)%5],Math.sin(i)*.25,0,angle)
      }
    }
  }
  for(const {shape,parts} of batches.values()){
    const mesh=new T.InstancedMesh(shape,material,parts.length)
    parts.forEach(([matrix,color],i)=>{
      mesh.setMatrixAt(i,matrix)
      mesh.setColorAt(i,tint.setHex(color))
    })
    mesh.castShadow=true
    mesh.receiveShadow=true
    mesh.computeBoundingSphere()
    world.add(mesh)
  }
}
