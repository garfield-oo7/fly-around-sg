"""Second half of livingwall.py: data/raw/wall.exr -> public/tex/wall-c.webp (sRGB colour with the shade between plants) and wall-n.webp (x, y relief, and depth)."""
import OpenEXR,numpy as np,os
from PIL import Image
P={k:v.pixels for p in OpenEXR.File('data/raw/wall.exr').parts for k,v in p.channels.items()};g=lambda k:np.nan_to_num(np.asarray(P[k],'f4'))
c=np.clip(g('ViewLayer.Diffuse Color')[...,:3],0,1);n=np.stack([g('ViewLayer.Normal.'+a) for a in 'XYZ'],-1);z=g('ViewLayer.Depth.Z');L=g('ViewLayer.Combined')[...,:3]
d=np.clip((z-np.percentile(z,1))/(np.percentile(z,99)-np.percentile(z,1)),0,1);sh=np.clip(L.mean(-1)/np.maximum(c.mean(-1),.02),0,1)
col=c*(.25+.75*sh[...,None]**.8);s=np.where(col<=.0031308,col*12.92,1.055*np.maximum(col,1e-6)**(1/2.4)-.055)
Image.fromarray((np.clip(s,0,1)*255+.5).astype('u1')).save('public/tex/wall-c.webp',quality=82,method=5)
n=n/np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1e-4);f=np.where(n[...,1:2]>0,-1,1);n=n*f   # face out of the wall (-y)
o=np.stack([n[...,0]*.5+.5,n[...,2]*.5+.5,1-d],-1);Image.fromarray((np.clip(o,0,1)*255+.5).astype('u1')).save('public/tex/wall-n.webp',quality=80,method=5)
print([os.path.getsize('public/tex/wall-'+k+'.webp')//1000 for k in 'cn'],'kB','mean colour',col.mean((0,1)))
