"""Bake a seamless 2K stone surface and height map for the downhill lanes."""
from pathlib import Path
import bpy
import numpy as np

out=Path(__file__).resolve().parent/'Generated'
size=2048
rng=np.random.default_rng(84)

def noise(res):
    field=rng.standard_normal((res,res),dtype='f')
    axis=np.arange(size,dtype='f')*res/size
    lo=axis.astype(int)
    hi=(lo+1)%res
    frac=axis-lo
    frac=frac*frac*(3-2*frac)
    rows=field[lo]*(1-frac[:,None])+field[hi]*frac[:,None]
    return rows[:,lo]*(1-frac)+rows[:,hi]*frac

def save(name,values):
    image=bpy.data.images.new(name,width=size,height=size,alpha=False)
    image.colorspace_settings.name='Non-Color'
    pixels=np.ones((size,size,4),dtype='f')
    pixels[:,:,:3]=values
    image.pixels.foreach_set(np.clip(pixels,0,1).ravel())
    image.filepath_raw=str(out/(name+'.jpg'))
    image.file_format='JPEG'
    image.save()

y,x=np.indices((size,size),dtype='f')
grain=noise(256)*.55+noise(1024)*.35+noise(2048)*.23
wear=noise(8)*.035+noise(32)*.025+noise(128)*.016
row=(y//128).astype(int)
column=((x+(row%2)*128)//256).astype(int)%8
colour=rng.uniform(-.074,.074,(16,8))[row,column]
u=(x+(row%2)*128)%256
v=y%128
edge=np.minimum(np.minimum(u,256-u),np.minimum(v,128-v))
edge+=grain*1.85+noise(64)*1.7
bevel=np.clip((edge-1)/7,0,1)
pits=np.maximum(0,grain-1.15)
height=.22+.55*bevel+.07*grain+.22*wear-.19*pits
surface=.64+colour+wear+grain*.039-.12*pits
surface=surface*(.52+.48*bevel)+.035*np.exp(-((edge-8)/3)**2)
save('Setts',np.stack((surface*1.04,surface,surface*.94),axis=-1))
save('SettsHeight',height[:,:,None])
