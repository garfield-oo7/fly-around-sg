"""The country round the island, for when it is seen from high up: public/island/around.webp (colour, with land as alpha) and around-lamps.webp (roads that are lit at night).
Colour: median of clear Sentinel-2 L2A pictures (Copernicus, free and open licence), made the same way as base.webp in satellite.py. Land: where the scene classification rarely says water.
Roads: OpenStreetMap through Overpass, kept in data/raw/island/around-roads.json.
Run from the repo root: python scripts/island/around.py [reuse|lamps]
`reuse` skips the downloads; `lamps` also leaves around.webp as it is and only draws the lamps. Light is in the units of air-lamps.webp (air.py): sRGB, 1 is 12 times a main road blurred to 60 m."""
import json,os,sys,urllib.request,urllib.parse
from concurrent.futures import ThreadPoolExecutor
import numpy as np
if not{'reuse','lamps'}&set(sys.argv):
    import rasterio
    from rasterio.vrt import WarpedVRT
    from rasterio.enums import Resampling
    from rasterio.transform import from_bounds
from PIL import Image,ImageDraw
from scipy import ndimage as nd
X0,Z0,X1,Z1=-65000.,-56600.,75000.,41400.;W=2560;H=round(W*(Z1-Z0)/(X1-X0));RAW='data/raw/island/' if os.path.exists('data/raw/island/around.npz') else os.path.join(os.getenv('ISLAND_RAW','data/raw/island'),'')
lon=lambda x:103.856+x/111291.6;lat=lambda z:1.285-z/110574.6;UA={'content-type':'application/json','User-Agent':'asset-fetch/1.0'}
B=[lon(X0),lat(Z1),lon(X1),lat(Z0)]
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MULTIRANGE='YES',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif')
def read(f):
    tr=from_bounds(lon(X0),lat(Z1),lon(X1),lat(Z0),W,H)
    try:
        def one(u,n,r,o):
            # The files carry smaller copies of themselves. 40 m is plenty here, and a hundredth of the bytes.
            with rasterio.open(u,overview_level=o) as s,WarpedVRT(s,crs='EPSG:4326',transform=tr,width=W,height=H,resampling=r,nodata=0) as v:return v.read(list(range(1,n+1)))
        a=one(f['assets']['visual']['href'],3,Resampling.bilinear,1);c=one(f['assets']['scl']['href'],1,Resampling.nearest,0)[0]
        bad=np.isin(c,[0,1,3,8,9,10]);print(f['id'],round(1-bad.mean(),2),flush=True)
        # Cloud edges glow into what is beside them.
        return a,nd.binary_dilation(bad,iterations=4),c==6
    except Exception as e:print('skip',f['id'],str(e)[:120],flush=True)
if {'reuse','lamps'}&set(sys.argv):z=np.load(RAW+'around.npz');out=z['rgb'].astype('f4');wet=z['wet']
else:
    F=[]
    for g in ('48NUG','48NVG','48NUH','48NVH','48NUF','48NVF','47NRB'):
        q=json.dumps({"collections":["sentinel-2-l2a"],"bbox":B,"datetime":"2023-01-01T00:00:00Z/2026-12-20T00:00:00Z","query":{"eo:cloud_cover":{"lt":45},"grid:code":{"eq":"MGRS-"+g}},"limit":9,"sortby":[{"field":"properties.eo:cloud_cover","direction":"asc"}]}).encode()
        fs=json.load(urllib.request.urlopen(urllib.request.Request('https://earth-search.aws.element84.com/v1/search',q,UA)))['features'];print(g,len(fs));F+=fs
    with ThreadPoolExecutor(8) as ex:R=[r for r in ex.map(read,F) if r]
    out=np.zeros((3,H,W),'f4');wet=np.zeros((H,W),'f4');cnt=sum((~b).astype(int) for _,b,_ in R)
    for y in range(0,H,120):
        s=slice(y,min(H,y+120));M=np.stack([b[s] for _,b,_ in R]);n=(~M).sum(0);wet[s]=(np.stack([w[s] for *_,w in R])&~M).sum(0)/np.maximum(n,1)
        for c in range(3):
            A=np.stack([a[c][s] for a,*_ in R]).astype('u2');A[M]=999;A.sort(axis=0);out[c][s]=np.take_along_axis(A,np.maximum(0,((n-1)*.42)).round().astype('i8')[None],0)[0]
    print('scenes',len(R),'never clear %',round((cnt==0).mean()*100,2));gap=cnt==0
    if gap.any():
        i=nd.distance_transform_edt(gap,return_distances=False,return_indices=True);out=out[:,i[0],i[1]];wet=wet[i[0],i[1]]
    np.savez_compressed(RAW+'around.npz',rgb=out.astype('u1'),wet=wet.astype('f4'))
