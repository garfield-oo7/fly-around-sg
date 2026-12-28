"""A wall of real plants, seen straight on: public/tex/wall-c.webp (colour, light left out) and wall-n.webp (relief). Repeats every 3 m.
Scanned CC0 plants from Poly Haven (data/raw/polyhaven, fetched with get.py), scattered leaning off a wall and rendered flat.
/Applications/Blender.app/Contents/MacOS/Blender -b --python scripts/assets/livingwall.py -- <raw> <out>"""
import bpy,sys,random,math,mathutils
raw,out=sys.argv[sys.argv.index('--')+1:][:2];bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;random.seed(4)
PL={'fern_02':(9,.75),'shrub_01':(4,.6),'shrub_02':(6,.6),'shrub_03':(6,.6),'shrub_04':(6,.6),'anthurium_botany_01':(8,.6),'calathea_orbifolia_01':(6,.55),'periwinkle_plant':(8,.6),'nettle_plant':(5,.6),'weed_plant_02':(5,.5),'celandine_01':(8,.45)}
lib=[]
for n,(k,size) in PL.items():
    before=set(S.objects);bpy.ops.import_scene.gltf(filepath=f'{raw}/{n}/{n}.gltf');new=[o for o in S.objects if o not in before and o.type=='MESH']
    for o in new:
        o.data.transform(o.matrix_world);o.parent=None;o.matrix_world=mathutils.Matrix();b=[mathutils.Vector(c) for c in o.bound_box];lo=[min(v[i] for v in b) for i in range(3)];hi=[max(v[i] for v in b) for i in range(3)]
        w=max(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]);o.data.transform(mathutils.Matrix.Translation((-(lo[0]+hi[0])/2,-(lo[1]+hi[1])/2,-lo[2])));o.data.transform(mathutils.Matrix.Scale(size/w,4));o.hide_render=True;lib.append((o,k/len(new)))
    print('PLANT',n,len(new))
W=3.0
def put(o,x,z,s,q,d):
    for dx in(-W,0,W):
        for dz in(-W,0,W):
            X,Z=x+dx,z+dz
            if -W*.5-.7<X<W*.5+.7 and -W*.5-.7<Z<W*.5+.7:
                c=o.copy();c.hide_render=False;S.collection.objects.link(c);c.matrix_world=mathutils.Matrix.Translation((X,d,Z))@q@mathutils.Matrix.Scale(s,4)
objs=[o for o,_ in lib];wt=[k for _,k in lib]
# Same plants grow in drifts, as planters do.
drift=[(random.uniform(-W/2,W/2),random.uniform(-W/2,W/2),random.choices(objs,wt)[0]) for _ in range(26)]
for i in range(900):
    x,z=random.uniform(-W/2,W/2),random.uniform(-W/2,W/2);near=lambda p:min(abs(p[0]-x),W-abs(p[0]-x))**2+min(abs(p[1]-z),W-abs(p[1]-z))**2
    o=min(drift,key=near)[2] if random.random()<.78 else random.choices(objs,wt)[0]
    # Up is out of the wall (-y) and a little up.
    out_=mathutils.Vector((random.uniform(-.5,.5),-1,random.uniform(.0,.9))).normalized();q=(out_.to_track_quat('Z','Y')@mathutils.Quaternion((0,0,1),random.uniform(0,6.28))).to_matrix().to_4x4()
    put(o,x,z,random.uniform(.55,1.15),q,random.uniform(-.02,.10))
bpy.ops.mesh.primitive_plane_add(size=8,location=(0,.16,0),rotation=(math.pi/2,0,0));bk=bpy.context.object;m=bpy.data.materials.new('soil');m.use_nodes=True;next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Base Color'].default_value=(.018,.022,.010,1);bk.data.materials.append(m)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));S.collection.objects.link(cam);cam.data.type='ORTHO';cam.data.ortho_scale=W;cam.location=(0,-4,0);cam.rotation_euler=(math.pi/2,0,0);S.camera=cam
S.render.resolution_x=S.render.resolution_y=1024;S.render.engine='CYCLES';S.cycles.samples=64;p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='METAL';p.get_devices();[setattr(d,'use',True) for d in p.devices];S.cycles.device='GPU'
S.cycles.transparent_max_bounces=32;S.view_settings.view_transform='Raw'
vl=S.view_layers[0];vl.use_pass_diffuse_color=True;vl.use_pass_normal=True;vl.use_pass_z=True
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1)
S.render.image_settings.media_type='MULTI_LAYER_IMAGE';S.render.image_settings.file_format='OPEN_EXR_MULTILAYER'
S.render.filepath=out;bpy.ops.render.render(write_still=True);print('WROTE',out)
