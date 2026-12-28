# Windows of Singapore flats, modelled and rendered, not painted. Two steps:
#   RAW=<dir> blender -b --python scripts/assets/facades.py     models and renders each window to <dir>/w<i>-c.png and -m.png
#   RAW=<dir> python3 scripts/assets/facades.py                  packs them into public/tex/win.webp (needs pillow and numpy)
# Each window is a real opening in a 25 cm wall: an aluminium frame of two to four leaves, some open, grilles, curtains, blinds or
# the room behind, lit only by a uniform sky. So a cell holds colour times how much sky reaches it, which is what a wall in shade
# shows, and the game adds the sun and the reflections. Alpha falls from 255 to 128 with the share of glass, where the game puts its reflections.
import os,sys,math,random
RAW=os.environ.get('RAW','data/raw/facades');N=24;W,H=2.4,1.5;RX,RY=256,160
FAM=[2]*8+[3]*8+[4]*8
try:
    import bpy
except ImportError:
    bpy=None

def render():
    os.makedirs(RAW,exist_ok=True)
    for i in(range(N) if 'ONLY' not in os.environ else [int(x) for x in os.environ['ONLY'].split(',')]):
        bpy.ops.wm.read_factory_settings(use_empty=True);one(i)

def mat(name,c,rough=.6,metal=0.,emit=None):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    return m

