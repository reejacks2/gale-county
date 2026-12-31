"""Clothes: cut from the body itself, loosened, then left to fall."""
import bpy,bmesh,numpy as np,prev as P
from body import *
T,U=body_tris();QF=[BASE[2][i] for i in BODYF]
def frm(o):
    dg=bpy.context.evaluated_depsgraph_get();e=o.evaluated_get(dg);m=e.to_mesh();p=np.array([v.co[:] for v in m.vertices]);f=[list(q.vertices) for q in m.polygons];n=np.array([v.normal[:] for v in m.vertices]);e.to_mesh_clear();return np.stack([p[:,0],p[:,2],-p[:,1]],1),f,np.stack([n[:,0],n[:,2],-n[:,1]],1)
def vnorm(v):
    n=np.zeros_like(v);a=np.cross(v[T[:,1]]-v[T[:,0]],v[T[:,2]]-v[T[:,0]])
    for k in range(3):np.add.at(n,T[:,k],a)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
def settle(body,cv,cf,pin,frames=45,thick=.006,mass=.25,bend=.15,stiff=18,shrink=0.,air=1.):
    P.reset();b=P.mesh(body,T);b.modifiers.new('c','COLLISION');b.collision.thickness_outer=thick;b.collision.cloth_friction=12
    d=bpy.data.meshes.new('c');d.from_pydata(P.tob(cv).tolist(),[],[list(map(int,f)) for f in cf]);o=bpy.data.objects.new('c',d);bpy.context.scene.collection.objects.link(o)
    g=o.vertex_groups.new(name='pin')
    for i,w in pin.items():g.add([int(i)],float(w),'REPLACE')
    m=o.modifiers.new('cl','CLOTH');s=m.settings;s.quality=7;s.mass=mass;s.tension_stiffness=s.compression_stiffness=stiff;s.shear_stiffness=stiff*.4;s.bending_stiffness=bend;s.vertex_group_mass='pin';s.pin_stiffness=1;s.air_damping=air;s.shrink_min=shrink
    m.collision_settings.distance_min=.005;m.collision_settings.use_self_collision=True;m.collision_settings.self_distance_min=.004;m.collision_settings.collision_quality=3
    sc=bpy.context.scene;sc.frame_start=1;sc.frame_end=frames;m.point_cache.frame_end=frames
    for f in range(1,frames+1):sc.frame_set(f)
    return frm(o)
def noise(p,f,s=0):
    r=np.zeros(len(p));rng=np.random.RandomState(s)
    for o in range(4):
        d=rng.randn(3,3);d/=np.linalg.norm(d,axis=1,keepdims=True)
        for q in d:r+=np.sin(p@q*f*2**o+rng.rand()*6.3)*.5**o
    return r/3
def compact(v,f):
    f=[list(q) for q in f];u=np.unique(np.concatenate([np.array(q) for q in f]));m=-np.ones(len(v),int);m[u]=np.arange(len(u));return v[u],[[int(m[i]) for i in q] for q in f],u
def loops(f):
    from collections import Counter,defaultdict
    c=Counter();
    for q in f:
        for a,b in zip(q,q[1:]+q[:1]):c[(min(a,b),max(a,b))]+=1
    nx=defaultdict(list)
    for q in f:
        for a,b in zip(q,q[1:]+q[:1]):
            if c[(min(a,b),max(a,b))]==1:nx[a].append(b)
    out=[]
    while nx:
        s=next(iter(nx));l=[s];x=nx[s].pop()
        if not nx[s]:del nx[s]
        while x!=s and x in nx:
            l.append(x);y=nx[x].pop()
            if not nx[x]:del nx[x]
            x=y
        out.append(l)
    return out
