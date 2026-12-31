"""Recorded human movement (CMU Graphics Lab Motion Capture Database), carried onto our bodies."""
import numpy as np,functools
from body import BN,PAR,between,rot
@functools.lru_cache(None)
def bvh(k):
    s=k.split('_')[0];L=open(f'/home/claude/real/cmu/r/data/{int(s):03d}/{k}.bvh').read().split('\n')
    J,st,i=[],[],0
    while not L[i].startswith('MOTION'):
        p=L[i].split()
        if p and p[0] in('ROOT','JOINT'):J.append([p[1],st[-1] if st else -1,None,0]);st.append(len(J)-1)
        elif p and p[0]=='End':st.append(-9)
        elif p and p[0]=='OFFSET' and st[-1]!=-9:J[st[-1]][2]=np.array([float(x) for x in p[1:]])
        elif p and p[0]=='OFFSET':J[st[-2]].append(np.array([float(x) for x in p[1:]]))
        elif p and p[0]=='}':st.pop()
        i+=1
    D=np.array([[float(x) for x in l.split()] for l in L[i+3:] if l.strip()]);n=len(J);T=len(D)
    G=np.zeros((T,n,3,3));P=np.zeros((T,n,3))
    def R(ax,a):
        c,s=np.cos(a),np.sin(a);z=np.zeros_like(a);o=z+1
        m={'Z':[c,-s,z,s,c,z,z,z,o],'Y':[c,z,s,z,o,z,-s,z,c],'X':[o,z,z,z,c,-s,z,s,c]}[ax];return np.stack(m,-1).reshape(-1,3,3)
    for j in range(n):
        o=0 if j==0 else 3+j*3;a=np.radians(D[:,(3 if j==0 else o):(6 if j==0 else o+3)]);r=R('Z',a[:,0])@R('Y',a[:,1])@R('X',a[:,2]);p=J[j][1]
        if p<0:G[:,j]=r;P[:,j]=D[:,:3]
        else:G[:,j]=G[:,p]@r;P[:,j]=P[:,p]+np.einsum('tij,j->ti',G[:,p],J[j][2])
    N=[x[0] for x in J];return N,[x[2] for x in J],G[1:],P[1:]
SRC={'root':'Hips','spine':'LowerBack','chest':'Spine1','neck':'Neck','head':'Head'}
for a,b in(('L','Left'),('R','Right')):SRC.update({'clav'+a:b+'Shoulder','arm'+a:b+'Arm','fore'+a:b+'ForeArm','tw'+a:b+'ForeArm','hand'+a:b+'Hand','thigh'+a:b+'UpLeg','shin'+a:b+'Leg','foot'+a:b+'Foot','toe'+a:b+'ToeBase'})
AIM={'arm':('fore','ForeArm'),'fore':('hand','Hand'),'tw':('hand','Hand'),'thigh':('shin','Leg'),'shin':('foot','Foot'),'foot':('toe','ToeBase')}
def heading(N,P):
    a=P[:,N.index('LeftUpLeg')]-P[:,N.index('RightUpLeg')]+P[:,N.index('LeftArm')]-P[:,N.index('RightArm')];return np.arctan2(-a[:,2],a[:,0])
def retarget(k,fr,j,ends,face=None,relax=1.):
    """World matrices for each frame in fr (may be fractional). Facing +z, feet on the ground, body centred."""
    N,off,G,P=bvh(k);fr=np.clip(np.asarray(fr,float),0,len(G)-1.001);i0=fr.astype(int);w=(fr-i0)
    B=[];Q=np.zeros((len(fr),len(BN),3,3))
    leg=np.linalg.norm(j[BN.index('thighL')]-j[BN.index('footL')]);sl=np.linalg.norm(off[N.index('LeftLeg')])+np.linalg.norm(off[N.index('LeftFoot')]);k_s=leg/sl
    hd=heading(N,P)
    for bi,b in enumerate(BN):
        s=N.index(SRC[b]);g=G[i0,s]*(1-w)[:,None,None]+G[i0+1,s]*w[:,None,None]
        u,_,vt=np.linalg.svd(g);g=u@vt
        A=np.eye(3);t=b.rstrip('LR')
        if t in AIM:
            sd='L' if b.endswith('L') else 'R';c,sc=AIM[t];o=off[N.index(('Left' if sd=='L' else 'Right')+sc)];A=between(j[BN.index(c+sd)]-j[bi],o)
        elif t=='hand':
            sd=b[-1];A=between(ends[b]-j[bi],np.array([1. if sd=='L' else -1.,0,0]))
        elif t=='toe':A=between(j[bi]-j[BN.index('foot'+b[-1])],off[N.index(('Left' if b[-1]=='L' else 'Right')+'ToeBase')])
        elif b=='head':A=rot([1,0,0],-.2)
        elif b=='neck':A=rot([1,0,0],-.1)
        Q[:,bi]=g@A
    # Forearm twist: half way between elbow and wrist.
    H=np.unwrap(hd)[i0] if face is None else np.full(len(fr),0.)+face
    ch,sh=np.cos(-H),np.sin(-H);z=0*ch;Y=np.stack([ch,z,sh,z,z+1,z,-sh,z,ch],-1).reshape(-1,3,3);Q=np.einsum('tij,tbjk->tbik',Y,Q)
    root=(P[i0,0]*(1-w)[:,None]+P[i0+1,0]*w[:,None])*k_s;root=np.einsum('tij,tj->ti',Y,root)
    X=np.zeros((len(fr),len(BN),3));X[:,0]=root
    order=sorted(range(1,len(BN)),key=lambda b:depth(b))
    for b in order:X[:,b]=X[:,PAR[b]]+np.einsum('tij,j->ti',Q[:,PAR[b]],j[b]-j[PAR[b]])
    return Q,X
