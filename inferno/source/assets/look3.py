import sys,pickle,time;from cast import *;import motion as M;import prev as P,glob,sew
def rest(n):
    c,v,j,e=person(n);v=v/10;j=j/10;e={k:x/10 for k,x in e.items()};lo=v[np.unique(sew.T)][:,1].min();
    for q in(v,j):q[:,1]-=lo
    e={k:x-[0,lo,0] for k,x in e.items()};return c,v,j,e
if __name__=='__main__':
    G={}
    c,v,j,e=rest('dante');t=time.time();G['dante']=[sew.hood(v,j)];print('hood',time.time()-t)
    c,v,j,e=rest('f1');G['f1']=[sew.garment(v,j,.42,sleeve=.12,loose=.012,flare=1.5,rag=.12)];print(time.time()-t)
    c,v,j,e=rest('m1');G['m1']=[sew.garment(v,j,.62,onlyskirt=True,flare=1.25,rag=.10,rows=14)];print(time.time()-t)
    c,v,j,e=rest('virgil');G['virgil']=[sew.garment(v,j,.05,sleeve=.93,loose=.018,flare=1.75,wide=.05,rows=40)];print(time.time()-t)
    pickle.dump(G,open('g.pkl','wb'))
    P.reset();T,U=sew.T,sew.U
    for i,(n,k) in enumerate((('dante','35_01'),('f1','105_14'),('m1','105_13'),('virgil','08_04'))):
        c,v,j,e=rest(n);Q,X,s,_=M.cycle(k,j,e);f=6;at=[(i-1.5)*.95,0,0];x0=X[f,:1]*[1,0,1]
        def pose(p,W):return np.einsum('vb,bij,vj->vi',W,Q[f],p)+np.einsum('vb,bi->vi',W,X[f]-x0-np.einsum('bij,bj->bi',Q[f],j))
        P.mesh(pose(v,W23),T,BASE[1],U,P.mat(glob.glob(c['skin'].rsplit('/',1)[0]+'/*.png')[0],sss=.1),at)
        for p,fc in G[n]:P.mesh(pose(p,sew.bindw(p,v,f=fc)),[q for q in fc] if 0 else sum([[[q[0],q[a],q[a+1]] for a in range(1,len(q)-1)] for q in fc],[]),m=P.mat(None,tint={'dante':(.3,.02,.015),'virgil':(.4,.38,.33)}.get(n,(.2,.17,.13)),rough=.9),at=at)
        def ps(q):h=4;return q@Q[f,h].T+(X[f,h]-x0[0]-Q[f,h]@j[h])
        lo=0
        for nm,b,al in((SY+'eyes/high-poly/high-poly.mhclo',SY+f"eyes/materials/{c['eye']}_eye.png",True),)+((( glob.glob(SY+f"hair/{c['hair']}/*.mhclo")[0],[q for q in glob.glob(SY+f"hair/{c['hair']}/*.png") if 'normal' not in q][0],True),) if c['hair'] else ()):
            _,vv,_,_=person(n);hv,ht,hf,hu=clo(vv,nm);hv=hv/10;hv[:,1]-=vv[np.unique(T)][:,1].min()/10;t2=tris(hf,hu);P.mesh(ps(hv),t2[0],ht,t2[1],P.mat(b,True),at)
    P.mesh([[-9,0,-9],[9,0,-9],[9,0,9],[-9,0,9]],[[0,1,2],[0,2,3]],m=P.mat(None,tint=(.2,.18,.16)))
    P.shot('/home/claude/real/p1.jpg',(1.2,1.4,4.6),(0,.92,0),1500,760,46);P.shot('/home/claude/real/p2.jpg',(-2.4,1.7,1.5),(-1.45,1.62,0),900,640,26);P.shot('/home/claude/real/p3.jpg',(-1.8,1.9,-2.2),(-.6,1.1,0),1100,640,44)