def garment(v,j,hem,sleeve=0.,loose=.012,flare=1.5,rag=0.,top=None,seed=1,onlyskirt=False,frames=45,bend=.12,wide=.0,cut=0.,rows=26,sub=1):
    """hem, sleeve: how far down the leg (metres above ground) and along the arm (0..1) the cloth reaches. Units of v: metres."""
    J=lambda b:j[BN.index(b)];n=vnorm(v);torso=W23[:,[0,1,2,5,9]].sum(1);armw=W23[:,[6,7,8,21]].sum(1),W23[:,[10,11,12,22]].sum(1)
    waist=J('spine')[1]-.0 if not onlyskirt else J('root')[1]+.03
    neck=J('neck')[1]-.02 if top is None else top
    keep=np.zeros(NV,bool)
    if onlyskirt:keep=(v[:,1]<waist+.05)&(v[:,1]>waist-.05)&(torso>.4)
    else:
        keep=(v[:,1]>waist-.03)&((torso+(np.maximum(*armw) if sleeve>0 else 0))>.62)&(W23[:,[3,4]].sum(1)<.35)&(v[:,1]<neck+.05)&(np.maximum(*armw)<(.5 if sleeve>0 else .55))
        if sleeve>0:
            for s,k in(('L',0),('R',1)):
                a,b,c=J('arm'+s),J('fore'+s),J('hand'+s);l1=np.linalg.norm(b-a);l2=np.linalg.norm(c-b);t=np.where(((v-b)@(b-a))>0,l1+np.clip((v-b)@(c-b)/l2,0,9),np.clip((v-a)@(b-a)/l1,0,l1));t=t/(l1+l2);keep|=(armw[k]>.5)&(t<sleeve)&(W23[:,[8,12][k]]<.5)
    f=[q for q in QF if keep[q].all()];
    cv,cf,src=compact(v,f)
    nn=n[src];off=np.full(len(cv),loose)
    if sleeve>0:
        for s,k in(('L',0),('R',1)):
            a,b,c=J('arm'+s),J('fore'+s),J('hand'+s);t=np.clip(((cv-a)@(c-a))/((c-a)@(c-a)),0,1);aw=armw[k][src]>.5;off=np.where(aw,loose+wide*t**1.5,off)
    # Cloth bridges hollows: relax the cut piece, then stand it off the skin again.
    import scipy.sparse as sp
    ed=np.array([(a,b) for q in cf for a,b in zip(q,q[1:]+q[:1])]);A=sp.coo_matrix((np.ones(len(ed)*2),(np.r_[ed[:,0],ed[:,1]],np.r_[ed[:,1],ed[:,0]])),(len(cv),)*2).tocsr();A.data[:]=1;D=sp.diags(1/np.asarray(A.sum(1)).ravel());o0=cv.copy()
    for it in range(24):
        q=.4*cv+.6*(D@A@cv);dd=((q-o0)*nn).sum(1);cv=q+nn*np.maximum(0,-dd)[:,None]
    cv=cv+nn*off[:,None]
    L=sorted(loops(cf),key=lambda l:cv[l][:,1].mean());low=L[0]
    # Skirt: carry the lowest edge down in rings, opening as it falls.
    ring=cv[low];c0=ring.mean(0);r0=ring-c0;ang=np.arctan2(r0[:,0],r0[:,2]);y0=ring[:,1].mean();H=y0-hem;vs=[cv];base=len(cv);prevr=list(low)
    hipr=[]
    hv=v[(torso>.3)|(W23[:,[13,17]].sum(1)>.5)];
    for a in ang:
        d=np.array([np.sin(a),0,np.cos(a)]);p=hv-c0;hh=p@d;side=np.abs(p[:,0]*d[2]-p[:,2]*d[0]);m=(side<.05)&(hv[:,1]<y0)&(hv[:,1]>y0-.35);hipr.append(hh[m].max() if m.any() else np.linalg.norm(r0,axis=1).mean())
    hipr=np.array(hipr);rr=np.linalg.norm(r0[:,[0,2]],axis=1)
    for r in range(1,rows+1):
        t=r/rows;y=ring[:,1]*(1-min(1,t*4))+(y0-H*t)*min(1,t*4) if t<.25 else np.full(len(low),y0-H*t)
        k=min(1,t*H/.16);R=(rr*(1-k)+np.maximum(hipr+.015,rr)*k)*(1+(flare-1)*max(0,t*H-.1)/max(H,.3));R=R*(1+.03*np.sin(ang*9)*t)
        q=np.stack([c0[0]+np.sin(ang)*R,y,c0[2]+np.cos(ang)*R],1);vs.append(q);cur=list(range(base,base+len(low)));base+=len(low)
        for i in range(len(low)):
            i2=(i+1)%len(low);cf.append([prevr[i2],prevr[i],cur[i],cur[i2]])
        prevr=cur
    cv=np.concatenate(vs)
    if sub:
        d=bpy.data.meshes.new('t');d.from_pydata(cv.tolist(),[],cf);bm=bmesh.new();bm.from_mesh(d);bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.013);bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=sub,use_grid_fill=True,smooth=.3);bm.verts.index_update();cv=np.array([q.co[:] for q in bm.verts]);cf=[[q.index for q in g.verts] for g in bm.faces];bm.free()
    pin={}
    if onlyskirt:
        yt=cv[:,1].max()
        for i in np.where(cv[:,1]>waist-.03)[0]:pin[i]=1.
    else:
        for i in np.where((cv[:,1]>J('armL')[1]+.03))[0]:pin[i]=min(1,.4+(cv[i,1]-J('armL')[1]-.03)*12)
    cv+=np.random.RandomState(seed).randn(*cv.shape)*.0008
    p,fc,nr=settle(v,cv,cf,pin,frames,bend=bend)
    if rag>0:
        cen=np.array([p[q].mean(0) for q in fc]);yy=cen[:,1];lim=yy.min()+rag*(.5+.5*noise(cen,14,seed))+rag*.8*np.maximum(0,noise(cen,33,seed+1));hole=noise(cen,30,seed+3)>1.02;fc=[q for q,k in zip(fc,(yy>lim)&~hole) if k];p,fc,uu=compact(p,fc)
    return p,fc
