# The empty field, before any streak: its floor, and the raised tiles that look different without
# the streak's light on them. Adds `fresh` to tiles.js. Run after export.py, with the same folder.
import sys; OUTDIR=sys.argv[1]; src=open('export.py').read()
exec(open('sprites.py').read())
import json
exec(src[src.index("def trim("):src.index("from concurrent.futures")])
ALONE=True
exec(src[src.index("def pack("):src.index("pt=pack(")])
A,B=Scene('lit'),Scene('unlit'); H,W=B.lit.shape[:2]
print('fresh rest vs unlit: mean',np.abs(B.draw(set())-B.lit).mean().round(2))
it=[]
for i,k in enumerate(ORD):
    C,a,b=B.tiles[k,'up']
    if A.rest[k] or (np.abs(C-A.tiles[k,'up'][0]).max(2)*a>6).mean()>.02: it.append((i,[trim(C,a,b)]))
pos=pack(it,'fresh.webp',84,1); fresh={i:dict(up=v) for (i,_),v in pos.items()}
# the streak's own tiles, pressed alone: outline and the light they throw
S,rest,errs=B,set(),[]; spill=[]
for k in LIT:
    _,(_,e,_),sp,er=work(k); spill+=sp; errs+=er; fresh[IDX[k]]['d']=e['d']
print('alone rebuild error',np.mean(errs).round(2)); ps=pack(spill,'spill-fresh.webp',92,4)
for (key,_),v in ps.items(): fresh[IDX[key[0]]].setdefault('light',[]).append([-1 if key[1]=='f' else IDX[key[1]],*v])
fa=np.asarray(Image.open('out/unlit.png').convert('RGBA'))[...,3]; Image.fromarray(np.dstack([B.floor.clip(0,255).astype(np.uint8),fa])).save(OUT+'floor-fresh.webp',quality=84,alpha_quality=90,method=5)
t=open(OUT+'tiles.js').read(); head,body=t.split('const TILES = '); d=json.loads(body.rstrip().rstrip(';')); d['fresh']=fresh
if 'fresh:' not in head: head+='// fresh: what differs on the empty field, by position in `field`: raised tile, and outline and light for the tiles of the streak.\n'
open(OUT+'tiles.js','w').write(head+'const TILES = '+json.dumps(d,separators=(',',':'))+';\n'); print(len(it),'fresh tiles')
