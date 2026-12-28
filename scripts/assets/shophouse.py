# Upper-floor windows of Singapore shophouses, modelled and rendered, not painted. Two steps:
#   RAW=<dir> blender -b --python scripts/assets/shophouse.py   models four window designs in three states, renders each to <dir>/s<i>-{m,s,n}.npy
#   RAW=<dir> python3 scripts/assets/shophouse.py               packs them into public/tex/shophouse-{m,s}.webp (needs pillow and numpy)
# One cell is one window of a shophouse front, 1.73 m by 3.9 m, the wall round it included: a real opening in a 25 cm wall with full-height
# louvred timber shutters, a fanlight with tracery, sill, hood and mouldings. Designs: 0 segmental fanlight with sunburst bars and a low
# balustrade, 1 square head with a transom of bars in a moulded surround under a cornice, 2 round arch with keystone and ring tracery,
# 3 square head, panelled shutters, a vent panel over the window and vase balusters under the sill. States: 0 shut, 1 one leaf in, 2 both in.
# The game keeps each house's own paint, so a cell holds no colour. m: how much of each pixel is wall paint, shutter and trim (what is left is
# the dark of the room). s: how much of a uniform sky reaches it, then the relief's normal across and up.
import os,math,random
RAW=os.environ.get('RAW','data/raw/shophouse');W,H=1.73,3.9;RX,RY=256,576;D=4;S=3
# The opening in cell units, where the game's shader and its sills and hoods expect it.
OX0,OX1,OY0,OY1=.17,.83,.16,.80
try:
    import bpy
except ImportError:
    bpy=None

