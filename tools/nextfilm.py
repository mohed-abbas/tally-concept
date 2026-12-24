# Assemble a scroll film from next.py's frames: python3 nextfilm.py board|missed|hundred <out folder> [frame ...: only these, as PNG]
# The film is saved as next-<name>.js: its H.264 pictures one by one, for next.js to decode around the scroll.
import sys,os,re,json,base64,subprocess,multiprocessing,numpy as np
from PIL import Image,ImageFilter
name,out,only=sys.argv[1],sys.argv[2],[float(v) for v in sys.argv[3:]]; W,H=1920,1200
N=dict(board=152,missed=126,hundred=126)[name]; DENSE,PER=dict(board=(46,4),missed=(80,3),hundred=(0,1))[name]; GROUP=6 # the same as `dense` in next.js
stem=lambda f:f'{int(f+1e-6):03d}'+(f'_{round(f%1*100):02d}' if .001<f%1<.999 else '')
cl=lambda x:np.clip(x,0,1); ss=lambda x:cl(x)**2*(3-2*cl(x)); hx=lambda s:np.array([int(s[i:i+2],16) for i in(0,2,4)],np.float32)
def ramp(stops,h):
    y=(np.arange(h)+.5)/h; p=[s for s,_ in stops]; return np.dstack([np.interp(y,p,[c[k] for _,c in stops]) for k in range(len(stops[0][1]))])[0][:,None]
page=ramp([(0,hx('fcf5f1')),(.55,hx('faede6')),(1,hx('f6e2d8'))],H); night=ramp([(0,hx('1f1836')),(.5,hx('3a2a5c')),(1,hx('4a3468'))],H)
haze=np.zeros((H,1,1),np.float32); y0,y1=int(.477778*H),int(.688889*H); haze[y0:y1]=ramp([(0,(0,)),(.12,(235/255,)),(.35,(191/255,)),(1,(0,))],y1-y0)
def load(f,size=(W,H)): c=np.asarray(Image.open(f'{name}/{stem(f)}.png').convert('RGBA').resize(size,Image.LANCZOS)).astype(np.float32); return c[...,:3],c[...,3:]/255
base=ground=None
if name=='board':
    ground=hx('f5ddd5'); c,a=load(46); ground=c[-60:].mean((0,1)); base=c*a+ground*(1-a); print('ground #%02x%02x%02x'%tuple(int(round(v)) for v in ground))
    x0,y0c,x1,y1c=[int(round(v*4/3)) for v in (590,230,1390,710)]; n=30; r=np.linspace(0,1,n); m=np.ones((y1c-y0c,x1-x0),np.float32); m[:n]*=r[:,None]; m[-n:]*=r[::-1][:,None]; m[:,:n]*=r; m[:,-n:]*=r[::-1]; m=m[...,None]
def frame(f):
    if name=='board':
        if f>46: c,a=load(f,(x1-x0,y1c-y0c)); I=base.copy(); I[y0c:y1c,x0:x1]=I[y0c:y1c,x0:x1]*(1-m)+(c*a+ground*(1-a))*m; return I
        c,a=load(f); t=1-f/46; top=a[:,::16,0]; edge=int(np.median(np.argmax(top>.5,0))) if (top[0]<.5).mean()>.5 else 0
        if edge: k=1-ss((t-.6)/.4); a=a*(1-k*(1-ss((np.arange(H)-edge+4)/190))[:,None,None])
        bg=ground*(1-ss(t/.7))+page*ss(t/.7); h=haze*ss((t-.35)/.65); return (c*a+bg*(1-a))*(1-h)+hx('f9ece5')*h
    c,a=load(f)
    if name=='hundred' and f:
        # Where the floor melts away its edge is a little speckled: smooth it, but leave the tiles' outlines alone.
        A=Image.fromarray((a[...,0]*255).astype(np.uint8)); soft=lambda v:np.asarray(Image.fromarray(v.clip(0,255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))).astype(np.float32)
        near=np.asarray(A.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(2))).astype(np.float32)/255; w=ss((.99-near)/.05)[...,None]
        b=soft(a[...,0]*255)[...,None]/255; q=soft(c*a)/np.maximum(b,.02); c=c*(1-w)+np.minimum(q,255)*w; a=a*(1-w)+b*w
    if name=='missed':
        k=ss((f-50)/26)*(1-ss((f-86)/28)); bg=page*(1-k)+night*k; return (c*a+bg*(1-a))*(1-haze)+(hx('f9ece5')*(1-k)+hx('3a2a5c')*k)*haze
    t=1-f/30; h=haze*ss((t-.35)/.65); return (c*a+page*(1-a))*(1-h)+hx('f9ece5')*h
save=lambda I,p,**k:Image.fromarray(I.clip(0,255).round().astype(np.uint8)).save(p,**k)
os.makedirs(out,exist_ok=True)
if only:
    for f in only: save(frame(f),f'{out}/{name}-{stem(f)}.png')
    sys.exit()
# Every group starts with a complete picture, so scrolling back and forth stays quick.
p=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','30','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p','-c:v','libx264','-preset','slow','-crf',os.environ.get('CRF','21'),'-g',str(GROUP),'-keyint_min',str(GROUP),'-sc_threshold','0','-flags','+cgop','-bf','0','-tune','animation','-x264-params','aq-mode=3','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-bsf:v','h264_metadata=aud=insert','-f','h264',f'{out}/next-{name}.h264'],stdin=subprocess.PIPE)
grain=np.random.default_rng(1).triangular(-1.6,0,1.6,(H//2,W//2,1)).repeat(2,0).repeat(2,1).astype(np.float32)
def ready(f): return (frame(f)+grain).clip(0,255).round().astype(np.uint8).tobytes()
with multiprocessing.get_context('fork').Pool(int(os.environ.get('JOBS','6'))) as pool:
    for b in pool.imap(ready,[i/PER for i in range(DENSE*PER)]+list(range(DENSE,N+1)),chunksize=2): p.stdin.write(b)
# The last frame, cropped, for reduced motion.
I=frame(N)
x=[int(v*4/3) for v in dict(board=(540,200,1436,760),missed=(160,200,1280,900),hundred=(471,150,1351,700))[name]]; save(I[x[1]:x[3],x[0]:x[2]],f'{out}/next-{name}.webp',quality=84,method=5); p.stdin.close(); p.wait()
raw=f'{out}/next-{name}.h264'; d=open(raw,'rb').read(); at=[m.start() for m in re.finditer(b'\0\0\0\1\x09',d)]+[len(d)]; sizes=[b-a for a,b in zip(at,at[1:])]; assert len(sizes)==DENSE*PER+N-DENSE+1
open(f'{out}/next-{name}.js','w').write("tallyFilm({group:%d,sizes:%s,data:'%s'})\n"%(GROUP,json.dumps(sizes,separators=(',',':')),base64.b64encode(d).decode())); os.remove(raw); print(name,len(sizes),'pictures',len(d)//1024,'KB')
