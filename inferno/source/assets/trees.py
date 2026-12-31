import numpy as np
def tree(seed,H=6.6,thorn=False,lod=0):
    """A dead tree grown branch by branch; its skin is photographed bark."""
    r=np.random.RandomState(seed);V=[];N=[];UVs=[];Tt=[]
    def tube(pts,rad,sides,flare=0.,lob=0.):
        b=len(V);pts=np.array(pts);n=len(pts);d=np.gradient(pts,axis=0);d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9;ref=np.array([1.,0,.2]);s=0;ph=r.rand(3)*6
        circ=max(1,round(2*np.pi*rad[0]/.55))
        for i in range(n):
            a=np.cross(d[i],ref);a/=np.linalg.norm(a)+1e-9;c=np.cross(d[i],a);s+=np.linalg.norm(pts[i]-pts[i-1]) if i else 0;ref=c if abs(d[i]@ref)>.9 else ref
            for k in range(sides+1):
                t=k/sides*2*np.pi;o=a*np.cos(t)+c*np.sin(t);w=rad[i]*(1+lob*(.5*np.sin(3*t+ph[0]+s*.8)+.35*np.sin(5*t+ph[1]-s*1.1)+.3*np.sin(8*t+ph[2]+s*2)))
                if flare and i<4:w*=1+flare*(1-i/4)**2*(.55+.65*max(0,np.sin(5*t+ph[0])))
                V.append(pts[i]+o*w);N.append(o);UVs.append([k/sides*circ,s/.9])
        for i in range(n-1):
            for k in range(sides):q=b+i*(sides+1)+k;Tt.append([q,q+1,q+sides+1]);Tt.append([q+1,q+sides+2,q+sides+1])
    def grow(p,d,rad,L,dep):
        n=max(4,int(L/(.16 if dep==0 else .2 if dep<3 else .15)))+1;n=min(n,16 if dep else 26);pts=[p];q=np.array(p,float);d=np.array(d,float);step=L/(n-1);wob=(.16 if not thorn else .34)*(1 if dep else .55);dirs=[d]
        for i in range(n-1):
            d=d+r.randn(3)*wob*(step/.2)**.5;d[1]+=(.05 if not thorn else -.02)*(1 if dep<3 else .3);d/=np.linalg.norm(d);q=q+d*step;pts.append(q.copy());dirs.append(d.copy())
        t=np.linspace(0,1,n);R=rad*(1-t*(.62 if dep<3 else .85));sides=[16,9,6,4,3][min(dep,4)]
        if lod:sides=[7,4,3,3,3][min(dep,4)];pts=pts[::2]+([pts[-1]] if n%2==0 else []);R=np.r_[R[::2],[R[-1]] if n%2==0 else []]
        if not(lod and dep>3):tube(pts,R,sides,flare=1.0 if dep==0 else 0,lob=[.13,.09,.05,0,0][min(dep,4)])
        if dep>=4 or rad<.007 or lod and dep>=3:return
        pts0=[p]+[None]*0;k=[r.randint(5,8),r.randint(4,6),r.randint(3,5),r.randint(2,4)][dep]
        P_=np.array(pts if not lod else pts);
        for c in range(k):
            f=(.36 if dep==0 else .22)+(1-(.36 if dep==0 else .22))*((c+r.rand()*.8)/k);f=min(f,.98) if c<k-1 else 1.;x=f*(len(P_)-1);i=min(int(x),len(P_)-2);pp=P_[i]+(P_[i+1]-P_[i])*(x-i);dd=P_[i+1]-P_[i];dd/=np.linalg.norm(dd);sd=r.randn(3);sd-=dd*(sd@dd);sd/=np.linalg.norm(sd);an=r.uniform(.5,1.05) if f<1 else .2;nd=dd*np.cos(an)+sd*np.sin(an);rr=rad*(1-f*.62)*r.uniform(.42,.68)*(1.35 if f==1. else 1);grow(pp,nd,rr,L*r.uniform(.42,.68),dep+1)
    grow([0,-.18,0],[r.randn()*.08,1,r.randn()*.08],.21*H/6.6*(1.15 if thorn else 1),H*.62,0)
    return np.array(V),np.array(N),np.array(UVs),np.array(Tt)
