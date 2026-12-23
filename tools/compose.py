import numpy as np, json, os, sys, glob, math
from PIL import Image, ImageFilter
from concurrent.futures import ProcessPoolExecutor
OUT=sys.argv[1] if len(sys.argv)>1 else 'web/'; os.makedirs(OUT,exist_ok=True)
P=json.load(open('final.json')); BG=np.array([249,236,229.]); G=np.array([110,70,255.])
LIT=[(7,-3),(6,-3),(6,-2),(6,-1),(5,-1),(4,-1),(4,0),(4,1),(3,1),(2,1),(2,2),(1,2),(1,3),(0,3)]
f=P['focal']/36*2880; ct,st=math.cos(math.radians(P['pitch'])),math.sin(math.radians(P['pitch']))
def proj(x,y,z):
    h=P['camz']-z; d=y*ct+h*st; return 1440+f*x/d, 900+f*(h*ct-y*st)/d
def box(r,c):
    X=(c+1+P['x0'])*P['dx']; Y=P['y0']-r; q=[proj(X+a*1.45,Y+b,z) for a in(-1,1) for b in(-1.5,.95) for z in(0,-P['H'])]
    x0,x1=min(p[0] for p in q),max(p[0] for p in q); y0,y1=min(p[1] for p in q),max(p[1] for p in q)
    return max(0,int(x0)//4*4),max(860,int(y0)//4*4),min(2880,int(x1)//4*4+4),min(1800,int(y1)//4*4+4)
def outline(r,c):
    X=(c+1+P['x0'])*P['dx']; Y=P['y0']-r; w,R=.475,.24; pts=[]
    for q,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
        for t in np.linspace(0,math.pi/2,6):
            a=t+q*math.pi/2; x,y=proj(X+sx*(w-R)+R*math.cos(a),Y+sy*(w-R)+R*math.sin(a),-.08); pts.append(f'{x/2:.0f} {y/2:.0f}')
    return 'M'+'L'.join(pts)+'Z'
def load(n): 
    i=np.asarray(Image.open(f'out/{n}.png').convert('RGBA')).astype(np.float32); a=i[...,3:]/255; return i[...,:3]*a+BG*(1-a)
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def blur(m,r): return np.asarray(Image.fromarray((np.clip(m,0,1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32)/255
def RING(h,w):
    m=np.ones((h,w),bool); m[int(h*.12):,int(w*.2):int(w*.8)]=False; return m
def fit(S,full,b):
    # Blender truncates the render border, so a crop can start a pixel early: find where it really sits
    h,w=S.shape[:2]; best=None
    for dy in(-1,0,1):
        for dx in(-1,0,1):
            x,y=b[0]+dx,b[1]-860+dy
            if x<0 or y<0 or x+w>2880 or y+h>940: continue
            d=np.abs(S-full[y:y+h,x:x+w]).max(2); d=np.minimum(d,40); q=d[RING(h,w)].mean()
            if best is None or q<best[0]-1e-6: best=(q,x,y)
    q,x,y=best; F=full.copy(); F[y:y+h,x:x+w]=S; return F[b[1]-860:b[3]-860,b[0]:b[2]],(x-b[0],y-b[1]+860,round(float(q),2))
def patch(B,S):
    H,W=B.shape[:2]; D=S-B; m=np.abs(D).max(2); g=ss(blur(m/64,2)*64,1.2,4.5)
    yy,xx=np.mgrid[:H,:W]; e=np.ones((H,W)); 
    return D*(g*e)[...,None],m
def unblend(B,D,m,own):
    core=ss(blur(np.clip(m/60,0,1),1.6)*60,18,42)
    a=np.where(D>0,D/np.maximum(255-B,28),-D/np.maximum(B,28)).max(2); a=np.clip(np.maximum(np.maximum(a,core),own),0,1)
    a=np.clip((a-.012)/(1-.012),0,1); C=np.clip(B+D/np.maximum(a,1e-3)[...,None],0,255)
    # faint light: keep the amount per pixel, smooth its colour (noise there is invisible but costly)
    w=np.clip(a,0,1)+1e-4; bw=bb(w)
    Cs=np.dstack([bb(C[...,k]*w)/bw for k in range(3)])
    t=np.maximum(ss(a,.25,.6),blur(ss(a*np.abs(Cs-C).max(2),.8,2.2),1.2))[...,None]; return Cs*(1-t)+C*t,a
def bb(m,r=7):
    for ax in(0,1):
        p=np.pad(m,[(r+1,r) if k==ax else (0,0) for k in(0,1)],mode='edge').cumsum(ax,dtype=np.float64); n=m.shape[ax]
        m=(np.take(p,np.arange(2*r+1,2*r+1+n),ax)-np.take(p,np.arange(n),ax))/(2*r+1)
    return m
def edge(shape,b):
    H,W=shape; e=np.ones((H,W),np.float32); n=28; r=np.linspace(0,1,n)
    if b[0]>0: e[:,:n]*=r
    if b[2]<2880: e[:,-n:]*=r[::-1]
    if b[1]>860: e[:n]*=r[:,None]
    if b[3]<1800: e[-n:]*=r[::-1][:,None]
    return e
OFF=[];ERR=[]
def cell(args):
    key,b,full,names,glow=args; base=full[b[1]-860:b[3]-860,b[0]:b[2]].copy(); cur=base; start=base.copy(); res=[]; e=edge(base.shape[:2],b)
    for j,n in enumerate(names):
        S,off=fit(load(n),full,b); OFF.append((n,off))
        if glow:
            v=ss(S[...,2]-S[...,0],8,60)*ss(np.abs(S-base).max(2),14,40); al=.6*(j+1)/len(names)*np.clip(blur(v,7)*1.15,0,1)[...,None]; S=S*(1-al)+(255-(255-S)*(255-G)/255)*al
        D,m=patch(cur,S); D=D*e[...,None]; 
        # everything on the pressed tile itself is opaque, only spilled light stays see-through
        ch=ss(blur(np.abs(S-start).max(2)/90,1.2)*90,20,42); C,a=unblend(cur,D,m*e,ch*e); cur=cur*(1-a[...,None])+C*a[...,None]
        yy,xx=np.where(a>.03)
        if len(yy)==0: continue
        err=np.abs(cur-(start*0+S)).mean(); ERR.append((n,round(float(err),2)))
        x0,x1,y0,y1=xx.min()//2*2,xx.max()+1,yy.min()//2*2,yy.max()+1
        res.append((np.dstack([C,a*255])[y0:y1,x0:x1].clip(0,255).round().astype(np.uint8),b[0]+x0,b[1]+y0))
    return key,res,cur
def atlas(items,name):
    # simple shelf packing; returns per key [ [ax,ay,w,h,x,y] ... ] in artboard (1x) units for w,h,x,y
    fl=sorted([(im.shape[0],k,i,im,x,y) for k,fr in items for i,(im,x,y) in enumerate(fr)],key=lambda t:-t[0]); W=3600; X=Y=h=0; pos={}
    for hh,k,i,im,x,y in fl:
        w=im.shape[1]
        if X+w>W: X=0;Y+=h+4;h=0
        pos[(k,i)]=(X,Y,im,x,y); X+=w+4; h=max(h,hh)
    A=np.zeros((Y+h,W,4),np.uint8)
    for X,Y,im,x,y in pos.values(): A[Y:Y+im.shape[0],X:X+im.shape[1]]=im
    A=A[:,:max(X+im.shape[1] for X,_,im,_,_ in pos.values())]
    Image.fromarray(A).save(OUT+name,quality=78,alpha_quality=80,method=5)
    return [A.shape[1]/2,A.shape[0]/2],{k:[[v/2 for v in (pos[(k,i)][0],pos[(k,i)][1],im.shape[1],im.shape[0],x,y)] for i,(im,x,y) in enumerate(fr)] for k,fr in items}
def jobrow(r):
    lit=load('lit'); it=[]
    for c in range(-12,13):
        n=sorted(glob.glob(f'out/h{r}_{c}_?.png')); want=3 if r>=4 else 2
        if len(n)!=want: continue
        b=box(r,c); it.append(cell(((r,c),b,lit,[os.path.basename(x)[:-4] for x in n],True))[:2])
    if not it: return None
    s,m=atlas(it,f'hover-{r}.webp'); print(r,'offsets',sorted({o[:2] for _,o in OFF}),'worst residual',max(o[2] for _,o in OFF),'rebuild error',max(x[1] for x in ERR)); return r,s,m
def streak():
    comp=load('unlit'); it=[]
    for i,k in enumerate(LIT):
        n=sorted(glob.glob(f'out/s{i:02d}_?.png')); b=box(*k); sl=np.s_[b[1]-860:b[3]-860,b[0]:b[2]]
        if len(n)!=(3 if k[0]>=4 else 2): break
        _,res,cur=cell((i,b,comp,[os.path.basename(x)[:-4] for x in n],False)); comp[sl]=cur; it.append((i,res))
    if not it: return None
    s,m=atlas(it,'streak.webp'); Image.fromarray(comp.clip(0,255).astype(np.uint8)).save('streak_end.png')
    print('streak offsets',{n:o for n,o in OFF if o[:2]!=(0,0) or o[2]>1.5}); print('streak end vs lit render: mean',np.abs(comp-load('lit')).mean().round(2),'max99.9',np.percentile(np.abs(comp-load('lit')),99.9)); return s,m
if __name__=='__main__':
    for n in('unlit','lit'): Image.open(f'out/{n}.png').save(OUT+f'field-{n}.webp',quality=90,alpha_quality=95,method=5)
    with ProcessPoolExecutor(4) as ex:
        S=ex.submit(streak); R=[x for x in ex.map(jobrow,range(8)) if x]; S=S.result()
    r2=lambda v:[round(x,1) for x in v]
    d=dict(streak=dict(size=S[0],tiles=[[r2(q) for q in S[1][i]] for i in sorted(S[1])]),hover=[dict(row=r,size=s,cells=[dict(c=k[1],d=outline(*k),frames=[r2(q) for q in fr]) for k,fr in m.items()]) for r,s,m in R])
    open(OUT+'tiles.js','w').write('// Generated from the 3D scene. Frames are [atlas x, atlas y, w, h, x, y] on the 1440x900 artboard.\nconst TILES = '+json.dumps(d,separators=(',',':'))+';\n')
    print('cells',sum(len(m) for _,_,m in R)); os.system(f'du -ch {OUT}* | tail -20')
