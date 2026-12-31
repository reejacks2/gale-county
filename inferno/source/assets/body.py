"""Real people: MakeHuman anatomy (CC0) shaped by age, sex, hunger and expression, reduced to 23 bones."""
import numpy as np,json,os,re,itertools,functools
MH='/home/claude/real/mh/makehuman/data/';SY='/home/claude/real/sys/'
def readobj(f):
    v,t,F,FT,G=[],[],[],[],[];g=''
    for l in open(f):
        p=l.split()
        if not p:continue
        if p[0]=='v':v.append([float(x) for x in p[1:4]])
        elif p[0]=='vt':t.append([float(x) for x in p[1:3]])
        elif p[0]=='g':g=p[1]
        elif p[0]=='f':
            q=[x.split('/') for x in p[1:]];F.append([int(x[0])-1 for x in q]);FT.append([int(x[1])-1 if len(x)>1 and x[1] else 0 for x in q]);G.append(g)
    return np.array(v),np.array(t) if t else np.zeros((1,2)),F,FT,G
BASE=readobj(MH+'3dobjs/base.obj');NV=len(BASE[0])
SKEL=json.load(open(MH+'rigs/default.mhskel'));WG=json.load(open(MH+'rigs/default_weights.mhw'))['weights']
@functools.lru_cache(None)
def target(f):
    d=np.zeros((NV,3))
    for l in open(MH+'targets/'+f+'.target'):
        if l[0]!='#':
            p=l.split()
            if len(p)==4:d[int(p[0])]=[float(x) for x in p[1:]]
    return d
def shape(sex=1.,age=.5,muscle=.5,weight=.5,height=.5,eth={'caucasian':1.},extra={}):
    """age: 0 young adult, 1 old. Others 0..1 with .5 average. Only adults."""
    v=BASE[0].copy();A=[('young',1-age),('old',age)];S=[('male',sex),('female',1-sex)]
    def tri(x,lo,mid,hi):return [(lo,max(0,1-2*x)),(mid,1-abs(2*x-1)),(hi,max(0,2*x-1))]
    M=tri(muscle,'minmuscle','averagemuscle','maxmuscle');W=tri(weight,'minweight','averageweight','maxweight')
    for (s,a),(g,b) in itertools.product(S,A):
        if a*b==0:continue
        for e,c in eth.items():v+=target(f'macrodetails/{e}-{s}-{g}')*a*b*c
        for (m,c),(w,d) in itertools.product(M,W):
            k=a*b*c*d
            if k==0:continue
            v+=target(f'macrodetails/universal-{s}-{g}-{m}-{w}')*k
            if abs(height-.5)>.01:
                h='maxheight' if height>.5 else 'minheight';v+=target(f'macrodetails/height/{s}-{g}-{m}-{w}-{h}')*k*abs(2*height-1)
    for f,k in extra.items():
        if '*' in f:
            for s in(('l','r') if '/*-' in f else ('left','right')):v+=target(f.replace('*',s))*k
        else:v+=target(f)*k
    return v
# 23 working bones
BN=['root','spine','chest','neck','head','clavL','armL','foreL','handL','clavR','armR','foreR','handR','thighL','shinL','footL','toeL','thighR','shinR','footR','toeR','twL','twR']
PAR=[-1,0,1,2,3,2,5,6,21,2,9,10,22,0,13,14,15,0,17,18,19,7,11]
def group(b):
    s='L' if b.endswith('.L') else 'R';n=b.split('.')[0]
    for p,t in(('spine05','root'),('spine04','spine'),('spine03','spine'),('spine0','chest'),('breast','chest'),('root','root'),('pelvis','root'),('neck03','head'),('neck','neck'),('clavicle','clav'),('shoulder','clav'),('upperarm','arm'),('lowerarm01','fore'),('lowerarm02','tw'),('wrist','hand'),('finger','hand'),('metacarpal','hand'),('upperleg','thigh'),('lowerleg','shin'),('foot','foot'),('toe','toe')):
        if n.startswith(p):return t+s if t in('clav','arm','fore','tw','hand','thigh','shin','foot','toe') else t
    return 'head'
def rot(ax,a):
    ax=np.asarray(ax,float);ax=ax/(np.linalg.norm(ax)+1e-12);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def between(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);c=np.cross(a,b);s=np.linalg.norm(c)
    return np.eye(3) if s<1e-8 else rot(c,np.arctan2(s,a@b))
