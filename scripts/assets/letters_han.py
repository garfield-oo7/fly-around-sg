"""Outlines of the Chinese on trade boards, from the Noto Sans CJK that ships with Blender: blender -b --factory-startup -P letters_han.py -- <out.json>
Reads the words from ZH in src/kit/signwords.ts."""
import bpy,json,sys,os,re
S=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/kit/signwords.ts')).read();ch=sorted(set(re.findall('[一-鿿]',S)));out={}
F=bpy.data.fonts.load(os.path.join(bpy.utils.system_resource('DATAFILES'),'fonts','Noto Sans CJK Regular.woff2'))
for c in ch:
    k=bpy.data.curves.new('t','FONT');k.body=c;k.font=F;k.size=1;k.resolution_u=4;k.offset=float(os.environ.get('OFF','.004'));o=bpy.data.objects.new('t',k);bpy.context.collection.objects.link(o)
    bpy.context.view_layer.update();m=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    V=[(v.co.x,v.co.y) for v in m.vertices];key=lambda i:(round(V[i][0],5),round(V[i][1],5));E={}
    for p in m.polygons:
        q=list(p.vertices)
        for i in range(len(q)):
            a,b=key(q[i]),key(q[(i+1)%len(q)])
            if (b,a) in E:del E[(b,a)]
            else:E[(a,b)]=1
    nx={}
    for a,b in E:nx.setdefault(a,[]).append(b)
    L=[]
    while nx:
        s=next(iter(nx));l=[s];p=s
        while True:
            n=nx[p].pop()
            if not nx[p]:del nx[p]
            if n==s:break
            l.append(n);p=n
            if p not in nx:break
        if len(l)>2:L.append(l)
    out[c]=L
json.dump(out,open(sys.argv[sys.argv.index('--')+1],'w'));print(len(ch),'chars',sum(len(l) for L in out.values() for l in L))
