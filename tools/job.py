import sys,os,json,time; sys.path.insert(0,os.path.dirname(__file__)); from scene import *
a=sys.argv[sys.argv.index('--')+1:]; P.update(json.load(open('final.json'))); th=int(a[1]); jobs=a[0]
SPP=30
EXTRA={(8,-3),(8,-4),(9,-4)}
f=P['focal']/36*2880; ct,st=math.cos(math.radians(P['pitch'])),math.sin(math.radians(P['pitch']))
def proj(x,y,z):
    h=P['camz']-z; d=y*ct+h*st; return 1440+f*x/d, 900+f*(h*ct-y*st)/d
def box(r,c):
    X=(c+1+P['x0'])*P['dx']; Y=P['y0']-r; q=[proj(X+a*1.45,Y+b,z) for a in(-1,1) for b in(-1.5,.95) for z in(0,-P['H'])]
    x0,x1=min(p[0] for p in q),max(p[0] for p in q); y0,y1=min(p[1] for p in q),max(p[1] for p in q)
    x0=max(0,int(x0)//4*4);y0=max(860,int(y0)//4*4);x1=min(2880,int(x1)//4*4+4);y1=min(1800,int(y1)//4*4+4); return x0,y0,x1,y1
def visible(r,c):
    X=(c+1+P['x0'])*P['dx']; Y=P['y0']-r; w=P['W']/2; q=[proj(X+a*w,Y+b*w,0) for a in(-1,1) for b in(-1,1)]
    return max(p[0] for p in q)>14 and min(p[0] for p in q)<2866 and min(p[1] for p in q)<1780
CELLS=[(r,c) for r in range(8) for c in range(-12,13) if (r,c) not in LIT and visible(r,c)]
nf=lambda r:3 if r>=4 else 2
if __name__=='__main__':
    T,ma,mv=build(P); sc=bpy.context.scene; sc.render.threads_mode='FIXED'; sc.render.threads=th
    mids={}
    def mid(t):
        if t>=1: return mv
        if t not in mids:
            A,V=[bpy.data.materials[n].node_tree.nodes['Principled BSDF'].inputs for n in('peach','violet')]
            m=bpy.data.materials['violet'].copy(); I=m.node_tree.nodes['Principled BSDF'].inputs; e=t*t*(3-2*t)
            for i,s in enumerate(I):
                if s.type in('VALUE','RGBA','VECTOR') and s.name!='IOR':
                    x,y=A[i].default_value,V[i].default_value
                    s.default_value=x*(1-e)+y*e if s.type=='VALUE' else [u*(1-e)+v*e for u,v in zip(x,y)]
            I['Emission Color'].default_value=V['Emission Color'].default_value
            me=mv.copy(); me.materials[0]=m; me.materials[1]=m; mids[t]=me
        return mids[t]
    def state(lit,k=None,t=1):
        setlit(T,ma,mv,P,lit)
        if k and t<1: T[k].data=mid(t); T[k].location.z=-P['press']*t
    todo=[]
    if jobs=='full0': todo=[('unlit',set(),None,1,None)]
    elif jobs=='full1': todo=[('lit',set(LIT)|EXTRA,None,1,None)]
    elif jobs=='alone':  # each tile of the streak on its own, for the empty field
        todo=[(f'a{k[0]}_{k[1]}',{k},k,1,box(*k)) for k in LIT]
    elif jobs=='streak':
        for i,k in enumerate(LIT):
            for j in range(1,nf(k[0])+1): todo.append((f's{i:02d}_{j}',set(LIT[:i+1])|(EXTRA),k,j/nf(k[0]),box(*k)))
    else:
        i,n=map(int,jobs.split('/'))
        for k in CELLS:
            for j in range(1,nf(k[0])+1): todo.append((f'h{k[0]}_{k[1]}_{j}',set(LIT)|EXTRA|{k},k,j/nf(k[0]),box(*k)))
        todo=todo[i::n]
    if len(a)>2: todo=todo[:int(a[2])]
    for n,lit,k,t,b in todo:
        p=f'{os.getcwd()}/out/{n}.png'
        if os.path.exists(p): continue
        t0=time.time(); state(lit,k,t); render(p[:-4]+'.tmp.png',SPP,100,b or (0,860,2880,1800)); os.rename(p[:-4]+'.tmp.png',p); print('RENDER',n,b,round(time.time()-t0,1),flush=True)
    print('DONE',jobs,len(CELLS))
