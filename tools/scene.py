import bpy, math, sys, json, os
import numpy as np
P=dict(dx=1.0,W=.84,R=.27,bt=.15,bz=.12,lip=70,groove=(120,72,62),lr=.008,crease=.125,cg=.02,cw=.016,H=.325,bb=.11,press=.147,
  focal=36.47,pitch=16.28,camz=4.073,x0=-.2575,y0=13.51,
  peach=(247,186,150),peachR=.42,sss=.25,coat=.25,coatR=.25,
  violet=(112,82,250),emis=1.0,emisC=(98,66,250),vcoat=1.0,vcoatR=.08,vrough=.3,
  floor=(255,236,226),floorR=.7,
  world=(255,240,234),worldS=.62, key=260, back=5.0, backElev=(13,38),backAz=16.5,low=.012,front=0.0,view='Khronos PBR Neutral',expo=0.0)
def lin(c): return tuple(((v/255)/12.92 if v/255<=.04045 else ((v/255+.055)/1.055)**2.4) for v in c)
LIT=[(7,-3),(6,-3),(6,-2),(6,-1),(5,-1),(4,-1),(4,0),(4,1),(3,1),(2,1),(2,2),(1,2),(1,3),(0,3)]
def mat(name,**k):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    for n,v in k.items():
        s=b.inputs[n.replace('_',' ')]; s.default_value=(*v,1) if isinstance(v,tuple) and len(s.default_value)==4 else v
    return m
def tile_mesh(p):
    prof=[]; h=p['W']/2
    am=math.radians(p['lip']); sm,cm=math.sin(am),1-math.cos(am)
    for a in np.linspace(0,am,16): prof.append((p['bt']*(1-math.sin(a)/sm),-p['bz']*(1-math.cos(a))/cm))  # top bevel
    zc=-p['crease']
    prof+= [(0,zc-.001),(p['lr']*.3,zc-.007),(p['cg'],zc-.004),(p['cg'],zc-p['cw']),(p['low'],zc-p['cw']-.002)]
    zb=-p['H']; z1=zb+p['bb']; zc=zc
    for a in np.linspace(0,math.pi/2,12): prof.append((p['low']+p['bb']*(1-math.cos(a)),z1-p['bb']*math.sin(a)))
    # inner top rings, very slightly domed
    N=26; vs=[];fs=[]
    def ring(ins,z,sc=1.0):
        w=(h-ins); r=max(p['R']-ins,.03); pts=[]
        for q in range(4):
            cx=(w-r)*(1 if q in(0,3) else -1); cy=(w-r)*(1 if q in(0,1) else -1)
            for t in np.linspace(0,math.pi/2,N): 
                a=t+q*math.pi/2; pts.append((sc*(cx+r*math.cos(a)),sc*(cy+r*math.sin(a)),z))
        return pts
    rings=[ring(p['bt'],.004*(1-s*s)*1.0,s) for s in (.02,.35,.7,.9)]
    rings+=[ring(i,z) for i,z in prof]
    M=4*N
    for r in rings: vs+=r
    for k in range(len(rings)-1):
        for j in range(M):
            a=k*M+j;b=k*M+(j+1)%M; fs.append((a,a+M,b+M,b))
    fs.append(tuple(range(M)))
    fs.append(tuple(reversed(range((len(rings)-1)*M,len(rings)*M))))
    me=bpy.data.meshes.new('tile'); me.from_pydata(vs,[],fs); me.validate(); me.update()
    g0=len(rings)-12-3; gr=set(range(g0*M-M,(g0+2)*M))
    for f in me.polygons:
        f.use_smooth=True; f.material_index=1 if f.index in gr else 0
    return me
