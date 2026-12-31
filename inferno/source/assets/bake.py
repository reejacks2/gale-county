"""Everything captured from the real world, reduced to one file the painter can read."""
import pickle,json,sys,glob,os,struct;from look3 import *
from mathutils.bvhtree import BVHTree;from mathutils import Vector;from scipy.spatial import cKDTree
bpy=P.bpy;T,U=body_tris();UV=BASE[1]
VB=[];IB=[];nv=0;ni=0;META={'mesh':{},'anim':{},'map':{}};PAL=[];prow=0
SKINS=[];HAIRL={'short01':0,'short02':1,'short04':2,'long01':3};EYES=['brown','grey','bluegreen','lightblue'];BROW=['eyebrow004','eyebrow009','eyebrow010']
def h16(a):return np.asarray(a,np.float16)
def oct8(n):return np.clip(np.round(np.asarray(n)*127),-127,127).astype(np.int8)
def split(p,t,uv,tuv):
    k=np.stack([t.ravel(),tuv.ravel()],1);u,inv=np.unique(k,axis=0,return_inverse=True);return p[u[:,0]],uv[u[:,1]],inv.reshape(-1,3),u[:,0]
def vn(p,t):
    n=np.zeros_like(p);a=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    for k in range(3):np.add.at(n,t[:,k],a)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def deci(p,t,uv,tuv,ratio,keep=None):
    """Fewer triangles, same shape. keep: 0..1 per vertex, how much detail to hold."""
    if ratio>=1:return p,t,uv,tuv
    kk=np.round(p,5);_,fi,iv=np.unique(kk,axis=0,return_index=True,return_inverse=True);iv=iv.ravel()
    if len(fi)<len(p)*.9:p=p[fi];t=iv[t];ok=(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2]);t=t[ok];tuv=np.asarray(tuv)[ok];keep=None if keep is None else np.asarray(keep)[fi]
    P.reset();o=P.mesh(p,t,uv,tuv);bpy.context.view_layer.objects.active=o
    m=o.modifiers.new('d','DECIMATE');m.ratio=ratio;m.use_collapse_triangulate=True
    if keep is not None:
        g=o.vertex_groups.new(name='k')
        for i,w in enumerate(keep):g.add([i],float(w),'REPLACE')
        m.vertex_group='k';m.invert_vertex_group=True;m.vertex_group_factor=1.
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());q=e.to_mesh();q.calc_loop_triangles();a=np.array([v.co[:] for v in q.vertices]);l=np.array([x.uv[:] for x in q.uv_layers[0].data]) ;tt=np.array([x.vertices[:] for x in q.loop_triangles]);tl=np.array([x.loops[:] for x in q.loop_triangles])
    uq,inv=np.unique(np.round(l,5),axis=0,return_inverse=True);inv=inv.ravel();e.to_mesh_clear();return np.stack([a[:,0],a[:,2],-a[:,1]],1),tt,uq,inv[tl]
RAY=None
def ao(p,n,bvh,far=.4,k=20):
    r=np.random.RandomState(2);o=np.ones(len(p));d=r.randn(k,3);d/=np.linalg.norm(d,axis=1,keepdims=True)
    for i in range(len(p)):
        h=0;w=0;q=Vector(p[i]+n[i]*.006)
        for x in d:
            c=x@n[i];y=x if c>0 else -x;c=abs(c);w+=c;hit=bvh.ray_cast(q,Vector(y),far)
            if hit[0] is not None:h+=c*(1-(hit[3]/far)**.7)
        o[i]=1-h/w
    return o
