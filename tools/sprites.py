# Build depth-sorted tile sprites: every tile cut out on its own, raised and pressed, plus the light it spills.
import sys; OUTD=sys.argv[1]; sys.argv=['x',OUTD]
exec(open('compose.py').read().split("OFF=[];ERR=[]")[0])
OFF=[]
PR=P['press']; W2=P['W']/2
def vis(r,c):
    X=(c+1+P['x0'])*P['dx']; Y=P['y0']-r; q=[proj(X+a*W2,Y+b*W2,0) for a in(-1,1) for b in(-1,1)]
    return max(p[0] for p in q)>0 and min(p[0] for p in q)<2880 and min(p[1] for p in q)<1800
ALL=[(r,c) for r in range(-0,9) for c in range(-12,13) if vis(r,c)]
# paint order: far rows first, and in each row from the outside in, since nearer the middle overlaps
ORD=sorted(ALL,key=lambda k:(k[0],-abs(k[1]+1+P['x0']))); IDX={k:i for i,k in enumerate(ORD)}
def rgba(p):
    i=np.asarray(Image.open(p).convert('RGBA')).astype(np.float32); return i[...,:3],i[...,3]/255
def tbox(r,c,z0=0,pad=6):
    X=(c+1+P['x0'])*P['dx']; Y=P['y0']-r; q=[proj(X+a*W2,Y+b*W2,z) for a in(-1,1) for b in(-1,1) for z in(z0,z0-P['H'])]
    x0,x1=min(p[0] for p in q),max(p[0] for p in q); y0,y1=min(p[1] for p in q),max(p[1] for p in q)
    return max(0,int(x0)-pad)//2*2,max(860,int(y0)-pad)//2*2,min(2880,(int(x1)+pad)//2*2+2),min(1800,(int(y1)+pad)//2*2+2)
def slide(r,c):
    # how the raised cut-out maps onto the pressed one: x' = sx*x+tx, y' = sy*y+ty (artboard units)
    X=(c+1+P['x0'])*P['dx']; Y=P['y0']-r; A=[];B=[]
    for a in(-1,1):
        for b in(-1,1): A.append(proj(X+a*W2,Y+b*W2,-.08)); B.append(proj(X+a*W2,Y+b*W2,-.08-PR))
    A,B=np.array(A)/2,np.array(B)/2; o=[]
    for k in(0,1): s,t=np.polyfit(A[:,k],B[:,k],1); o+=[s,t]
    return o
def up2(m,h,w):
    f=lambda x:np.asarray(Image.fromarray(x.astype(np.float32)).resize((w,h),Image.BILINEAR))
    return f(m) if m.ndim==2 else np.dstack([f(m[...,k]) for k in range(m.shape[2])])
def spread(D,w):
    # smooth fill: average down until every hole is covered, then blend back up
    D=D.astype(np.float32); w=np.clip(w,0,1).astype(np.float32); h,W=w.shape
    if min(h,W)<=2: return np.broadcast_to((D*w[...,None]).sum((0,1))/max(w.sum(),1e-6),D.shape).astype(np.float32)
    H2,W2_=(h+1)//2,(W+1)//2; pw=np.pad(w,((0,H2*2-h),(0,W2_*2-W))); pd=np.pad(D*w[...,None],((0,H2*2-h),(0,W2_*2-W),(0,0)))
    sw=pw.reshape(H2,2,W2_,2).sum((1,3)); sd=pd.reshape(H2,2,W2_,2,3).sum((1,3)); lo=spread(sd/np.maximum(sw,1e-6)[...,None],np.minimum(sw,1))
    return D*w[...,None]+up2(lo,h,W)*(1-w[...,None])
class Scene:
    def __init__(s,name='lit'):
        s.L={(k,p,q):rgba(f'lay/{k}_{p}_{q}.png') for k in('up','dn') for p in(0,1) for q in(0,1)}
        s.lit=load(name); s.fl=rgba('lay/floor.png'); s.tiles={}
        H,W=s.lit.shape[:2]; rest={k:name=='lit' and (k in LIT or k in {(8,-3),(8,-4)}) for k in ALL}; s.rest=rest
        cover=np.zeros((H,W),np.float32)
        for k in ORD[::-1]:          # front to back: what of each tile is visible at rest
            for st in('up','dn'):
                if rest[k] and st=='up': continue
                C,a=s.cut(k,st); b=tbox(*k,-PR if st=='dn' else 0); sl=np.s_[b[1]-860:b[3]-860,b[0]:b[2]]
                if (st=='dn')==rest[k]:
                    v=np.clip(1-cover[sl],0,1)*(a>.98); v=(np.asarray(Image.fromarray((v*255).astype(np.uint8)).filter(ImageFilter.MinFilter(5)))/255.)
                    if v.sum()>50: C=np.clip(C+spread(s.lit[sl]-C,v),0,255)*(1-v[...,None])+s.lit[sl]*v[...,None]
                    my=(sl,a)
                s.tiles[k,st]=[C,a,b]
            sl,a=my; cover[sl]=np.maximum(cover[sl],a)
        FC=s.fl[0]*s.fl[1][...,None]+BG*(1-s.fl[1][...,None]); v=(np.asarray(Image.fromarray(((cover<.004)*255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)))/255.)
        # next to what is visible the floor just carries on; the separate floor render only fills in further under
        near=ss(bb(v.astype(np.float32),14),.0,.12)[...,None]; Fl=spread(s.lit,v)*near+np.clip(FC+spread(s.lit-FC,v),0,255)*(1-near)
        s.floor=Fl*(1-v[...,None])+s.lit*v[...,None]
    def cut(s,k,st):
        r,c=k; C,a=s.L[st,r%2,c%2]; b=tbox(r,c,-PR if st=='dn' else 0); sl=np.s_[b[1]-860:b[3]-860,b[0]:b[2]]
        return C[sl].copy(),a[sl].copy()
    def draw(s,down,b=(0,860,2880,1800)):
        I=s.floor.copy()
        for k in ORD:
            C,a,q=s.tiles[k,'dn' if k in down else 'up']; sl=np.s_[q[1]-860:q[3]-860,q[0]:q[2]]; I[sl]=I[sl]*(1-a[...,None])+C*a[...,None]
        return I