def full_joint(v,n):return v[SKEL['joints'][n]].mean(0)
def curl(v,amt,spread=1.):
    """Bend the fingers into a living hand before the body is bound."""
    for s in 'LR':
        W=full_joint(v,f'wrist.{s}____head');idx=full_joint(v,f'finger2-1.{s}____head');pk=full_joint(v,f'finger5-1.{s}____head');mid=full_joint(v,f'finger3-1.{s}____head')
        across=pk-idx;fwd=mid-W;palm=np.cross(across,fwd)*(1 if s=='L' else -1);palm/=np.linalg.norm(palm)
        chain=[f'finger{f}-{k}.{s}' for f in(1,2,3,4,5) for k in(1,2,3)];M={}
        for b in chain:
            f=int(b[6]);k=int(b[8]);h=full_joint(v,b+'____head');par=SKEL['bones'][b]['parent'];P=M.get(par,(np.eye(3),np.zeros(3)))
            d=full_joint(v,b+'____tail')-h
            # Turn each joint toward the palm side.
            tgt=-palm if CURLSIGN<0 else palm
            ax=np.cross(d,tgt);a=amt*(.55 if f==1 else (.75+.12*f))*(.9 if k==1 else 1.15 if k==2 else .8);R=rot(ax,a)
            M[b]=(P[0]@R,P[0]@(h-R@h)+P[1])
        acc=np.zeros((NV,3));ws=np.zeros(NV)
        for b in chain:
            w=np.array(WG[b]) if b in WG else None
            if w is None or not len(w):continue
            i=w[:,0].astype(int);acc[i]+=w[:,1:2]*(v[i]@M[b][0].T+M[b][1]);ws[i]+=w[:,1]
        jn={}
        for b in chain:
            for e in('____head','____tail'):
                for i in SKEL['joints'][b+e]:
                    if ws[i]==0:jn[i]=v[i]@M[SKEL['bones'][b]['parent']][0].T+M[SKEL['bones'][b]['parent']][1] if SKEL['bones'][b]['parent'] in M and e=='____head' else v[i]@M[b][0].T+M[b][1]
        v=v*(1-ws[:,None])+acc
        for i,p in jn.items():v[i]=p
    return v
CURLSIGN=1
def weights():
    W=np.zeros((NV,len(BN)))
    for b,l in WG.items():
        g=BN.index(group(b))
        for i,w in l:W[int(i),g]+=w
    W/=np.maximum(W.sum(1,keepdims=True),1e-9);return W
W23=weights()
def joints(v):
    J=lambda n:full_joint(v,n);j=np.zeros((len(BN)+0,3));e={}
    h={'root':'root____head','spine':'spine04____head','chest':'spine02____head','neck':'neck01____head','head':'neck03____head'}
    for s in 'LR':h.update({'clav'+s:f'clavicle.{s}____head','arm'+s:f'upperarm01.{s}____head','fore'+s:f'lowerarm01.{s}____head','tw'+s:f'lowerarm01.{s}____tail','hand'+s:f'wrist.{s}____head','thigh'+s:f'upperleg01.{s}____head','shin'+s:f'lowerleg01.{s}____head','foot'+s:f'foot.{s}____head','toe'+s:f'toe2-1.{s}____head'})
    for i,b in enumerate(BN):j[i]=J(h[b])
    ends={'head':J('head____tail'),'handL':J('finger3-1.L____head'),'handR':J('finger3-1.R____head'),'toeL':J('toe2-3.L____tail'),'toeR':J('toe2-3.R____tail')}
    return j,ends
def clo(v,f):
    """Fit a hair, eye or brow mesh to this particular head."""
    base=os.path.dirname(f);sc=np.ones(3);rows=[];on=False;obj=None
    for l in open(f,errors='replace'):
        p=l.split()
        if not p or p[0].startswith('#'):continue
        if p[0]=='obj_file':obj=p[1]
        elif p[0] in('x_scale','y_scale','z_scale'):
            k='xyz'.index(p[0][0]);sc[k]=abs(v[int(p[1])][k]-v[int(p[2])][k])/float(p[3])
        elif p[0]=='verts':on=True
        elif on:
            try:rows.append([float(x) for x in p])
            except ValueError:
                if rows:break
    o=np.zeros((len(rows),3))
    for i,r in enumerate(rows):
        if len(r)==1:o[i]=v[int(r[0])]
        else:
            a,b,c=(int(x) for x in r[:3]);o[i]=v[a]*r[3]+v[b]*r[4]+v[c]*r[5]+(np.array(r[6:9])*sc if len(r)>=9 else 0)
    q=readobj(base+'/'+obj);return o,q[1],q[2],q[3]
def tris(F,FT):
    a,b=[],[]
    for f,t in zip(F,FT):
        for k in range(1,len(f)-1):a.append([f[0],f[k],f[k+1]]);b.append([t[0],t[k],t[k+1]])
    return np.array(a),np.array(b)
BODYF=[i for i,g in enumerate(BASE[4]) if g=='body']
def body_tris():return tris([BASE[2][i] for i in BODYF],[BASE[3][i] for i in BODYF])
