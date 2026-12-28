"""Whole photographed skies for daytime: public/tex/sky-<name>.webp from CC0 Poly Haven panoramas (*_puresky, 8k .hdr in data/raw/skies).
Upper half, true colours, linear light. Stored as (L/4)^(1/2.4) with clear sky set to about .5, so the game can light it like the rest of the scene.
The sun is painted out (the game draws its own) and its column goes to u = 0, so cloud shading agrees with the game's sun.
python scripts/assets/skies.py sunflowers kloofendal_38d_partly_cloudy"""
import sys,os,numpy as np
from PIL import Image
def hdr(p):
    b=open(p,'rb').read();i=b.index(b'\n\n')+2;j=b.index(b'\n',i);h,w=[int(x) for x in b[i:j].split()[1::2]];d=np.frombuffer(b,'u1',offset=j+1);o=np.zeros((h//2,w,4),'u1');k=0
    for y in range(h//2):
        k+=4
        for c in range(4):
            x=0
            while x<w:
                n=int(d[k])
                if n>128: o[y,x:x+n-128,c]=d[k+1];x+=n-128;k+=2
                else: o[y,x:x+n,c]=d[k+1:k+1+n];x+=n;k+=n+1
    e=o[...,3:].astype('f4');return o[...,:3].astype('f4')*np.exp2(e-136)
def box(a,h,w): return a.reshape(h,a.shape[0]//h,w,a.shape[1]//w,-1).mean((1,3))
for n in sys.argv[1:]:
    c='data/raw/skies/sky-'+n+'.npy'
    a=np.load(c) if os.path.exists(c) else hdr(f'data/raw/skies/{n}.hdr');np.save(c,a);H,W,_=a.shape;L=a@np.array([.2126,.7152,.0722],'f4')
    s=box(L[...,None],32,128)[...,0];sy,sx=np.unravel_index(np.argmax(s),s.shape);sx=int((sx+.5)*W/128);sy=int((sy+.5)*H/32);el=90-sy/H*90
    lon=np.arange(W)/W*2*np.pi;lat=np.pi/2-(np.arange(H)+.5)/H*np.pi/2;sl=np.pi/2-sy/H*np.pi/2
    ang=np.degrees(np.arccos(np.clip(np.sin(lat)[:,None]*np.sin(sl)+np.cos(lat)[:,None]*np.cos(sl)*np.cos(lon-sx/W*2*np.pi)[None],-1,1)))
    far=(ang>60)&(lat[:,None]>.25);low=sl<.35  # a low sun colours the whole sky: leave its white balance alone
    q=np.percentile(L[far][::50],[5,25,50,75,95]);k=.5/q[1];a=a*k
    m=np.array([a[far][:, i][::50].mean() for i in range(3)]);print(n,'sun elevation',round(el),'sky percentiles far from sun',np.round(q*k,2),'mean colour',np.round(m,2))
    # White balance: sunlit cloud is white. The scans keep their camera's cast.
    b=a[far&(np.abs(ang-95)<30)][::7];s_=(b.max(1)-b.min(1))/b.max(1);w=b[(b@np.array([.2126,.7152,.0722])>1.3)&(s_<np.percentile(s_,30))].mean(0);w=w/w.mean();a=a/(1+(w-1)*(0 if low else .85 if w[2]<1 else .35));print('cloud cast',np.round(w,3))
    hb=a[(lat[:,None]>.035)&(lat[:,None]<.085)&(ang>50)].mean(0);print('horizon away from the sun',np.round(hb,2))
    # Soft top, so the glare round the sun keeps its cloud detail and the sun itself goes.
    l=(a@np.array([.2126,.7152,.0722],'f4'))[...,None];t=np.where(l<2,l,2+1.9*(1-np.exp(-(l-2)/6)));a=a*t/np.maximum(l,1e-6)
    o=(np.clip(np.roll(a,-sx,1)/4,0,1)**(1/2.4)*255+.5).astype('u1');im=Image.fromarray(o).resize((6144,1536),Image.LANCZOS);f=f'public/tex/sky-{"dusk" if "dusk" in n else "cumulus" if "48d" in n else n.split("_")[0]}.webp';im.save(f,quality=80,method=5);im.resize((1536,384)).save(f'shots/sky-{n}.jpg');print(os.path.getsize(f)/1e6,'MB')