def emit(name,lod,parts):
    """parts: dicts with p,n,uv,t,rgb,ao,kind,layer,wind,W"""
    global nv,ni
    f=ni;base=nv
    for q in parts:
        m=len(q['p']);
        if not m:continue
        W=q.get('W');
        if W is None:bi=np.zeros((m,4),np.uint8);bw=np.zeros((m,4),np.uint8);bw[:,0]=255
        else:
            i=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,i,1);w/=w.sum(1,keepdims=True);bw=np.round(w*255).astype(int);bw[:,0]+=255-bw.sum(1);bi=i.astype(np.uint8);bw=np.clip(bw,0,255).astype(np.uint8)
        a=np.zeros(m,dtype=[('p','<f4',3),('n','i1',4),('u','<f2',2),('c','u1',4),('k','u1',4),('b','u1',4),('w','u1',4)])
        S=np.array([-1,1,-1.]) if W is not None else np.ones(3)
        a['p']=q['p']*S;a['n'][:,:3]=oct8(q['n']*S);a['u']=h16(q['uv']);rgb=np.broadcast_to(np.asarray(q['rgb'],float),(m,3));a['c'][:,:3]=np.clip(np.sqrt(np.clip(rgb,0,1))*255,0,255);a['c'][:,3]=np.clip(q['ao']*255,0,255);a['k'][:,0]=q['kind'];a['k'][:,1]=q['layer'];a['k'][:,2]=np.clip(np.broadcast_to(q.get('wind',0.),(m,))*255,0,255);a['b']=bi;a['w']=bw
        VB.append(a.tobytes());IB.append((q['t']+nv).astype(np.uint32).ravel());nv+=m;ni+=q['t'].size
    META['mesh'].setdefault(name,{})[lod]=[f,ni-f]
    print(name,lod,'tris',(ni-f)//3,'verts',nv-base,flush=True)
def figure(name,who,hi=11000,lo=1500,crop=None,hood=False,wear=True,hide=False,tint=(1,1,1),flat=False,eye=(1,1,1),extra=None,edit=None):
    c,v,j,e=rest(who);_,v0,_,_=person(who);y0=v0[np.unique(T)][:,1].min()/10
    sk=glob.glob(c['skin'].rsplit('/',1)[0]+'/*.png')[0]
    if sk not in SKINS:SKINS.append(sk)
    layer=SKINS.index(sk);G=pickle.load(open(f'g_{who}.pkl','rb')) if wear and os.path.exists(f'g_{who}.pkl') else []
    ft=lambda f:sum([[[q[0],q[a],q[a+1]] for a in range(1,len(q)-1)] for q in f],[])
    allv=[v];allt=[T.tolist()];o=len(v)
    for p,f,s in G:allv.append(p);allt.append((np.array(ft(f))+o).tolist());o+=len(p)
    bvh=BVHTree.FromPolygons(np.concatenate(allv).tolist(),sum(allt,[]))
    keepv=np.ones(NV,bool) if crop is None else crop(v,j)
    if hide:
        yn=j[BN.index('neck')][1];armt=W23[:,[8,12,21,22]].sum(1);keepv&=(v[:,1]>yn-.05)|(armt>.35)|(v[:,1]<.13)
    sel=keepv[T].all(1);t,tu=T[sel],U[sel];keep=np.clip(W23[:,4]*1.+W23[:,[8,12]].sum(1)*.55,0,1)
    headtop=v[np.unique(T)][:,1].max()
    uT=np.unique(T);kd0=cKDTree(v[uT]);kd=type('K',(),dict(query=lambda self,q:(None,uT[kd0.query(q)[1]])))();NV0=sew.vnorm(v);res=[]
    for lod,want in(('hi',hi),('lo',lo)):
        r=min(1,want/len(t));p2,t2,u2,tu2=deci(v,t,UV,tu,r,None if flat else keep if lod=='hi' else W23[:,4]*.6);used=np.unique(t2);n2=vn(p2,t2)
        if r>=1:n2=sew.vnorm(v)
        p3,u3,t3,src=split(p2,t2,u2,tu2);_,i=kd.query(p3);n3=NV0[i];W=W23[i];parts=[dict(p=p3,n=n3,uv=u3*[1,-1]+[0,1],t=t3,rgb=tint,ao=ao(p3,n3,bvh),kind=0,layer=layer,W=W)]
        head=np.zeros(len(BN));head[4]=1
        hx=[((SY+'eyes/high-poly/high-poly.mhclo'),1)] if lod=='hi' else []
        if c['hair']:hx.append((glob.glob(SY+f"hair/{c['hair']}/*.mhclo")[0],2))
        if lod=='hi':hx+=[(glob.glob(SY+f"eyebrows/{c['brow']}/*.mhclo")[0],3),(glob.glob(SY+'eyelashes/eyelashes01/*.mhclo')[0],4)]
        if crop is not None and not keepv[W23[:,4]>.9].any():hx=[]
        for f,k in hx:
            hv,ht,hf,hu=clo(v0,f);hv=hv/10;hv[:,1]-=y0;a,b=tris(hf,hu)
            if lod=='lo' and k==2:hv,a,ht,b=deci(hv,a,ht,b,.3)
            if k==1:hv,a,ht,b=deci(hv,a,ht,b,.45)
            nn=vn(hv,a);q,uq,a2,s=split(hv,a,ht,b);nq=nn[s];WW=np.tile(head,(len(q),1));wind=0.;col=eye if k==1 else (1,1,1);ky=2
            if k==1:
                e_=EYES.index(c['eye'] if c['eye'] in EYES else {'green':'bluegreen','blue':'lightblue','ice':'lightblue','brownlight':'brown'}[c['eye']]);uq=(uq*[1,-1]+[0,1])*.5+[(e_%2)*.5,(e_//2)*.5];ky=1;L=5
            elif k==2:
                uq=uq*[1,-1]+[0,1];L=HAIRL[c['hair']];col=c['hc'];ny=headtop-.24;d=np.clip((ny-q[:,1])/.10,0,1);chest=np.zeros(len(BN));chest[2]=1;nk=np.zeros(len(BN));nk[3]=1;up=np.clip((ny+.05-q[:,1])/.07,0,1)[:,None];WW=head*(1-up)+(nk*(1-d[:,None])+chest*d[:,None])*up;wind=np.clip((ny-q[:,1])*2.2,0,1)
                # Hair is shaded as one soft mass, not as separate cards.
                cc=np.array([0,headtop-.12,q[:,2].mean()]);sph=q-cc;sph/=np.linalg.norm(sph,axis=1,keepdims=True);nq=nq*np.sign((nq*sph).sum(1))[:,None]*.5+sph*.5;nq/=np.linalg.norm(nq,axis=1,keepdims=True)
            else:
                z=BROW.index(c['brow'] if c['brow'] in BROW else 'eyebrow004') if k==3 else 3;uq=(uq*[1,-1]+[0,1])*.5+[(z%2)*.5,(z//2)*.5];L=4;col=(np.array(c.get('hc',(.12,.09,.07)))*.6 if k==3 else (.04,.035,.03))
            parts.append(dict(p=q,n=nq,uv=uq,t=a2,rgb=col,ao=ao(q,nq,bvh,.12,10)*.5+.5 if k==2 else np.full(len(q),.85),kind=ky,layer=L,W=WW,wind=wind))
        if crop is None or G and (hood or wear):
            for p,f,s in G:
                f=np.array(ft(f));cc=p[:,[0,2]].mean(0);ang=np.arctan2(p[:,0]-cc[0],p[:,2]-cc[1]);uv=np.stack([ang*.2,p[:,1]],1);wt=(5200 if hood else 5600 if hide else 3200) if lod=='hi' else (700 if hide else 380)
                # Repair the seam where the angle wraps round.
                tu3=f.copy();ex=[];m={}
                au=uv[f][:,:,0];bad=(au.max(1)-au.min(1))>.5
                for r_ in np.where(bad)[0]:
                    for k in range(3):
                        i_=f[r_,k]
                        if uv[i_,0]<0:
                            if i_ not in m:m[i_]=len(uv)+len(ex);ex.append(uv[i_]+[2*np.pi*.2,0])
                            tu3[r_,k]=m[i_]
                uvx=np.concatenate([uv,np.array(ex).reshape(-1,2)]);p2,t2,u2,tu2=deci(p,f,uvx,tu3,min(1,wt/len(f)));n0=vn(p,f);q,uq,a2,s_=split(p2,t2,u2,tu2);nq=n0[cKDTree(p).query(q)[1]];W0=sew.bindw(p,v,j,f=[list(x) for x in f],skirt=s);_,i=cKDTree(p).query(q);wi=np.clip((j[BN.index('root')][1]-q[:,1])*1.1,0,1)
                col={'dante':(.112,.021,.017),'poet':(.30,.25,.19),'sage':(.24,.12,.05),'lady':(.42,.40,.35),'charon':(.05,.045,.042),'big':(.07,.055,.04)}.get(who,(.12,.10,.08))
                parts.append(dict(p=q,n=nq,uv=uq,t=a2,rgb=col,ao=np.minimum(ao(q,nq,bvh,.25,16),1),kind=3,layer=8,W=(np.tile(head,(len(q),1)) if hood else W0[i]),wind=0 if hood else wi))
        if extra:parts+=extra(v,j,lod)
        if edit:parts=edit(parts,v,j)
        emit(name,lod,parts)
    return c,v,j,e
def pal(Q,X,j):
    global prow
    S=np.diag([-1.,1,-1]);t=X-np.einsum('fbij,bj->fbi',Q,j);R=np.einsum('ij,fbjk,kl->fbil',S,Q,S);t=t@S;M4=np.concatenate([R,t[...,None]],3).reshape(len(Q),-1,4)
    PAL.append(h16(np.concatenate([M4,M4[:1]])));r=prow;prow+=len(Q)+1;return r
def des(Q,j,b,to,child,k=1.):
    """Turn one limb to point where we ask, keeping a share of the recorded sway."""
    i=BN.index(b);d=j[BN.index(child)]-j[i] if isinstance(child,str) else child;R=between(d,np.array(to,float));Q[:,i]=orthf(Q[:,2]@R if k else np.tile(R,(len(Q),1,1)))
orthf=M.orth
def arms(Q,j,e,mode):
    if mode is None:return Q
    Q=Q.copy();up=M.orth(Q[:,2]*.35+np.eye(3)*.65);keep=Q[:,2].copy();Q[:,2]=up
    def A(s,a,f,h):des(Q,j,'arm'+s,a,'fore'+s);des(Q,j,'fore'+s,f,'hand'+s);des(Q,j,'tw'+s,f,'hand'+s);des(Q,j,'hand'+s,h,e['hand'+s]-j[BN.index('hand'+s)])
    if mode=='lamp':A('L',(.28,-.93,.22),(.10,-.12,.98),(.02,-.35,.93))
    if mode=='cross':A('L',(.97,.06,-.05),(1,.03,.02),(1,-.12,.05));A('R',(-.97,.06,-.05),(-1,.03,.02),(-1,-.12,.05))
    if mode=='oar':A('R',(-.35,-.75,.55),(.05,.35,.93),(.2,.25,.94));A('L',(.4,-.88,.25),(-.55,-.1,.83),(-.6,-.1,.75))
    if mode=='bow':A('L',(.22,-.3,.93),(.0,.06,1.),(.0,.05,1.));A('R',(-.5,-.55,.65),(.55,.25,.8),(.5,.2,.85))
    if mode=='fork':A('R',(-.42,-.8,.42),(-.12,.25,.96),(-.1,.3,.95));A('L',(.5,-.85,.05),(.25,-.75,.6),(.1,-.8,.6))
    if mode=='brood':A('L',(.62,-.75,.2),(-.25,-.35,.9),(-.3,-.6,.7));A('R',(-.62,-.75,.2),(.25,-.35,.9),(.3,-.6,.7))
    Q[:,2]=keep;return Q
def bone(n,m):
    w=np.zeros((m,len(BN)));w[:,BN.index(n)]=1;return w
def tube(pts,rad,sides=8,uvk=1.):
    pts=np.array(pts,float);d=np.gradient(pts,axis=0);d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9;ref=np.array([.3,.1,1.]);V=[];N=[];U_=[];Tt=[];s=0
    for i in range(len(pts)):
        a=np.cross(d[i],ref);a/=np.linalg.norm(a)+1e-9;c=np.cross(d[i],a);ref=np.cross(a,d[i]);s+=np.linalg.norm(pts[i]-pts[i-1]) if i else 0
        for k in range(sides+1):t=k/sides*2*np.pi;o=a*np.cos(t)+c*np.sin(t);V.append(pts[i]+o*rad[i]);N.append(o);U_.append([k/sides*uvk,s*2.2])
    for i in range(len(pts)-1):
        for k in range(sides):q=i*(sides+1)+k;Tt+=[[q,q+1,q+sides+1],[q+1,q+sides+2,q+sides+1]]
    return np.array(V),np.array(N),np.array(U_),np.array(Tt)
def spl(P_,n):
    P_=np.array(P_,float);t=np.linspace(0,len(P_)-1,n);i=np.minimum(t.astype(int),len(P_)-2);f=(t-i)[:,None];p0=P_[np.maximum(i-1,0)];p1=P_[i];p2=P_[i+1];p3=P_[np.minimum(i+2,len(P_)-1)]
    return .5*(2*p1+(p2-p0)*f+(2*p0-5*p1+4*p2-p3)*f*f+(3*p1-p0-3*p2+p3)*f**3)
def solid(q,bn,rgb,layer,lod,wind=0.):
    V,N,U_,Tt=q;return dict(p=V,n=N,uv=U_,t=Tt,rgb=rgb,ao=np.full(len(V),.8),kind=7,layer=layer,W=bone(bn,len(V)),wind=wind)
def wing(side,root,elbow,wrist,tips,end,lod,rgb=(.055,.032,.03)):
    """A leather wing: arm, fingers, and skin slung between them."""
    S=np.array([side,1,1.]);n=10 if lod=='hi' else 4;out=[];R=[np.array(x)*S for x in(root,elbow,wrist)];tp=[np.array(t)*S for t in tips]
    out.append(solid(tube(spl(R,14),np.interp(np.linspace(0,1,14),[0,.5,1],[.05,.036,.026]),8),'chest',np.array(rgb)*1.2,13,lod))
    F=[]
    for t in tp:
        m=(R[2]+t)/2+np.array([0,.10,0])*np.linalg.norm(t-R[2]);c=spl([R[2],m,t],n+1);F.append(c);out.append(solid(tube(c,np.linspace(.018,.005,n+1),6),'chest',np.array(rgb)*1.3,13,lod))
    F.append(spl([R[1],(R[1]+np.array(end)*S)/2+[0,.03,0],np.array(end)*S],n+1));V=[];Uv=[];Tt=[];w=[]
    for a in range(len(F)-1):
        for i in range(n+1):
            for k in range(n+1):
                f=k/n;t=i/n;p=F[a][i]*(1-f)+F[a+1][i]*f;arc=np.sin(np.pi*f);o=(F[a][0]*(1-f)+F[a+1][0]*f);p=p+(o-p)*arc*.22*t**2;p=p+np.array([0,0,-.07])*arc*t+np.array([0,0,.012*np.sin(f*19+t*7)*t]);V.append(p);Uv.append([p[0]*1.6,p[1]*1.6]);w.append(.5*t*arc)
        b=a*(n+1)**2
        for i in range(n):
            for k in range(n):q=b+i*(n+1)+k;Tt+=[[q,q+1,q+n+1],[q+1,q+n+2,q+n+1]]
    V=np.array(V);Tt=np.array(Tt);N=vn(V,Tt);out.append(dict(p=V,n=N,uv=np.array(Uv),t=Tt,rgb=rgb,ao=np.full(len(V),.9),kind=7,layer=13,W=bone('chest',len(V)),wind=np.array(w)));return out
def horn(side,base,mid,tip,r,lod,rgb=(.05,.042,.035)):
    S=np.array([side,1,1.]);return solid(tube(spl([np.array(x)*S for x in(base,mid,tip)],14 if lod=='hi' else 6),np.linspace(1,.12,14 if lod=='hi' else 6)*r*(1+.06*np.sin(np.arange(14 if lod=='hi' else 6)*2.6)),9),'head',rgb,7,lod)
RUNS=dict(dante='35_22',virgil='35_17')
IDLE=dict(cry=('79_72',200,860,56),chin=('80_45',300,1300,48),cold=('79_68',620,1120,64),seat=('111_06',262,330,32),stoop=('137_32',2000,3000,48),stand=('111_28',300,1500,48),hold=('80_46',300,1300,48),fear=('79_73',250,800,56),talk=('13_28',250,900,72),lie=('111_06',60,130,24))
def low(Q,X,j,v):
    u=np.unique(T)[::3];p=v[u];W=W23[u];r=[]
    for f in range(len(Q)):r.append((np.einsum('vb,bij,vj->vi',W,Q[f],p)+W@(X[f]-np.einsum('bij,bj->bi',Q[f],j)))[:,1].min())
    return np.array(r)
def animate(name,j,e,walk,idles,mode=None,twist=False,run=None,v=None,shift=None):
    A={}
    def fin(Q,X):
        Q=arms(Q,j,e,mode)
        if twist:
            for b,a in(('neck',1.45),('head',2.9)):Q[:,BN.index(b)]=Q[:,BN.index(b)]@rot([0,1,0],a)
        X=M.chain(Q,X[:,0],j);l=low(Q,X,j,v);n=len(l);k=np.ones(5)/5;X=X.copy();X[:,:,1]-=(np.convolve(np.r_[l[-2:],l,l[:2]],k,'valid') if n!=24 else np.full(n,l.min()))[:,None];return Q,X
    for k,cl,n in(('walk',walk,32),('run',run,24)):
        if cl:
            Q,X,s,i=M.cycle(cl,j,e,n);Q,X=fin(Q,X);A[k]=[pal(Q,X,j),n,round(float(s),3)];TR[(name,k)]=(Q,X)
    A['idle']=[]
    for x in idles:
        cl,a,b,n=IDLE[x];Q,X=M.idle(cl,j,e,a,b,n,sit=x in('seat','lie'))
        if mode=='ice':
            # Only the head lives: the rest is held upright, shoulder deep.
            hd=Q[:,4].copy();nk=Q[:,3].copy();ch=Q[:,2].copy();Q=np.tile(np.eye(3),Q.shape[:2]+(1,1));inv=np.transpose(ch,(0,2,1));soft=lambda R,k:M.orth(R*k+np.eye(3)*(1-k));Q[:,3]=soft(inv@nk,.7);Q[:,4]=soft(hd,.6);X=M.chain(Q,np.zeros((len(Q),3)),j);sh_=(X[:,BN.index('armL')]+X[:,BN.index('armR')])/2;X=X-sh_[:,None]*[1,1,1]+[0,-.015,0]
        elif x in('seat','lie'):
            Q=arms(Q,j,e,mode);X=M.chain(Q,X[:,0],j);X=X.copy();l_=low(Q,X,j,v);l_=np.convolve(np.r_[l_[:3],l_,l_[-3:]],np.ones(7)/7,'valid');X[:,:,1]-=l_[:,None]-(-.012);X[:,:,[0,2]]-=X[:,:1,[0,2]].mean(0)
        else:Q,X=fin(Q,X)
        if shift is not None:X=X+np.array(shift)
        A['idle'].append([pal(Q,X,j),n,round((b-a)/120*(2.5 if x=='seat' else 1.),2)]);TR[(name,x)]=(Q,X)
    META['anim'][name]=A
TR={}