def box(x0,x1,y0,y1,z0,z1,m,rot=None,pivot=None):
    bpy.ops.mesh.primitive_cube_add(size=1);o=bpy.context.object
    o.scale=((x1-x0),(y1-y0),(z1-z0));o.location=((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);o.data.materials.append(m)
    if rot is not None:
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        # Turn about an upright hinge at pivot (x,y).
        px,py=pivot;dx,dy=o.location.x-px,o.location.y-py;c,s=math.cos(rot),math.sin(rot)
        o.location=(px+dx*c-dy*s,py+dx*s+dy*c,o.location.z);o.rotation_euler=(0,0,rot)
    return o

def cloth(x0,x1,y,z0,z1,m,folds=7.,amp=.05,r=None):
    # A curtain: a sheet pleated in uneven waves, hanging from a rail.
    nx,nz=max(2,int((x1-x0)*40)),8;bm=__import__('bmesh').new();vs=[]
    ph=[r.random()*6.3 for _ in range(3)]
    for j in range(nz+1):
        row=[]
        for k in range(nx+1):
            x=x0+(x1-x0)*k/nx;z=z0+(z1-z0)*j/nz
            d=amp*(math.sin(x*folds*2*math.pi/1.2+ph[0])*.7+math.sin(x*folds*5.1+ph[1])*.3)*(.6+.4*j/nz)
            row.append(bm.verts.new((x,y+d,z)))
        vs.append(row)
    for j in range(nz):
        for k in range(nx):bm.faces.new((vs[j][k],vs[j][k+1],vs[j+1][k+1],vs[j+1][k]))
    me=bpy.data.meshes.new('c');bm.to_mesh(me);o=bpy.data.objects.new('c',me);bpy.context.collection.objects.link(o);me.materials.append(m)
    for p in me.polygons:p.use_smooth=True
    return o

def one(i):
    r=random.Random(1000+i*7919);n=FAM[i];sc=bpy.context.scene
    sc.render.engine='CYCLES';sc.cycles.samples=96;sc.cycles.use_denoising=True;sc.render.resolution_x=RX;sc.render.resolution_y=RY;sc.render.film_transparent=False
    sc.view_settings.view_transform='Standard';sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGB'
    w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;bg=w.node_tree.nodes['Background'];bg.inputs[0].default_value=(1,1,1,1);bg.inputs[1].default_value=1.
    cam=bpy.data.cameras.new('cam');cam.type='ORTHO';cam.ortho_scale=W;co=bpy.data.objects.new('cam',cam);sc.collection.objects.link(co);sc.camera=co
    co.location=(W/2,-6,H/2);co.rotation_euler=(math.pi/2,0,0);sc.render.pixel_aspect_x=1;cam.sensor_fit='HORIZONTAL'
    # The wall round the opening, so the room is lit only through it.
    wall=mat('wall',(.8,.8,.78),.9);T=.25
    box(-3,0,0,T,-2,H+2,wall);box(W,W+3,0,T,-2,H+2,wall);box(0,W,0,T,-2,0,wall);box(0,W,0,T,H,H+2,wall)
    # The room: walls of a household colour, a floor, a ceiling, and furniture against the back.
    D=2.8+r.random()*1.2;rc=r.choice([(.78,.74,.66),(.70,.72,.70),(.80,.78,.72),(.62,.66,.70),(.74,.66,.56),(.66,.70,.60)])
    room=mat('room',rc,.9);fl=mat('floor',r.choice([(.35,.30,.25),(.55,.53,.50),(.40,.32,.22)]),.6)
    box(-2,W+2,T+D,T+D+.1,-1.1,H+.9,room);box(-2,-1.9,T,T+D,-1.1,H+.9,room);box(W+1.9,W+2,T,T+D,-1.1,H+.9,room)
    box(-2,W+2,T,T+D,-1.2,-1.1,fl);box(-2,W+2,T,T+D,H+.9,H+1.,mat('ceil',(.85,.85,.83),.9))
    for k in range(r.randint(1,3)):
        x=-1.5+r.random()*(W+2);bw=.5+r.random()*1.2;bh=.4+r.random()*1.9;y=T+D-.05-.3-r.random()*.4
        box(x,x+bw,y,y+.3+r.random()*.3,-1.1,-1.1+bh,mat('f',(r.random()*.6+.1,r.random()*.5+.1,r.random()*.4+.1),.7))
    # Curtains, blinds or nothing.
    mode=r.choices(['none','pair','one','sheer','venetian','roller','full'],[2,4,2,2,2,2,2])[0]
    cc=r.choice([(.70,.66,.55),(.55,.45,.32),(.30,.32,.36),(.15,.22,.38),(.30,.17,.10),(.48,.16,.17),(.22,.32,.24),(.65,.52,.25),(.82,.80,.74),(.60,.62,.64)])
    cm=mat('cur',cc,.95)
    yc=T+.12+r.random()*.08
    if mode=='pair':
        a=.15+r.random()*.35;b=.15+r.random()*.35;cloth(-.3,W*a,yc,-.6,H+.4,cm,r=r);cloth(W*(1-b),W+.3,yc,-.6,H+.4,cm,r=r)
    elif mode=='one':
        a=.3+r.random()*.6;(cloth(-.3,W*a,yc,-.6,H+.4,cm,r=r) if r.random()<.5 else cloth(W*(1-a),W+.3,yc,-.6,H+.4,cm,r=r))
    elif mode=='full':cloth(-.3,W+.3,yc,-.6,H+.4,cm,folds=9,amp=.035,r=r)
    elif mode=='sheer':
        sm=mat('sheer',(.86,.86,.84),.95);b=next(n for n in sm.node_tree.nodes if n.type=='BSDF_PRINCIPLED');b.inputs['Alpha'].default_value=.55;cloth(-.3,W+.3,yc,-.6,H+.4,sm,folds=12,amp=.02,r=r)
    elif mode=='venetian':
        top=H+.3;bot=H*(.1+r.random()*.8);bm_=mat('slat',r.choice([(.80,.80,.78),(.55,.52,.45),(.62,.64,.66)]),.5);y=T+.1;z=top
        while z>bot:box(-.2,W+.2,y,y+.04,z-.015,z,bm_,rot=None);z-=.05
    elif mode=='roller':
        bot=H*(.05+r.random()*.85);box(-.1,W+.1,T+.1,T+.11,bot,H+.3,mat('roll',r.choice([(.75,.73,.68),(.40,.40,.40),(.60,.55,.45)]),.9))
    # The frame: outer frame, leaves, maybe a top-hung vent row, one leaf perhaps open.
    fc=r.choices([(.86,.86,.84),(.62,.63,.63),(.07,.06,.05),(.45,.32,.18)],[7,5,1,.6])[0];fm=mat('frame',fc,.4,.3 if fc[0]<.7 else 0.)
    gm=mat('glass',(1,1,1),.1);y0=.08;fw=.05;sw=.035
    box(0,W,y0,y0+.06,0,fw,fm);box(0,W,y0,y0+.06,H-fw,H,fm);box(0,fw,y0,y0+.06,fw,H-fw,fm);box(W-fw,W,y0,y0+.06,fw,H-fw,fm)
    tr=H*.72 if r.random()<.45 else None
    if tr:box(0,W,y0,y0+.06,tr-.02,tr+.02,fm)
    lw=(W-2*fw)/n;opened=r.randrange(n) if r.random()<.35 else -1;glass=[]
    for k in range(n):
        x0=fw+k*lw;x1=x0+lw;z1=(tr-.02) if tr else H-fw;rot=None;piv=None
        if k==opened:
            hinge_left=k<n/2;rot=(-1 if hinge_left else 1)*math.radians(35+r.random()*45);piv=(x0 if hinge_left else x1,y0)
        parts=[box(x0,x1,y0-.01,y0+.03,fw,fw+sw,fm,rot,piv),box(x0,x1,y0-.01,y0+.03,z1-sw,z1,fm,rot,piv),box(x0,x0+sw,y0-.01,y0+.03,fw+sw,z1-sw,fm,rot,piv),box(x1-sw,x1,y0-.01,y0+.03,fw+sw,z1-sw,fm,rot,piv)]
        glass.append(box(x0+sw,x1-sw,y0+.005,y0+.006,fw+sw,z1-sw,gm,rot,piv))
        if tr:
            for kk in range(1):glass.append(box(x0+sw,x1-sw,y0+.005,y0+.006,tr+.02+sw,H-fw-sw,gm));parts+= [box(x0,x0+sw*.6,y0-.01,y0+.03,tr,H-fw,fm)]
    # Grilles in front of the frame: bars, squares or diamonds, white or dark.
    if r.random()<.5:
        g=mat('grille',r.choice([(.85,.85,.82),(.05,.05,.05),(.55,.56,.55)]),.5,.2);t=.012;kind=r.choice(['bars','squares','diamond']);yg=-.03
        if kind!='diamond':
            x=.06
            while x<W:box(x,x+t,yg,yg+t,0,H,g);x+=.11
        if kind=='squares':
            z=.12
            while z<H:box(0,W,yg,yg+t,z,z+t,g);z+=.22
        if kind=='diamond':
            for s in range(-14,26):
                for sg in(1,-1):
                    o=box(-.5,.5,yg,yg+t,-.006,.006,g);o.location=(s*.16+.08,yg,H/2);o.rotation_euler=(0,sg*math.radians(55),0);o.scale.x=3.4
        box(0,W,yg-.01,yg+.02,0,.03,g);box(0,W,yg-.01,yg+.02,H-.03,H,g)
    # Colour, then glass: everything black except the panes, the frame and grille still in front of them.
    for o in glass:o.hide_render=True
    sc.render.filepath=f'{RAW}/w{i}-c.png';bpy.ops.render.render(write_still=True)
    black=mat('k',(0,0,0),1.);white=bpy.data.materials.new('wt');white.use_nodes=True;nt=white.node_tree;e=nt.nodes.new('ShaderNodeEmission');e.inputs[1].default_value=1.
    nt.links.new(e.outputs[0],next(x for x in nt.nodes if x.type=='OUTPUT_MATERIAL').inputs[0])
    for o in sc.objects:
        if o.type=='MESH':o.data.materials.clear();o.data.materials.append(white if o in glass else black)
    for o in glass:o.hide_render=False
    bg.inputs[1].default_value=0.;sc.cycles.samples=8;sc.cycles.use_denoising=False;sc.view_settings.view_transform='Standard'
    sc.render.filepath=f'{RAW}/w{i}-m.png';bpy.ops.render.render(write_still=True)

def pack():
    import numpy as np
    from PIL import Image
    C=4;R=(N+C-1)//C;S=np.zeros((R*RY,C*RX,4),np.uint8);stats=[]
    for i in range(N):
        c=np.asarray(Image.open(f'{RAW}/w{i}-c.png').convert('RGB'));m=np.asarray(Image.open(f'{RAW}/w{i}-m.png').convert('L'))
        c=(c*np.where(m[...,None]>127,.5,1.)).astype(np.uint8)  # what is seen through glass is lit far less than the wall outside: glass, the recess, no sun
        y,x=i//C*RY,i%C*RX;S[y:y+RY,x:x+RX,:3]=c;S[y:y+RY,x:x+RX,3]=255-(m.astype(np.int32)*127//255)  # glass as alpha 128, the rest 255: a canvas keeps no colour where alpha is 0
        lin=(c/255.)**2.2;stats.append((lin.reshape(-1,3).mean(0),m.mean()/255))
    os.makedirs('public/tex',exist_ok=True);Image.fromarray(S,'RGBA').save('public/tex/win.webp',quality=88,method=6)
    for f in(2,3,4):
        s=[stats[i] for i in range(N) if FAM[i]==f];c=np.mean([a for a,_ in s],0);g=np.mean([b for _,b in s])
        print(f'{f} leaves: mean linear colour {c.round(3).tolist()}, glass {g:.2f}')
    print('public/tex/win.webp',os.path.getsize('public/tex/win.webp'),'bytes')

if bpy:render()
elif __name__=='__main__':pack()
