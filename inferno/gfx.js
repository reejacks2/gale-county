// The painter. It holds no game logic: it draws the buffers that Blood hands over each frame.
const GFX = (() => {
let gl, W = 2, H = 2, scale = 1, P = {}, T = {}, FB = {}, models = [], piv = [], hdr = true, canto = 0;
const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform vec4 F[32]; uniform mat4 VP, SM; uniform vec3 cR,cU,cD; uniform vec2 res;
#define CAM F[0].xyz
#define TIME F[0].w
#define SKY F[6].xyz
#define HOR F[7].xyz
#define FOG F[8].xyz
#define DENS F[8].w
#define KEY F[9].xyz
#define KEYC F[10].xyz
#define INK F[10].w
#define AMBU F[11].xyz
#define AMBD F[12].xyz
#define LIQ F[12].w
#define LIQY F[13].w
float ng(vec2 p){uint n=uint(p.x)*1973u+uint(p.y)*9277u+uint(fract(TIME*.37)*8191.)*26699u;n=(n^(n>>15u))*739982445u;n^=n>>12u;n*=695872825u;n^=n>>15u;return float(n)/4294967295.;}
float h11(float p){return fract(sin(p*127.1)*43758.5453);}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 fogCol(vec3 d){float s=max(dot(d,KEY),0.);return FOG+HOR*.12*exp(-abs(d.y)*5.)+KEYC*(pow(s,6.)*.035+pow(s,40.)*.09);}
float fogAmt(vec3 p){vec3 v=p-CAM;float l=length(v),y=mix(CAM.y,p.y,.6)-F[2].y;float k=DENS*mix(.74,.26,smoothstep(-5.,16.,y));return 1.-exp(-l*k-pow(l*k*.55,2.));}
vec3 fogged(vec3 c,vec3 p){return mix(c,fogCol(normalize(p-CAM)),fogAmt(p));}
`;
const NOISE = `uniform sampler2D NT;
float fbm(vec2 p){return texture(NT,p).r*.6+texture(NT,p*2.7+.3).r*.28+texture(NT,p*6.1+.7).r*.12;}
`;
const SKYF = `uniform sampler2D HS;
vec3 heaven(vec3 d,float row,float turn){float v=(.5-asin(clamp(d.y,-1.,1.))/3.14159)*2.;vec3 c=textureLod(HS,vec2(atan(d.x,-d.z)/6.28318+.5+turn,(clamp(v,.004,.992)+row)/3.),0.).rgb;return c*c;}
vec3 skyc(vec3 d){
  // Real skies, photographed whole, then given the light of each circle.
  float y=d.y,k=F[6].w,az=atan(d.x,-d.z),s=max(dot(d,KEY),0.);vec3 c=mix(HOR,SKY,smoothstep(-.05,.5,y));
  if(k<.5||k>2.5){float dr=TIME*.00035;float l=dot(heaven(d,0.,dr),vec3(.33)),l2=dot(heaven(normalize(d+vec3(.03,.05,.02)),0.,dr),vec3(.33));float q=l/.22;
    c*=.22+1.25*pow(q,1.35);c+=HOR*.75*smoothstep(.55,-.05,y)*pow(clamp(1.25-q*.62,0.,1.),2.)*.7;c+=KEYC*.05*max(l-l2,0.)*8.*(.3+s);c*=mix(1.,.6,smoothstep(.3,1.,y));
    if(k>2.5){float fl=step(.993,h11(floor(TIME*7.)))*step(.3,h11(floor(TIME*.7)));c=c*.8+fl*vec3(.35,.4,.6)*q*.5;}}
  else if(k<1.5){float tn=.605-(atan(KEY.x,-KEY.z)/6.28318+.5);vec3 p=heaven(d,1.,tn);float l=dot(p,vec3(.33));c=mix(p*1.15,mix(SKY*1.4,HOR*1.7,clamp(l*1.3,0.,1.))*(.25+1.7*l),.45);c+=KEYC*(pow(s,2600.)*3.+pow(s,90.)*.08+pow(s,9.)*.04);}
  else {vec3 p=heaven(d,2.,.12);c=c*.45+pow(p,vec3(1.25))*1.5*mix(vec3(1.),vec3(.8,.9,1.2),.5)*smoothstep(-.02,.12,y);}
// Distant walls: five receding masses, lit and dissolved by the air between.
  for(int i=0;i<5;i++){float f=float(i);
    float hgt=(.23-.034*f)*(.30+fbm(vec2(az*.13*(1.+f*.45)+f*.37,.13+f*.17))*1.05)+.030*texture(NT,vec2(az*.9+f,.6)).r+.012*texture(NT,vec2(az*3.7+f,.3)).r-.012*f;
    if(k>.5&&k<2.5)hgt*=.5;
    float m=smoothstep(hgt+.005,hgt-.006,y);
    vec2 cu=vec2(az*1.7*(1.+f*.3),y*2.6+f);float rl=fbm(cu),rs=fbm(cu+vec2(.012,.02));
    vec3 face=mix(F[14].xyz*(AMBU*1.6+KEYC*.10)*(.35+rl*1.1+(rl-rs)*7.),vec3(0.),.15);
    c=mix(c,mix(fogCol(d),max(face,0.),.10+.13*f),m*mix(.55,.96,f/4.));}
  return max(c,vec3(0.));}
`;
const RIG = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec3 aB;
layout(location=4) in vec4 i0; layout(location=5) in vec4 i1; layout(location=6) in vec4 i2; layout(location=7) in vec4 i3;
uniform vec3 PV[8]; uniform float WV;
mat3 RX(float a){float c=cos(a),s=sin(a);return mat3(1,0,0, 0,c,s, 0,-s,c);}
mat3 RY(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s, 0,1,0, s,0,c);}
mat3 RZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0, -s,c,0, 0,0,1);}
void pose(out vec3 p,out vec3 n){
  p=aP;n=aN;int b=int(aB.y+.5);float w=aB.z,ph=i1.w,am=i3.x;
  if(b>0){vec3 v=PV[b];mat3 R=mat3(1.);float s=(b==1||b==4)?1.:-1.;
    if(b<5&&PV[0].x>0.){float jy=b<3?PV[0].x:PV[0].y;if(jy>0.){vec3 J=vec3(v.x*(b<3?1.06:1.27),jy,b<3?-.01:.015);
      float fx=b<3?-(.06+am*1.55*max(s*cos(ph),0.)):.28+am*.35+i3.y*.45;float kw=smoothstep(jy+.045,jy-.045,aP.y)*w;
      mat3 Q=RX(fx*kw);p=Q*(p-J)+J;n=Q*n;}}
    if(b<3)R=RX(am*sin(ph)*s);
    else if(b<5)R=RX(am*.75*sin(ph)*s+i3.y);
    else if(b==5)R=RX(-i3.z+.03*sin(ph*.7))*RY(.05*sin(ph*.43));
    else R=RZ((b==7?1.:-1.)*(sin(ph)*i3.w+.08*sin(ph*.5)));
    p=mix(p,R*(p-v)+v,w);n=normalize(mix(n,R*n,w));}
  if(aB.x>.5&&aB.x<1.5){float k=1.-smoothstep(0.,1.15,aP.y);
    p.z-=k*am*.55*sin(ph)*clamp(aP.x*3.5,-1.,1.);p.z+=k*am*.22;
    p.x+=k*.018*sin(TIME*1.4+ph+aP.y*4.);}
  p.x+=WV*sin(aP.z*4.2+ph*3.)*smoothstep(-1.,0.,aP.z+.3);
  mat3 M=RY(i1.x)*RX(i1.y)*RZ(i1.z);
  p=M*(p*i0.w)+i0.xyz;n=M*n;}
`;
const LIGHT = `uniform sampler2DShadow SH;uniform mediump sampler2DArray GA,AL;uniform vec3 MA[17];
float shadow(vec3 p,vec3 n){vec4 q=SM*vec4(p+n*.055,1.);vec3 s=q.xyz*.5+.5;if(s.x<0.||s.y<0.||s.x>1.||s.y>1.||s.z>1.)return 1.;
  float a=ng(gl_FragCoord.xy)*6.28,r=0.;mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));
  const vec2 o[8]=vec2[8](vec2(.1,.2),vec2(-.6,.3),vec2(.5,-.55),vec2(-.35,-.7),vec2(.9,.25),vec2(-.95,-.2),vec2(.25,.95),vec2(-.4,.85));
  for(int i=0;i<8;i++)r+=texture(SH,vec3(s.xy+m*o[i]*.0017,s.z-.0009));r*=.125;
  return mix(r,1.,smoothstep(.42,.5,max(abs(s.x-.5),abs(s.y-.5))));}
// Project a grain layer onto the two axes that face the surface most squarely.
vec4 grain(vec3 p,vec3 n,float L,float s,out vec3 g){vec3 w=pow(abs(n),vec3(6.));w/=w.x+w.y+w.z;vec3 X=dFdx(p)*s,Y=dFdy(p)*s;p*=s;vec4 o=vec4(0.);g=vec3(0.);
  if(w.x>.04){vec4 a=textureGrad(GA,vec3(p.zy*vec2(1.,-1.),L),X.zy,Y.zy);o+=a*w.x;g+=vec3(0.,.5-a.z,a.y-.5)*w.x;}
  if(w.y>.04){vec4 a=textureGrad(GA,vec3(p.xz,L),X.xz,Y.xz);o+=a*w.y;g+=vec3(a.y-.5,0.,a.z-.5)*w.y;}
  if(w.z>.04){vec4 a=textureGrad(GA,vec3(p.xy*vec2(1.,-1.),L),X.xy,Y.xy);o+=a*w.z;g+=vec3(a.y-.5,.5-a.z,0.)*w.z;}return o;}
// The photographed colour of a surface, relative to its own average, on the same two or three axes.
vec3 coat(vec3 p,vec3 n,float L,float s){vec3 w=pow(abs(n),vec3(6.));w/=w.x+w.y+w.z;vec3 X=dFdx(p)*s,Y=dFdy(p)*s;p*=s;vec3 o=vec3(0.);
  if(w.x>.04)o+=textureGrad(AL,vec3(p.zy*vec2(1.,-1.),L),X.zy,Y.zy).rgb*w.x;if(w.y>.04)o+=textureGrad(AL,vec3(p.xz,L),X.xz,Y.xz).rgb*w.y;if(w.z>.04)o+=textureGrad(AL,vec3(p.xy*vec2(1.,-1.),L),X.xy,Y.xy).rgb*w.z;return o;}
vec3 rel(vec3 a,float L,float k){vec3 m=MA[int(L+.5)];return mix(a/dot(m,vec3(.3,.5,.2))*mix(vec3(1.),vec3(dot(m,vec3(.3,.5,.2)))/m,k),vec3(1.),0.);}
struct Surf{vec3 alb;float rough,metal,ao,cav;vec3 sss;float sheen,spec;};
vec3 brdf(Surf m,vec3 n,vec3 V,vec3 L,vec3 c,float nv,float sh){
  float nl=dot(n,L);vec3 dl=clamp((nl+m.sss)/((1.+m.sss)*(1.+m.sss)),0.,1.);float N=clamp(nl,0.,1.);
  vec3 H=normalize(L+V);float nh=clamp(dot(n,H),0.,1.),vh=clamp(dot(V,H),0.,1.);
  float a=m.rough*m.rough,a2=a*a,d=nh*nh*(a2-1.)+1.;float D=a2/(3.14159*d*d+1e-6);
  float G=.5/(mix(2.*N*nv,N+nv,a)+1e-4);vec3 F0=mix(vec3(.04*m.spec),m.alb,m.metal);vec3 F=F0+(1.-F0)*pow(1.-vh,5.);
  // Grain shades itself at low sun.
  float mic=clamp(N*1.6+m.cav*1.5-.55,0.,1.);
  vec3 o=m.alb*(1.-m.metal)*dl*(1.-F)*mix(1.,mic,.75)+D*G*F*N*3.14159*mic;
  if(m.sheen>0.){float sn=sqrt(max(1.-nh*nh,0.));o+=m.sheen*(m.alb*.7+.04)*pow(sn,3.)*N*1.6;}
  return o*c*sh;}
vec3 lit(vec3 p,vec3 n,Surf m){vec3 V=normalize(CAM-p);float nv=clamp(abs(dot(n,V)),.02,1.);
  float sh=shadow(p,n);vec3 c=brdf(m,n,V,KEY,KEYC*1.25,nv,sh);
  for(int i=0;i<8;i++){vec4 a=F[16+i*2];vec3 L=a.xyz-p;float d2=dot(L,L),r=a.w;if(d2>r*r)continue;float d=sqrt(d2);
    float at=pow(clamp(1.-pow(d/r,4.),0.,1.),2.)/(1.1+d2*.2);c+=brdf(m,n,V,L/d,F[17+i*2].xyz*at,nv,1.);}
  // Sky and ground bounce; occlusion coloured by the surface itself.
  vec3 irr=mix(AMBD,AMBU,n.y*.5+.5)+HOR*.10*(1.-abs(n.y));float ao=m.ao*mix(1.,smoothstep(.1,.75,m.cav),.7);
  vec3 mb=max(vec3(ao),((ao*(2.04*m.alb-.33)+(-4.8*m.alb+.64))*ao+(2.75*m.alb+.69))*ao);
  vec3 F0=mix(vec3(.04*m.spec),m.alb,m.metal);
  c+=m.alb*(1.-m.metal)*irr*mb*2.1;
  vec3 R=reflect(-V,n);vec3 env=mix(AMBD*1.1+FOG*.5,AMBU+SKY*.6,smoothstep(-.4,.5,R.y))+HOR*.55*exp(-abs(R.y)*3.);
  vec4 q=m.rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a004=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;vec2 ab=vec2(-1.04,1.04)*a004+q.zw;
  c+=env*(F0*ab.x+ab.y)*ao;
  if(m.sheen>0.)c+=m.sheen*irr*m.alb*pow(1.-nv,3.)*ao*1.1;
  if(m.sss.r>.1)c+=m.alb*vec3(1.,.35,.2)*KEYC*pow(clamp(dot(V,-KEY),0.,1.),3.)*pow(1.-nv,2.)*.5*sh;
  return c;}
`;
const VS_MESH = COMMON + RIG + `uniform float SHELL;out vec3 vP,vN,vL,vLn;out vec4 vC;out vec4 vT;flat out float vM;
void main(){vec3 p,n;pose(p,n);if(SHELL>0.){p+=normalize(n+vec3(0.,-.55*SHELL,.25*SHELL))*SHELL*.055*min(i0.w*(1.+length(aP)*.12),2.4);}vP=p;vN=n;vL=aP*(i0.w>4.?2.+i0.w*.1:i0.w);vLn=aN;vC=aC;vT=i2;vM=aB.x;gl_Position=VP*vec4(p,1.);}`;
const FS_MESH = COMMON + NOISE + LIGHT + `in vec3 vP,vN,vL,vLn;in vec4 vC;in vec4 vT;flat in float vM;out vec4 o;uniform float SHELL,LS,RK;
void main(){float k=vM;vec3 n=normalize(vN),ln=normalize(vLn);if(k>.5&&k<1.5||k>2.5&&k<3.5){vec3 gn=cross(dFdx(vP),dFdy(vP));if(dot(gn,CAM-vP)<0.)gn=-gn;if(dot(n,gn)<0.)n=-n;}
  if(SHELL>0.){if(k<6.5||k>7.5)discard;vec2 q;vec3 a=abs(ln);q=a.x>a.z&&a.x>a.y?vL.zy:a.y>a.z?vL.xz:vL.xy;q=q*vec2(190.,150.)+SHELL*vec2(.6,1.4);
    vec2 c=floor(q);float h=h21(c);float r=length(fract(q)-.5);if(h<SHELL*.92||r>.62*(1.-SHELL*.75))discard;}
  vec3 tint=vC.rgb*vT.rgb;
  if(k>5.5&&k<6.5&&vC.r>.9){vec3 c=tint*(.8+.2*sin(TIME*7.+vP.x*3.));o=vec4(mix(c,fogCol(normalize(vP-CAM)),fogAmt(vP)*.6),distance(vP,CAM));return;}
  Surf m;m.metal=0.;m.sss=vec3(0.);m.sheen=0.;m.spec=1.;m.alb=tint;m.rough=.8;
  float L=LS,s=.42,b=1.25,s2=2.3,L2=LS;vec3 q=vL;
  if(k<.5){if(LS>8.5&&LS<10.5){s=.36;s2=1.;b=1.6;}}
  else if(k<1.5){L=8.;s=2.6;b=.6;s2=.3;L2=8.;}
  else if(k<2.5){L=16.;s=7.;b=.34;s2=1.1;L2=16.;}
  else if(k<3.5){L=11.;s=.9;b=.7;s2=2.3;L2=11.;}
  else if(k<4.5){L=14.;s=.5;b=.7;s2=2.;L2=14.;}
  else if(k<5.5){L=7.;s=.9;b=1.4;s2=2.1;L2=7.;}
  else if(k<8.5){L=13.;s=1.6;b=.9;s2=2.6;L2=13.;}
  else if(k>9.5){L=RK;L2=0.;s=.20;s2=3.7;b=1.5;}
  vec3 g=vec3(0.),g2=vec3(0.),al=vec3(1.);vec4 t=vec4(.5,.5,.5,.62),t2=t;
  if(k<8.6||k>9.5){t=grain(q,ln,L,s,g);t2=grain(q+3.7,ln,L2,s*s2,g2);if(k<1.6||k>2.5)al=rel(coat(q,ln,L,s),L,.35);}
  float h=t.r*.6+t2.r*.4;m.cav=t.a*.6+t2.a*.4;
  n=normalize(n-(g+g2*(k<.5||k>9.5?.7:.4))*b*1.5);
  if(k>9.5){float low=texture(NT,vP.xz*.013).r;m.alb=F[14].xyz*1.05*vT.rgb*al*mix(.75,1.15,t2.r)*mix(vec3(.9,.94,1.),vec3(1.08,.99,.9),smoothstep(.3,.7,low+t.r*.3-.15));m.rough=.95-.2*h;float du=smoothstep(.55,.95,n.y);m.alb=mix(m.alb,F[13].xyz*mix(.7,1.1,t2.r),du*.45);}
  else if(k<.5){float v=texture(NT,vP.xz*.021+vP.y*.013).r;m.alb*=al*mix(.8,1.12,t2.r)*mix(vec3(.88,.92,1.),vec3(1.1,.98,.88),smoothstep(.25,.75,v));m.rough=.93-.22*h;
    float du=smoothstep(.5,.95,n.y);m.alb=mix(m.alb,F[13].xyz*.8*al,du*.4);}
  else if(k<1.5){m.alb*=mix(vec3(1.),al,.8)*mix(.75,1.1,t2.r);m.rough=.92;m.sheen=.4;m.sss=vec3(.06);m.spec=.6;}
  else if(k<2.5){m.alb*=mix(vec3(.84,.78,.76),vec3(1.1),t2.r);m.rough=.56-.14*t.r+.1*t2.r;m.sss=vec3(.34,.13,.07);m.alb=mix(m.alb,m.alb*vec3(.62,.55,.55),smoothstep(.55,.2,t2.a)*.6);}
  else if(k<3.5){float ru=smoothstep(.35,.7,dot(al,vec3(.33))*.5);m.metal=mix(1.,.35,1.-ru);m.rough=mix(.75,.32,ru)+.12*t2.r;m.alb*=mix(al*.8,vec3(1.),ru*.6);}
  else if(k<4.5){m.rough=.13+.35*t2.r;m.sss=vec3(.3,.42,.5);m.spec=1.4;m.alb=mix(m.alb*.45*al,vec3(.8,.88,.95),smoothstep(.55,.9,t.r)*.6);}
  else if(k<5.5){m.alb*=al;m.rough=.95;}
  else if(k<7.5){m.alb*=mix(.45,1.35,t.r)*mix(vec3(1.),al,.4)*(SHELL>0.?.55+SHELL*.9:.5);m.rough=.72;m.sheen=.25;m.sss=vec3(.1);}
  else if(k<8.5){float u=atan(vL.x,vL.y-.12)*7.,w=vL.z*34.;vec2 c=vec2(u+floor(w)*.5,w);vec2 f=fract(c)-.5;float r=length(f*vec2(1.,.9));m.alb*=.45+1.1*smoothstep(.62,.2,r);n=normalize(n+vec3(f.x,0.,f.y)*.35*smoothstep(.6,.1,r));m.rough=.34;m.spec=1.5;}
  else {m.rough=.07;m.spec=1.2;m.cav=.7;}
  float wet=smoothstep(.8,-.3,vP.y-LIQY)*step(.5,LIQ);m.rough=mix(m.rough,.25,wet*.7);m.alb*=1.-.45*wet;
  if(F[14].w>1.5&&F[14].w<2.5){m.rough*=.55;m.alb*=.75;}
  m.ao=vC.a;
  vec3 c=lit(vP,n,m)+vT.w*tint*2.;
  o=vec4(fogged(c,vP),distance(vP,CAM));}`;
const VS_CLOTH = COMMON + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aQ;out vec3 vP,vN;out vec4 vQ;void main(){vP=aP;vN=aN;vQ=aQ;gl_Position=VP*vec4(aP,1.);}`;
const FS_CLOTH = COMMON + NOISE + LIGHT + `in vec3 vP,vN;in vec4 vQ;out vec4 o;
void main(){vec3 V=normalize(CAM-vP),n=normalize(vN),gn=cross(dFdx(vP),dFdy(vP));if(dot(gn,V)<0.)gn=-gn;if(dot(n,gn)<0.)n=-n;
  vec2 u=vQ.xy*2.7;vec4 t=texture(GA,vec3(u,8.)),t2=texture(GA,vec3(vQ.xy*.7,8.));vec3 al=rel(texture(AL,vec3(u,8.)).rgb,8.,1.);
  vec3 X=dFdx(vP),Y=dFdy(vP);vec2 a=dFdx(vQ.xy),b=dFdy(vQ.xy);vec3 T=normalize(X*b.y-Y*a.y+1e-6),B=normalize(Y*a.x-X*b.x+1e-6);
  float fd=smoothstep(12.,2.,distance(CAM,vP));
  n=normalize(n-(T*(t.y-.5)+B*(t.z-.5))*1.1*fd-(T*(t2.y-.5)+B*(t2.z-.5))*.25);
  float k=vQ.w;vec3 c=k<.5?vec3(.112,.021,.017):k<1.5?vec3(.125,.022,.018):k<3.5?vec3(.112,.021,.017):k>4.5&&k<5.5?vec3(.33,.30,.245):vec3(.062,.068,.082);
  Surf m;m.metal=0.;m.alb=c*mix(vec3(1.),al,.75)*mix(.78,1.1,t2.r)*mix(vec3(1.),vec3(.86,.83,.80),smoothstep(.45,.7,texture(NT,vQ.xy*.31).r));m.rough=.9;m.sss=vec3(.10,.05,.05);m.sheen=.55;m.spec=.6;m.cav=mix(.66,t.a,fd*.8);m.ao=vQ.z*vQ.z;
  float dirt=smoothstep(.55,.0,vP.y-(k<3.5?F[2].y:F[2].y))*.55;m.alb=mix(m.alb,F[14].xyz*.6,dirt*t2.r);
  if(F[14].w>1.5&&F[14].w<2.5){m.rough=.5;m.alb*=.6;}
  o=vec4(fogged(lit(vP,n,m),vP),distance(vP,CAM));}`;
const VS_GND = COMMON + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aQ;out vec3 vP,vN;out vec2 vQ;
void main(){vP=aP;vN=aN;vQ=aQ;gl_Position=VP*vec4(aP,1.);}`;
const FS_GND = COMMON + NOISE + LIGHT + `in vec3 vP,vN;in vec2 vQ;out vec4 o;uniform vec4 GL;
void main(){vec3 n=normalize(vN),V=CAM-vP;float D=length(V);V/=D;
  float ice=step(4.5,LIQ)*step(LIQ,5.5);
  vec2 uv=vP.xz*.38;vec2 X=dFdx(uv),Y=dFdy(uv);
  float G1=GL.x,G2=GL.y,RKL=GL.z;
  // Stones stand up from the ground: march the view ray through the measured height of the scan.
  if(D<13.&&ice<.5&&n.y>.6){vec2 st=V.xz/max(V.y,.25)*.036*smoothstep(13.,6.,D)/10.;float z=1.;vec2 q=uv;float h=textureGrad(GA,vec3(q,G1),X,Y).r,ph=h;for(int i=0;i<10;i++){if(z<h)break;z-=.1;q-=st;ph=h;h=textureGrad(GA,vec3(q,G1),X,Y).r;}float e=clamp((h-z)/max(h-z+(z+.1-ph),1e-3),0.,1.);uv=q+st*e;}
  // Two crossings of the same photograph, turned and scaled, so that no eye finds the repeat.
  const mat2 TW=mat2(.81,.59,-.59,.81);vec2 ur=TW*uv*.71+.37;
  float mx=smoothstep(.40,.60,texture(NT,vP.xz*.043).r*.65+texture(NT,vP.xz*.17).r*.35),pt=smoothstep(.44,.62,texture(NT,vP.xz*.027+.4).r*.6+texture(NT,vP.xz*.13+.2).r*.25+vQ.x*.28);
  vec4 a=textureGrad(GA,vec3(uv,G1),X,Y),b1=textureGrad(GA,vec3(ur,G1),TW*X*.71,TW*Y*.71),a2=textureGrad(GA,vec3(uv*1.9+.31,G2),X*1.9,Y*1.9);
  b1.yz=(b1.yz-.5)*TW+.5;float hm=smoothstep(-.12,.12,(b1.r-a.r)*.5+(mx-.5)*1.1);a=mix(a,b1,hm);
  vec3 ca=mix(textureGrad(AL,vec3(uv,G1),X,Y).rgb,textureGrad(AL,vec3(ur,G1),TW*X*.71,TW*Y*.71).rgb,hm),cb=textureGrad(AL,vec3(uv*1.9+.31,G2),X*1.9,Y*1.9).rgb;
  float pm=smoothstep(-.15,.15,(a2.r-a.r)*.35+(pt-.5)*1.2);
  vec3 g,g2;vec4 r=grain(vP,n,RKL,.075,g),r2=grain(vP+7.,n,0.,.34,g2);
  float low=texture(NT,vP.xz*.013).r;
  float steep=smoothstep(.86,.66,n.y+(r2.r-.5)*.22);
  float nearK=smoothstep(9.,2.5,D);vec4 a3=vec4(.5,.5,.5,.6);vec3 g3=vec3(0.);if(nearK>0.){a3=textureGrad(GA,vec3(uv*5.3+.7,3.),X*5.3,Y*5.3);if(steep>.05)grain(vP+3.,n,0.,1.6,g3);}
  float sh=mix(a.r,a2.r,pm),rh=r.r*.45+r2.r*.55;
  vec3 sn=mix(vec3(a.y-.5,0.,a.z-.5),vec3(a2.y-.5,0.,a2.z-.5),pm)*2.2+vec3(a3.y-.5,0.,a3.z-.5)*.8*nearK,rn=g*2.3+g2*1.7+g3*.8;
  Surf m;m.metal=0.;m.sheen=0.;m.sss=vec3(0.);m.spec=1.;
  vec3 dirt=mix(F[14].xyz,F[13].xyz,clamp(vQ.x*.8+vQ.y*.5+low*.35,0.,1.));
  vec3 A=dirt*mix(rel(ca,G1,.45),rel(cb,G2,.45),pm)*mix(vec3(.94,.96,1.),vec3(1.06,1.,.9),low),R=F[14].xyz*1.05*(rel(coat(vP,n,RKL,.075),RKL,.45)*.55+rel(coat(vP+7.,n,0.,.34),0.,.45)*.45)*mix(vec3(.9,.94,1.),vec3(1.08,.98,.88),smoothstep(.3,.7,low+r.r*.3-.15));
  R*=.86+.26*texture(NT,vec2(vP.y*.21+r.r*.10+low*.3,low*.4)).r;
  m.alb=mix(A,R,steep);m.cav=mix(mix(a.a,a2.a,pm),r.a*.45+r2.a*.55,steep);m.rough=mix(.95-.12*sh,.92-.2*rh,steep);
  vec3 N=normalize(n-mix(sn,rn,steep));
  m.alb*=1.-.35*clamp(-vQ.y,0.,1.);
  float wet=smoothstep(.75,-.05,vP.y-LIQY)*step(.5,LIQ)*(1.-ice);
  float rain=step(1.5,F[14].w)*step(F[14].w,2.5);float pud=rain*smoothstep(.52,.36,sh*.5+low*.6)*smoothstep(.93,.99,n.y);wet=max(wet,rain*.6);
  m.alb*=1.-.55*wet;m.rough=mix(m.rough,.3,wet*.8);if(pud>0.){m.rough=mix(m.rough,.05,pud);N=normalize(mix(N,vec3(0.,1.,0.)+vec3(sin(vP.x*31.+TIME*9.),0.,cos(vP.z*29.-TIME*8.))*.03,pud));}
  if(ice>.5){vec4 i1=texture(GA,vec3(vP.xz*.13,14.)),i2=texture(GA,vec3(vP.xz*.41,14.));vec2 pv=vP.xz-V.xz/max(V.y,.2)*.35;vec3 deep=texture(AL,vec3(pv*.13,14.)).rgb;float dp=1.-dot(deep,vec3(2.));vec3 sw=texture(AL,vec3(vP.xz*.3,12.)).rgb;
    float cr=smoothstep(.62,.95,i1.r)+.4*smoothstep(.65,.95,i2.r),fr=smoothstep(.5,.75,texture(NT,vP.xz*.05).r);
    float fl=smoothstep(.8,.95,n.y);
    m.alb=mix(m.alb,mix(deep*vec3(.7,.95,1.1)+vec3(.004,.012,.02),sw*vec3(.95,1.05,1.15),clamp(cr*.35+fr*.75,0.,1.)),fl);m.rough=mix(m.rough,mix(.06,.6,clamp(fr+cr*.3,0.,1.)),fl);m.sss=vec3(.1,.2,.25)*fl;m.spec=1.4;m.cav=mix(m.cav,.7,fl);
    N=normalize(mix(N,n-vec3(i1.y-.5,0.,i1.z-.5)*.35-vec3(i2.y-.5,0.,i2.z-.5)*.25,fl));}
  m.ao=clamp(.55+.5*n.y,0.,1.);
  vec3 c=lit(vP,N,m);
  if(LIQ>1.5&&LIQ<2.5)c+=m.alb*vec3(6.,.7,.15)*exp(-max(vP.y-LIQY,0.)*1.3);
  o=vec4(fogged(c,vP),D);}`;
// Real bodies: four bones a point, their turning read from recordings of living people.
const RIGR = `
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aU;layout(location=3) in vec4 aC;layout(location=4) in vec4 aK;layout(location=5) in vec4 aB;layout(location=6) in vec4 aW;
layout(location=7) in vec4 i0;layout(location=8) in vec4 i1;layout(location=9) in vec4 i2;layout(location=10) in vec4 i3;
uniform highp sampler2D PL;uniform vec3 WK,RN,ID[6];uniform float NI,LIVE;
mat3 RX(float a){float c=cos(a),s=sin(a);return mat3(1,0,0, 0,c,s, 0,-s,c);}mat3 RY(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s, 0,1,0, s,0,c);}mat3 RZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0, -s,c,0, 0,0,1);}
void clip(vec3 k,float u,float w,inout vec4 a,inout vec4 b,inout vec4 c){if(w<.002)return;float y=(k.x+fract(u)*k.y+.5)/float(textureSize(PL,0).y),X=1./float(textureSize(PL,0).x);
  for(int i=0;i<4;i++){float v=aW[i]*w;if(v<=0.)continue;float x=aB[i]*3.+.5;a+=textureLod(PL,vec2(x*X,y),0.)*v;b+=textureLod(PL,vec2((x+1.)*X,y),0.)*v;c+=textureLod(PL,vec2((x+2.)*X,y),0.)*v;}}
void pose(out vec3 p,out vec3 n){p=aP;n=aN;float ph=i1.w,am=i3.x,h=i3.w;
  if(LIVE>.5){vec4 a=vec4(0.),b=a,c=a;float w=WK.y>0.?smoothstep(.05,.3,am):0.,r=RN.y>0.?smoothstep(.46,.6,am):0.;vec3 k=ID[int(fract(h*7.31)*NI)];
    clip(k,(TIME+h*37.)/k.z,1.-w,a,b,c);clip(WK,ph/6.2831853,w*(1.-r),a,b,c);clip(RN,ph/6.2831853,w*r,a,b,c);
    p=vec3(dot(a,vec4(aP,1.)),dot(b,vec4(aP,1.)),dot(c,vec4(aP,1.)));n=vec3(dot(a.xyz,aN),dot(b.xyz,aN),dot(c.xyz,aN));}
  float wv=aK.z/255.;p.xz+=wv*wv*.05*vec2(sin(TIME*1.7+aP.y*5.+h*40.+aP.x*7.),cos(TIME*1.3+aP.y*4.+h*30.))*(1.+min(F[5].z,6.)*.5);
  mat3 M=RY(i1.x)*RX(i1.y)*RZ(i1.z);p=M*(p*i0.w)+i0.xyz;n=M*n;}
`;
const VS_REAL = COMMON + RIGR + `out vec3 vP,vN,vC,vT;out vec2 vU;out float vA,vE,vS;flat out vec2 vK;flat out float vH;
void main(){vec3 p,n;pose(p,n);vP=p;vN=n+vec3(0.,1e-4,0.);vU=aU;vC=aC.rgb*aC.rgb;vA=aC.a;vK=aK.xy;vT=i2.rgb;vE=i2.w;vS=aP.y;vH=i3.w;gl_Position=VP*vec4(p,1.);}`;
const FS_REAL = COMMON + NOISE + LIGHT + `uniform mediump sampler2DArray PA,PN,SK;uniform vec3 PM[16];uniform float PALE;in vec3 vP,vN,vC,vT;in vec2 vU;in float vA,vE,vS;flat in vec2 vK;flat in float vH;out vec4 o;
void main(){float k=vK.x,L=vK.y;vec3 V=normalize(CAM-vP),n=normalize(vN),gn=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(gn,V)<0.)gn=-gn;if((k>1.5&&k<3.5||k>6.5&&k<7.5)&&dot(n,gn)<0.)n=-n;float D=distance(vP,CAM);
  vec3 X=dFdx(vP),Y=dFdy(vP);vec2 a=dFdx(vU),b=dFdy(vU);vec3 T=X*b.y-Y*a.y,B=Y*a.x-X*b.x;float iv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));T*=iv;B*=iv;
  float dt=a.x*b.y-a.y*b.x;if(dt<0.){T=-T;B=-B;}
  Surf m;m.metal=0.;m.sss=vec3(0.);m.sheen=0.;m.spec=1.;m.cav=.72;m.rough=.8;m.ao=vA;vec3 em=vec3(0.);
  if(k<.5){ // skin: a photograph, its own fine relief, dirt and pallor of the place
    vec3 c=texture(SK,vec3(vU,L)).rgb;vec2 e=vec2(1./2048.);float l0=dot(c,vec3(.3,.5,.2)),lx=dot(texture(SK,vec3(vU+vec2(e.x*1.5,0.),L)).rgb,vec3(.3,.5,.2)),ly=dot(texture(SK,vec3(vU+vec2(0.,e.y*1.5),L)).rgb,vec3(.3,.5,.2));
    float fd=smoothstep(9.,1.5,D);n=normalize(n+(T*(l0-lx)+B*(l0-ly))*vec3(4.5)*fd);
    vec4 po=texture(GA,vec3(vU*26.,16.));n=normalize(n-(T*(po.y-.5)+B*(po.z-.5))*.5*smoothstep(4.,1.,D));
    float gr=texture(NT,vU*3.1+vH*3.).r,g2=texture(NT,vU*9.+vH).r;float lum=dot(c,vec3(.3,.5,.2));
    c=mix(c,vec3(lum)*vec3(.98,.97,.93),PALE*.42);c*=mix(1.,.82,PALE)*vC;
    float ds=PALE*smoothstep(.42,.72,gr*.65+g2*.35+(1.-vA)*.35);c=mix(c,c*.35+F[14].xyz*.12,ds*.75);
    m.alb=c*.86*mix(vec3(1.),vT,.85);m.rough=mix(.46,.72,ds)-.08*po.r;m.sss=vec3(.36,.13,.07);m.spec=.85;m.cav=mix(.75,po.a,.4*fd);
    if(LIQ>4.5&&LIQ<5.5){float fr=smoothstep(.45,.7,gr*.5+g2*.5+n.y*.25)*PALE;m.alb=mix(m.alb*vec3(.82,.92,1.02),vec3(.62,.7,.78),fr*.55);m.rough=mix(m.rough,.35,fr);}
  } else if(k<1.5){m.alb=texture(PA,vec3(vU,5.)).rgb;if(vC.g<.6)em=m.alb*vC*9.;m.rough=.07;m.spec=1.3;m.ao=.55+.3*vA;m.cav=.8;}
  else if(k<2.5){vec4 h=texture(PA,vec3(vU,L));float r=ng(gl_FragCoord.xy);if(h.a<.08||h.a*1.25<r)discard;
    m.alb=vC*(.35+1.15*h.r*h.r*1.6)*mix(vec3(1.),vT,.4);vec3 st=normalize(B+T*(h.r-.5)*.4);float sp=dot(st,normalize(KEY+V));m.rough=.5;m.spec=(.35+1.2*pow(max(1.-sp*sp,0.),18.))*smoothstep(16.,4.,D);m.ao*=.7;m.sheen=.3;m.sss=vec3(.18,.12,.08);m.cav=.5+.4*h.r;}
  else if(k<3.5){vec2 u=vU*2.7;vec4 t=texture(GA,vec3(u,8.)),t2=texture(GA,vec3(vU*.7,8.));vec3 al=rel(texture(AL,vec3(u,8.)).rgb,8.,1.);float fd=smoothstep(12.,2.,D);
    n=normalize(n-(T*(t.y-.5)+B*(t.z-.5))*1.1*fd-(T*(t2.y-.5)+B*(t2.z-.5))*.25);float st=smoothstep(.4,.68,texture(NT,vU*.5+vH*5.).r);
    m.alb=vC*mix(vec3(1.),al,.75)*mix(vec3(1.),vec3(.6,.55,.5),st*.6)*mix(vec3(1.),vT,.6);m.rough=.92;m.sheen=.4;m.sss=vec3(.10,.06,.05);m.spec=.6;m.cav=mix(.66,t.a,fd*.8);
    m.alb=mix(m.alb,F[14].xyz*.6,smoothstep(.5,.0,vS)*.5*st);}
  else if(k<4.5){vec3 c=texture(PA,vec3(vU,L)).rgb,q=texture(PN,vec3(vU,L)).rgb;vec2 d=(q.xy*2.-1.);n=normalize(n*sqrt(max(1.-dot(d,d),.05))+T*d.x-B*d.y);m.rough=clamp(q.z,.3,1.);
    vec3 r=c/dot(PM[int(L+.5)],vec3(.3,.5,.2));
    if(PALE<.5){float low=texture(NT,vP.xz*.013).r;vec3 g;vec4 t=grain(vP,n,0.,.62,g);n=normalize(n-g*.9);m.cav=.35+.5*t.a;
      m.alb=F[14].xyz*1.05*vT*mix(r,vec3(dot(r,vec3(.3,.5,.2))),.35)*mix(.82,1.12,t.r)*mix(vec3(.92,.95,1.),vec3(1.06,.99,.92),low);float du=smoothstep(.55,.95,n.y);m.alb=mix(m.alb,F[13].xyz*mix(.7,1.1,t.r),du*.4);}
    else {m.alb=c;m.spec=1.2;}}
  else if(k<5.5){vec4 t=texture(GA,vec3(vU,7.));vec3 al=rel(texture(AL,vec3(vU,7.)).rgb,7.,.3);n=normalize(n-(T*(t.y-.5)+B*(t.z-.5))*2.);m.cav=t.a;m.rough=.93;m.alb=F[14].xyz*1.15*vT*al*mix(.75,1.1,texture(NT,vP.xy*.2).r);
    float mo=smoothstep(.35,.9,n.y)*smoothstep(.4,.65,texture(NT,vP.xz*.21+vP.y*.13).r);m.alb=mix(m.alb,F[13].xyz*vec3(.75,.85,.55),mo*.6);}
  else if(k>7.5){vec3 q=texture(PN,vec3(vU,L)).rgb;vec2 d=q.xy*2.-1.;n=normalize(n*sqrt(max(1.-dot(d,d),.05))+T*d.x-B*d.y);m.rough=clamp(q.z,.3,1.);m.alb=texture(PA,vec3(vU,L)).rgb*vT*.8;m.sheen=.2;}
  else if(k>6.5){vec2 u=vU*(L<8.?1.:1.5);vec4 t=texture(GA,vec3(u,L));vec3 al=rel(texture(AL,vec3(u,L)).rgb,L,.6);n=normalize(n-(T*(t.y-.5)+B*(t.z-.5))*1.1);m.cav=t.a;m.alb=vC*mix(vec3(1.),al,.8)*vT*mix(.6,1.2,texture(NT,vU*.7).r);m.rough=.5;m.spec=1.1;m.sss=vec3(.28,.08,.05)*step(8.,L);}
  else {o=vec4(vec3(5.2,2.6,.85)*(.55+.45*sin(TIME*11.)*sin(TIME*7.3)*.4),D);return;}
  float wet=smoothstep(.6,-.2,vP.y-LIQY)*step(.5,LIQ)*step(LIQ,4.6);m.rough=mix(m.rough,.2,wet*.75);m.alb*=1.-.45*wet;if(F[14].w>1.5&&F[14].w<2.5){m.rough*=.55;m.alb*=.78;}
  o=vec4(fogged(lit(vP,n,m)+em+vE*m.alb*2.,vP),D);}`;
const VS_SHR = COMMON + RIGR + `void main(){vec3 p,n;pose(p,n);gl_Position=SM*vec4(p,1.);}`;
const VS_SH = COMMON + RIG + `void main(){vec3 p,n;pose(p,n);gl_Position=SM*vec4(p,1.);}`;
const VS_SHC = COMMON + `layout(location=0) in vec3 aP;void main(){gl_Position=SM*vec4(aP,1.);}`;
const VS_SHG = COMMON + `layout(location=0) in vec3 aP;void main(){gl_Position=SM*vec4(aP,1.);}`;
const FS_NUL = `#version 300 es
precision mediump float;void main(){}`;
const VS_TRI = COMMON + `out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,.9999,1.);}`;
const RAY = `vec3 ray(vec2 u){vec2 q=(u*2.-1.);return normalize(cD+cR*q.x+cU*q.y);}`;
const FS_SKY = COMMON + NOISE + SKYF + RAY + `in vec2 uv;out vec4 o;void main(){o=vec4(skyc(ray(uv)),900.);}`;
const VS_LIQ = COMMON + `out vec3 vP;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=vec3(F[2].x+q.x*170.,LIQY,F[2].z+q.y*170.);gl_Position=VP*vec4(vP,1.);}`;
const FS_LIQ = COMMON + NOISE + SKYF + `uniform sampler2D S;in vec3 vP;out vec4 o;
vec3 mirror(vec3 p,vec3 r){float t=.4;for(int i=0;i<18;i++){vec3 q=p+r*t;vec4 c=VP*vec4(q,1.);if(c.w<.1)break;vec2 u=c.xy/c.w*.5+.5;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)break;
    float z=texture(S,u).a,d=distance(q,CAM);if(z<d&&z>d-1.2-t*.22){float e=smoothstep(0.,.1,u.x)*smoothstep(1.,.9,u.x)*smoothstep(1.,.9,u.y);return mix(skyc(r),texture(S,u).rgb,e);}t*=1.27;}return skyc(r);}
void main(){vec3 V=CAM-vP;float D=length(V);V/=D;vec2 p=vP.xz;float k=LIQ,t=TIME;
  float sp=k<1.5?1.:k<2.5?1.4:k<3.5?.35:k<4.5?.2:k<5.5?0.:1.8;
  vec4 a=texture(NT,p*.045+vec2(t*.011,t*.017)*sp),b=texture(NT,p*.13+vec2(-t*.02,t*.013)*sp+a.r*.08),c=texture(NT,p*.41+vec2(t*.03,-t*.04)*sp);
  float am=k<1.5?1.5:k<2.5?1.6:k<3.5?.6:k<4.5?.55:k<5.5?.10:1.2;am*=1./(1.+D*.012);
  vec3 n=normalize(vec3((a.y+b.y+c.y*.7-1.35)*am,1.,(a.z+b.z+c.z*.7-1.35)*am));
  vec3 base=k<1.5?vec3(.012,.018,.022):k<2.5?vec3(.16,.008,.006):k<3.5?vec3(.03,.034,.014):k<4.5?vec3(.008,.007,.007):k<5.5?vec3(.05,.1,.15):vec3(.02,.05,.06);
  float f=.03+.97*pow(1.-max(dot(n,V),0.),5.);vec3 R=reflect(-V,n);R.y=abs(R.y);
  vec3 col=base*(AMBU*4.+KEYC*.6)+mirror(vP,normalize(R))*f*(k>3.5&&k<4.5?1.4:1.);
  col+=KEYC*pow(max(dot(n,normalize(KEY+V)),0.),180.)*1.6;
  for(int i=0;i<8;i++){vec3 L=F[16+i*2].xyz-vP;float d=length(L);L/=d;float at=1./(1.+d*d*.05);
    col+=F[17+i*2].xyz*at*(pow(max(dot(n,normalize(L+V)),0.),140.)*5.+base*2.*max(dot(n,L),0.));}
  if(k>1.5&&k<2.5){float h=a.r*.5+b.r*.5;float cr=smoothstep(.56,.30,h);col+=vec3(2.6,.26,.04)*cr*cr*.9+vec3(5.,1.2,.15)*pow(cr,6.)*.7;
    float bb=smoothstep(.78,.9,c.r*(.75+.5*b.r));col+=vec3(1.4,.2,.05)*bb;}
  if(k>2.5&&k<3.5){float s=smoothstep(.45,.75,a.r*.6+c.r*.5);col=mix(col,vec3(.07,.075,.03)*(AMBU*5.+KEYC*.5),s*.75);}
  if(k>3.5&&k<4.5){vec2 g=floor(p*.8);float ph=fract(t*.23+h21(g));float r=length(fract(p*.8)-.5-(h21(g+3.)-.5)*.5);float bu=smoothstep(.02,.0,abs(r-ph*.26))*(1.-ph)*step(.6,h21(g+7.));col+=bu*(HOR+.1)*.6;}
  o=vec4(fogged(col,vP),D);}`;
const VS_FL = COMMON + `layout(location=0) in vec4 a;layout(location=1) in vec4 b;out vec2 q;out vec4 vb;out vec3 vP;out float vh;
void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1);vec3 d=CAM-a.xyz;d.y=0.;d=normalize(d+1e-4);vec3 r=vec3(d.z,0.,-d.x);
  vP=a.xyz+r*(q.x-.5)*min(b.x*3.2,a.w*.8)+vec3(0.,q.y*a.w*1.45-.12*a.w,0.);vb=b;vh=a.w;gl_Position=VP*vec4(vP,1.);}`;
const FS_FL = COMMON + NOISE + `uniform sampler2D FT;in vec2 q;in vec4 vb;in vec3 vP;in float vh;out vec4 o;
void main(){vec2 u=q;if(fract(vb.z*3.7)>.5)u.x=1.-u.x;u.x+=(texture(NT,vec2(vb.z,u.y*.35-TIME*.45)).r-.5)*.16*u.y;u.x=(u.x-.5)*.9+.5;
  float t=texture(FT,vec2(u.x,.02+u.y*.9)).r*1.25;t*=.8+.35*texture(NT,vec2(u.x*.5+vb.z*.37,u.y*.5-TIME*.6)).r*1.4;
  t*=smoothstep(0.,.12,q.x)*smoothstep(1.,.88,q.x)*smoothstep(1.,.8,q.y);if(t<.02)discard;
  // Black-body glow: red first, then orange, white only at the hottest.
  vec3 c=vec3(pow(t,1.35)*5.5,pow(t,2.5)*3.1,pow(t,4.6)*1.5);if(vb.y>.5&&vb.y<1.5)c=c.rgb*vec3(1.,1.15,1.6);if(vb.y>1.5)c=c.bgr*vec3(.7,1.,1.3)+c*.15;
  o=vec4(c*1.25*(1.-fogAmt(vP)*.75),0.);}`;
const VS_GLOW = COMMON + `layout(location=0) in vec4 a;out vec2 q;out float s;
void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1);vec3 d=CAM-a.xyz;d.y=0.;d=normalize(d+1e-4);vec3 r=vec3(d.z,0.,-d.x);s=a.w;
  float h=a.w>1.?9.:3.6,w=a.w>1.?3.4:1.9;vec3 p=a.xyz+r*(q.x-.5)*w+vec3(0.,q.y*h,0.);gl_Position=VP*vec4(p,1.);}`;
const FS_GLOW = COMMON + NOISE + `in vec2 q;in float s;out vec4 o;void main(){if(s<=0.)discard;float x=(q.x-.5)*2.;
  float n=texture(NT,vec2(q.x*.35,q.y*.12-TIME*.03)).r;float f=exp(-x*x*7.)*pow(1.-q.y,1.8)*(.35+n)*smoothstep(0.,.06,q.y);
  vec3 c=s>1.?vec3(1.5,1.05,.55):vec3(.9,.72,.5);o=vec4(c*f*.55*min(s,1.2),0.);}`;
const VS_PT = COMMON + `out vec2 q;out vec4 c;
void main(){float id=float(gl_InstanceID);q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float k=F[14].w;c=vec4(0.);
  float r1=h11(id+.1),r2=h11(id+7.7),r3=h11(id+13.3),r4=h11(id+21.9);
  vec3 box=vec3(34.,20.,34.),v;float sz=.02,st=0.;vec3 col=F[15].xyz;float t=TIME;float al=1.;
  if(k<1.5){v=vec3(.5,1.3+r4,.2);sz=.022+.02*r4;st=.05;al=.7+.6*sin(t*6.+id);col*=2.6;}
  else if(k<2.5){v=vec3(-1.,-17.-4.*r4,.6);sz=.011;st=.9;al=.34;}
  else if(k<3.5){v=vec3(.35,-1.5-r4,.1);sz=.022+.026*r4;st=.07;al=1.;col*=3.;}
  else if(k<4.5){v=vec3(3.+r4*2.,.4*sin(id),13.+5.*r4)*(.5+.5*F[5].z*.12);sz=.018+.02*r4;st=.7;al=.5;}
  else if(k<5.5){v=vec3(2.6,-1.5-r4,3.2+r4);sz=.02+.022*r4;st=.12;al=.85;}
  else if(k<6.5){v=vec3(.12,.06,.05);sz=.012+.014*r4;al=.5+.5*sin(t*.9+id*1.7);col*=1.3;}
  else {v=vec3(.35,-.35-.3*r4,.2);sz=.018+.022*r4;al=.6;}
  vec3 p=vec3(r1,r2,r3)*box+v*t+vec3(sin(t*.7+id),0.,cos(t*.6+id*1.3))*.5;
  p=mod(p-CAM+box*.5,box)-box*.5+CAM;
  vec3 V=normalize(CAM-p),d=normalize(v+1e-4),s=normalize(cross(d,V)),u=st>0.?d:normalize(cross(V,s));
  float dist=distance(p,CAM);
  vec3 w=p+s*q.x*sz+u*q.y*(sz+st*.5);gl_Position=VP*vec4(w,1.);
  c=vec4(col,al*smoothstep(.6,2.,dist)*smoothstep(17.,11.,dist));}`;
const FS_PT = `#version 300 es
precision highp float;in vec2 q;in vec4 c;out vec4 o;void main(){float f=max(1.-dot(q,q),0.);o=vec4(c.rgb*c.a*f*f,0.);}`;
const VS_DEC = COMMON + `uniform vec4 D0,D1;out vec2 uv;out vec3 vP;void main(){uv=vec2(gl_VertexID&1,gl_VertexID>>1);vP=D0.xyz+vec3((uv.x-.5)*D1.x,(uv.y-.5)*D1.y,0.);gl_Position=VP*vec4(vP,1.);}`;
const FS_DEC = COMMON + `uniform sampler2D TX;in vec2 uv;in vec3 vP;out vec4 o;void main(){float a=texture(TX,vec2(uv.x,1.-uv.y)).r;o=vec4(vec3(2.4,.75,.2)*a*(.75+.25*sin(TIME*2.+uv.x*6.))*(1.-fogAmt(vP)),0.);}`;
const FS_VOL = COMMON + NOISE + RAY + `uniform sampler2D S;uniform sampler2DShadow SH;in vec2 uv;out vec4 o;
void main(){float d=texture(S,uv).a;vec3 r=ray(uv);float m=min(d,58.);float j=ng(gl_FragCoord.xy);
  float acc=0.;for(int i=0;i<12;i++){float t=m*(float(i)+j)/12.;vec3 p=CAM+r*t;vec4 q=SM*vec4(p,1.);vec3 s=q.xyz*.5+.5;
    float v=(s.x<0.||s.y<0.||s.x>1.||s.y>1.)?.35:texture(SH,vec3(s.xy,s.z-.001));
    float n=texture(NT,p.xz*.018+p.y*.03+TIME*.004).r;acc+=v*(.25+1.3*n*n)*exp(-t*DENS*.8);}
  float ph=.35+1.6*pow(max(dot(r,KEY),0.),4.);
  vec3 c=KEYC*acc/12.*m*DENS*ph*F[9].w*.26;
  for(int i=0;i<8;i++){vec4 a=F[16+i*2];vec3 q=CAM-a.xyz;float b=dot(r,q),cc=dot(q,q),s=1./sqrt(max(cc-b*b,0.)+5.);
    float l=s*(atan((min(d,300.)+b)*s)-atan(b*s));c+=F[17+i*2].xyz*l*(DENS*.62+.003)*(i==0?.8:1.)*smoothstep(90.,40.,sqrt(cc));}
  // Contact shading from the depth of neighbours.
  float oc=0.;float rad=clamp(.55/max(d,1.),.002,.09);float an=j*6.28;
  for(int i=0;i<8;i++){float t=an+float(i)*2.4;float k=(float(i)+.6)/8.;vec2 u=uv+vec2(cos(t),sin(t)*res.x/res.y)*rad*k;float e=d-texture(S,u).a;oc+=smoothstep(.03,.30,e)*smoothstep(1.7,.5,e);vec2 u2=uv+vec2(sin(t),cos(t)*res.x/res.y)*rad*k*3.6;float e2=d-texture(S,u2).a;oc+=.6*smoothstep(.15,1.2,e2)*smoothstep(6.,2.,e2);}
  o=vec4(c,clamp(1.-oc/8.*.8,.12,1.));}`;
const FS_DOWN = COMMON + `uniform sampler2D S;uniform float TH;in vec2 uv;out vec4 o;void main(){vec2 p=1./vec2(textureSize(S,0));
  vec3 c=texture(S,uv).rgb*4.+texture(S,uv+p*vec2(1,1)).rgb+texture(S,uv+p*vec2(-1,1)).rgb+texture(S,uv+p*vec2(1,-1)).rgb+texture(S,uv+p*vec2(-1,-1)).rgb;c/=8.;
  c=min(c,vec3(14.));float dz=texture(S,uv).a;if(TH>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(TH*.6,TH*2.2,l);}o=vec4(c,dz);}`;
const FS_UP = COMMON + `uniform sampler2D S,S2;in vec2 uv;out vec4 o;void main(){vec2 p=1./vec2(textureSize(S,0));
  vec3 c=texture(S,uv).rgb*2.+texture(S,uv+p*vec2(1,0)).rgb+texture(S,uv-p*vec2(1,0)).rgb+texture(S,uv+p*vec2(0,1)).rgb+texture(S,uv-p*vec2(0,1)).rgb;o=vec4(c/6.*.95+texture(S2,uv).rgb,1.);}`;
const FS_TAA = COMMON + RAY + `uniform sampler2D S,V,B;uniform mat4 PVP;uniform vec3 PC,HD;uniform float KEEP;in vec2 uv;out vec4 o;
vec3 sq(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 un(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.004);}
void main(){vec2 p=1./vec2(textureSize(S,0)),hp=.75/vec2(textureSize(V,0));vec4 s=texture(S,uv);
  vec4 v=(texture(V,uv+hp)+texture(V,uv-hp)+texture(V,uv+vec2(hp.x,-hp.y))+texture(V,uv+vec2(-hp.x,hp.y)))*.25;
  float ao=mix(1.,v.a,smoothstep(75.,25.,s.a));vec3 c=s.rgb*ao+v.rgb,q=sq(c),lo=q,hi=q,av=q;float nd=s.a;
  const vec2 k[8]=vec2[8](vec2(1,0),vec2(-1,0),vec2(0,1),vec2(0,-1),vec2(1,1),vec2(-1,1),vec2(1,-1),vec2(-1,-1));
  for(int i=0;i<8;i++){vec4 t=texture(S,uv+k[i]*p);vec3 e=sq(t.rgb*ao+v.rgb);lo=min(lo,e);hi=max(hi,e);av+=e;nd=min(nd,t.a);}av/=9.;lo=mix(lo,av,.15);hi=mix(hi,av,.15);
  vec3 w=CAM+ray(uv)*nd;vec3 hd=w-F[2].xyz;if(length(hd.xz)<.95&&hd.y>-.2&&hd.y<2.2)w-=HD;
  vec4 h=PVP*vec4(w,1.);vec2 u=h.xy/h.w*.5+.5;float a=KEEP;if(h.w<=0.||u.x<0.||u.y<0.||u.x>1.||u.y>1.)a=0.;
  vec4 hs=texture(B,u);vec3 hq=clamp(sq(hs.rgb),lo,hi);a*=mix(1.,.82,clamp(length((u-uv)*res)*.12,0.,1.));
  o=vec4(un(mix(q,hq,a)),s.a);}`;
const FS_COMP = COMMON + NOISE + `uniform sampler2D S,V,B;in vec2 uv;out vec4 o;
// AgX film response: bright colour washes toward white the way emulsion does.
vec3 agx(vec3 v){const mat3 M=mat3(.842479,.042328,.042376,.078434,.878469,.078434,.079224,.079166,.879143);v=M*max(v,1e-6);v=clamp((log2(v)+12.47393)/(4.026069+12.47393),0.,1.);
  vec3 a=v*v,b=a*a;v=15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232;
  float l=dot(v,vec3(.2126,.7152,.0722));v=pow(max(v,0.),vec3(1.78));l=pow(l,1.78);v=l+(v-l)*1.32;v*=1.24;
  const mat3 I=mat3(1.196879,-.0528969,-.0529716,-.0980209,1.1519,-.0980434,-.0990297,-.0989612,1.151074);return clamp(I*v,0.,1.);}
void main(){vec2 u=uv;float hurt=F[3].x,sw=F[3].y;vec2 c=u-.5;
  u+=c*dot(c,c)*(-.025)+vec2(sin(u.y*9.+TIME*2.),cos(u.x*8.+TIME*1.7))*.006*sw;
  vec4 s=texture(S,u);vec3 col=s.rgb;
  // A fast lens focused on the traveller: far things soften, very near things melt.
  float fo=max(distance(CAM,F[2].xyz+vec3(0.,1.3,0.)),1.5);float coc=clamp((1.-fo/max(s.a,.1))*1.25-.12,0.,1.)*.0019+clamp(fo/max(s.a,.1)-1.6,0.,2.)*.003;coc*=1.-F[3].w*.6;
  if(coc>.0003){vec3 acc=col;float ws=1.;for(int i=0;i<14;i++){float t=float(i)*2.39996,r=sqrt((float(i)+.6)/14.);vec2 q=u+vec2(cos(t)*res.y/res.x,sin(t))*r*coc;vec4 e=texture(V,q);float w=e.a>s.a-1.5||e.a>fo*1.3?1.:.06;w*=1.+min(dot(e.rgb,vec3(.33)),3.)*.35;acc+=e.rgb*w;ws+=w;}col=mix(col,acc/ws,smoothstep(.0003,.0016,coc)*.85);}
  float ca=.0009+.005*hurt;col.r=mix(col.r,texture(S,u+c*ca).r,.7);col.b=mix(col.b,texture(S,u-c*ca).b,.7);
  col+=texture(B,u).rgb*.085;
  col*=F[11].w*1.1*(1.-.55*F[5].y*smoothstep(4.,16.,s.a));
  col=agx(col);
  float l=dot(col,vec3(.3,.59,.11));
  col=mix(col,vec3(l*1.1,l*.35,l*.25),hurt*.5*smoothstep(.1,.7,length(c)));
  col*=1.-smoothstep(.38,1.,length(c*vec2(1.,.9)))*.5;
  
  col*=1.-clamp(sw,0.,1.);
  o=vec4(max(col,0.),1.);}`;
const FS_AA = COMMON + `uniform sampler2D S;in vec2 uv;out vec4 o;
// Contrast-adaptive sharpening: restores the crispness that averaging over time takes away.
void main(){vec2 p=1./vec2(textureSize(S,0));vec3 e=texture(S,uv).rgb,b=texture(S,uv+p*vec2(0,1)).rgb,d=texture(S,uv-p*vec2(1,0)).rgb,f=texture(S,uv+p*vec2(1,0)).rgb,h=texture(S,uv-p*vec2(0,1)).rgb;
  vec3 mn=min(e,min(min(b,d),min(f,h))),mx=max(e,max(max(b,d),max(f,h)));vec3 a=sqrt(clamp(min(mn,1.-mx)/max(mx,.001),0.,1.));vec3 w=-a*.13;e=clamp((e+(b+d+f+h)*w)/(1.+4.*w),0.,1.);
  float gr=ng(gl_FragCoord.xy)+ng(gl_FragCoord.yx+811.)-1.;o=vec4(e+gr*.016*(1.-dot(e,vec3(.25))),1.);}`;

function prog(name, v, f) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); p['s' + t] = h; }
  gl.linkProgram(p); P[name] = { p, u: {}, v, f };
}
async function finish() { const px = gl.getExtension('KHR_parallel_shader_compile'); if (px) for (const n in P) while (!gl.getProgramParameter(P[n].p, px.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 30)); for (const n in P) { const q = P[n], p = q.p;
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(n + ': ' + gl.getProgramInfoLog(p) + (gl.getShaderInfoLog(p['s' + gl.VERTEX_SHADER]) || '') + (gl.getShaderInfoLog(p['s' + gl.FRAGMENT_SHADER]) || ''));
  const c = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); gl.useProgram(p); let t = 0;
  for (let i = 0; i < c; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); q.u[k] = gl.getUniformLocation(p, a.name); }
  for (const k of ['NT', 'SH', 'S', 'V', 'B', 'S2', 'TX', 'GA', 'FT', 'AL', 'PL', 'PA', 'PN', 'SK', 'HS']) if (q.u[k]) gl.uniform1i(q.u[k], { NT: 0, SH: 1, S: 2, V: 3, B: 4, S2: 5, TX: 6, GA: 7, FT: 8, AL: 9, PL: 10, PA: 11, PN: 12, SK: 13, HS: 14 }[k]); } }