def build(p):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
    A=mat('peach',Base_Color=lin(p['peach']),Roughness=p['peachR'],Subsurface_Weight=p['sss'],Subsurface_Radius=(.12,.05,.03),Coat_Weight=p['coat'],Coat_Roughness=p['coatR'])
    A.node_tree.nodes['Principled BSDF'].inputs['Subsurface Scale'].default_value=1.0
    V=mat('violet',Base_Color=lin(p['violet']),Roughness=p['vrough'],Emission_Color=lin(p['emisC']),Emission_Strength=p['emis'],Coat_Weight=p['vcoat'],Coat_Roughness=p['vcoatR'])
    F=mat('floor',Base_Color=lin(p['floor']),Roughness=p['floorR'])
    ma=tile_mesh(p); ma.materials.append(A); ma.materials.append(mat('groove',Base_Color=lin(p['groove']),Roughness=.6)); mv=ma.copy(); mv.materials[0]=V; mv.materials[1]=V
    T={}
    for r in range(-0,11):
        for c in range(-12,13):
            o=bpy.data.objects.new(f't{r}_{c}',ma); o.location=((c+1+p['x0'])*p['dx'],p['y0']-r,0); sc.collection.objects.link(o); T[(r,c)]=o
    bpy.ops.mesh.primitive_plane_add(size=1); f=bpy.context.object; f.data.materials.append(F)
    yb=p['y0']+.5; f.scale=(60,40,1); f.location=(0,yb-20,-p['H'])
    cam=bpy.data.cameras.new('c'); cam.lens=p['focal']; cam.sensor_width=36; co=bpy.data.objects.new('c',cam); co.location=(0,0,p['camz']); co.rotation_euler=(math.radians(90-p['pitch']),0,0); sc.collection.objects.link(co); sc.camera=co
    w=bpy.data.worlds.new('w'); w.use_nodes=True; sc.world=w; bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=(*lin(p['world']),1); bg.inputs[1].default_value=p['worldS']
    # big soft box behind the horizon: the crisp window reflected in the glass tiles
    e0,e1=[math.tan(math.radians(a)) for a in p['backElev']]; d=26
    l=bpy.data.lights.new('back','AREA'); l.shape='RECTANGLE'; l.size=2*d*math.tan(math.radians(p['backAz'])); l.size_y=d*(e1-e0); l.energy=p['back']*l.size*l.size_y; l.color=lin((255,246,240))
    lo=bpy.data.objects.new('back',l); lo.location=(0,8+d,d*(e0+e1)/2); lo.rotation_euler=(math.radians(-90),0,0); lo.visible_camera=False; sc.collection.objects.link(lo)
    k=bpy.data.lights.new('key','AREA'); k.shape='DISK'; k.size=9; k.energy=p['key']*10; k.color=lin((255,240,228))
    ko=bpy.data.objects.new('key',k); ko.location=(-3,12,11); ko.rotation_euler=(math.radians(-20),math.radians(-12),0); ko.visible_glossy=False; sc.collection.objects.link(ko)
    if p['front']:
        q=bpy.data.lights.new('front','AREA'); q.shape='RECTANGLE'; q.size=10; q.size_y=2.5; q.energy=p['front']*25; qo=bpy.data.objects.new('front',q); qo.location=(-1,-2.5,9); 
        from mathutils import Vector; qo.rotation_euler=(Vector((0,9,0))-qo.location).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(qo)
    sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.use_denoising=True; sc.cycles.denoiser='OPENIMAGEDENOISE'; sc.cycles.max_bounces=4; sc.cycles.use_adaptive_sampling=True; sc.cycles.adaptive_threshold=.03; sc.cycles.seed=1
    sc.render.film_transparent=True; sc.view_settings.view_transform=p['view']; sc.view_settings.exposure=p['expo']; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
    sc.render.resolution_x=2880; sc.render.resolution_y=1800; sc.render.use_persistent_data=True
    return T,ma,mv
def setlit(T,ma,mv,p,lit,part={}):
    for k,o in T.items():
        on=k in lit; o.data=mv if on else ma; o.location.z=-p['press'] if on else 0
def render(path,samples=48,pct=50,box=(0,860,2880,1800)):
    sc=bpy.context.scene; sc.cycles.samples=samples; sc.render.resolution_percentage=pct
    sc.render.use_border=True; sc.render.use_crop_to_border=True
    x0,y0,x1,y1=box; sc.render.border_min_x=x0/2880; sc.render.border_max_x=x1/2880; sc.render.border_min_y=1-y1/1800; sc.render.border_max_y=1-y0/1800
    sc.render.filepath=path; bpy.ops.render.render(write_still=True)