def render():
    import bmesh,numpy as np
    os.makedirs(RAW,exist_ok=True)
    def mat(name,col):
        m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;[nt.nodes.remove(n) for n in list(nt.nodes)]
        e=nt.nodes.new('ShaderNodeEmission');e.inputs[0].default_value=(*col,1);o=nt.nodes.new('ShaderNodeOutputMaterial');nt.links.new(e.outputs[0],o.inputs[0]);return m
    def white():
        m=bpy.data.materials.new('white');m.use_nodes=True;nt=m.node_tree;[nt.nodes.remove(n) for n in list(nt.nodes)]
        d=nt.nodes.new('ShaderNodeBsdfDiffuse');d.inputs[0].default_value=(.8,.8,.8,1);o=nt.nodes.new('ShaderNodeOutputMaterial');nt.links.new(d.outputs[0],o.inputs[0]);return m
    def normal():
        m=bpy.data.materials.new('normal');m.use_nodes=True;nt=m.node_tree;[nt.nodes.remove(n) for n in list(nt.nodes)]
        g=nt.nodes.new('ShaderNodeNewGeometry');v=nt.nodes.new('ShaderNodeVectorMath');v.operation='MULTIPLY_ADD';v.inputs[1].default_value=(.5,.5,.5);v.inputs[2].default_value=(.5,.5,.5)
        e=nt.nodes.new('ShaderNodeEmission');o=nt.nodes.new('ShaderNodeOutputMaterial');nt.links.new(g.outputs['Normal'],v.inputs[0]);nt.links.new(v.outputs[0],e.inputs[0]);nt.links.new(e.outputs[0],o.inputs[0]);return m
    def obj(bm,m,name):
        me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);o.data.materials.append(m);return o
    def box(x0,x1,y0,y1,z0,z1,m,name='b'):
        bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=((x1-x0),(y1-y0),(z1-z0)),verts=bm.verts);bmesh.ops.translate(bm,vec=((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),verts=bm.verts);return obj(bm,m,name)
    def cyl(x,z,r,y0,y1,m,v=48,name='c'):
        """A disc facing the camera: axis along y."""
        bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=v,radius1=r,radius2=r,depth=y1-y0);from mathutils import Matrix;bmesh.ops.transform(bm,matrix=Matrix.Rotation(math.pi/2,4,'X'),verts=bm.verts);bmesh.ops.translate(bm,vec=(x,(y0+y1)/2,z),verts=bm.verts);return obj(bm,m,name)
    def post(x,z0,z1,r,y,m,v=12,vase=False):
        """An upright round baluster, swelling in the lower third if `vase`."""
        bm=bmesh.new();n=10;rings=[]
        for i in range(n+1):
            t=i/n;k=r*(1+.9*math.exp(-((t-.36)/.16)**2)-.25*math.exp(-((t-.8)/.08)**2)) if vase else r;z=z0+(z1-z0)*t
            rings.append([bm.verts.new((x+k*math.cos(a*2*math.pi/v),y+k*math.sin(a*2*math.pi/v),z)) for a in range(v)])
        for a,b in zip(rings,rings[1:]):
            for j in range(v):bm.faces.new((a[j],a[(j+1)%v],b[(j+1)%v],b[j]))
        return obj(bm,m,'post')
    def boolean(target,cutter,op='DIFFERENCE'):
        md=target.modifiers.new('k','BOOLEAN');md.operation=op;md.object=cutter;md.solver='EXACT'
        bpy.context.view_layer.objects.active=target;bpy.ops.object.modifier_apply(modifier=md.name);bpy.data.objects.remove(cutter)
    def turn(o,pivot,angle,axis='Z'):
        from mathutils import Matrix,Vector
        M=Matrix.Translation(Vector(pivot))@Matrix.Rotation(angle,4,axis)@Matrix.Translation(-Vector(pivot));o.data.transform(M)
    for d in range(D):
        for s in range(S):
            bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;rnd=random.Random(d*7+s)
            PAINT=mat('paint',(1,0,0));SHUT=mat('shutter',(0,1,0));TRIM=mat('trim',(0,0,1));DARK=mat('dark',(0,0,0))
            ox0,ox1,oy0,oy1=OX0*W,OX1*W,OY0*H,OY1*H;ow=ox1-ox0;cx=(ox0+ox1)/2;R=ow/2
            fy=oy1-(R if d==2 else .27 if d==0 else .5 if d==1 else 0)
            # The wall, 25 cm thick, the opening cut through. y grows into the house; the camera looks from -y.
            wall=box(-.4,W+.4,0,.25,-.3,H+.3,PAINT,'wall')
            hole=box(ox0,ox1,-1,1,oy0,fy+.002,PAINT,'hole')
            if d==2:arch=cyl(cx,fy,R,-1,1,PAINT,64,'arch')
            elif d==0:
                rise=oy1-fy;rr=(R*R+rise*rise)/(2*rise);arch=cyl(cx,oy1-rr,rr,-1,1,PAINT,96,'arch');boolean(arch,box(ox0,ox1,-1.2,1.2,fy-.01,oy1+.01,PAINT,'k'),'INTERSECT')
            else:arch=box(ox0,ox1,-1,1,fy,oy1,PAINT,'top')
            boolean(hole,arch,'UNION');boolean(wall,hole)
            # The room behind: dark.
            box(-1,W+1,2.4,2.6,-1,H+1,DARK,'room');box(-1,W+1,.25,2.6,-1,oy0-.01,DARK,'floor')
            fd=.11
            # The fanlight: a frame across, tracery over dark glass.
            if d!=3:
                box(ox0,ox1,fd-.02,fd+.06,fy-.04,fy+.05,SHUT,'transom')
                if d==1:
                    for i in range(4):x=ox0+(i+1)*ow/5;box(x-.02,x+.02,fd,fd+.04,fy,oy1,TRIM,'bar')
                    box(ox0,ox1,fd,fd+.04,(fy+oy1)/2-.015,(fy+oy1)/2+.015,TRIM,'bar')
                else:
                    n=7 if d==0 else 9;base=fy if d==2 else fy
                    for i in range(n):
                        a=math.pi*(i+1)/(n+1);o=box(-.016,.016,fd,fd+.04,0,R*1.3,TRIM,'ray');turn(o,(0,0,0),math.pi/2-a,'Y');o.location=(cx,0,base)
                    hub=cyl(cx,base,R*.24,fd-.01,fd+.05,TRIM,32,'hub');boolean(hub,box(ox0-1,ox1+1,-1,1,base-2,base,TRIM,'c'))
                    if d==2:
                        for rr in(R*.55,R*.82):
                            t=cyl(cx,fy,rr+.018,fd,fd+.04,TRIM,64,'ring');boolean(t,cyl(cx,fy,rr-.018,-1,1,TRIM,64,'rc'));boolean(t,box(ox0-1,ox1+1,-1,1,fy-2,fy,TRIM,'c'))
            # Shutters: two leaves of louvres in a frame, hung at the jambs, swinging into the room.
            sh=fy-oy0-.05 if d!=3 else oy1-oy0-.04;lw=ow/2-.006;panel=d==3
            def leaf(sideL,ang):
                t=.06;y0=fd;y1=fd+.045;x0=ox0+.004 if sideL else cx+.002;x1=x0+lw;z0=oy0+.01;parts=[]
                parts+=[box(x0,x0+t,y0,y1,z0,z0+sh,SHUT,'st'),box(x1-t,x1,y0,y1,z0,z0+sh,SHUT,'st')]
                mid=z0+sh*(.42 if panel else .5)
                for z in(z0,mid-.04,z0+sh-.08):parts.append(box(x0+t-.001,x1-t+.001,y0+.003,y1-.003,z,z+.08,SHUT,'rail'))
                if panel:
                    parts.append(box(x0+t,x1-t,y0+.015,y0+.03,z0+.08,mid-.04,SHUT,'pan'));parts.append(box(x0+t+.05,x1-t-.05,y0+.005,y0+.015,z0+.14,mid-.1,SHUT,'raised'))
                spans=[(mid+.04,z0+sh-.08)] if panel else [(z0+.08,mid-.04),(mid+.04,z0+sh-.08)]
                for a,b in spans:
                    z=a+.03
                    while z<b-.02:
                        if rnd.random()>.025:
                            # Hand-made and old: each slat at its own angle, now and then one missing.
                            o=box(x0+t,x1-t,-.004,.004,-.028,.028,SHUT,'slat');turn(o,(0,0,0),math.radians(-50+rnd.gauss(0,4)),'X');o.location=(0,(y0+y1)/2,z);parts.append(o)
                        z+=.05
                for o in parts:
                    o.data.transform(__import__('mathutils').Matrix.Translation(o.location));o.location=(0,0,0)
                    turn(o,(x0 if sideL else x1,fd+.02,0),math.radians(ang)*(1 if sideL else -1))
            angL,angR=[(0,0),(0,58),(74,80)][s]
            leaf(True,angL);leaf(False,angR)
            if s>0:box(ox0,ox1,.2,.23,oy0,oy0+.05,SHUT,'cill')
            # A low balustrade across the bottom of the opening, in front of the shutters.
            if d in(0,2):
                box(ox0,ox1,.0,.07,oy0+.60,oy0+.66,TRIM,'hand');box(ox0,ox1,.0,.07,oy0,oy0+.05,TRIM,'foot')
                n=int(ow/.12)
                for i in range(n):post(ox0+(i+.5)*ow/n,oy0+.05,oy0+.60,.022,.035,TRIM,12,True)
            # Sill on brackets, and the surround.
            box(ox0-.12,ox1+.12,-.1,0,oy0-.07,oy0,TRIM,'sill');box(ox0-.07,ox1+.07,-.06,0,oy0-.14,oy0-.07,TRIM,'sill2')
            for x in(ox0-.04,ox1-.04):box(x,x+.08,-.08,0,oy0-.32,oy0-.07,TRIM,'bracket')
            if d==1:
                for a,b in((ox0-.12,ox0),(ox1,ox1+.12)):box(a,b,-.05,0,oy0,oy1,TRIM,'jamb')
                box(ox0-.12,ox1+.12,-.05,0,oy1,oy1+.12,TRIM,'head');box(ox0-.24,ox1+.24,-.16,0,oy1+.12,oy1+.24,TRIM,'cornice');box(ox0-.2,ox1+.2,-.11,0,oy1+.24,oy1+.3,TRIM,'cornice2')
                box(ox0+.05,ox1-.05,-.025,0,oy0-.58,oy0-.22,TRIM,'panel');box(ox0+.11,ox1-.11,-.04,0,oy0-.52,oy0-.28,TRIM,'panel2')
            elif d==3:
                for a,b in((ox0-.1,ox0),(ox1,ox1+.1)):box(a,b,-.04,0,oy0,oy1,TRIM,'jamb')
                box(ox0-.2,ox1+.2,-.16,0,oy1+.02,oy1+.13,TRIM,'hood');box(ox0-.15,ox1+.15,-.07,0,oy1+.13,oy1+.18,TRIM,'hood2')
                vy0,vy1=oy1+.3,oy1+.6;pan=box(ox0,ox1,-.04,0,vy0,vy1,TRIM,'vent')
                for i in range(7):
                    for j in range(3):x=ox0+.07+i*(ow-.14)/7+.01;z=vy0+.05+j*.085;boolean(pan,box(x,x+.07,-.5,.5,z,z+.055,TRIM,'h'))
                box(ox0,ox1,.0,.04,vy0,vy1,DARK,'ventback')
                by0,by1=oy0-.66,oy0-.2;box(ox0-.06,ox1+.06,-.06,0,by0-.06,by0,TRIM,'bpb');box(ox0,ox1,.0,.02,by0,by1,DARK,'bpd')
                for i in range(9):post(ox0+(i+.5)*ow/9,by0,by1,.026,-.035,TRIM,12,True)
            else:
                if d==2:
                    a=cyl(cx,fy,R+.14,-.07,0,TRIM,64,'arch');boolean(a,cyl(cx,fy,R,-.5,.5,TRIM,64,'ac'));boolean(a,box(ox0-1,ox1+1,-1,1,fy-2,fy,TRIM,'c'))
                    box(cx-.09,cx+.09,-.11,0,fy+R-.03,fy+R+.2,TRIM,'key')
                    for a_,b_ in((ox0-.12,ox0),(ox1,ox1+.12)):box(a_,b_,-.05,0,oy0,fy,TRIM,'jamb')
                    for a_,b_ in((ox0-.18,ox0+.005),(ox1-.005,ox1+.18)):box(a_,b_,-.09,0,fy-.12,fy,TRIM,'impost')
                else:
                    rise=oy1-fy;rr=(R*R+rise*rise)/(2*rise);a=cyl(cx,oy1-rr,rr+.13,-.06,0,TRIM,128,'arch');boolean(a,cyl(cx,oy1-rr,rr,-.5,.5,TRIM,128,'ac'))
                    boolean(a,box(ox0-1,ox1+1,-1,1,-5,fy,TRIM,'c'));boolean(a,box(-5,ox0-.13,-1,1,-5,10,TRIM,'c'));boolean(a,box(ox1+.13,10,-1,1,-5,10,TRIM,'c'))
                    box(cx-.08,cx+.08,-.09,0,oy1-.03,oy1+.16,TRIM,'key')
                    for a_,b_ in((ox0-.13,ox0),(ox1,ox1+.13)):box(a_,b_,-.045,0,oy0,fy,TRIM,'jamb')
                box(ox0+.05,ox1-.05,-.025,0,oy0-.56,oy0-.22,TRIM,'panel');box(ox0+.1,ox1-.1,-.035,0,oy0-.51,oy0-.27,TRIM,'panel2')
            # String course at the floor line.
            box(-.4,W+.4,-.08,0,-.04,.14,TRIM,'string');box(-.4,W+.4,-.05,0,.14,.2,TRIM,'string2')
            cam=bpy.data.cameras.new('cam');cam.type='ORTHO';cam.ortho_scale=H;co=bpy.data.objects.new('cam',cam);sc.collection.objects.link(co);co.location=(W/2,-10,H/2);co.rotation_euler=(math.pi/2,0,0);sc.camera=co
            sc.render.resolution_x=RX;sc.render.resolution_y=RY
            try:sc.render.engine='CYCLES'
            except TypeError as e:print('engine',e)
            sc.cycles.use_denoising=False;sc.cycles.device='CPU';sc.render.filter_size=1.0;sc.view_settings.view_transform='Standard'
            w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND')
            sc.render.image_settings.file_format='OPEN_EXR';sc.render.image_settings.color_depth='32'
            out={}
            for k,override,sky,spp,bounce in(('m',None,0,24,0),('s',white(),1,160,3),('n',normal(),0,16,0)):
                sc.view_layers[0].material_override=override;bg.inputs[0].default_value=(1,1,1,1);bg.inputs[1].default_value=sky;sc.cycles.samples=spp;sc.cycles.max_bounces=bounce
                p=f'{RAW}/s{d*S+s}-{k}.exr';sc.render.filepath=p;bpy.ops.render.render(write_still=True)
                im=bpy.data.images.load(p);a=np.array(im.pixels[:],np.float32).reshape(RY,RX,4)[::-1,:,:3];np.save(p[:-4]+'.npy',a);bpy.data.images.remove(im)
            print('rendered',d,s,flush=True)