lin=np.clip(out,0,255)/255*.3558;srgb=np.where(lin<=.0031308,lin*12.92,1.055*np.power(np.maximum(lin,1e-6),1/2.4)-.055)
land=wet<.45;lab,c=nd.label(land);z=np.bincount(lab.ravel());k=z>24;k[0]=False;land=k[lab]
# Open sea: each scene caught it on another day, so joins show. Keep only its slow changes of colour, and let those settle to one blue-green far out to the east, where a strip was seen by one satellite pass alone.
sea=~nd.binary_dilation(land,iterations=3);m=nd.gaussian_filter(sea.astype(float),22)+1e-4;far=nd.distance_transform_edt(~land)/18.;mean=[float(np.median(c[sea])) for c in srgb];xx=np.arange(W)[None]/W;calm=np.clip(np.maximum(np.clip((far-9)/22,0,1),np.clip((xx-.70)/.12,0,1)),0,1)
for c,v in zip(srgb,mean):
    b=nd.gaussian_filter(np.where(sea,c,0),22)/m;b=v+(b-v)*(1-calm)*.8;e=np.clip(nd.distance_transform_edt(~land)/14,0,1);c[...]=np.where(land,c,c*(1-e)+b*e)
A=np.clip(nd.gaussian_filter(land.astype(float),.7)*255,0,255)
# Match the finer picture of the island where the two overlap, sea to sea and land to land.
bx0,bz0,bw,bh=-28170.,-20940.,54390.,35250.;kx,kz=W/(X1-X0),H/(Z1-Z0);x0,y0,w,h=[round(v) for v in((bx0-X0)*kx,(bz0-Z0)*kz,bw*kx,bh*kz)];ref=np.stack([np.asarray(b.resize((w,h),Image.BOX)) for b in Image.open('public/island/base.webp').convert('RGBA').split()],-1).astype(float)/255;win=(slice(y0,y0+h),slice(x0,x0+w));sg=ref[...,3]<.02
for i,c in enumerate(srgb):
    g=[float(np.median(ref[...,i][m[win]&sg])/np.median(c[win][m[win]&sg])) for m in(sea,land)];t=nd.gaussian_filter(land.astype(float),1.5);print('match',i,[round(v,3) for v in g]);c*=g[0]*(1-t)+g[1]*t
im=Image.merge('RGBA',[Image.fromarray((np.clip(c,0,1)*255+.5).astype('u1')) for c in srgb]+[Image.fromarray(A.astype('u1'))]);
if 'lamps' not in sys.argv:im.save('public/island/around.webp',quality=80,method=6,exact=True);im.convert('RGB').resize((1600,round(1600*H/W))).save('shots/around.jpg',quality=88);Image.fromarray((land*255).astype('u1')).resize((1600,round(1600*H/W))).save('shots/around-land.jpg')
p=RAW+'around-roads.json'
if not os.path.exists(p):
    q=f'[out:json][timeout:170];way["highway"~"^(motorway|trunk|primary|secondary|tertiary)(_link)?$"]({B[1]},{B[0]},{B[3]},{B[2]});out geom qt;'
    d=urllib.request.urlopen(urllib.request.Request('https://overpass-api.de/api/interpreter',urllib.parse.urlencode({'data':q}).encode(),{'User-Agent':UA['User-Agent']}),timeout=200).read();open(p,'wb').write(d)
