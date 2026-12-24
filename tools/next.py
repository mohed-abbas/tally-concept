# The section after the hero, three versions. Each film starts on the hero's own frame and moves with the scroll.
#   blender -b -P next.py -- board|missed|hundred <first> <last> <step> <threads> [scale%] [samples]
import sys,os,json,time,math; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from scene import *
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as w2c
a=sys.argv[sys.argv.index('--')+1:]; P.update(json.load(open('final.json')))
name=a[0]; f0,f1,fs=[float(v) if '.' in v else int(v) for v in a[1:4]]; th=int(a[4]); pct=int(a[5]) if len(a)>5 else 70; spp=int(a[6]) if len(a)>6 else 12
X=lambda c:(c+1+P['x0'])*P['dx']; Y=lambda r:P['y0']-r
cl=lambda v:min(1,max(0,v)); ss=lambda t:cl(t)**2*(3-2*cl(t)); out3=lambda t:1-(1-cl(t))**3; mixf=lambda x,y,t:x+(y-x)*t
def back(t,s=1.25): t=cl(t)-1; return 1+(s+1)*t**3+s*t**2
def inout(t): t=cl(t); return 4*t**3 if t<.5 else 1-(-2*t+2)**3/2
def dip(u): return .16*math.sin(math.pi*u) if 0<u<1 else 0
T,ma,mv=build(P); sc=bpy.context.scene; sc.render.threads_mode='FIXED'; sc.render.threads=th; cam=sc.camera; D=bpy.data
floor=next(o for o in sc.objects if o.type=='MESH' and o.name.startswith('Plane'))
pe,vi,gm=D.materials['peach'],D.materials['violet'],ma.materials[1]
for l in ('back','key','front'):
    if l in D.objects: D.objects[l].visible_camera=False
def inputs(m): return m.node_tree.nodes['Principled BSDF'].inputs
def blend(m,A,B,t):
    for i,s in enumerate(inputs(m)):
        if s.type in('VALUE','RGBA','VECTOR') and s.name!='IOR':
            x,y=inputs(A)[i].default_value,inputs(B)[i].default_value
            s.default_value=x*(1-t)+y*t if s.type=='VALUE' else [u*(1-t)+v*t for u,v in zip(x,y)]
mats={}
def own(k):
    me=ma.copy(); m,g=pe.copy(),gm.copy(); me.materials[0]=m; me.materials[1]=g; T[k].data=me; mats[k]=(m,g,[None])
def tint(k,t):
    m,g,was=mats[k]
    if was[0]!=t: was[0]=t; blend(m,pe,vi,t); blend(g,gm,vi,t)
def aim(target,dist,pitch): return Vector(target)+Vector((0,-dist*math.cos(pitch),dist*math.sin(pitch)))
HERO=(Vector((0,0,P['camz'])),math.radians(P['pitch']))
def place(p,r,sx=0,sy=0): cam.location=p; cam.rotation_euler=(math.pi/2-r,0,0); cam.data.shift_x=sx; cam.data.shift_y=sy
FRIEND=.42; pr=P['press']

if name=='board':
    # Four people, seven days. The field sinks away around them as the camera rises.
    N,RISE,HOLD=152,46,98; R=[4,5,6,7]; C=list(range(-4,3)); YOU=7; TODAY=(YOU,C[3])
    cells=[(r,c) for r in R for c in C]
    for k in set(cells)|set(LIT): own(k)
    when={}
    for d in range(3):
        for i,r in enumerate([(4,6,7,5),(6,4,5,7),(5,7,4,6)][d]): when[(r,C[d])]=50+d*11+i*2.5
    for i,r in enumerate((6,4,5)): when[(r,C[3])]=84+i*2.5
    when[TODAY]=HOLD+1
    for d in range(4,7):
        for i,r in enumerate([(7,4,6,5),(5,6,7,4),(4,7,5,6)][d-4]): when[(r,C[d])]=109+(d-4)*7+i*1.6
    mid=Vector((X(C[3]),Y(5.5),0)); PIT=math.radians(84); DIST=14.25
    def state(f):
        u=1-f/RISE; e=inout(1-u)
        place(HERO[0].lerp(aim(mid,DIST,PIT),e),mixf(HERO[1],PIT,e),mixf(0,-268/1440,e),mixf(0,.012,e))
        for k,o in T.items():
            if k in cells:
                lit0=(1-ss((1-u)/.4)) if k in LIT else 0; q=(f-when[k])/9; m=ss(q*1.15); z=out3(q)+dip(q)
                full=1 if k[0]==YOU else FRIEND
                if f>132: full=mixf(full,1,ss((f-132-(k[1]-C[0]+(7-k[0]))*1.0)/8))
                o.location.z=-pr*max(z,lit0); tint(k,max(m*full,lit0))
            else:
                d=math.hypot(X(k[1])-mid.x,Y(k[0])-mid.y); q=back((u-.10-.036*d)/.34)
                if k in LIT: tint(k,1)
                o.location.z=-(P['H']+.02)*(1-q)-(pr*cl(q) if k in LIT else 0); o.hide_render=u<=0 or q<=0
    points=lambda:dict(cells=[[(r,c),(X(c),Y(r),0)] for r,c in cells])

