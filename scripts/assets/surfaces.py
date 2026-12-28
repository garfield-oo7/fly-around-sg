# Needs pillow and numpy (a venv is fine). python3 scripts/assets/surfaces.py   Builds public/tex/surf-{c,n}.webp from CC0 Poly Haven scans (data/raw/polyhaven, not committed).
# c: colour divided by the scan's own mean, so the game keeps its own colours. n: normal x, normal z, roughness. Eight layers in a 2x4 sheet.
import os,json,urllib.request,numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
# Raw scans live in the main checkout; a worktree has none of its own.
R=os.getenv('POLYHAVEN_RAW','data/raw/polyhaven');N=1024
# Layer 0: asphalt_pit_lane, coarse stone that tiles without features (2 m). asphalt_04 was smooth with soft blotches baked in.
L=['asphalt_pit_lane','granite_tile_03','leafy_grass','dense_sand','wood_floor_deck','brushed_concrete','granite_tile_04','painted_plaster_wall']
def get(u,p=None):
    r=urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'});b=urllib.request.urlopen(r,timeout=60).read()
    if p:open(p,'wb').write(b)
    return b
def one(t):
    out={}
    f=None
    for k,names in{'c':['Diffuse','diff','Color'],'n':['nor_gl'],'r':['Rough','rough'],'a':['AO','ao']}.items():
        p=f'{R}/{t}_{k}.jpg'
        if not os.path.exists(p):
            f=f or json.loads(get(f'https://api.polyhaven.com/files/{t}'));m=next((f[x] for x in names if x in f),None)
            if not m:continue
            get(m['1k']['jpg']['url'],p)
        out[k]=np.asarray(Image.open(p).convert('RGB').resize((N,N),Image.LANCZOS)).astype(np.float32)/255
    return out
with ThreadPoolExecutor(8) as ex:D=list(ex.map(one,L))
C=np.zeros((4*N,2*N,3),np.float32);M=np.zeros((4*N,2*N,3),np.float32)
for i,(t,d) in enumerate(zip(L,D)):
    c=d['c']**2.2;m=c.mean((0,1));c=c/m
    if t=='wood_floor_deck':c=np.repeat((c[:,:,:1]/c[:,:,:1].mean())**.55,3,2)
    g=c.mean(2,keepdims=True);c=g+(c-g)*(.45 if t=='leafy_grass' else .7)
    if'a'in d and t!='leafy_grass':c*=(.4+.6*d['a'][:,:,:1])
    c/=c.mean();y,x=i//2*N,i%2*N
    C[y:y+N,x:x+N]=np.sqrt(np.clip(c/4,0,1));r=d['r'][:,:,0];M[y:y+N,x:x+N]=np.dstack([d['n'][:,:,0],d['n'][:,:,1],np.clip(r-r.mean()+.5,0,1)]);print(t,'mean',m.round(3),'rough',r.mean().round(2),'std',c.std().round(2))
Image.fromarray((C*255+.5).astype(np.uint8)).save('public/tex/surf-c.webp',quality=82,method=5);Image.fromarray((M*255+.5).astype(np.uint8)).save('public/tex/surf-n.webp',quality=84,method=5)
