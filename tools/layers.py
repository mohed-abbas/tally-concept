import sys,os,json,time; sys.path.insert(0,os.path.dirname(__file__)); a=sys.argv[sys.argv.index('--')+1:]; sys.argv=['x','--','none','1']
exec(open('job.py').read().split("if __name__")[0].replace("a=sys.argv[sys.argv.index('--')+1:]","a0=0").replace("th=int(a[1]); jobs=a[0]",""))
T,ma,mv=build(P); sc=bpy.context.scene; sc.render.threads_mode='FIXED'; sc.render.threads=8
fl=next(o for o in sc.objects if o.type=='MESH' and o.name.startswith('Plane'))
VIS=[(r,c) for r in range(8) for c in range(-12,13) if visible(r,c)]
for j in a:
    f=f'{os.getcwd()}/lay/{j}.png'
    if os.path.exists(f): continue
    if j=='floor': show=set(); lit=set()
    else:
        k,p,q=j.split('_'); show={(r,c) for r,c in VIS if r%2==int(p) and (c%2)==int(q)}; lit=set() if k=='up' else set(LIT)|EXTRA|show
    setlit(T,ma,mv,P,lit)
    for k,o in T.items(): o.visible_camera=k in show
    fl.visible_camera=j=='floor' or j[:2]=='dn'; fl.is_holdout=j[:2]=='dn'
    t=time.time(); render(f[:-4]+'.tmp.png',44,100); os.rename(f[:-4]+'.tmp.png',f); print('RENDER',j,round(time.time()-t,1),flush=True)
print('DONE',a)