def depth(b):
    d=0
    while PAR[b]>=0:b=PAR[b];d+=1
    return d
def cycle(k,j,ends,n=32,start=None):
    """One clean stride: find where the walk best repeats itself, and close the loop."""
    N,off,G,P=bvh(k);a=P[:,N.index('LeftFoot')]-P[:,N.index('RightFoot')];hd=np.unwrap(heading(N,P));z=a[:,0]*np.sin(hd)+a[:,2]*np.cos(hd)
    # hd is the angle of the hips; forward is (sin, cos).
    start=60 if start is None and len(z)>280 else 2 if start is None else start
    zc=[i for i in range(start,len(z)-2) if z[i]<=0<z[i+1]];best=None
    T=np.concatenate([G[:,N.index(s)].reshape(len(G),-1) for s in('LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftArm','RightArm','Spine1')],1)
    for x in range(len(zc)-1):
        for y in range(x+1,min(x+4,len(zc))):
            p=zc[y]-zc[x]
            if not 55<p<260:continue
            c=np.abs(T[zc[x]]-T[zc[y]]).mean()+.4*abs(hd[zc[y]]-hd[zc[x]])
            sp=np.linalg.norm((P[zc[y],0]-P[zc[x],0])[[0,2]])/p
            if sp<.02:continue
            if best is None or c<best[0]:best=(c,zc[x],zc[y])
    c,s,e=best;f=np.linspace(s,e,n,endpoint=False);Q,X=retarget(k,f,j,ends);Q2,X2=retarget(k,np.clip(f-(e-s),0,None),j,ends)
    trav=retarget(k,[s,e],j,ends)[1][:,0];step=np.linalg.norm((trav[1]-trav[0])[[0,2]])
    # Fade the tail into the frames before the start so the loop has no seam.
    w=np.clip((np.arange(n)/n-.75)/.25,0,1);w=w*w*(3-2*w);w=w*(1. if s-(e-s)*.25>1 else 0)
    Q=orth(Q*(1-w)[:,None,None,None]+Q2*w[:,None,None,None])
    X[:,:,[0,2]]-=X[:,:1,[0,2]];X2[:,:,[0,2]]-=X2[:,:1,[0,2]];X[:,0]=X[:,0]*(1-w)[:,None]+X2[:,0]*w[:,None];X=chain(Q,X[:,0],j)
    return Q,ground(X,Q,j,ends),step,(s,e,round(c,3))
def orth(Q):
    u,_,v=np.linalg.svd(Q);return u@v
def chain(Q,root,j):
    X=np.zeros(Q.shape[:2]+(3,));X[:,0]=root
    for b in sorted(range(1,len(BN)),key=depth):X[:,b]=X[:,PAR[b]]+np.einsum('tij,j->ti',Q[:,PAR[b]],j[b]-j[PAR[b]])
    return X
def ground(X,Q,j,ends,each=False):
    lo=[]
    for s in 'LR':
        t=BN.index('toe'+s);f=BN.index('foot'+s);lo.append(X[:,t,1]-j[t][1]);lo.append(X[:,f,1]-j[f][1]);
    lo=np.min(lo,0)
    if not each:
        k=np.ones(5)/5;lo=np.convolve(np.r_[lo[-2:],lo,lo[:2]],k,'valid')
    X=X.copy();X[:,:,1]-=lo[:,None];return X
def idle(k,j,ends,a,b,n=48,sit=False):
    """A stretch of standing still, folded so that it plays back and forth without a jump."""
    N,off,G,P=bvh(k);f=np.linspace(a,b,n);Q,X=retarget(k,f,j,ends);h=np.unwrap(heading(N,P))[np.clip(f.astype(int),0,len(P)-1)]
    Q2,X2=Q[::-1],X[::-1];w=np.clip((np.arange(n)/(n-1)-.8)/.2,0,1);w=(w*w*(3-2*w))
    # close the loop: blend the end into the beginning
    Q=orth(Q*(1-w)[:,None,None,None]+Q[:1]*w[:,None,None,None]);r=X[:,0].copy();r[:,[0,2]]-=r[:,[0,2]].mean(0);r=r*(1-w)[:,None]+r[:1]*w[:,None]
    return Q,(ground(chain(Q,r,j),Q,j,ends) if not sit else chain(Q,r,j))
