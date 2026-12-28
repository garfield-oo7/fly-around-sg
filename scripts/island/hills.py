"""Hills of a garden that the 30 m survey smoothed away, put back by hand: python3 scripts/island/hills.py
Sets heights at the survey's own nodes in public/island/terrain.bin, so a second run changes nothing and the file does not grow."""
import gzip,json,struct,array
R='public/island/';T=json.load(open(R+'index.json'))['terrain'];H=array.array('h');H.frombytes(gzip.decompress(open(R+'terrain.bin','rb').read()))
HILLS=[
 # Cloud Pagoda, Chinese Garden: about 36 steps from the court to the terrace on photos of 2024 to 2026, so some 6 m.
 dict(x=-13918,z=-5988,flat=20,foot=66,base=3.4,top=9.6),
 # The Lone Tree, Lakeside Garden: it stands on a low grassy mound, its foot above the heads of people on the path.
 dict(x=-14286,z=-5259,flat=16,foot=52,base=5.6,top=8.6),
]
n=0
# Little Guilin's water stands at 38 m, and the survey has its western bank 2 to 5 m lower: the water hung in the air. Raised to the water, and down again by the road.
LAKES=[dict(id='w22733434',tile='-23_-16',top=38.6,flat=14,foot=50)]
def seg(x,z,a,b):
    dx,dz=b[0]-a[0],b[1]-a[1];l=dx*dx+dz*dz or 1;t=min(1,max(0,((x-a[0])*dx+(z-a[1])*dz)/l));return ((x-a[0]-dx*t)**2+(z-a[1]-dz*t)**2)**.5
for h in LAKES:
    rings=[]
    for i in(-23,-22):
        for a in json.loads(gzip.decompress(open(R+f't/{i}_-16.gz','rb').read()))['a']:
            if a['id']==h['id']:p=a['p'];rings.append([(i*512+p[k]/10,-16*512+p[k+1]/10) for k in range(0,len(p),2)])
    # the tiles cut the lake where they meet: those edges are no shore
    E=[(q[k],q[(k+1)%len(q)]) for q in rings for k in range(len(q))];cut=lambda a,b:abs(a[0]-b[0])<.3 and abs(a[0]+22*512)<25
    inside=lambda x,z:any(sum((a[1]>z)!=(b[1]>z) and x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0] for a,b in zip(q,q[1:]+q[:1]))%2 for q in rings)
    for j in range(T['nz']):
        z=T['z0']+j*T['cell']
        if not -8100<z<-7600:continue
        for i in range(T['nx']):
            x=T['x0']+i*T['cell'];k=j*T['nx']+i
            if not -11520<x<-11150 or inside(x,z) or H[k]>=h['top']*10-1 or H[k]<=5:continue
            d=min(seg(x,z,a,b) for a,b in E if not cut(a,b))
            if d>=h['foot']:continue
            t=min(1,max(0,(d-h['flat'])/(h['foot']-h['flat'])));w=1-t*t*(3-2*t);new=round(10*(h['top']*w+31*(1-w)))
            if new>H[k]:print((x,z),H[k]/10,'->',new/10);H[k]=new;n+=1
for h in HILLS:
    for j in range(T['nz']):
        z=T['z0']+j*T['cell']
        if abs(z-h['z'])>h['foot']:continue
        for i in range(T['nx']):
            x=T['x0']+i*T['cell'];d=((x-h['x'])**2+(z-h['z'])**2)**.5
            if d>=h['foot']:continue
            k=j*T['nx']+i
            if H[k]<=5:continue
            t=min(1,max(0,(d-h['flat'])/(h['foot']-h['flat'])));w=1-t*t*(3-2*t);new=round(10*(h['top']*w+h['base']*(1-w)))
            if new>H[k]:print((x,z),H[k]/10,'->',new/10);H[k]=new;n+=1
if n:
    b=gzip.compress(H.tobytes(),9,mtime=0);open(R+'terrain.bin','wb').write(b);print(n,'nodes,',len(b),'bytes')
else:print('nothing to do')
