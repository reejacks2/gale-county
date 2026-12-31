import json,numpy as np,glob,os
from PIL import Image
SK,PR=json.load(open('texlist.json'));S='/home/claude/real/sys/';I=lambda f:Image.open(f)
for i,f in enumerate(SK):I(f).convert('RGB').resize((2048,2048),3).save(f'out/k{i}.webp',quality=82,method=5)
def sv(i,rgb,a,n):
    im=np.dstack([rgb,a]) if a is not None else rgb;Image.fromarray(np.clip(im,0,255).astype('u1')).save(f'out/a{i:02d}.webp',quality=82,method=5,alpha_quality=70,exact=True);Image.fromarray(np.clip(n,0,255).astype('u1')).save(f'out/n{i:02d}.webp',quality=82,method=5)
PMN=[[.5,.5,.5]]*16
flat=np.zeros((64,64,3))+[128,128,150]
def grow(rgb,a):
    # Bleed colour outward so that edges never turn black.
    from scipy.ndimage import distance_transform_edt as d
    i=d(a<90,return_distances=False,return_indices=True);return rgb[i[0],i[1]]
for i,h in enumerate(('short01','short02','short04','long01')):
    f=[q for q in glob.glob(S+f'hair/{h}/*.png') if 'normal' not in q][0];a=np.asarray(I(f).convert('RGBA').resize((1024,1024),3)).astype(float);l=(a[...,:3]*[.3,.5,.2]).sum(2);A=a[...,3];l=np.clip(l/np.percentile(l[A>128],85)*190,0,255);l=grow(l,A);sv(i,np.dstack([l]*3),A,flat)
def cells(fs,al):
    o=np.zeros((1024,1024,4))
    for k,f in enumerate(fs):
        a=np.asarray(I(f).convert('RGBA').resize((512,512),3)).astype(float);o[(k//2)*512:(k//2)*512+512,(k%2)*512:(k%2)*512+512]=a
    return o
o=cells([S+f'eyebrows/{b}/{b}.png' for b in('eyebrow004','eyebrow009','eyebrow010')]+[S+'eyelashes/eyelashes01/eyelashes01.png'],1);sv(4,np.zeros((1024,1024,3))+190,o[...,3],flat)
o=cells([S+f'eyes/materials/{b}_eye.png' for b in('brown','grey','bluegreen','lightblue')],0);sv(5,o[...,:3]*(o[...,3:]/255)+(1-o[...,3:]/255)*200,None,flat)
for i,p in enumerate(PR):
    t=f'mod/{p}/textures/{p}';d=np.asarray(I(t+'_diff_1k.jpg').convert('RGB')).astype(float);n=np.asarray(I(t+'_nor_gl_1k.jpg').convert('RGB')).astype(float).copy();q=glob.glob(t+'_arm_1k.jpg')
    if q:
        r=np.asarray(I(q[0]).convert('RGB')).astype(float);d=d*(.45+.55*r[...,:1]/255);n[...,2]=r[...,1]
    sv(6+i,d,None,n);PMN[6+i]=[round(float(x),4) for x in ((d/255)**2.2).mean((0,1))];print(p,(d/255).mean((0,1)).round(3))
os.system('du -ch out/k*.webp | tail -1; du -ch out/a*.webp out/n*.webp | tail -1')

J=json.load(open('out/real.json'));J['pmean']=PMN;json.dump(J,open('out/real.json','w'),separators=(',',':'))
os.system('mkdir -p /home/claude/inferno/game/dist/tex && cp out/*.webp out/real.* /home/claude/inferno/game/dist/tex/ && du -sh /home/claude/inferno/game/dist/tex')
import gzip,base64
b=gzip.compress(open('out/real.bin','rb').read(),9);open('/home/claude/inferno/game/dist/tex/real.txt','w').write(base64.b64encode(b).decode());print('real.txt',len(b)*4//3//1024,'k')
