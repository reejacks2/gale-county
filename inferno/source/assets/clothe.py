import pickle,time,sys;from look3 import *
D=dict(poet=dict(hem=.05,sleeve=.93,loose=.018,flare=1.75,wide=.06,rows=28,frames=36),sage=dict(hem=.05,sleeve=.93,loose=.018,flare=1.7,wide=.06,rows=28,frames=36),lady=dict(hem=.03,sleeve=.93,loose=.012,flare=1.9,wide=.05,rows=28,frames=36),charon=dict(hem=.16,sleeve=.6,loose=.016,flare=1.6,wide=.05,rag=.16,rows=26,frames=36),
f1=dict(hem=.45,sleeve=.1,loose=.010,flare=1.5,rag=.12,rows=16,frames=32),f2=dict(hem=.38,sleeve=.45,loose=.013,flare=1.5,wide=.03,rag=.14,rows=16,frames=32),m1=dict(hem=.62,onlyskirt=True,flare=1.25,rag=.10,rows=12,frames=32),m2=dict(hem=.5,onlyskirt=True,flare=1.35,rag=.14,rows=14,frames=32,seed=4),m3=dict(hem=.66,onlyskirt=True,flare=1.2,rag=.09,rows=12,frames=32,seed=7),demon=dict(hem=.62,onlyskirt=True,flare=1.25,rag=.16,rows=12,frames=32,seed=11),big=dict(hem=.7,onlyskirt=True,flare=1.2,rag=.14,rows=12,frames=32,seed=9))
SK=dict(poet=.5,sage=.5,lady=.5,charon=.5)
for n in sys.argv[1:]:
    c,v,j,e=rest(n);t=time.time()
    if n=='dante':g=[(*sew.hood(v,j),0)]
    else:g=[(*sew.garment(v,j,**D[n]),SK.get(n,.25))]
    pickle.dump(g,open(f'g_{n}.pkl','wb'));print(n,round(time.time()-t),'s',len(g[0][0]),flush=True)
