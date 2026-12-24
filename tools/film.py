# Assemble a loader film from intro.py's frames: python3 film.py fourth|week <out folder>
import sys,os,json,subprocess,numpy as np
from PIL import Image
name,out=sys.argv[1],sys.argv[2]; W,H=1920,1200
PULL,END,CROP=dict(fourth=(50,104,(530,260,910,640)),week=(60,110,(230,360,1210,580)))[name]
ss=lambda x:(lambda t:t*t*(3-2*t))(np.clip(x,0,1)); hx=lambda s:np.array([int(s[i:i+2],16) for i in(0,2,4)],np.float32)
def ramp(stops,h):
    y=(np.arange(h)+.5)/h; p=[s for s,_ in stops]; return np.dstack([np.interp(y,p,[c[k] for _,c in stops]) for k in range(len(stops[0][1]))])[0][:,None]
page=ramp([(0,hx('fcf5f1')),(.55,hx('faede6')),(1,hx('f6e2d8'))],H)
haze=np.zeros((H,1,1),np.float32); y0,y1=int(.477778*H),int(.688889*H); haze[y0:y1]=ramp([(0,(0,)),(.12,(235/255,)),(.35,(191/255,)),(1,(0,))],y1-y0)
def rgba(p):
    i=Image.open(p).convert('RGBA'); return i
F0=np.asarray(rgba(f'{name}/000.png').resize((W,H))).astype(np.float32); a=F0[...,3:]/255
ys=np.where(a[:,0,0]>.99)[0][0]; ground=F0[ys+6:ys+40,:,:3].mean((0,1)) if ys>0 else F0[:40,:,:3].mean((0,1))
print('ground #%02x%02x%02x'%tuple(int(round(v)) for v in ground),'corner spread',F0[-30:,:,:3].mean((0,1)).round(1))
base=F0[...,:3]*a+ground*(1-a)
x0,y0c,x1,y1c=[int(round(v*4/3)) for v in CROP]; m=np.ones((y1c-y0c,x1-x0),np.float32); n=30; r=np.linspace(0,1,n); m[:n]*=r[:,None]; m[-n:]*=r[::-1][:,None]; m[:,:n]*=r; m[:,-n:]*=r[::-1]; m=m[...,None]
def frame(f):
    if f<=PULL:
        if f==0: return base
        c=np.asarray(rgba(f'{name}/{f:03d}.png').resize((x1-x0,y1c-y0c))).astype(np.float32); al=c[...,3:]/255; c=c[...,:3]*al+ground*(1-al); I=base.copy(); I[y0c:y1c,x0:x1]=I[y0c:y1c,x0:x1]*(1-m)+c*m; return I
    c=np.asarray(rgba(f'{name}/{f:03d}.png').resize((W,H),Image.LANCZOS)).astype(np.float32); al=c[...,3:]/255; t=(f-PULL)/(END-PULL-1)
    # The floor stops at a hard line far away: melt it into the background until the hero's own haze takes over.
    top=al[:,::16,0]; edge=int(np.median(np.argmax(top>.5,0))) if (top[0]<.5).mean()>.5 else 0
    if edge: k=1-ss((t-.6)/.4); al=al*(1-k*(1-ss((np.arange(H)-edge+4)/190))[:,None,None])
    bg=ground*(1-ss(t/.7))+page*ss(t/.7); I=c[...,:3]*al+bg*(1-al); h=haze*ss((t-.35)/.65); return I*(1-h)+hx('f9ece5')*h
os.makedirs(out,exist_ok=True); last=max(f for f in range(END+1) if all(os.path.exists(f'{name}/{g:03d}.png') for g in range(f+1))) if '--partial' in sys.argv else END
Image.fromarray(base.clip(0,255).round().astype(np.uint8)).save(f'{out}/intro-{name}.webp',quality=82,method=5)
p=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','30','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','slow','-crf','19','-tune','animation','-x264-params','aq-mode=3:deadzone-inter=6:deadzone-intra=6','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',f'{out}/intro-{name}.mp4'],stdin=subprocess.PIPE)
# A fixed, barely visible grain keeps the soft gradients from breaking into bands. It never moves, so it costs little.
grain=np.random.default_rng(1).triangular(-1.6,0,1.6,(H//2,W//2,1)).repeat(2,0).repeat(2,1).astype(np.float32)
for f in range(last+1): I=frame(f)+grain; p.stdin.write(I.clip(0,255).round().astype(np.uint8).tobytes())
Image.fromarray(I.clip(0,255).astype(np.uint8)).save(f'{name}_last.png'); p.stdin.close(); p.wait(); print(name,last+1,'frames',os.path.getsize(f'{out}/intro-{name}.mp4')//1024,'KB')