def bindw(p,v,j=None,smooth=6,f=None,skirt=0.):
    """Cloth follows the nearest flesh, eased along the weave; a skirt swings between both legs."""
    from scipy.spatial import cKDTree
    u=np.unique(T);t=cKDTree(v[u]);d,i=t.query(p,k=4);w=1/(d+.01)**2;w/=w.sum(1,keepdims=True);W=(W23[u][i]*w[:,:,None]).sum(1)
    if skirt>0:
        J=lambda b:j[BN.index(b)];yc=J('thighL')[1]-.02;kn=J('shinL')[1];b=np.clip((yc-p[:,1])/.16,0,1);b=b*b*(3-2*b)*(W[:,[6,7,8,10,11,12,21,22]].sum(1)<.3);a=np.clip((p[:,0]+.15)/.30,0,1);a=a*a*(3-2*a);lo=np.clip((kn+.08-p[:,1])/.3,0,1)*.6
        S=np.zeros_like(W);S[:,0]=skirt;S[:,13]=(1-skirt)*a*(1-lo);S[:,14]=(1-skirt)*a*lo;S[:,17]=(1-skirt)*(1-a)*(1-lo);S[:,18]=(1-skirt)*(1-a)*lo;W=W*(1-b[:,None])+S*b[:,None]
    if f is not None:
        import scipy.sparse as sp
        a=np.concatenate([[(x,y) for x,y in zip(q,q[1:]+q[:1])] for q in f]);n=len(p);A=sp.coo_matrix((np.ones(len(a)*2),(np.r_[a[:,0],a[:,1]],np.r_[a[:,1],a[:,0]])),(n,n)).tocsr();D=sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1));
        for _ in range(smooth):W=.5*W+.5*(D@A@W)
    return W
def hood(v,j,ease=.014,seed=3,frames=26,back=.03):
    """A cloth hood cut from the shape of the skull, open to the face, settled under its own weight."""
    import scipy.sparse as sp
    J=lambda b:j[BN.index(b)];n=vnorm(v);h=W23[:,[3,4]].sum(1);hv=v[np.unique(T)];hw=h[np.unique(T)];top=hv[:,1].max();H=hv[hw>.9]
    ear=J('head')[2]+.012;eye=top-.118;chin=top-.225;y,z=v[:,1],v[:,2]
    lim=ear+.030+.62*np.maximum(0,y-eye)+np.where(y<chin,.2,0);keep=(h>.4)&(z<lim)&(y>J('neck')[1]-.02)
    f=[q for q in QF if keep[q].all()];cv,cf,src=compact(v,f);nn=n[src]
    d=bpy.data.meshes.new('t');ls=sorted(loops(cf),key=len)[::-1];print('hood loops',[len(l) for l in ls][:5])
    ed=np.array([(a,b) for q in cf for a,b in zip(q,q[1:]+q[:1])]);A=sp.coo_matrix((np.ones(len(ed)*2),(np.r_[ed[:,0],ed[:,1]],np.r_[ed[:,1],ed[:,0]])),(len(cv),)*2).tocsr();A.data[:]=1;D=sp.diags(1/np.asarray(A.sum(1)).ravel());rim=np.zeros(len(cv),bool)
    for l in ls:rim[l]=True
    from scipy.spatial import cKDTree
    hull=cKDTree(hv)
    for it in range(60):
        q=.35*cv+.65*(D@A@cv);q[rim]=.8*cv[rim]+.2*q[rim];cv=q
        dd,i=hull.query(cv);nrm=n[np.unique(T)][i];s=((cv-hv[i])*nrm).sum(1);cv+=nrm*np.maximum(0,ease-s)[:,None]
    bk=np.clip((ear-cv[:,2])/.08,0,1);cv[:,2]-=bk*back*np.sin(np.pi*np.clip((cv[:,1]-J('neck')[1])/(top-J('neck')[1]),0,1));cv[:,1]+=.012*bk
    d.from_pydata(cv.tolist(),[],cf);bm=bmesh.new();bm.from_mesh(d);bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=1,use_grid_fill=True,smooth=.6);cv=np.array([q.co[:] for q in bm.verts]);cf=[[q.index for q in g.verts] for g in bm.faces];bm.verts.index_update();cf=[[q.index for q in g.verts] for g in bm.faces];bm.free()
    pin={}
    for l in loops(cf):
        for i in l:pin[i]=1.
    for i in range(len(cv)):
        if cv[i,1]>top-.02:pin[i]=max(pin.get(i,0),.25)
    cv+=np.random.RandomState(seed).randn(*cv.shape)*.0012
    p,fc,nr=settle(v,cv,cf,pin,frames,thick=.006,bend=.25,stiff=10,shrink=-.07);return p,fc
