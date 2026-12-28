# Needs pillow, numpy and scipy. python3 scripts/assets/leaves.py   Builds public/tex/leaves.webp from CC0 Poly Haven scans
# (data/raw/polyhaven, not committed; give its folder as SG_RAW if this checkout has none).
# Photographed leaves and sprays are cut out of the scans and scattered into the cells of the leaf atlas (layout: CELL in src/kit/leaves.ts).
# RGBA: colour is linear, divided by its source's mean leaf colour and times .6; alpha is coverage. The game premultiplies it at load.
# Cells left empty keep the leaves drawn in code.
import os,json,math,urllib.request,numpy as np
from PIL import Image
from scipy import ndimage
R=os.environ.get('SG_RAW','data/raw/polyhaven');N=4;S=512
CELL={'rain':0,'pinnate':1,'oval':2,'frond':4,'fern':9,'litter':10,'hedge':13}
def get(u,p):
    if not os.path.exists(p):open(p,'wb').write(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-fetch/1.0'}),timeout=120).read())
def stamps(a,min_px=400,part='leaves_',even=False):
    """Every separate leaf or spray of a scanned model's leaf sheet: linear colour over its source's mean, and coverage.
    `even` brings each piece to the same mean colour, for scans whose pieces differ in hue more than living ones do."""
    t=f'{R}/{a}/textures';al=f'{t}/{a}_{part}alpha_1k.png'
    get(f'https://dl.polyhaven.org/file/ph-assets/Models/png/1k/{a}/{a}_{part}alpha_1k.png',al)
    c=(np.asarray(Image.open(f'{t}/{a}_{part}diff_1k.jpg').convert('RGB')).astype(np.float32)/255)**2.2
    m=np.asarray(Image.open(al).convert('L').resize(c.shape[1::-1],Image.LANCZOS)).astype(np.float32)/255
    c=c/(c*m[...,None]).sum((0,1))*m.sum()
    lab,n=ndimage.label(ndimage.binary_dilation(m>.3,iterations=2));out=[]
    for i,sl in enumerate(ndimage.find_objects(lab)):
        k=(lab[sl]==i+1)*m[sl]
        if k.sum()<min_px:continue
        q=c[sl]
        if even:q=q/((q*k[...,None]).sum((0,1))/k.sum())
        out.append(np.dstack([q*k[...,None],k]))
    print(a,len(out),'pieces')
    return out
def paste(cell,st,x,y,ang,length,shade=1.,warm=0.,wide=None):
    """Lays a stamp with its long side `length` px, centred on (x, y), turned `ang` radians; `warm` browns it towards a dead leaf.
    `wide` stretches it to that many px across, for the long leaflets of palms."""
    h,w=st.shape[:2];s=length/max(h,w);im=st.copy()
    if warm:g=im[...,:3].mean(2,keepdims=True);im[...,:3]=im[...,:3]*(1-warm)+g*np.array([1.5,1.0,.45])*warm
    im[...,:3]*=.6*shade;sz=(max(1,round(wide if wide else w*s)),max(1,round(h*s)))
    ch=[np.asarray(Image.fromarray(im[...,j]).resize(sz,Image.LANCZOS).rotate(math.degrees(ang),Image.BICUBIC,expand=True)) for j in range(4)]
    im=np.clip(np.dstack(ch),0,None);im[...,3]=np.clip(im[...,3],0,1);hh,ww=im.shape[:2];x0,y0=round(x-ww/2),round(y-hh/2)
    ax0,ay0,ax1,ay1=max(0,x0),max(0,y0),min(cell.shape[1],x0+ww),min(cell.shape[0],y0+hh)
    if ax0>=ax1 or ay0>=ay1:return
    src=im[ay0-y0:ay1-y0,ax0-x0:ax1-x0];dst=cell[ay0:ay1,ax0:ax1];dst[:]=src+dst*(1-src[...,3:4])
def disc(n,rad,rnd,f):
    """n things in a rough disc, darker ones laid first, as the code-drawn sprays do."""
    for i in range(n):
        b=i*2.39996+rnd.uniform(-.5,.5);k=rad*math.sqrt(1-i/n)*rnd.uniform(.8,1.08);f(256+math.cos(b)*k,256+math.sin(b)*k,b+rnd.uniform(-.8,.8),.45+.95*i/n+rnd.uniform(-.12,.12))
rnd=np.random.default_rng(77);U=rnd.uniform
leaf=stamps('island_tree_01')
green=[s for s in leaf if s[...,0].sum()<s[...,1].sum()*1.05]
A=np.zeros((N*S,N*S,4),np.float32)
def cell(name,f,wide=1):
    c=np.zeros((S,S*wide,4),np.float32);f(c);i=CELL[name];A[i//N*S:(i//N+1)*S,i%N*S:(i%N+wide)*S]=c
# Stamps lie with the stalk down; turn them so they point along the angle a.
pick=lambda L:L[rnd.integers(len(L))]
def leaflet(c,x,y,a,L,t):
    """One leaf with its base at (x, y), pointing along a."""
    paste(c,pick(green),x+math.cos(a)*L/2,y+math.sin(a)*L/2,-a-math.pi/2,L,t*U(.6,1.4))
def rain(c):
    """Rain tree and its kin: twice-divided leaves about a quarter metre long, of leaflets 2 to 3 cm, with sky between the pairs."""
    def one(x,y,a,t):
        l=U(110,160);x-=math.cos(a)*l/2;y-=math.sin(a)*l/2
        for q in(.25,.55,.85):
            px,py=x+math.cos(a)*l*q,y+math.sin(a)*l*q
            for s in(-1,1):
                b=a+s*U(.75,1.1);m=l*U(.42,.55)
                for j in range(5):
                    k=.2+j*.18;qx,qy=px+math.cos(b)*m*k,py+math.sin(b)*m*k
                    for z in(-1,1):leaflet(c,qx,qy,b+z*U(1.0,1.35),U(17,26)*(1-.25*abs(k-.5)),t)
    disc(22,206,rnd,one)
cell('rain',rain)
def pinnate(c):
    def one(x,y,a,t):
        l=U(130,180);b=U(-.25,.25);x-=math.cos(a)*l/2;y-=math.sin(a)*l/2
        for j in range(5):
            q=.18+j*.19;px,py=x+math.cos(a+b*q)*l*q,y+math.sin(a+b*q)*l*q
            for s in(-1,1):leaflet(c,px,py,a+s*U(.85,1.35),U(48,64),t)
        paste(c,pick(green),x+math.cos(a+b)*(l+30),y+math.sin(a+b)*(l+30),-(a+b)-math.pi/2,50,t)
    disc(13,190,rnd,one)
cell('pinnate',pinnate)
def frond(c):
    """One side of a palm frond: the rachis along the bottom edge, its tip at the right, leaflets rising towards the tip with sky between them.
    Leaflets are photographed leaves drawn out long and narrow, so they keep a midrib, yellowing and torn ends."""
    L=1000
    for i in range(70):
        q=i/69;x=8+q*L*.985;ln=470*min(1,.42+q*3.2)*max(0,1-q**2.4*.95)**.8;a=-(1.28-q*.72)+U(-.05,.05);ln=min(ln,486/max(.3,math.sin(-a)))*U(.86,1.04)
        if U()<.12:ln*=U(.45,.8)
        w=U(.55,1.2);paste(c,pick(green),x+math.cos(a)*ln/2,511+math.sin(a)*ln/2,-a-math.pi/2,ln,U(.55,1.35),U(0,.35) if U()<.25 else 0,wide=U(9,13))
    c[503:512,:L]=np.array([.62,.6,.34,1],np.float32)*np.array([1,1,1,1])
    c[503:512,:L,:3]*=1  # rachis: pale, yellower than the leaflets
cell('frond',frond,2)
fern=stamps('fern_02',2000,'',True)
def ferns(c):
    """A fern's fronds from one crown low in the middle, spreading and arching out, as the drawn fern does."""
    for k in range(11):
        a=-math.pi/2+(k/10-.5)*2.5+U(-.1,.1);L=U(330,420)*(1-.25*abs(k/10-.5))
        paste(c,pick(fern),256+math.cos(a)*L*.5,470+math.sin(a)*L*.5,-a-math.pi/2,L,U(.6,1.3),U(0,.3) if U()<.2 else 0)
cell('fern',ferns)
cell('oval',lambda c:disc(44,215,rnd,lambda x,y,a,t:paste(c,pick(leaf),x,y,a,U(50,74),t*U(.6,1.4))))
cell('hedge',lambda c:[paste(c,pick(leaf),U(-20,532),U(-20,532),U(0,6.28),U(42,60),.4+1.1*i/620+U(-.1,.1)) for i in range(620)])
cell('litter',lambda c:[paste(c,pick(leaf),256+math.cos(b)*k,256+math.sin(b)*k,U(0,6.28),U(22,40)*(.8 if k>170 else 1),U(.5,1.3),U(.2,.9)) for k,b in((246*U()**.8,U(0,6.28)) for _ in range(78))])
o=np.dstack([A[...,:3]/np.maximum(A[...,3:],1e-4),A[...,3]]);o=np.clip(o,0,1);os.makedirs('public/tex',exist_ok=True)
Image.fromarray((o*255+.5).astype(np.uint8)).save('public/tex/leaves.webp',quality=80,alpha_quality=88,method=6)
print('leaves.webp',os.path.getsize('public/tex/leaves.webp'),'bytes; mean tone',(A[...,:3].sum((0,1))/max(1,A[...,3].sum())).round(3))
# Bark: four scans in a 2x2 sheet of 512 (public/tex/bark.webp), colour over the scan's own mean and stored as sqrt(c/4), as surfaces.py does,
# so the game keeps its own bark colour and takes only the scan's detail. 0 rough with lichen and moss, 1 ridged grey, 2 palm rings, 3 smooth with moss.
B=['jolcham_oak_bark_01','tree_bark_03','palm_bark','japanese_hackberry_bark'];K=np.zeros((1024,1024,3),np.float32)
for i,b in enumerate(B):
    p=f'{R}/{b}_diff.jpg'
    if not os.path.exists(p):get(json.load(urllib.request.urlopen(urllib.request.Request(f'https://api.polyhaven.com/files/{b}',headers={'User-Agent':'asset-fetch/1.0'})))['Diffuse']['1k']['jpg']['url'],p)
    c=(np.asarray(Image.open(p).convert('RGB').resize((512,512),Image.LANCZOS)).astype(np.float32)/255)**2.2;c=c/c.mean((0,1))
    g=c.mean(2,keepdims=True);c=g+(c-g)*.8;K[i//2*512:(i//2+1)*512,i%2*512:(i%2+1)*512]=np.sqrt(np.clip(c/4,0,1))
Image.fromarray((K*255+.5).astype(np.uint8)).save('public/tex/bark.webp',quality=76,method=6)
print('bark.webp',os.path.getsize('public/tex/bark.webp'),'bytes')