function tex(w, h, i, f, t, fl) { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, null);
  for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, fl], [gl.TEXTURE_MAG_FILTER, fl], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return x; }
function target(w, h, half, depth) { w = Math.max(w | 0, 2); h = Math.max(h | 0, 2);
  const t = half && hdr ? tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR) : tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR), f = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); let d;
  if (depth) { d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); }
  return { t, f, w, h, d }; }
function drop(x) { if (x) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); if (x.d) gl.deleteRenderbuffer(x.d); } }
// ---- what was brought in from the world: pictures, bodies, movement ----
const VS_PACK = `#version 300 es
out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const FS_PACK = `#version 300 es
precision highp float;uniform sampler2D S;uniform float MODE;in vec2 uv;out vec4 o;
void main(){if(MODE<.5){o=vec4(texture(S,vec2(uv.x,clamp(uv.y*.5,.0005,.4995))).rgb,1.);}
  else if(MODE<1.5){vec2 u=vec2(uv.x,clamp(uv.y*.5+.5,.5005,.9995));vec3 c=texture(S,u).rgb;float b=0.;for(int i=0;i<12;i++){float a=float(i)*2.4,r=sqrt(float(i)+.5)*.011;b+=texture(S,vec2(fract(u.x+cos(a)*r),clamp(u.y+sin(a)*r*.5,.5005,.9995))).b;}b/=12.;
    o=vec4(c.b,1.-c.r,c.g,clamp(.62+(c.b-b)*1.5,0.,1.));}
  else if(MODE<2.5)o=texture(S,uv);
  else {vec4 c=MODE<3.5?vec4(texture(S,vec2(uv.x,clamp(uv.y*.5,.0005,.4995))).rgb,1.):texture(S,uv);o=vec4(mix(c.rgb/12.92,pow((c.rgb+.055)/1.055,vec3(2.4)),step(.04045,c.rgb)),c.a);}}`;
const pic = async u => { const r = await fetch(u); if (!r.ok) throw Error('Could not load ' + u); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };
let RW = null;
async function unpack(real, pores, an, say) { const small = Math.min(screen.width, screen.height) < 600, J = real.J, ss = small ? 768 : 1024, ps = small ? 512 : 1024, ks = small ? 1024 : 2048; RW = { J, small };
  const arr = (n, z, srgb, unit) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(z) + 1 | 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, z, z, n); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, small ? 4 : 8); return { t, z, unit }; };
  const ns = J.surf.length, GA = arr(ns + 1, ss, 0, 7), AL = arr(ns, ss, 1, 9), PA = arr(J.props, ps, 1, 11), PN = arr(J.props, ps, 0, 12), SK = arr(J.skins, ks, 1, 13);
  const f = gl.createFramebuffer(), tmp = gl.createTexture(), q = P.pack; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(gl.createVertexArray());
  const put = (src, w, h, jobs) => { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tmp); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.useProgram(q.p); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    for (const [a, l, m] of jobs) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, a.t, 0, l); gl.viewport(0, 0, a.z, a.z); gl.uniform1f(q.u.MODE, m); gl.drawArrays(gl.TRIANGLES, 0, 3); } src.close?.(); };
  // Colour pictures hold display values; decode them on the way in so that the array re-encodes them exactly.
  const n2 = i => String(i).padStart(2, '0'), jobs = []; for (let i = 0; i < ns; i++) jobs.push([`tex/s${n2(i)}.webp`, [[AL, i, 3], [GA, i, 1]]]); for (let i = 0; i < J.props; i++) { jobs.push([`tex/a${n2(i)}.webp`, [[PA, i, 4]]]); jobs.push([`tex/n${n2(i)}.webp`, [[PN, i, 2]]]); } for (let i = 0; i < J.skins; i++) jobs.push([`tex/k${i}.webp`, [[SK, i, 4]]]);
  put(pores, 512, 512, [[GA, ns, 2]]); let d = 0, k = 0; await Promise.all([...Array(6)].map(async () => { while (k < jobs.length) { const j = jobs[k++], b = await pic(j[0]); put(b, 0, 0, j[1]); say?.(++d / jobs.length); } }));
  for (const a of [GA, AL, PA, PN, SK]) { gl.activeTexture(gl.TEXTURE0 + a.unit); gl.bindTexture(gl.TEXTURE_2D_ARRAY, a.t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); } gl.deleteTexture(tmp); gl.deleteFramebuffer(f);
  const o = J.off, H = J.rows, bw = J.bones * 3; RW.pl = gl.createTexture(); gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, RW.pl); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, bw, H, 0, gl.RGBA, gl.HALF_FLOAT, new Uint16Array(real.B, o.p[0], o.p[1] / 2)); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  RW.vao = gl.createVertexArray(); gl.bindVertexArray(RW.vao); const vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(real.B, ...o.v), gl.STATIC_DRAW);
  [[3, gl.FLOAT, 0, 0], [4, gl.BYTE, 1, 12], [2, gl.HALF_FLOAT, 0, 16], [4, gl.UNSIGNED_BYTE, 1, 20], [4, gl.UNSIGNED_BYTE, 0, 24], [4, gl.UNSIGNED_BYTE, 0, 28], [4, gl.UNSIGNED_BYTE, 1, 32]].forEach(([n, t, nz, of], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, !!nz, 36, of); });
  for (let i = 7; i < 11; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(real.B, ...o.i), gl.STATIC_DRAW); gl.bindVertexArray(null); RW.inst = gl.createBuffer(); gl.activeTexture(gl.TEXTURE0); }
// Give each figure one of the bodies cast for its part, and gather the like together.
function cast(batch, inst) { RW.list = []; const out = []; let n = 0; const M = RW.J.map;
  for (let i = 0; i < batch.length; i += 4) { const id = batch[i] % 100, lo = batch[i] > 99; let V = M[id === 26 && canto === 28 ? 126 : id]; if (!V) continue; const g = V.map(() => [[], []]), s = batch[i + 1], c = batch[i + 2], nr = batch[i + 3];
    for (let k = 0; k < c; k++) { const o = (s + k) * 16; if (id === 29) { for (const w of [0, 1]) { const x = inst.slice(o, o + 16), a = x[4], e = (w - .5) * .62; x[0] += Math.cos(a) * e; x[2] -= Math.sin(a) * e; x[4] += w ? .5 : -.5; g[w][k < nr ? 0 : 1].push(x); } continue; }
      const h = V[0].anim ? inst[o + 15] : Math.abs(Math.sin(inst[o] * 12.9 + inst[o + 2] * 78.2) * 43758.5) % 1; g[Math.min(h * V.length | 0, V.length - 1)][k < nr ? 0 : 1].push(inst.subarray(o, o + 16)); }
    g.forEach((q, v) => { const t = q[0].length + q[1].length; if (!t) return; for (const w of q) for (const x of w) out.push(x); RW.list.push({ id, v: V[v], m: RW.J.mesh[V[v].mesh][lo ? 'lo' : 'hi'], s: n, c: t, near: q[0].length }); n += t; }); }
  const f = new Float32Array(n * 16); out.forEach((x, i) => f.set(x, i * 16)); gl.bindBuffer(gl.ARRAY_BUFFER, RW.inst); gl.bufferData(gl.ARRAY_BUFFER, f, gl.DYNAMIC_DRAW); }
const SELF = new Set([1, 2, 5, 53, 46]);
function people(u, near) { gl.bindVertexArray(RW.vao); gl.bindBuffer(gl.ARRAY_BUFFER, RW.inst); const A = RW.J.anim;
  for (const b of RW.list) { const c = near ? b.near : b.c; if (!c) continue; for (let k = 0; k < 4; k++) gl.vertexAttribPointer(7 + k, 4, gl.FLOAT, false, 64, b.s * 64 + k * 16); const a = A[b.v.anim];
    gl.uniform1f(u.LIVE, a ? 1 : 0); if (a) { const w = a.walk, r = a.run; gl.uniform3f(u.WK, ...(w ? [w[0], w[1], 0] : [0, 0, 0])); gl.uniform3f(u.RN, ...(r ? [r[0], r[1], 0] : [0, 0, 0])); gl.uniform1f(u.NI, b.v.idle.length); gl.uniform3fv(u.ID, b.v.idle.flatMap(i => a.idle[i])); }
    if (u.PALE) gl.uniform1f(u.PALE, b.id === 46 ? 1 : b.id === 19 ? .34 : a && !SELF.has(b.id) ? 1 : 0); gl.drawElementsInstanced(gl.TRIANGLES, b.m[1], gl.UNSIGNED_INT, b.m[0] * 4, c); } }
let SZ = 2048, bl = [], fresh = 1, tick = 0, pvp = null, pcam = [0, 0, 0], ph = [0, 0, 0];
function size(cw, ch, k) { const w = Math.round(cw * k), h = Math.round(ch * k); if (w === W && h === H) return; W = w; H = h; gl.canvas.width = w; gl.canvas.height = h;
  for (const n of ['main', 'old', 'vol', 'ldr', 'ha', 'hb', 'half']) drop(FB[n]); bl.forEach(b => { drop(b.d); drop(b.u); }); bl = [];
  FB.main = target(w, h, true, true); FB.old = target(w, h, true, true); FB.vol = target(w / 2, h / 2, true); FB.ha = target(w, h, true); FB.hb = target(w, h, true); FB.half = target(w / 2, h / 2, true); fresh = 1; FB.ldr = target(w, h, false);
  let a = w / 2, b = h / 2; for (let i = 0; i < 6 && b > 8; i++) { bl.push({ d: target(a, b, true), u: target(a, b, true) }); a /= 2; b /= 2; } }
const B = {}; let vaoC, ccount = 0, vaoM, vaoG, vaoF, vaoL, vao0, gcount = 0;
async function init(canvas, layers, real, say) {
  gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', depth: false }); if (!gl) throw Error('This game needs WebGL 2.');
  hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('OES_texture_float_linear');
  if (!hdr) throw Error('This device cannot draw high dynamic range images.');
  if (Math.min(screen.width, screen.height) < 600) SZ = 1536;
  prog('real', VS_REAL, FS_REAL); prog('shr', VS_SHR, FS_NUL); prog('pack', VS_PACK, FS_PACK); prog('mesh', VS_MESH, FS_MESH); prog('gnd', VS_GND, FS_GND); prog('cl', VS_CLOTH, FS_CLOTH); prog('shc', VS_SHC, FS_NUL); prog('sh', VS_SH, FS_NUL); prog('shg', VS_SHG, FS_NUL); prog('sky', VS_TRI, FS_SKY); prog('liq', VS_LIQ, FS_LIQ);
  prog('fl', VS_FL, FS_FL); prog('glow', VS_GLOW, FS_GLOW); prog('pt', VS_PT, FS_PT); prog('dec', VS_DEC, FS_DEC); prog('vol', VS_TRI, FS_VOL); prog('down', VS_TRI, FS_DOWN); prog('up', VS_TRI, FS_UP); prog('comp', VS_TRI, FS_COMP); prog('taa', VS_TRI, FS_TAA); prog('aa', VS_TRI, FS_AA);
  await finish();
  T.noise = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, T.noise); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, layers[0]); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  await unpack(real, layers[1], an, say);
  RW.ma = new Float32Array([...RW.J.surf.flat(), .5, .5, .5]); RW.pm = new Float32Array(48).fill(.4); RW.J.pmean.flat().forEach((v, i) => RW.pm[i] = v);
  T.fire = tex(64, 112, gl.R8, gl.RED, gl.UNSIGNED_BYTE, gl.LINEAR);
  T.sh = tex(SZ, SZ, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  FB.sh = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, FB.sh); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, T.sh, 0); gl.drawBuffers([gl.NONE]);
  for (const n of ['cv', 'ci', 'mv', 'mi', 'gv', 'gi', 'inst', 'fl', 'gw']) B[n] = gl.createBuffer();
  vao0 = gl.createVertexArray(); vaoM = gl.createVertexArray(); gl.bindVertexArray(vaoM); gl.bindBuffer(gl.ARRAY_BUFFER, B.mv);
  [[3, 0], [3, 3], [4, 6], [3, 10]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 52, o * 4); });
  for (let i = 4; i < 8; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.mi);
  vaoG = gl.createVertexArray(); gl.bindVertexArray(vaoG); gl.bindBuffer(gl.ARRAY_BUFFER, B.gv); [[3, 0], [3, 3], [2, 6]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o * 4); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.gi);
  vaoC = gl.createVertexArray(); gl.bindVertexArray(vaoC); gl.bindBuffer(gl.ARRAY_BUFFER, B.cv); [[3, 0], [3, 3], [4, 6]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o * 4); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.ci);
  vaoF = gl.createVertexArray(); gl.bindVertexArray(vaoF); gl.bindBuffer(gl.ARRAY_BUFFER, B.fl); for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
  vaoL = gl.createVertexArray(); gl.bindVertexArray(vaoL); gl.bindBuffer(gl.ARRAY_BUFFER, B.gw); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(0, 1);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 272; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 272); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '600 47px "IM Fell English SC", Georgia, serif';
  ['PER ME SI VA NE LA CITTÀ DOLENTE', 'PER ME SI VA NE L’ETTERNO DOLORE', 'PER ME SI VA TRA LA PERDUTA GENTE', 'LASCIATE OGNE SPERANZA, VOI CH’INTRATE'].forEach((s, i) => x.fillText(s, 512, 62 + i * 60, 980));
  T.hs = gl.createTexture(); gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D, T.hs); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, await pic('tex/sky.webp')); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.activeTexture(gl.TEXTURE0);
  T.txt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, T.txt); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
}
function load(n, d) { canto = n; fresh = 1; gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, B.mv); gl.bufferData(gl.ARRAY_BUFFER, d.mv, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, B.gv); gl.bufferData(gl.ARRAY_BUFFER, d.gv, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.mi); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.mi, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, B.gi); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.gi, gl.STATIC_DRAW); gcount = d.gi.length;
  models = []; const nm28 = d.md.length / 28; for (let i = 0; i < nm28; i++) { const o = i * 28, piv = d.md.slice(o + 2, o + 26); models[i] = { first: d.md[o], count: d.md[o + 1], piv }; models[i + 100] = { first: d.md[o + 26], count: d.md[o + 27], piv }; } }
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
function mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[i * 4 + j] += b[i * 4 + k] * a[k * 4 + j]; return o; }
const view = (e, r, u, f) => new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dt(r, e), -dt(u, e), dt(f, e), 1]);
let cur;
function use(n, F, C) { const q = P[n]; gl.useProgram(q.p); const u = q.u; if (u.F) gl.uniform4fv(u.F, F.subarray(0, 128)); if (u.VP) gl.uniformMatrix4fv(u.VP, false, C.vp); if (u.SM) gl.uniformMatrix4fv(u.SM, false, C.sm);
  if (u.cR) { gl.uniform3fv(u.cR, C.cr); gl.uniform3fv(u.cU, C.cu); gl.uniform3fv(u.cD, C.cd); } if (u.res) gl.uniform2f(u.res, W, H); cur = u; return u; }
function bind(i, t) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }
function full(f) { gl.bindFramebuffer(gl.FRAMEBUFFER, f ? f.f : null); gl.viewport(0, 0, f ? f.w : W, f ? f.h : H); gl.bindVertexArray(vao0); gl.drawArrays(gl.TRIANGLES, 0, 3); }
// Which photographed ground lies in each canto: main, patches, cliff. 2 scree, 3 gravel, 4 mud, 5 sand, 6 basalt, 12 snow, 15 litter; cliffs 0 rock, 1 strata, 6 basalt.
const LAY = [[2, 3, 0], [15, 4, 1], [15, 3, 1], [2, 3, 1], [2, 4, 1], [2, 3, 6], [4, 3, 0], [2, 3, 1], [4, 3, 6], [3, 2, 6], [3, 2, 1], [2, 3, 0], [2, 3, 1], [15, 4, 1], [5, 2, 0], [5, 3, 0], [5, 2, 1], [5, 3, 1], [2, 3, 6], [2, 3, 0], [2, 3, 1], [2, 4, 6], [2, 4, 6], [2, 3, 1], [2, 3, 0], [2, 3, 1], [2, 3, 6], [2, 3, 6], [2, 4, 0], [4, 2, 1], [4, 3, 0], [2, 3, 6], [2, 12, 6], [2, 12, 6], [2, 12, 6]];
const STONE = { 35: 0, 36: 0, 37: 0, 38: 0, 39: 9, 40: 9, 41: 9, 43: 0, 44: 0, 52: 0 };
const FURRY = new Set([8, 9, 11, 12, 13, 14, 15]);
function meshes(batch, u, near, only) { gl.bindVertexArray(vaoM); gl.bindBuffer(gl.ARRAY_BUFFER, B.inst);
  for (let i = 0; i < batch.length; i += 4) { const m = models[batch[i]], c = near ? batch[i + 3] : batch[i + 2]; if (!m || m.count < 3 || !c || only && !FURRY.has(batch[i])) continue; for (let k = 0; k < 4; k++) gl.vertexAttribPointer(4 + k, 4, gl.FLOAT, false, 64, batch[i + 1] * 64 + k * 16);
    if (u.PV) gl.uniform3fv(u.PV, m.piv); if (u.LS) gl.uniform1f(u.LS, STONE[batch[i] % 100] ?? 0); if (u.WV) gl.uniform1f(u.WV, batch[i] % 100 === 20 ? .2 : 0); gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, m.first * 4, c); } }
let lastSm = null; let firstC = true; const fb = new Uint8Array(64 * 112);
function draw(F, inst, batch, X) {
  if (X.cib) { gl.bindVertexArray(vaoC); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, X.cib, gl.STATIC_DRAW); GFX.full = X.cib.length; }
  gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, B.cv); gl.bufferData(gl.ARRAY_BUFFER, X.cvb, gl.DYNAMIC_DRAW); ccount = X.solo ? GFX.full * X.cvb.length / X.fullv | 0 : GFX.full;
  for (let i = 0; i < 7168; i++) fb[i] = Math.min(X.fire[i] * 200, 255); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, T.fire); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 64, 112, gl.RED, gl.UNSIGNED_BYTE, fb); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  { const t = FB.main; FB.main = FB.old; FB.old = t; }
  const e = [F[0], F[1], F[2]], f = nm(sub([F[4], F[5], F[6]], e)); let r = nm(cr(f, [0, 1, 0])), u = cr(r, f); const ro = F[7];
  if (ro) { const c = Math.cos(ro), s = Math.sin(ro), r2 = r.map((v, i) => v * c + u[i] * s); u = u.map((v, i) => v * c - r[i] * s); r = r2; }
  const as = W / H, fov = Math.tan((as < 1 ? 66 : 56) * Math.PI / 360), n = .12, far = 420;
  const pr = new Float32Array([1 / (fov * as), 0, 0, 0, 0, 1 / fov, 0, 0, 0, 0, (far + n) / (n - far), -1, 0, 0, 2 * far * n / (n - far), 0]);
  const k = nm([F[36], F[37], F[38]]), cy = Math.hypot(f[0], f[2]) || 1, ce = [F[8] + f[0] / cy * 13, F[9], F[10] + f[2] / cy * 13], R = 30;
  const sr = nm(cr([0, 1, .01], k)), su = cr(k, sr), tx = 2 * R / SZ; let a = dt(sr, ce), b = dt(su, ce); a = Math.round(a / tx) * tx; b = Math.round(b / tx) * tx; const cz = dt(k, ce), Z = 70;
  const sm = new Float32Array([sr[0] / R, su[0] / R, -k[0] / Z, 0, sr[1] / R, su[1] / R, -k[1] / Z, 0, sr[2] / R, su[2] / R, -k[2] / Z, 0, -a / R, -b / R, cz / Z, 1]);
  const V0 = view(e, r, u, f), clean = mul(pr, V0), ha = (b, i) => { let x = 0, k = 1 / b; while (i) { x += (i % b) * k; i = i / b | 0; k /= b; } return x; }; tick++; const ji = tick % 8 + 1; pr[8] = (ha(2, ji) - .5) * 2 / W; pr[9] = (ha(3, ji) - .5) * 2 / H;
  const redo = !GFX.eco || fresh || !lastSm || tick & 1; if (redo) lastSm = sm; const C = { vp: mul(pr, V0), sm: lastSm, cr: r.map(v => v * fov * as), cu: u.map(v => v * fov), cd: f };
  gl.bindBuffer(gl.ARRAY_BUFFER, B.inst); gl.bufferData(gl.ARRAY_BUFFER, inst, gl.DYNAMIC_DRAW);
  cast(batch, inst); gl.bindBuffer(gl.ARRAY_BUFFER, B.inst); bind(0, T.noise); bind(1, null);
  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
  // A struggling machine redraws its shadows every other frame.
  if (redo) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, FB.sh); gl.viewport(0, 0, SZ, SZ); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
  meshes(batch, use('sh', F, C), true); people(use('shr', F, C), true); use('shc', F, C); gl.bindVertexArray(vaoC); gl.drawElements(gl.TRIANGLES, ccount, gl.UNSIGNED_INT, 0); use('shg', F, C); gl.bindVertexArray(vaoG); gl.drawElements(gl.TRIANGLES, gcount, gl.UNSIGNED_INT, 0); gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  bind(1, T.sh); gl.bindFramebuffer(gl.FRAMEBUFFER, FB.main.f); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT);
  { const v = use('real', F, C); gl.uniform3fv(v.MA, RW.ma); gl.uniform3fv(v.PM, RW.pm); people(v); }
  { const v = use('mesh', F, C); gl.uniform3fv(v.MA, RW.ma); gl.uniform1f(v.RK, LAY[canto][2]); gl.uniform1f(v.SHELL, 0); meshes(batch, v); for (let i = 1; i <= 9; i++) { gl.uniform1f(v.SHELL, i / 9); meshes(batch, v, true, true); } }
  { const v = use('cl', F, C); gl.uniform3fv(v.MA, RW.ma); } gl.bindVertexArray(vaoC); gl.drawElements(gl.TRIANGLES, ccount, gl.UNSIGNED_INT, 0);
  { const v = use('gnd', F, C); gl.uniform3fv(v.MA, RW.ma); gl.uniform4f(v.GL, ...LAY[canto], 0); } gl.bindVertexArray(vaoG); gl.drawElements(gl.TRIANGLES, gcount, gl.UNSIGNED_INT, 0);
  gl.bindVertexArray(vao0); if (F[51] > .5 && F[51] !== 5) { use('liq', F, C); bind(2, FB.old.t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  use('sky', F, C); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false);
  if (canto === 3) { const v = use('dec', F, C); bind(6, T.txt); gl.uniform4f(v.D0, GFX.gate[0], GFX.gate[1], GFX.gate[2], 0); gl.uniform4f(v.D1, 5.3, 1.41, 0, 0); gl.bindVertexArray(vao0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  let o = 128; const nf = F[o], np = F[o + 1]; o += 4;
  if (nf) { gl.bindBuffer(gl.ARRAY_BUFFER, B.fl); gl.bufferData(gl.ARRAY_BUFFER, F.subarray(o, o + nf * 8), gl.DYNAMIC_DRAW); use('fl', F, C); gl.bindVertexArray(vaoF); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nf); o += nf * 8; }
  if (np) { gl.bindBuffer(gl.ARRAY_BUFFER, B.gw); gl.bufferData(gl.ARRAY_BUFFER, F.subarray(o, o + np * 4), gl.DYNAMIC_DRAW); use('glow', F, C); gl.bindVertexArray(vaoL); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, np); }
  if (F[59] > .5) { use('pt', F, C); gl.bindVertexArray(vao0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(1500 * F[63])); }
  gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  bind(2, FB.main.t); use('vol', F, C); full(FB.vol);
  { const cut = !pvp || fresh || Math.hypot(e[0] - pcam[0], e[1] - pcam[1], e[2] - pcam[2]) > 2.5, v = use('taa', F, C), H2 = [F[8], F[9], F[10]]; gl.uniformMatrix4fv(v.PVP, false, pvp || clean); if (v.HD) gl.uniform3f(v.HD, H2[0] - ph[0], H2[1] - ph[1], H2[2] - ph[2]); gl.uniform1f(v.KEEP, cut ? 0 : .9);
    bind(2, FB.main.t); bind(3, FB.vol.t); bind(4, FB.hb.t); full(FB.ha); const t = FB.ha; FB.ha = FB.hb; FB.hb = t; pvp = clean; pcam = e; ph = H2; fresh = 0; }
  const HDR = FB.hb.t; { const v = use('down', F, C); gl.uniform1f(v.TH, 0); bind(2, HDR); full(FB.half); }
  let s = HDR; for (let i = 0; i < bl.length; i++) { const v = use('down', F, C); gl.uniform1f(v.TH, i ? 0 : .9); bind(2, s); full(bl[i].d); s = bl[i].d.t; }
  for (let i = bl.length - 2; i >= 0; i--) { use('up', F, C); bind(2, s); bind(5, bl[i].d.t); full(bl[i].u); s = bl[i].u.t; }
  use('comp', F, C); bind(2, HDR); bind(3, FB.half.t); bind(4, s); full(FB.ldr);
  use('aa', F, C); bind(2, FB.ldr.t); full(null);
}
return { init, load, draw, size, gate: [0, 7, -15.8], get gl() { return gl; } };
})();
