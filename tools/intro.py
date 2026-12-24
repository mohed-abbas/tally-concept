# Loader films: the camera starts on a few tiles and pulls back to the hero.
#   blender -b -P intro.py -- fourth|week <first> <last> <step> <threads> [scale%]
import sys,os,json,time,math; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from scene import *
from mathutils import Vector,Matrix
a=sys.argv[sys.argv.index('--')+1:]; P.update(json.load(open('final.json')))
name,f0,f1,fs,th=a[0],*map(int,a[1:5]); pct=int(a[5]) if len(a)>5 else 100
X=lambda c:(c+1+P['x0'])*P['dx']; Y=lambda r:P['y0']-r
ss=lambda t:(lambda v:v*v*(3-2*v))(min(1,max(0,t)))
out3=lambda t:1-(1-min(1,max(0,t)))**3
def back(t,s=1.25):
    t=min(1,max(0,t))-1; return 1+(s+1)*t**3+s*t**2
def inout(t):
    t=min(1,max(0,t)); return 8*t**4 if t<.5 else 1-(-2*t+2)**4/2
if name=='fourth':
    own=[(6,-4),(6,-3),(7,-4),(7,-3)]; press=[(0,10),(10,10),(20,10),(32,9)]; PULL=(50,104); mid=((X(-4)+X(-3))/2,(Y(6)+Y(7))/2); pit0,dist0=88.5,12.4
else:
    own=[(4,c) for c in range(-5,2)]; press=[(i*7,8) for i in range(6)]+[(43,10)]; PULL=(60,110); mid=(X(-2),Y(4)); pit0,dist0=34.,12.6
hero=own[-1]; N=PULL[1]
T,ma,mv=build(P); sc=bpy.context.scene; sc.render.threads_mode='FIXED'; sc.render.threads=th
fl=next(o for o in sc.objects if o.type=='MESH' and o.name.startswith('Plane'))
ink=mat('ink',Base_Color=lin((40,33,52)),Roughness=.34,Coat_Weight=.8,Coat_Roughness=.12)
pe,vi=bpy.data.materials['peach'],bpy.data.materials['violet']
def inputs(m): return m.node_tree.nodes['Principled BSDF'].inputs
def blend(m,A,B,t):
    for i,s in enumerate(inputs(m)):
        if s.type in('VALUE','RGBA','VECTOR') and s.name!='IOR':
            x,y=inputs(A)[i].default_value,inputs(B)[i].default_value
            s.default_value=x*(1-t)+y*t if s.type=='VALUE' else [u*(1-t)+v*t for u,v in zip(x,y)]
own_m={}
for k in own:
    me=ma.copy(); m=pe.copy(); g=ma.materials[1].copy(); me.materials[0]=m; me.materials[1]=g; T[k].data=me; own_m[k]=(m,g)
gm=ma.materials[1]; cam=sc.camera
R0=math.radians(pit0); R1=math.radians(P['pitch'])
def camera(t):
    # move and tilt together, the eye travelling on an arc
    e=inout(t); r=R0+(R1-R0)*e
    p0=Vector((mid[0],mid[1]-dist0*math.cos(R0),dist0*math.sin(R0)-0.0)); p1=Vector((0,0,P['camz'])); p=p0.lerp(p1,e); return p,r
def state(f):
    t=(f-PULL[0])/(PULL[1]-PULL[0]-1); p,r=camera(t); cam.location=p; cam.rotation_euler=(math.pi/2-r,0,0)
    for i,k in enumerate(own):
        s,d=press[i]; q=out3((f-s)/d); u=(f-s)/d; dip=.16*math.sin(math.pi*min(1,max(0,u)))*(1 if u<1 else 0)
        rise=0 if k==hero else ss((t-.05)/.4)
        T[k].location.z=-P['press']*((q+dip)*(1-rise)); mix=ss(u*1.15)*(1-rise)
        to=vi if k==hero else (ink if name=='fourth' else pe)
        if name=='week' and k!=hero: to,mix=vi,mix*.42
        m,g=own_m[k]; blend(m,pe,to,mix); blend(g,gm,to,mix)
    c=T[hero].location
    for k,o in T.items():
        if k in own: continue
        d=math.hypot(X(k[1])-c.x,Y(k[0])-c.y); q=back((t-.10-.036*d)/.34); o.location.z=-(P['H']+.02)*(1-q); o.hide_render=t<=0
for f in range(max(0,f0-1),min(N,f1+1)+1):
    state(f)
    for o in [cam]+list(T.values()): o.keyframe_insert('location',frame=f)
    cam.keyframe_insert('rotation_euler',frame=f)
sc.render.use_motion_blur=True; sc.render.motion_blur_shutter=.4
sc.render.resolution_x=1920; sc.render.resolution_y=1200; sc.render.resolution_percentage=pct; sc.render.use_border=False
sc.cycles.samples=20
CROP=dict(fourth=(530,260,910,640),week=(230,360,1210,580))[name]  # before the pull only this part changes
from bpy_extras.object_utils import world_to_camera_view as w2c
if f0==0:
    sc.frame_set(0); bpy.context.view_layer.update(); print('POS',json.dumps([[round(v.x*1440,1),round((1-v.y)*900,1)] for k in own for v in [w2c(sc,cam,Vector((X(k[1]),Y(k[0])-.5,0)))]]))
os.makedirs(name,exist_ok=True)
for f in range(f0,f1+1,fs):
    p=f'{os.getcwd()}/{name}/{f:03d}.png'
    if os.path.exists(p): continue
    still=0<f<=PULL[0]; sc.render.resolution_percentage=pct if len(a)>5 else (100 if f<=PULL[0] else 75)
    sc.render.use_border=sc.render.use_crop_to_border=still
    if still: sc.render.border_min_x,sc.render.border_max_x,sc.render.border_min_y,sc.render.border_max_y=CROP[0]/1440,CROP[2]/1440,1-CROP[3]/900,1-CROP[1]/900
    sc.frame_set(f); state(f); sc.render.filepath=p[:-4]+'.tmp.png'; t0=time.time(); bpy.ops.render.render(write_still=True); os.rename(p[:-4]+'.tmp.png',p); print('RENDER',name,f,round(time.time()-t0,1),flush=True)
print('DONE',name,N)