if name=='missed':
    # The field flows towards you along the streak, evening falls, and one tile is still up.
    N,HOLD=126,80; GAP=(-9,0)
    way=[(-1,3),(-1,2),(-2,2),(-3,2),(-3,1),(-4,1),(-5,1),(-5,0),(-6,0),(-7,0),(-8,0)]; on=[(-10,0),(-11,0),(-11,1),(-12,1),(-13,1),(-13,2),(-14,2)]
    for r in range(-22,0):
        for c in range(-12,13): o=D.objects.new(f't{r}_{c}',ma); sc.collection.objects.link(o); T[(r,c)]=o
    for k in [*LIT,*way,GAP,*on]: own(k)
    S=P['y0']+9-8.5; when={k:4+i*5.2 for i,k in enumerate(way)}; when[GAP]=HOLD+1; when.update({k:HOLD+13+i*4.4 for i,k in enumerate(on)})
    bg=next(n for n in sc.world.node_tree.nodes if n.type=='BACKGROUND'); W0,W1=lin(P['world']),lin((112,100,214))
    e0={l:D.lights[l].energy for l in ('back','front')}; em=inputs(vi)['Emission Strength'].default_value
    lamp=D.lights.new('lamp','SPOT'); lamp.spot_size=math.radians(36); lamp.spot_blend=1; lamp.shadow_soft_size=.25; lamp.color=lin((255,196,150)); lo=D.objects.new('lamp',lamp); lo.location=(0,8.12,3.4); lo.visible_camera=False; lo.visible_glossy=False; sc.collection.objects.link(lo)
    dusk=lambda f:ss((f-50)/26)*(1-ss((f-HOLD-6)/28))
    def state(f):
        place(*HERO); k=dusk(f); s=S*(ss(f/74)*.55+.45*cl(f/74))+3.2*ss((f-HOLD-8)/38); xo=-X(0)*ss(f/70)
        bg.inputs[0].default_value=(*[mixf(u,v,k) for u,v in zip(W0,W1)],1); bg.inputs[1].default_value=mixf(P['worldS'],.34,k)
        D.lights['back'].energy=e0['back']*mixf(1,.10,k); D.lights['front'].energy=e0['front']*mixf(1,.05,k); lamp.energy=700*k*(1-ss((f-HOLD)/8))
        for q,o in T.items():
            y=Y(q[0])-s; far=(y-P['y0'])/.45; o.hide_render=far>1 or y<1; o.location.x=X(q[1])+xo; o.location.y=y; z=-(P['H']+.02)*ss(far)
            if q in mats:
                u=1 if q in LIT else (f-when[q])/9; z-=pr*(out3(u)+dip(u)); m=ss(u*1.15); tint(q,m)
                burst=.35*max(0,1-abs(f-HOLD-9)/9) if q==GAP else 0; b=inputs(mats[q][0])['Emission Strength']; b.default_value=mixf(inputs(pe)['Emission Strength'].default_value,em*(1-.25*k)+burst,m); mats[q][2][0]=None if k or burst else m
            o.location.z=z
    points=lambda:dict(gap=[[GAP,tuple(T[GAP].location)]])

