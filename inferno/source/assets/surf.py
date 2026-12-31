"""Pack scanned surfaces: one picture holds colour above, slope and height below."""
import numpy as np,os,json,glob
from PIL import Image
L=[('rock','rock_face_03'),('strata','dry_riverbed_rock'),('scree','rocks_ground_02'),('gravel','brown_mud_rocks_01'),('mud','brown_mud_03'),('sand','coast_sand_03'),('basalt','rock_face_04'),('bark','bark_willow_02'),('wool','hessian_380'),('wall','castle_wall_slates'),('block','large_sandstone_blocks'),('metal','rusty_metal_04'),('snow','Snow006'),('hide','brown_leather'),('ice','Ice003'),('burnt','burned_ground_01')]
os.makedirs('out',exist_ok=True);mean=[]
def g(n,k):
    if n in('Snow006','Ice003'):f=f'ice/{n}/{n}_1K-JPG_'+{'Diffuse':'Color','nor_gl':'NormalGL','Displacement':'Displacement'}[k]+'.jpg'
    else:f=glob.glob(f'tex/{n}_{k}.*')[0]
    return Image.open(f)
def g8(im):
    a=np.asarray(im).astype(float)
    if a.ndim==3:a=a[...,0]
    lo,hi=np.percentile(a,[.5,99.5]);return np.clip((a-lo)/(hi-lo+1e-6),0,1)
for i,(k,n) in enumerate(L):
    S=1024;c=np.asarray(g(n,'Diffuse').convert('RGB').resize((S,S),3)).astype(float)/255;nr=np.asarray(g(n,'nor_gl').convert('RGB').resize((S,S),3)).astype(float)/255;h=g8(g(n,'Displacement').resize((S,S),3))
    # Take out broad lighting so that repeats do not show.
    from scipy.ndimage import gaussian_filter as gf
    lum=c.mean(2);b=gf(lum,90,mode='wrap');c=np.clip(c*(lum.mean()/np.maximum(b,.02))[...,None]**.75,0,1)
    lin=c**2.2;mean.append([round(float(x),4) for x in lin.mean((0,1))])
    z=np.maximum(nr[...,2]*2-1,.15);sx=np.clip((nr[...,0]*2-1)/z*.35+.5,0,1);sy=np.clip((nr[...,1]*2-1)/z*.35+.5,0,1)
    im=np.concatenate([c,np.stack([sx,sy,h],2)]);Image.fromarray((im*255+.5).astype('u1')).save(f'out/s{i:02d}.webp',quality=80,method=4)
    print(k,n,mean[-1],os.path.getsize(f'out/s{i:02d}.webp')//1024,'k')
json.dump(mean,open('surf.json','w'))