K={'motorway':1,'trunk':1,'primary':.9,'secondary':.75,'tertiary':.55};S=2;L=Image.new('L',(W*S,H*S));D=ImageDraw.Draw(L);ways=[]
for e in json.load(open(p))['elements']:
    k=K[e['tags']['highway'].replace('_link','')]
    if e['tags'].get('tunnel')!='yes' and 'geometry' in e:ways.append((k,[(((g['lon']-103.856)*111291.6-X0)/(X1-X0)*W*S,((1.285-g['lat'])*110574.6-Z0)/(Z1-Z0)*H*S) for g in e['geometry']]))
for k,g in sorted(ways,key=lambda a:a[0]):D.line(g,fill=int(255*k),width=2)
r=np.asarray(L.resize((W,H),Image.BOX)).astype(float)
# Country roads are dark. Lamps follow the towns, which show as grey-brown roofs beside green. Strengths: NASA photo ISS070-E-80842, measured by scripts/check/iss.py
# (the middle of Johor Bahru gives .58 of a Singapore main road, and the lines of light along its trunk roads carry on for 20 km).
R_,G_,B_=[c for c in np.clip(srgb,0,1)];town=np.clip((R_-G_*.90-.01)/.06,0,1)*land;town=nd.gaussian_filter(town,1.);near=np.clip(nd.gaussian_filter(town,9)*3.2,0,1);rng=np.random.default_rng(3);q=nd.gaussian_filter(rng.random((H,W)),7);q=np.clip((q-q.min())/np.ptp(q)*1.6-.2,.12,1.3)
o=r/255*(.06+.94*near)*(.75+.5*rng.random(r.shape))*1.12+town*near*q*.98*(.35+1.3*rng.random(r.shape)**2)
# Three places the photo shows far brighter than any town: the container port at Tanjung Pelepas, the refinery at Pengerang, the yards at Batu Ampar.
e=Image.new('F',(W*2,H*2));de=ImageDraw.Draw(e);px=lambda x,z:((x-X0)/(X1-X0)*W*2,(z-Z0)/(Z1-Z0)*H*2)
for k in range(150):
    t=rng.random();x=-34750+1400*t+rng.uniform(-330,330);z=-9700+4600*t+rng.uniform(-60,60);a,b_=px(x-190,z-30),px(x+190,z+30);de.rectangle([*a,*b_],fill=float(2+6*rng.random()**2))
for n_,x0,z0,rr,hi in((170,34000,-9300,2100,5),(40,16700,11900,700,5)):
    for k in range(n_):
        (x,z),u=px(x0+rr*.55*rng.normal(),z0+rr*.55*rng.normal()),rng.uniform(.6,2.2);de.ellipse([x-u,z-u,x+u,z+u],fill=float(.6+hi*rng.random()**2.5))
o=np.maximum(o*np.where(r>0,.75,1),np.asarray(e.resize((W,H),Image.BOX)));o=np.clip(o/12,0,1);o=np.where(o<=.0031308,o*12.92,1.055*np.maximum(o,1e-9)**(1/2.4)-.055)*255+.5
Image.fromarray(o.astype('u1')).save('public/island/around-lamps.webp',quality=55,method=6);Image.fromarray(np.clip(o*2.2,0,255).astype('u1')).resize((1600,round(1600*H/W))).save('shots/around-lamps.jpg')
print(W,H,len(ways),'roads',[f"{f} {os.path.getsize('public/island/'+f)//1000} kB" for f in('around.webp','around-lamps.webp')],'mean sea',[float(np.median(c[~land]).round(4)) for c in lin])