if name=='hundred':
    # One tile, then the days pile up. At the end your friends' stacks stand next to yours.
    N,CLOSE,WIDE=126,30,100; F=(6,-1); h=.2; at=Vector((X(F[1]),Y(F[0]),0)); zs=h/P['H']
    for k in LIT: own(k)
    key=[(0,1),(30,1),(33,2),(51,7.999),(56,8),(72,30.999),(77,31),(96,100.999)]
    def born(i):  # the frame day i lands on
        for (fa,na),(fb,nb) in zip(key,key[1:]):
            if na<=i<=nb and nb>na: return fa+(fb-fa)*(i-na)/(nb-na)
        return 96
    def stack(t,glow):
        me=mv.copy(); m=pe.copy(); blend(m,pe,vi,t); inputs(m)['Emission Strength'].default_value*=glow; me.materials[0]=me.materials[1]=m; return me
    vm,vw,fm,fw=stack(1,.62),stack(.7,.7),stack(FRIEND,.8),stack(.62,.7)
    def slab(me,x,y): o=D.objects.new('s',me); o.location=(x,y,0); o.scale=(1,1,zs); sc.collection.objects.link(o); return o
    mine=[slab(vw if (i+1)%7==0 else vm,at.x,at.y) for i in range(1,100)]; base=-P['H']; when=[born(i) for i in range(2,101)]
    GAPX=1.16; pals=[(-1.5,94),(-.5,83),(.5,90)]; you=1.5; theirs=[[slab(fw if (i+1)%7==0 else fm,at.x+(c-you)*GAPX,at.y) for i in range(n)] for c,n in pals]
    # The floor melts into the page away from the stack.
    fl=floor.data.materials[0]; nt=fl.node_tree; o0=next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'); b0=nt.nodes['Principled BSDF']
    ge=nt.nodes.new('ShaderNodeNewGeometry'); vd=nt.nodes.new('ShaderNodeVectorMath'); vd.operation='DISTANCE'; mr=nt.nodes.new('ShaderNodeMapRange'); mr.interpolation_type='SMOOTHSTEP'; mu=nt.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY'; tr=nt.nodes.new('ShaderNodeBsdfTransparent'); mx=nt.nodes.new('ShaderNodeMixShader')
    li=nt.links.new; li(ge.outputs['Position'],vd.inputs[0]); li(vd.outputs['Value'],mr.inputs['Value']); li(mr.outputs['Result'],mu.inputs[0]); li(mu.outputs[0],mx.inputs[0]); li(b0.outputs[0],mx.inputs[1]); li(tr.outputs[0],mx.inputs[2]); li(mx.outputs[0],o0.inputs[0])
    L0={l:D.objects[l].location.copy() for l in ('back','front','key')}
    def state(f):
        u=1-f/CLOSE; e=inout(1-u); w=inout((f-WIDE)/24); n=1+sum(ss((f-t)/4) for t in when)
        ztop=base+P['H']+(n-1)*h; near=aim((at.x,at.y,ztop-.25),mixf(5.4,9.5,ss((f-34)/60)),math.radians(15)); cen=at.x-(you)*GAPX
        wide=aim((cen,at.y,base+P['H']+99*h-1.75),13,math.radians(11)); p=near.lerp(wide,w); r=mixf(math.radians(15),math.radians(11),w)
        place(HERO[0].lerp(p,e),mixf(HERO[1],r,e),mixf(0,-190/1440,e),mixf(0,mixf(.005,-.01,w),e))
        lift=ztop*e
        for l in L0: D.objects[l].location=L0[l]+Vector((0,0,lift))
        vd.inputs[1].default_value=(mixf(at.x,cen,w),at.y,base); mr.inputs['From Min'].default_value=1.; mr.inputs['From Max'].default_value=9.; mu.inputs[1].default_value=ss((1-u-.15)/.6)
        for k,o in T.items():
            if k in LIT: tint(k,1)
            if k==F: q=ss((1-u)/.7); o.location.z=mixf(-pr,0,q); continue
            d=math.hypot(X(k[1])-at.x,Y(k[0])-at.y); q=back((u-.10-.036*d)/.34); o.location.z=-(P['H']+.02)*(1-q)-(pr*cl(q) if k in LIT else 0); o.hide_render=u<=0 or q<=0
        for i,o in enumerate(mine):
            v=(f-when[i]+5)/5; o.hide_render=v<=0; o.location.z=base+P['H']+(i+1)*h+3.2*(1-cl(v)**1.6)*(1-ss((cl(v)-.9)/.1))
        for j,row in enumerate(theirs):
            g=out3((f-WIDE-2-j*3)/17)
            for i,o in enumerate(row): o.hide_render=g<=0; o.location.z=base+(i+1)*h-(1-g)*(len(row)*h+.1)
    points=lambda:dict(top=[['you',(at.x,at.y,base+P['H']+99*h)]]+[[c,(at.x+(c-you)*GAPX,at.y,base+n*h)] for c,n in pals])

REST=dict(board=lambda f:f==0 or f>=RISE,missed=lambda f:f==0 or 73<=f<=84 or f>=118,hundred=lambda f:f==0 or f>=121 or 51<=f<=56 or f<=1)[name] if len(a)<=5 else (lambda f:False); CROP=(590,230,1390,710)
sc.render.resolution_x=1920; sc.render.resolution_y=1200; sc.render.resolution_percentage=pct; sc.render.use_border=False; sc.cycles.samples=spp
os.makedirs(name,exist_ok=True)
if f0==0:
    for f in ([N] if name!='missed' else [80]):
        state(f); bpy.context.view_layer.update(); json.dump({k:[[n,round(v.x*1440,1),round((1-v.y)*900,1)] for n,p in l for v in [w2c(sc,cam,Vector(p))]] for k,l in points().items()},open(f'{name}/points.json','w'))
# A fractional start or step renders the pictures between two frames: 12.25 is saved as 012_25.png.
stem=lambda f:f'{int(f):03d}'+(f'_{round(f%1*100):02d}' if f%1 else '')
for f in [f0+i*fs for i in range(int((f1-f0)/fs+1e-6)+1)]:
    p=f'{os.getcwd()}/{name}/{stem(f)}.png'
    if os.path.exists(p): continue
    state(f); sc.render.resolution_percentage=100 if REST(f) else pct; part=name=='board' and f>RISE and len(a)<=5; sc.render.use_border=sc.render.use_crop_to_border=part
    if part: sc.render.border_min_x,sc.render.border_max_x,sc.render.border_min_y,sc.render.border_max_y=CROP[0]/1440,CROP[2]/1440,1-CROP[3]/900,1-CROP[1]/900
    sc.render.filepath=p[:-4]+'.tmp.png'; t0=time.time(); bpy.ops.render.render(write_still=True); os.rename(p[:-4]+'.tmp.png',p); print('RENDER',name,f,round(time.time()-t0,1),flush=True)
print('DONE',name,N)
