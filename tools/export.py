import sys; sys.argv=['x',sys.argv[1] if len(sys.argv)>1 else 'web2/']; exec(open('sprites.py').read())
import json
S=Scene(); rest={k for k in ALL if S.rest[k]}; base=S.draw(rest); d=np.abs(base-S.lit); print('rest vs lit: mean',d.mean().round(2),'p99.9',np.percentile(d,99.9).round(1))
H,W=S.lit.shape[:2]; it=[]; spill=[]; cells=[]; errs=[]
def trim(C,a,b,th=.004):
    yy,xx=np.where(a>th); x0,x1,y0,y1=xx.min()//2*2,xx.max()//2*2+2,yy.min()//2*2,yy.max()//2*2+2
    return np.dstack([bleed(C,a),a*255])[y0:y1,x0:x1].clip(0,255).round().astype(np.uint8),b[0]+x0,b[1]+y0
def bleed(C,a):
    w=(a>.98).astype(np.float32); return np.where(a[...,None]>.98,C,np.where((bb(w,3)>0)[...,None],C,spread(C,w)))
ALONE=False; DBG=None
def work(k):
    spill=[];errs=[]
    r,c=k; hover=ALONE or not S.rest[k] and os.path.exists(f'out/h{r}_{c}_{3 if r>=4 else 2}.png')
    e=dict(r=r,c=c)
    if hover:
        # match the pressed cut-out to the real pressed render, then keep what light is left over as spill
        q=box(r,c); full,off=fit(load(f'a{r}_{c}' if ALONE else f'h{r}_{c}_{3 if r>=4 else 2}'),S.lit,q); sl=np.s_[q[1]-860:q[3]-860,q[0]:q[2]]
        B0=S.lit[sl]; gv=ss(full[...,2]-full[...,0],8,60)*ss(np.abs(full-B0).max(2),14,40); ga=.6*np.clip(blur(gv,7)*1.15,0,1)[...,None]; full=full*(1-ga)+(255-(255-full)*(255-G)/255)*ga
        I=S.draw(rest|{k}); front=np.zeros((H,W),np.float32)
        for o in ALL:
            if IDX[o]>IDX[k]: _,a,b=S.tiles[o,'dn' if S.rest[o] else 'up']; z=np.s_[b[1]-860:b[3]-860,b[0]:b[2]]; front[z]=np.maximum(front[z],a)
        C,a,b=S.tiles[k,'dn']; z=np.s_[b[1]-860:b[3]-860,b[0]:b[2]]; own=np.zeros((H,W),np.float32); own[z]=a
        T=S.lit.copy(); T[sl]=full; v=((a>.98)&(front[z]<.004)).astype(np.float32); inb=np.zeros((H,W),bool); inb[sl]=True; v*=inb[z]
        v=np.asarray(Image.fromarray((v*255).astype(np.uint8)).filter(ImageFilter.MinFilter(5)))/255.
        if v.sum()>50: C=np.clip(C+spread(T[z]-C,v),0,255)*(1-v[...,None])+T[z]*v[...,None]; S.tiles[k,'dn'][0]=C
        # spilled light, one piece per receiver: the floor, then every other tile it reaches
        I0=S.draw(rest|{k})[sl]; ed=edge(I0.shape[:2],q); D0=(full-I0)*ed[...,None]; Q=I0.copy()
        def light(m):
            mm=(m>.98).astype(np.float32); e2=np.asarray(Image.fromarray((mm*255).astype(np.uint8)).filter(ImageFilter.MinFilter(5)))/255.
            if e2.sum()>150: mm=e2.astype(np.float32)
            if mm.sum()<20: return None
            D=spread(D0,mm); B=spread(I0,mm); D=np.dstack([bb(bb(D[...,i],4),4) for i in range(3)]); B=np.dstack([bb(bb(B[...,i],4),4) for i in range(3)])
            al=np.clip(np.maximum(D/np.maximum(255-B,60),-D/np.maximum(B,60)).max(2),0,1)*1.6; al=np.clip(al-.012,0,1)*ed
            near=np.asarray(Image.fromarray((mm*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(25)))/255.; al=al*blur(near,4)
            SC=np.clip(B+D/np.maximum(al,1e-3)[...,None],0,255); wt=al*al+1e-5; return np.dstack([bb(bb(SC[...,i]*wt,9),9) for i in range(3)])/bb(bb(wt,9),9)[...,None],al
        full_a={}; seen=np.zeros((H,W),np.float32)
        for o in ORD[::-1]:
            _,a,b=S.tiles[o,'dn' if S.rest[o] or o==k else 'up']; z=np.s_[b[1]-860:b[3]-860,b[0]:b[2]]; t=np.zeros((H,W),np.float32) if abs(o[0]-r)<=2 and abs(o[1]-c)<=2 else None
            if t is not None and o!=k: t[z]=a*(1-seen[z]); full_a[o]=(t[sl],a,z)
            seen[z]=np.maximum(seen[z],a)
        for o,m in [('f',1-seen[sl])]+[(o,x[0]) for o,x in full_a.items()]:
            if (np.abs(D0).max(2)*m>5).sum()<40: continue
            L=light(m)
            if L is None: continue
            SC,al=L; vis_=al*m; Q=Q*(1-vis_[...,None])+SC*vis_[...,None]
            if vis_.max()<.045: continue
            if o!='f':
                w=np.zeros((H,W),np.float32); w[full_a[o][2]]=full_a[o][1]; al=al*w[sl]
            yy,xx=np.where(al>.02); y0,x0=yy.min()//4*4,xx.min()//4*4; y1,x1=min(al.shape[0],yy.max()//4*4+4),min(al.shape[1],xx.max()//4*4+4)
            im=Image.fromarray(np.dstack([SC,al*255])[y0:y1,x0:x1].clip(0,255).astype(np.uint8)); im=im.resize((max(1,im.width//4),max(1,im.height//4)),Image.BOX); spill.append(((k,o),[(np.asarray(im),q[0]+x0,q[1]+y0)]))
        errs.append(np.abs(Q-full).mean())
        if DBG is not None: DBG[k]=(full,Q,I0,S.lit[sl].copy())
        e['d']=outline(r,c)
    sts=(('up','dn') if hover else (('dn',) if S.rest[k] else ('up',)))
    return (k,[trim(*S.tiles[k,s]) for s in sts]),(k,e,sts),spill,errs
from concurrent.futures import ProcessPoolExecutor
import multiprocessing as mp
with ProcessPoolExecutor(6,mp_context=mp.get_context('fork')) as ex:
    for a,b,c,d in ex.map(work,ORD,chunksize=2): it.append(a); cells.append(b); spill+=c; errs+=d
print('hover rebuild error: mean',np.mean(errs).round(2),'worst',np.max(errs).round(2))
def pack(items,name,q,scale):
    fl=sorted([(im.shape[0],k,i,im,x,y) for k,fr in items for i,(im,x,y) in enumerate(fr)],key=lambda t:-t[0]); WW=2600//(1 if scale==1 else 2); X=Y=h=0; pos={}
    for hh,k,i,im,x,y in fl:
        w=im.shape[1]
        if X+w>WW: X=0;Y+=h+4;h=0
        pos[k,i]=(X,Y,im,x,y); X+=w+4; h=max(h,hh)
    A=np.zeros((Y+h,WW,4),np.uint8)
    for X,Y,im,_,_ in pos.values(): A[Y:Y+im.shape[0],X:X+im.shape[1]]=im
    Image.fromarray(A).save(OUT+name,quality=q,alpha_quality=95,method=5); return {k:[int(p[0]),int(p[1]),p[2].shape[1],p[2].shape[0],p[3]/2,p[4]/2] for k,p in pos.items()}
pt=pack(it,'tiles.webp',84,1); ps=pack(spill,'spill.webp',92,4)
fa=np.asarray(Image.open('out/lit.png').convert('RGBA'))[...,3]; Image.fromarray(np.dstack([S.floor.clip(0,255).astype(np.uint8),np.maximum(fa,0)])).save(OUT+'floor.webp',quality=84,alpha_quality=90,method=5)
IX={k:i for i,(k,_,_) in enumerate(cells)}
for k,e,sts in cells:
    for i,s in enumerate(sts): e[s]=pt[k,i]
    g=[[-1 if o=='f' else IX[o],*v] for ((kk,o),_),v in ps.items() if kk==k]
    if g: e['light']=g
st=json.loads(open('web/tiles.js').read().split('const TILES = ')[1].rstrip().rstrip(';'))['streak']
open(OUT+'tiles.js','w').write('// Generated from the 3D scene.\n// streak: frames as [atlas x, y, w, h, x, y] on the 1440x900 artboard.\n// field: every tile back to front. up / dn: [atlas x, y, w, h (pixels), x, y (artboard)], light: the same for the light it throws, led by the tile it lands on (-1: floor), d: its outline.\nconst TILES = '+json.dumps(dict(streak=st,field=[e for _,e,_ in cells]),separators=(',',':'))+';\n')
import subprocess; print(len(it),'tiles',len(spill),'spills'); print(subprocess.run(f'ls -la {OUT}',shell=True,capture_output=True,text=True).stdout)