def pack():
    import numpy as np
    from PIL import Image
    n=D*S;C=4;M=np.zeros((RY*math.ceil(n/C),RX*C,3),np.float32);Sh=np.zeros_like(M);rng=np.random.default_rng(7)
    # The shade of a plain wall facing out: what the game counts as 1.
    ref=None
    for i in range(n):
        m=np.load(f'{RAW}/s{i}-m.npy');s=np.load(f'{RAW}/s{i}-s.npy');nn=np.load(f'{RAW}/s{i}-n.npy')
        lum=s.mean(2)/.8;paint=m[:,:,0]
        if ref is None:ref=np.median(lum[paint>.98])
        lum=np.clip(lum/ref,0,1.25)
        # Rain runs off each sill and leaves a grey stain under it; damp rises a little from the floor line.
        ys,xs=np.mgrid[0:RY,0:RX]/np.array([RY,RX])[:,None,None]
        sill=1-(OY0-.02);streak=np.zeros((RY,RX),np.float32)
        cols=rng.random(RX//4).repeat(4)[:RX];cols=np.convolve(cols,np.ones(9)/9,'same')
        below=np.clip((ys-sill)/.25,0,1)*(ys>sill)*((xs>OX0-.05)&(xs<OX1+.05))
        streak+=below*np.exp(-((ys-sill)/.22))*(.5+.8*cols[None,:])*.22
        streak+=np.clip(1-ys/ .045,0,1)*.0
        lum=lum*(1-streak*(paint+m[:,:,2]))
        y,x=i//C*RY,i%C*RX
        M[y:y+RY,x:x+RX]=np.clip(m,0,1);Sh[y:y+RY,x:x+RX]=np.dstack([np.clip(lum/1.25,0,1),np.clip(nn[:,:,0],0,1),np.clip(nn[:,:,2],0,1)])
    Image.fromarray((M*255+.5).astype(np.uint8)).save('public/tex/shophouse-m.webp',quality=88,method=6)
    Image.fromarray((Sh*255+.5).astype(np.uint8)).save('public/tex/shophouse-s.webp',quality=88,method=6)
    print('ref',ref,'sizes',os.path.getsize('public/tex/shophouse-m.webp'),os.path.getsize('public/tex/shophouse-s.webp'))

if bpy:render()
elif __name__=='__main__':pack()
