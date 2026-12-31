from bake import *
import trees
from PIL import Image
os.makedirs('out',exist_ok=True)
PROPS=[]
def gltf(n,only=None):
    P.reset();bpy.ops.import_scene.gltf(filepath=f'/home/claude/real/mod/{n}/{n}.gltf');R=[]
    for o in list(bpy.context.scene.objects):
        if o.type!='MESH' or only is not None and len(R)>=only:continue
        m=o.data;m.calc_loop_triangles();a=np.array([(o.matrix_world@v.co)[:] for v in m.vertices]);p=np.stack([a[:,0],a[:,2],-a[:,1]],1);uv=np.array([x.uv[:] for x in m.uv_layers[0].data]);t=np.array([x.vertices[:] for x in m.loop_triangles]);l=np.array([x.loops[:] for x in m.loop_triangles]);u,i=np.unique(np.round(uv,5),axis=0,return_inverse=True);R.append((p,t,u,i.ravel()[l],m.materials[0].name))
    return R
def prop(name,src,box,hi,lo,yaw=0,tint=(1,1,1),layer=None):
    if src not in PROPS:PROPS.append(src)
    L=6+PROPS.index(src);p,t,u,tu,_=gltf(src)[0]
    c,s=np.cos(yaw),np.sin(yaw);p=p@np.array([[c,0,-s],[0,1,0],[s,0,c]]);lo_,hi_=p.min(0),p.max(0)
    k=box[0]*2/max(hi_[0]-lo_[0],hi_[2]-lo_[2]);ky=(box[2]-box[1])/(hi_[1]-lo_[1]);ky=np.clip(ky,k*.75,k*1.35);p=(p-(lo_+hi_)/2)*[k,ky,k];p[:,1]+=box[1]-p[:,1].min()
    for lod,w in(('hi',hi),('lo',lo)):
        p2,t2,u2,tu2=deci(p,t,u,tu,min(1,w/len(t)));n=vn(p2,t2);q,uq,a,s_=split(p2,t2,u2,tu2);b=BVHTree.FromPolygons(p2.tolist(),t2.tolist());nn=n[s_];emit(name,lod,[dict(p=q,n=nn,uv=uq*[1,-1]+[0,1],t=a,rgb=tint,ao=np.minimum(ao(q,nn,b,.8,12)*np.clip(.35+(q[:,1]-box[1])*1.1,0,1)**.5,1),kind=4,layer=L)])
