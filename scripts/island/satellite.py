"""True ground colour of the whole island: public/island/base.webp.
Median of clear Sentinel-2 L2A pictures (Copernicus, free and open licence) from the public sentinel-cogs bucket, clouds masked with the
scene classification, laid on the island frame. Alpha is land. Values are surface reflectance 0 to .3558 stored as sRGB for a texture."""
import json,gzip,glob,sys,os,urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np,rasterio
from rasterio.vrt import WarpedVRT
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from PIL import Image,ImageDraw
ix=json.load(open('public/island/index.json'));t=ix['terrain'];W=4096
X0,Z0=t['x0'],t['z0'];X1,Z1=X0+(t['nx']-1)*t['cell'],Z0+(t['nz']-1)*t['cell'];H=round(W*(Z1-Z0)/(X1-X0))
lon=lambda x:103.856+x/111291.6;lat=lambda z:1.285-z/110574.6
tr=from_bounds(lon(X0),lat(Z1),lon(X1),lat(Z0),W,H)
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MULTIRANGE='YES',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif')
q=json.dumps({"collections":["sentinel-2-l2a"],"bbox":[103.6,1.2,104.05,1.47],"datetime":"2024-05-01T00:00:00Z/2026-12-20T00:00:00Z","query":{"eo:cloud_cover":{"lt":24}},"limit":60,"sortby":[{"field":"properties.eo:cloud_cover","direction":"asc"}]}).encode()
F=json.load(urllib.request.urlopen(urllib.request.Request('https://earth-search.aws.element84.com/v1/search',q,{'content-type':'application/json'})))['features'][:13]
def read(f):
    try:
        def one(u,n,r):
            with rasterio.open(u) as s,WarpedVRT(s,crs='EPSG:4326',transform=tr,width=W,height=H,resampling=r) as v:return v.read(list(range(1,n+1)))
        a=one(f['assets']['visual']['href'],3,Resampling.bilinear);c=one(f['assets']['scl']['href'],1,Resampling.nearest)[0]
        bad=np.isin(c,[0,1,3,8,9,10]);b=np.asarray(Image.fromarray(bad.astype('u1')*255).resize((W//4,H//4),Image.BOX).resize((W//4,H//4)));b=b>20
        k=b.copy()
        for d in range(1,7):
            for ax in(0,1):k|=np.roll(b,d,ax)|np.roll(b,-d,ax)
        bad|=np.asarray(Image.fromarray(k.astype('u1')).resize((W,H),Image.NEAREST))>0
        print(f['id'],round(1-bad.mean(),2),flush=True);return a,bad
    except Exception as e:print('skip',f['id'],str(e)[:120],flush=True)
# `reuse` skips the download and only redoes colour and coastline.
REUSE='reuse' in sys.argv
if REUSE:F=[]
with ThreadPoolExecutor(7) as ex:R=[r for r in ex.map(read,F) if r]
if REUSE:out=np.load('data/raw/island/base-rgb.npy').astype('f4');R=[]
else:out=np.zeros((3,H,W),'f4')
cnt=sum(~b for _,b in R) if R else np.ones((H,W))
for y in range(0,0 if REUSE else H,166):
    s=slice(y,min(H,y+166));M=np.stack([b[s] for _,b in R])
    for c in range(3):
        # Sort with clouds pushed to the end, then pick the 42nd percentile of the clear ones.
        A=np.stack([a[c][s] for a,_ in R]).astype('u2');A[M]=999;A.sort(axis=0);n=(~M).sum(0);out[c][s]=np.take_along_axis(A,np.maximum(0,((n-1)*.42)).round().astype('i8')[None],0)[0]
miss=cnt==0;print('scenes',len(R),'never clear %',round(miss.mean()*100,3))
if miss.any():
    B=np.stack([a[:,miss] for a,_ in R]);out[:,miss]=np.percentile(B,25,axis=0)
np.save('data/raw/island/base-rgb.npy',out.astype('u1'))
lin=out/255*.3558;srgb=np.where(lin<=.0031308,lin*12.92,1.055*np.power(np.maximum(lin,1e-6),1/2.4)-.055)
# Outside Singapore's own tiles (Johor, Batam) the terrain says where land is.
T=np.frombuffer(gzip.decompress(open('public/island/terrain.bin','rb').read()),'<i2').reshape(t['nz'],t['nx']);L=Image.fromarray(((T>0)*255).astype('u1')).resize((W,H),Image.BILINEAR).point(lambda v:255 if v>127 else 0);D=ImageDraw.Draw(L);k=W/(X1-X0)
for f in glob.glob('public/island/t/*.gz'):
    j=json.loads(gzip.open(f).read());ox,oz=j['i']*512,j['j']*512;P=lambda r:[((ox+min(512,max(0,r[n]/10))-X0)*k,(oz+min(512,max(0,r[n+1]/10))-Z0)*k) for n in range(0,len(r),2)]
    D.rectangle([(ox-X0)*k,(oz-Z0)*k,(ox+512-X0)*k,(oz+512-Z0)*k],fill=0)
    if j['land']==1:D.rectangle([(ox-X0)*k,(oz-Z0)*k,(ox+512-X0)*k,(oz+512-Z0)*k],fill=255)
    elif j['land']:
        for l in j['land']:
            if len(l['p'])>5:D.polygon(P(l['p']),fill=255)
            for h in l.get('H',[]):
                if len(h)>5:D.polygon(P(h),fill=0)
im=Image.merge('RGBA',[Image.fromarray((np.clip(c,0,1)*255+.5).astype('u1')) for c in srgb]+[L])
im.save('public/island/base.webp',quality=82,method=5,exact=True);im.convert('RGB').resize((1600,round(1600*H/W))).save('shots/base-preview.jpg',quality=88)
print(W,H,os.path.getsize('public/island/base.webp')/1e6,'MB',[f['id'] for f in F])