def m(i,*a):META['map'][str(i)]=[dict(zip(('mesh','anim','idle'),x)) for x in a]
if __name__=='__main__':
    robe=dict(hide=True)
    hid=lambda v,j:(W23[:,4]>.4)&(v[:,2]<j[BN.index('head')][2]+.012+.030+.62*np.maximum(0,v[:,1]-(v[np.unique(T)][:,1].max()-.118))-.014)&(v[:,1]>v[np.unique(T)][:,1].max()-.235)
    hh=lambda v,j:(W23[:,[3,4]].sum(1)>.78)|(W23[:,[8,12,21,22]].sum(1)>.35)|(v[:,1]<.14)
    c,v,j,e=figure('dante','dante',hi=16000,lo=2600,crop=lambda v,j:hh(v,j)&~hid(v,j),hood=True);animate('dante',j,e,'35_01',['stand'],run='35_23',v=v);JD=j,e
    c,v,j,e=figure('virgil','virgil',hi=16000,lo=2600,crop=hh,wear=False);animate('virgil',j,e,'08_04',['stand'],mode='lamp',run='35_19',v=v);JV=j,e
    for n,w,idl,h in(('m1','111_14',['cry','chin','cold','seat','lie','fear'],10500),('m2','137_33',['stoop','cold','chin','seat','lie','cry'],10500),('m3','105_13',['hold','fear','cry','seat','lie','cold'],10500),('f1','82_10',['cold','cry','hold','seat','lie','chin'],9500),('f2','105_14',['chin','cold','cry','seat','lie','hold'],9500)):
        c,v,j,e=figure(n,n,hi=h,lo=1500);animate(n,j,e,w,idl,v=v)
        if n=='m1':animate('m1x',j,e,None,['stand'],mode='lamp',v=v);
        if n=='m2':animate('m2x',j,e,None,['cry'],mode='cross',v=v);animate('m2d',j,e,'137_33',['cry'],twist=True,v=v)
        if n=='f2':animate('f2d',j,e,'105_14',['hold'],twist=True,v=v)
    for n,w,idl in(('poet','07_04',['stand','chin','talk']),('sage','08_04',['chin','stand','talk']),('lady','08_04',['stand','hold','chin']),('charon',None,['stand'])):
        c,v,j,e=figure(n,n,hi=9500,lo=1500,hide=True);animate(n,j,e,w,idl,mode='oar' if n=='charon' else None,v=v)
    c,v,j,e=figure('big','big',hi=14000,lo=3000);animate('big',j,e,None,['stand','chin','lie'],v=v)
    def hv(v,j):top=v[np.unique(T)][:,1].max();ch=j[BN.index('chest')];return top,ch
    def dem(v,j,lod):
        top,c=hv(v,j);zb=v[np.unique(T)];zb=zb[(np.abs(zb[:,1]-c[1]-.22)<.05)&(np.abs(zb[:,0])<.1)][:,2].min();o=[];hz=j[BN.index('head')][2]
        for s in(-1,1):
            o+=wing(s,(.07,c[1]+.24,zb+.02),(.52,c[1]+.72,zb-.20),(1.02,c[1]+.86,zb-.30),[(1.75,c[1]+.40,zb-.42),(1.42,c[1]-.12,zb-.44),(1.02,c[1]-.42,zb-.40),(.62,c[1]-.50,zb-.32)],(.10,c[1]-.22,zb-.02),lod)
            o.append(horn(s,(.045,top-.045,hz+.075),(.10,top+.07,hz+.06),(.075,top+.19,hz-.03),.021,lod))
        r=j[BN.index('root')];t=tube(spl([(0,r[1]-.02,r[2]-.09),(0,.55,r[2]-.34),(.12,.30,r[2]-.62),(.32,.42,r[2]-.80),(.40,.72,r[2]-.78)],20 if lod=='hi' else 8),np.linspace(.036,.006,20 if lod=='hi' else 8),8);o.append(solid(t,'root',(.05,.03,.028),13,lod));return o
    glow=(1.,.25,.06)
    c,v,j,e=figure('demon','demon',hi=9500,lo=1600,tint=(.50,.33,.30),eye=glow,extra=dem);animate('demon',j,e,'104_41',['fear','stand','stoop'],v=v)
    def lwings(v,j,lod):
        top,c=hv(v,j);zb=v[np.unique(T)];zb=zb[(np.abs(zb[:,1]-c[1]-.2)<.05)&(np.abs(zb[:,0])<.1)][:,2].min();o=[]
        for s in(-1,1):
            for q,(u,z,w_) in enumerate(((.95,0,1.),(.35,-.06,1.12),(-.22,-.12,.92))):
                r=lambda x,y,zz:(x*w_,c[1]+.22-q*.07+y+u*x*.62,zb+zz+z);o+=wing(s,(.07,c[1]+.24-q*.08,zb+.02),r(.55,.10,-.16),r(1.15,.06,-.24),[r(2.05,-.30,-.32),r(1.72,-.66,-.36),r(1.25,-.80,-.34),r(.78,-.72,-.26)],(.12,c[1]-.05-q*.10,zb-.01),lod,(.042,.034,.038))
        return o
    def faces(parts,v,j):
        # Three faces on one neck: vermilion before, pale yellow and black at the shoulders.
        o=[];H=BN.index('head');h=j[H]
        for q in parts:
            hd=q['W'][:,H]>.55 if q['kind'] in(0,1,2) else np.zeros(len(q['p']),bool)
            if not hd.any():o.append(q);continue
            tr=hd[q['t']].all(1);r0=np.array(np.broadcast_to(np.asarray(q['rgb'],float),(len(q['p']),3)));m=dict(q)
            if q['kind']==0:r0[hd]=[.95,.30,.22]
            m['rgb']=r0;o.append(m)
            for s,cl in((1,[1.0,.86,.52]),(-1,[.22,.20,.21])):
                R_=rot([0,1,0],s*1.15);k=dict(q);k['p']=(q['p']-h)@R_.T+h+[s*.062,-.012,-.028];k['n']=q['n']@R_.T;k['t']=q['t'][tr]
                if q['kind']==0:k['rgb']=np.broadcast_to(cl,(len(q['p']),3))
                o.append(k)
        return o
    c,v,j,e=figure('luci','big',hi=17000,lo=5000,wear=False,tint=(.34,.30,.31),eye=glow,extra=lwings,edit=faces);animate('luci',j,e,None,['stand'],mode='brood',v=v,shift=(0,-.17,0))
    def coil(v,j,lod):
        n=150 if lod=='hi' else 60;t=np.linspace(0,1,n);a=t*17;r=.34+.10*t;return [solid(tube(np.stack([np.sin(a)*r,.42+t*.72,np.cos(a)*r],1),.062-.05*t,8 if lod=='hi' else 5),'root',(.07,.05,.04),13,lod)]
    c,v,j,e=figure('minos','big',hi=12000,lo=3000,tint=(.62,.50,.45),eye=glow,extra=coil);animate('minos',j,e,None,['chin'],v=v)
    PROPS.append('bull_head');BL=6+len(PROPS)-1;bp,bt,bu,btu,_=gltf('bull_head')[0];print('bull',bp.min(0),bp.max(0))
    def bull(v,j,lod):
        h=j[BN.index('neck')];k=1.5;p=(bp-(bp.min(0)+bp.max(0))/2)*k;p=p+[0,h[1]+.17,h[2]+.12];p2,t2,u2,tu2=deci(p,bt,bu,btu,1 if lod=='hi' else .15);n=vn(p2,t2);q,uq,a,s=split(p2,t2,u2,tu2);return [dict(p=q,n=n[s],uv=uq*[1,-1]+[0,1],t=a,rgb=(1,1,1),ao=np.full(len(q),.9),kind=8,layer=BL,W=bone('head',len(q)))]
    c,v,j,e=figure('mino','big',hi=10000,lo=1800,tint=(.50,.36,.29),crop=lambda v,j:W23[:,4]<.5,extra=bull);animate('mino',j,e,'104_41',['fear'],v=v)
    c,v,j,e=figure('archer','archer',hi=9000,lo=1800,crop=lambda v,j:v[:,1]>j[BN.index('root')][1]-.03,wear=False);animate('archer',j,e,None,['stand'],mode='bow',v=v,shift=(0,1.20-j[0][1],.44))
    # Cut figures: heads held by the ice, legs in the burning holes, the headless poet.
    for n,w in(('m1','ih1'),('m2','ih2'),('m3','ih3'),('f2','ih4')):c,v,j,e=figure(w,n,hi=7000,lo=1100,crop=lambda v,j:(v[:,1]>j[BN.index('armL')][1]-.06),wear=False,flat=True);animate(w,j,e,None,['cold','cry','hold'],mode='ice',v=v)
    figure('legs','m1',hi=5000,lo=900,crop=lambda v,j:(v[:,1]<j[BN.index('root')][1]+.02),wear=True);figure('legs2','m2',hi=5000,lo=900,crop=lambda v,j:(v[:,1]<j[BN.index('root')][1]+.02),wear=True)
    figure('nohead','m1',hi=9000,lo=1500,crop=lambda v,j:W23[:,4]<.35,wear=True)
    figure('head','m1',hi=7000,lo=900,crop=lambda v,j:W23[:,[3,4]].sum(1)>.6,wear=False,flat=True)
    A=(1.02,-.23,1.08);B=(1.1,-.41,1.82)
    prop('ra1','namaqualand_boulder_04',A,4200,700);prop('ra2','boulder_01',A,4200,700,.9);prop('ra3','rock_face_02',A,4200,700,2.)
    prop('rb1','rock_face_01',B,4600,800);prop('rb2','namaqualand_cliff_01',B,5200,900,1.2);prop('rb3','namaqualand_boulder_02',(1.2,-.41,1.3),4600,800,.5)
    prop('ball','namaqualand_boulder_04',(.97,-.96,.96),5000,900)
    def tr(n,seed,H,th):
        for lod in(0,1):
            V,N,Uv,Tt=trees.tree(seed,H,th,lod);emit(n,'lo' if lod else 'hi',[dict(p=V,n=N,uv=Uv,t=Tt,rgb=(1,1,1),ao=np.clip(.45+V[:,1]*.6,0,1),kind=5,layer=7,wind=np.clip((V[:,1]/H-.35)*.5,0,1))])
    for i,(s,H) in enumerate(((3,6.8),(12,7.4),(21,6.2),(5,5.2))):tr(f't{i}',s,H,False)
    for i,(s,H) in enumerate(((8,3.1),(14,3.6),(27,2.7),(33,3.3))):tr(f'h{i}',s,H,True)
    # Dead grass, blade by blade.
    for g_ in range(3):
        r=np.random.RandomState(40+g_);Vv=[];Nn=[];Uu=[];Tt=[];Wd=[];Cc=[]
        for b_ in range(70):
            a=r.rand()*6.28;ro=.17*r.rand()**.7;x0=np.array([np.cos(a)*ro,-.02,np.sin(a)*ro]);ln=r.uniform(.12,.40);le=r.uniform(.2,.9)*ln;aa=a+r.randn()*.8;dr=np.array([np.cos(aa),0,np.sin(aa)]);sd=np.array([-dr[2],0,dr[0]])*r.uniform(.0022,.0042);b0=len(Vv);cl=np.array([.20,.155,.075])*r.uniform(.5,1.15)*(np.array([.85,1.05,.8]) if r.rand()<.3 else 1)
            for k in range(5):
                t=k/4;p=x0+np.array([0,ln*(t-.32*t*t*le/ln),0])+dr*le*t*t
                for q in((-1,1) if k<4 else (0,)):Vv.append(p+sd*q*(1-t*.75));Nn.append((dr*-.4+np.array([0,.9,0])));Uu.append([q*.02,t*ln]);Wd.append(t*.9);Cc.append(cl*(.45+.7*t))
            for k in range(3):c=b0+k*2;Tt+=[[c,c+1,c+2],[c+1,c+3,c+2]]
            Tt.append([b0+6,b0+7,b0+8])
        Nn=np.array(Nn);Nn/=np.linalg.norm(Nn,axis=1,keepdims=True);d_=dict(p=np.array(Vv),n=Nn,uv=np.array(Uu),t=np.array(Tt),rgb=np.array(Cc),ao=np.array(Wd)*.6+.4,kind=3,layer=8,wind=np.array(Wd))
        for l in('hi','lo'):emit(f'g{g_}',l,[d_])
    PROPS.append('wooden_lantern_01');L=6+len(PROPS)-1;R=gltf('wooden_lantern_01');ps=[];top=max(r[0][:,1].max() for r in R)
    for p,t,u,tu,mt in R:
        q,uq,a,s=split((p-[0,top,0])*.72,t,u,tu);print('lantern part',mt,len(t));g='glass' in mt.lower();ps.append(dict(p=q,n=vn((p-[0,top,0])*.72,t)[s],uv=uq*[1,-1]+[0,1],t=a,rgb=(1,1,1),ao=np.ones(len(q)),kind=6 if g else 4,layer=L))
    for l in('hi','lo'):emit('lamp',l,ps)
    m(1,('dante','dante',[0]));m(2,('virgil','virgil',[0]));al=[(n,n,[0,1,2,5]) for n in('m1','f1','m2','m3','f2')];m(3,*al);m(4,*al);m(5,('poet','poet',[0,1,2]),('sage','sage',[0,1,2]));m(6,('charon','charon',[0]));m(53,('lady','lady',[0,1]))
    m(27,*[(n,n,[3]) for n in('m1','f1','m2','m3','f2')]);m(24,('m2','m2d',[0]),('f2','f2d',[0]));m(25,('nohead','m1x',[0]));m(26,*[(w,w,[0,1,2]) for n,w in(('m1','ih1'),('m2','ih2'),('m3','ih3'),('f2','ih4'))]);m(28,('legs','m1',[4]),('legs2','m2',[4]));m(29,('m1','m1',[2]),('f1','f1',[0]));m(18,('big','big',[0,1]));m(16,('demon','demon',[0,1,2]));m(19,('luci','luci',[0]));m(10,('minos','minos',[0]));m(13,('mino','mino',[0]));m(14,('archer','archer',[0]));m(50,('m2','m2x',[0]));m(126,('head','ih1',[0]));m(47,('rb1',),('rb3',),('ra3',))
    m(30,('ra1',),('ra2',),('ra3',));m(31,('rb1',),('rb2',),('rb3',));m(42,('ball',));m(33,*[(f't{i}',) for i in range(4)]);m(34,*[(f'h{i}',) for i in range(4)]);m(46,('lamp',));m(48,*[(f'g{i}',) for i in range(3)])
    # Where the travellers' joints are, for the cloth in Blood.
    mo=[];mt=[]
    for who,(j,e) in(('dante',JD),('virgil',JV)):
        for k in('walk','run','stand'):
            Q,X=TR[(who,k)];r=[]
            for b in('root','spine','chest','neck','head','armL','foreL','handL','+handL','armR','foreR','handR','+handR','thighL','shinL','footL','+toeL','thighR','shinR','footR','+toeR'):
                i=BN.index(b.strip('+'));x=X[:,i] if b[0]!='+' else X[:,i]+np.einsum('fij,j->fi',Q[:,i],e[b[1:]]-j[i]);r.append(x*[-1,1,-1])
            mt+=[len(mo),len(Q)];mo+=np.stack(r,1).astype(np.float32).ravel().tolist()
    META['motion']=dict(table=mt,dur=[META['anim'][w]['idle'][0][2] for w in('dante','virgil')],stride=[META['anim'][w][k][2] for w in('dante','virgil') for k in('walk','run')])
    pl=np.concatenate(PAL);blob=b'';off={}
    for k,b in(('v',b''.join(VB)),('i',np.concatenate(IB).astype('<u4').tobytes()),('p',pl.astype('<f2').tobytes()),('m',np.array(mo,'<f4').tobytes())):
        off[k]=[len(blob),len(b)];blob+=b+b'\0'*(-len(b)%16)
    META.update(off=off,bones=len(BN),rows=len(pl),skins=len(SKINS),props=6+len(PROPS),surf=json.load(open('surf.json')))
    open('out/real.bin','wb').write(blob);json.dump(META,open('out/real.json','w'),separators=(',',':'));print('bin',len(blob)//1024,'k verts',nv,'rows',len(pl))
    json.dump([SKINS,PROPS],open('texlist.json','w'))
