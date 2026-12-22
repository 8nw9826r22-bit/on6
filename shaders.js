/* GLSL used by game.js (three.js r128, WebGL2). */
window.GL_COMMON=`
precision highp sampler2DArray;precision highp sampler2D;precision highp samplerCube;
#define PI 3.14159265
uniform vec3 uCam;uniform vec3 uSun;uniform vec3 uSunE;uniform int uPass;uniform int uQ;uniform float uTime;
uniform sampler2DArray tEnv;uniform sampler2D tNoise;
uniform sampler2D tCarSh;uniform mat4 mCarSh;uniform sampler2D tWorldSh;uniform mat4 mWorldSh;
uniform mat4 mCarInv;uniform vec3 uFog;
uniform float uTM;vec3 tmo(vec3 c){return uTM>.5?c/(1.+max(c.r,max(c.g,c.b))*.25):c;}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 decL(vec3 e){return .004*(exp2(12.*e)-1.);}
vec2 octa(vec3 d){d/=abs(d.x)+abs(d.y)+abs(d.z);vec2 p=d.xz;if(d.y<0.)p=(1.-abs(d.zx))*vec2(d.x>=0.?1.:-1.,d.z>=0.?1.:-1.);return p*.5+.5;}
vec3 envP(vec3 d,float rough,float idx){float l=rough*rough*5.+rough*1.6;vec2 u=octa(d);float s=exp2(l)/128.;u=clamp(u,s*.5,1.-s*.5);return textureLod(tEnv,vec3(u,idx),l).rgb;}
vec2 envB(float r,float nv){vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04);vec4 q=r*c0+c1;float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;return vec2(-1.04,1.04)*a+q.zw;}
float ggx(vec3 n,vec3 v,vec3 l,float r){vec3 h=normalize(v+l);float a=max(r*r,.0016),nh=max(dot(n,h),0.),nl=max(dot(n,l),0.),nv=max(dot(n,v),.02);float d=nh*nh*(a*a-1.)+1.;float D=a*a/(PI*d*d);float k=a*.5;float G=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.);return D*G*nl;}
float shPcf(sampler2D t,vec3 p,float r,float bias){if(p.x<.004||p.y<.004||p.x>.996||p.y>.996||p.z>1.)return 1.;vec2 px=r/vec2(textureSize(t,0));float s=0.;float a=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)*6.283;vec2 c=vec2(cos(a),sin(a));mat2 R=mat2(c.x,c.y,-c.y,c.x);
 for(int i=0;i<8;i++){float f=(float(i)+.5)/8.;float q=float(i)*2.4;vec2 o=R*(vec2(cos(q),sin(q))*sqrt(f))*px;s+=step(p.z-bias,texture2D(t,p.xy+o).r);}return s/8.;}
// darkening of the ground (and low walls) by the car body and tyres: the contact shadow under skylight
float carAO(vec3 p){vec3 q=(mCarInv*vec4(p,1.)).xyz;q.z-=.27;vec2 d=abs(q.xz)-vec2(.80,1.80);float o=length(max(d,0.))+min(max(d.x,d.y),0.);float h=max(q.y,0.);float b=(1.-smoothstep(-.42,.62,o))*.9/(1.+h*2.5);
 vec2 w=abs(q.xz-vec2(0.,q.z>0.?1.134:-1.252));w.x=abs(w.x-.80);float t=(1.-smoothstep(.02,.24,length(max(w-vec2(.09,.07),0.))))*exp(-h*7.);return 1.-min(.985,max(b,t));}
`;
window.GL_BEAM=`
uniform vec3 uLamp[2];uniform vec3 uF;uniform vec3 uL;uniform vec3 uU;uniform float uK;uniform vec3 uT;uniform vec3 uTailP;uniform float uTailI;
float beamI(float h,float v){float cut=-0.57+min(0.268*max(h,0.0),1.5);float k=1.0-smoothstep(cut-0.2,cut+0.12,v);float a=(h-2.5)/8.0,b=(v-(cut-1.1))/2.1;float c=h/20.0,d=(v+4.5)/7.0;float up=exp(-max(v-cut,0.0)/1.2)*exp(-0.5*h*h/900.0);return (26000.0*exp(-0.5*(a*a+b*b))+3000.0*exp(-0.5*(c*c+d*d)))*k+250.0*up*(1.0-k);}
vec3 lamps(vec3 P,vec3 N){vec3 r=vec3(0.);if(uK>.001){float E=0.;for(int i=0;i<2;i++){vec3 v=P-uLamp[i];float f=dot(v,uF);if(f>.3){float d2=dot(v,v);E+=beamI(degrees(atan(dot(v,uL),f)),degrees(atan(dot(v,uU),f)))*max(dot(N,-v)*inversesqrt(d2),0.)/d2;}}r+=uT*uK*E*.0045;}
 if(uTailI>.001){vec3 v=uTailP-P;float d2=dot(v,v)+.12;r+=vec3(1.,.045,.02)*uTailI*max(dot(N,v)*inversesqrt(d2),0.)/d2;}return r;}
`;
window.VS_WORLD=`
attribute vec4 aPos;attribute vec4 aNrm;attribute vec2 aUv;attribute vec2 aLm;attribute vec4 aMat;attribute vec4 aTint;
uniform float uMir;uniform vec4 uChunk;uniform float uProbe;
varying vec3 vP;centroid varying vec3 vN;varying vec2 vUv;centroid varying vec2 vLm;centroid varying vec4 vVL;varying vec3 vT;flat out vec4 vM;varying float vZ;
void main(){vec3 p=aPos.xyz*uChunk.w+uChunk.xyz;vP=p;vN=aNrm.xyz;vUv=aUv*8.*floor(aNrm.w*127.+.5);vLm=aLm;vec2 w=floor(aLm*65535.+.5);vVL=vec4(mod(w.x,256.),floor(w.x/256.),mod(w.y,256.),floor(w.y/256.))/255.;
 vT=aTint.rgb*1.6;vM=floor(aMat*255.+.5);p.y*=uMir;vec4 v=viewMatrix*vec4(p,1.);vZ=-v.z;gl_Position=projectionMatrix*v;}`;
window.FS_WORLD=`
${'$'}{COMMON}${'$'}{BEAM}
uniform sampler2DArray tA;uniform sampler2DArray tB;uniform sampler2D lA;uniform sampler2D lD;uniform sampler2D lS;uniform sampler2D gA;uniform sampler2D gB;uniform sampler2D tRefl;uniform vec2 uRes;uniform vec4 uG;uniform float uTile[21];uniform float uProbe;uniform float uRW;
varying vec3 vP;centroid varying vec3 vN;varying vec2 vUv;centroid varying vec2 vLm;centroid varying vec4 vVL;varying vec3 vT;flat in vec4 vM;varying float vZ;
struct S{vec3 c;vec3 n;float r;float h;};
S rd(float l,vec2 u,vec2 dx,vec2 dy){S s;s.c=textureGrad(tA,vec3(u,l),dx,dy).rgb;vec4 b=textureGrad(tB,vec3(u,l),dx,dy);s.n=vec3(b.xy*2.-1.,0.);s.r=b.z;s.h=b.w;return s;}
S mx(S a,S b,float t){a.c=mix(a.c,b.c,t);a.n=mix(a.n,b.n,t);a.r=mix(a.r,b.r,t);a.h=mix(a.h,b.h,t);return a;}
S g2(float l,vec2 p,vec2 dx,vec2 dy,float k){float s=1./uTile[int(l)];S a=rd(l,p*s,dx*s,dy*s);if(uPass==0&&uQ>0&&k>.02){mat2 R=mat2(.8,.6,-.6,.8);float q=s*.73;S b=rd(l,R*p*q+vec2(.37,.61),R*dx*q,R*dy*q);b.n.xy=b.n.xy*R;a=mx(a,b,smoothstep(.0,1.,k+(b.h-a.h)*.5));}return a;}
void main(){
 int fl=int(vM.y);
#ifdef MIRROR_CLIP
 if(uPass==1&&vP.y<.03)discard;
#endif
 vec3 N=normalize(vN);if(!gl_FrontFacing==(uPass!=1)){
#if KIND==3
 N=N;
#endif
 }
 vec3 V=uCam-vP;float dist=length(V);V/=dist;vec2 dxu=dFdx(vUv),dyu=dFdy(vUv);
 // ---- baked light
 vec3 Ei,dl;float sv;
#if KIND==2
 if((fl&1)==0){Ei=decL(texture2D(lA,vLm).rgb);sv=smoothstep(.12,.88,texture2D(lS,vLm).r);dl=texture2D(lD,vLm).rgb*2.-1.;}
#else
 if((fl&1)==0){Ei=decL(texture2D(lA,vLm).rgb);sv=smoothstep(.12,.88,texture2D(lS,vLm).r);dl=texture2D(lD,vLm).rgb*2.-1.;}
#endif
 else{Ei=decL(vVL.rgb);sv=vVL.a;dl=normalize(N+vec3(0.,.25,0.))*.6;}
 vec3 n=N;S m;float metal=0.,wet=0.,pud=0.,al=1.;vec3 c;float ground=0.;
 vec4 nz=texture2D(tNoise,vP.xz*.011+vP.y*vec2(.013,.009));
#if KIND==0
 if((fl&2)!=0){ground=1.;
  vec2 p=vP.xz,dx=dFdx(p),dy=dFdy(p),gu=(p-uG.xy)/uG.z;vec3 g=vec3(.5,.3,1.);float pt=.5;if(gu.x>0.&&gu.y>0.&&gu.x<1.&&gu.y<1.){g=texture2D(gA,gu).rgb;pt=texture2D(gB,gu).r;}
  vec4 n2=texture2D(tNoise,p*.083),n3=texture2D(tNoise,p*.41);
  float lvl=(g.r-.5)*2.;float k=smoothstep(.3,.7,n2.r*.6+nz.g*.4);
  m=g2(0.,p,dx,dy,k);m.c*=mix(.80,1.12,nz.r);
  float dk=1.-smoothstep(.08,.40,pt);if(dk>.01){S b=g2(1.,p,dx,dy,0.);b.c*=.72;m=mx(m,b,dk*.92);}m.c*=1.+max(0.,pt-.62)*1.1;
  float cn=smoothstep(.35,.65,g.g+(n3.r-.5)*.35);
  if(cn>.01){S b=g2(2.,p,dx,dy,k);if(uPass==0){S b2=g2(3.,p.yx*1.13,dx.yx*1.13,dy.yx*1.13,0.);b=mx(b,b2,smoothstep(.42,.62,nz.b));}
   vec2 id=floor(p/5.);float hs=fract(sin(dot(id,vec2(41.3,17.7)))*4711.3);b.c*=mix(.74,1.16,hs)*mix(.82,1.1,n2.g);vec2 jd=abs(fract(p/5.)-.0);jd=min(jd,1.-jd)*5.;float w=max(fwidth(p.x)+fwidth(p.y),.008);float jj=(1.-smoothstep(.008,.02+w,min(jd.x,jd.y)))*min(1.,.03/w);b.c*=1.-.8*jj;b.h=mix(b.h,0.,jj);b.r=mix(b.r,.95,jj);m=mx(m,b,cn);}
  float md=smoothstep(.40,.60,g.b+(n3.g-.5)*.5+(.5-m.h)*.25);
  if(md>.01){S b=g2(5.,p,dx,dy,k);if(n2.b>.45){S b2=g2(4.,p,dx,dy,0.);b=mx(b,b2,smoothstep(.5,.62,n2.b)*.85);}b.c*=mix(.7,1.15,nz.r);m=mx(m,b,md);}
  // fine grit so the surface holds up right under the camera
  float gr=texture2D(tNoise,p*3.7).r;m.c*=mix(1.,.55+.9*gr,.75*exp(-dist*.07));
  float hh=(m.h-.45)*.34+(n3.b-.5)*.10;
  wet=smoothstep(-.62,-.05,lvl-hh*.4);pud=smoothstep(.0,.07,lvl-hh);
  n=normalize(vec3(m.n.y,.95,m.n.x));n=normalize(mix(n,vec3(0.,1.,0.),max(pud,smoothstep(4.,45.,dist)*.6)));
  float por=mix(.95,.65,cn);c=m.c*mix(1.,1.-.60*por,max(wet*.95,.30));c=mix(c,c*vec3(.50,.47,.42),pud);
  m.r=mix(mix(m.r*.95,m.r*.62+.10,wet),.015,pud);
 }else
#endif
 {
#if KIND==0
  m=rd(vM.x,vUv,dxu,dyu);
#elif KIND==1
  m=rd(vM.x,vUv,dxu,dyu);metal=m.h;m.h=.5;
#elif KIND==2||KIND==3
  vec4 d=textureGrad(tA,vec3(vUv,vM.x),dxu,dyu);m.c=d.rgb;m.r=.8;m.h=.5;m.n=vec3(0.);al=d.a;
#else
  m.c=vec3(1.);m.r=.08;m.h=.5;m.n=vec3(0.);
#endif
#if KIND<2
  { // tangent frame from derivatives
   vec3 q0=dFdx(vP),q1=dFdy(vP);vec3 T=normalize(q0*dyu.t-q1*dxu.t+1e-9),Bt=normalize(-q0*dyu.s+q1*dxu.s+1e-9);float sg=dxu.x*dyu.y-dyu.x*dxu.y;T*=sign(sg);Bt*=sign(sg);
   T=normalize(T-N*dot(N,T));Bt=normalize(Bt-N*dot(N,Bt));n=normalize(T*m.n.x+Bt*m.n.y+N*1.25);if(!(dot(n,N)>.05)||abs(sg)<1e-12)n=N;}
#endif
  c=m.c*vT;
#if KIND==0
  // no two metres of wall alike: large-scale staining, damp feet, rain-washed streaks
  vec4 w1=texture2D(tNoise,vec2(vP.x+vP.z,vP.y)*vec2(.045,.031)),w2=texture2D(tNoise,vec2(vP.x+vP.z,vP.y*.18)*.31);
  float st0=texture2D(tNoise,vec2(vP.x+vP.z,vP.y)*vec2(.21,.16)).b;c*=.80*mix(.50,1.18,w1.r*.6+st0*.4)*mix(vec3(1.),vec3(.74,.70,.60),smoothstep(.42,.72,w1.g));
  float ft=smoothstep(1.3,.0,vP.y+w1.b*1.1-.3)*step(abs(N.y),.5);float st=smoothstep(.46,.78,w2.r)*step(abs(N.y),.5);wet=max(ft,st*.7);c*=mix(vec3(1.),vec3(.46,.44,.40),wet*.9);m.r=mix(m.r,m.r*.62,wet);
  if(N.y>.5&&vP.y<8.){c*=.72;m.r*=.75;}
  if(vM.x==16.||vM.x==17.||vM.x==13.||vM.x==15.)metal=.25*(1.-m.r);
#endif
#if KIND==1
  c*=mix(.72,1.08,nz.r);m.r=clamp(m.r*.92,.34,1.);if(n.y>.4)m.r*=.7;c*=mix(.62,1.,smoothstep(.0,.35,vP.y+nz.g*.2));
#endif
 }
#if KIND==3
 {float a=al*(1.+min(.5,dist*.006));if(vM.z>.5)a*=mix(1.,.8,smoothstep(15.,60.,dist));float th=.42;if(vM.z<.5){float hn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));th=mix(.42,.12+.80*hn,smoothstep(8.,26.,dist)*(vM.x>30.5&&vM.x<34.5?1.:.6));}if(a<th)discard;c*=mix(.75,1.1,nz.r)*(vM.x>28.5&&vM.x<29.5?vec3(.62,.60,.62):vec3(1.));}
#endif
 float ndl=max(dot(n,uSun),0.),sh=1.,ao=1.;
 if(uPass==0||uPass==1){vec3 cp=(mCarInv*vec4(vP,1.)).xyz;if(abs(cp.x)<30.&&abs(cp.z)<30.&&vP.y<6.){vec4 q=mCarSh*vec4(vP+N*.012,1.);if(sv>.01)sh=shPcf(tCarSh,q.xyz*.5+.5,2.2,.0012);if(uPass==0)ao=carAO(vP);}}
#if KIND==3
 ndl=.55*(vM.z>.5?.8:1.);
#endif
 float dn=max(dot(dl,N),.12);Ei*=clamp(mix(1.,max(dot(dl,n),0.)/dn,.85),.25,2.2);
 float mao=mix(1.,smoothstep(-.15,.55,m.h),ground>.5?.35:.30);
 vec3 sun=uSunE*(ndl*sv*sh);vec3 E=Ei*ao*mao+sun+lamps(vP,n)*mix(1.,.3,ao<.5?1.:0.);
 float F0=.04;vec3 f0=mix(vec3(ground>.5&&pud>.5?.02:F0),c,metal);vec3 col=c*(1.-metal)*E/PI;
 // ---- specular
 float nv=max(dot(n,V),.03);float r=clamp(m.r,.02,1.);{vec3 q0=dFdx(n),q1=dFdy(n);r=sqrt(r*r+min((dot(q0,q0)+dot(q1,q1))*.6,.5)*(pud>.5?.0:1.));}vec2 eb=envB(r,nv);vec3 R=reflect(-V,n);
#if KIND==2
 if((fl&4)!=0){ // decals on the ground sit in the same water film
  vec2 gu=(vP.xz-uG.xy)/uG.z;float lv=(texture2D(gA,gu).r-.5)*2.;pud=smoothstep(-.02,.10,lv-(texture2D(tNoise,vP.xz*.41).b-.5)*.10);wet=smoothstep(-.6,0.,lv);ground=1.;col*=mix(.80,.52,wet);r=mix(mix(.8,.55,wet),.03,pud);eb=envB(r,nv);al*=1.-pud*.55;}
#endif
 vec3 sp;
 float el=lum(Ei)/PI;
 if(ground>.5&&uPass==0&&uRW>.5){
  vec2 uv=gl_FragCoord.xy/uRes;float lf=min(1.,6./dist);uv+=vec2(n.x*dot(vec3(1.),vec3(viewMatrix[0][0],0.,0.))+n.z*viewMatrix[2][0],-(abs(n.x)+abs(n.z))*.5)*mix(.10,.012,pud)*lf;
  float lod=pud>.9?0.:clamp(r*r*7.5+r*1.2+.0,0.,6.);vec3 rf=textureLod(tRefl,uv,lod).rgb;
  if(r>.12){rf=mix(rf,(rf+textureLod(tRefl,uv+vec2(0.,.03*r),lod).rgb+textureLod(tRefl,uv-vec2(0.,.03*r),lod).rgb+textureLod(tRefl,uv-vec2(0.,.07*r),lod+.5).rgb)*.25,.85);}
  sp=min(rf,vec3(40.))*mix(1.,ao,.5+.5*pud);
 }else{R.y=ground>.5?abs(R.y):R.y;vec3 e=envP(R,r,uProbe);float av=lum(envP(R,1.,uProbe));sp=e*mix(clamp(el/max(av,1e-3),0.,1.3),1.,ground*.6)*ao;}
 float gz=ground>.5?mix(mix(.20,.42,wet),1.,pud):.75; // rough stone shadows itself at grazing angles
 vec3 spc=sp*(f0*eb.x+eb.y*gz);
 spc+=uSunE*sv*sh*min(ggx(n,V,uSun,max(r,.05)),ground>.5?60.:3.)*(f0+(1.-f0)*pow(1.-max(dot(V,normalize(V+uSun)),0.),5.));
 if(ground<.5)spc*=smoothstep(.06,.35,lum(vT));
#if KIND==3
 spc=vec3(0.);
#endif
#if KIND==4
 {float f=.04+.96*pow(1.-abs(dot(n,V)),5.);vec3 e=envP(reflect(-V,n),.06,uProbe);float dirt=clamp(vM.z/255.+(nz.r-.5)*.5+.12,0.,1.);dirt*=dirt;col=vT*.30*E/PI;al=clamp(mix(.18,.93,dirt)+f,0.,1.);
  col=(col*mix(.18,.93,dirt)+e*f*1.5*mix(1.,.4,dirt)+uSunE*sv*(ggx(n,V,uSun,.12)*.05+dirt*.02*pow(max(dot(-V,uSun),0.),3.)))/max(al,.02);spc=vec3(0.);}
#endif
 col+=spc;
#if KIND==2
 al*=vM.z/255.;if(al<.004)discard;
#endif
 if(any(isnan(col))||any(isinf(col)))col=vec3(m.c*vT*Ei/PI*.8);if(any(isnan(col)))col=vec3(.01);
 float fo=1.-exp(-pow(dist*.00115,1.35));{vec2 a=abs(vP.xz-vec2(245.,290.))-vec2(59.,19.),b=abs(vP.xz-vec2(435.,90.))-vec2(11.,6.);if(vP.y<10.&&(max(a.x,a.y)<0.||max(b.x,b.y)<0.&&vP.y<5.))fo*=.10;}vec3 fc=uFog*(1.+1.5*pow(max(dot(-V,uSun),0.),5.));col=mix(col,fc,fo);
 col=min(col,vec3(300.));
#if KIND==2||KIND==4
 gl_FragColor=vec4(tmo(col),al);
#else
 gl_FragColor=vec4(tmo(col),1./max(vZ,.12));
#endif
}`;
window.FS_DEPTH=`precision highp sampler2DArray;uniform sampler2DArray tA;varying vec2 vUv;flat in vec4 vM;void main(){
#if KIND==3
 if(texture(tA,vec3(vUv,vM.x)).a<.45)discard;
#endif
 gl_FragColor=vec4(1.);}`;
window.VS_SKY=`varying vec3 vD;uniform float uMir;void main(){vD=position;vec4 p=viewMatrix*vec4(position.x,position.y*uMir,position.z,0.);gl_Position=projectionMatrix*vec4(p.xyz,1.);gl_Position.z=gl_Position.w*.999999;}`;
window.FS_SKY=`uniform sampler2D tSky;uniform vec3 uSun;uniform vec3 uSunE;uniform int uPass;uniform float uTM;varying vec3 vD;
vec3 sky(vec3 d){float el=degrees(asin(clamp(d.y,-1.,1.))),az=atan(d.x,d.z)/6.2831853;vec2 u=vec2(az,1.-(90.-el)/102.);vec2 a=u;vec2 dx=dFdx(u);if(abs(dx.x)>.5||abs(dFdy(u).x)>.5)a.x=fract(u.x+.5)-.5+.0;vec3 e=textureLod(tSky,vec2(fract(u.x),clamp(u.y,.002,.998)),0.).rgb;return .02*(exp2(12.*e)-1.);}
void main(){vec3 d=normalize(vD);vec3 c=sky(d);float s=max(dot(d,uSun),0.);c*=uPass==0?1.55:.85;if(uPass!=3)c+=uSunE*(smoothstep(.99992,.99997,s)*(uPass==0?120.:60.)+pow(s,900.)*.9+pow(s,120.)*.12);gl_FragColor=vec4(uTM>.5?c/(1.+max(c.r,max(c.g,c.b))*.25):c,.0005);}`;
window.VS_CAR=`
attribute vec4 aPos;attribute vec4 aNrm;attribute vec2 aUv;attribute vec2 aUv1;attribute float aAO;
uniform float uMir;uniform vec4 uPartC;uniform vec2 uUvS;
centroid varying vec3 vP;centroid varying vec3 vN;centroid varying vec3 vO;centroid varying vec3 vL;centroid varying vec2 vUv;centroid varying vec2 vUvE;centroid varying float vAO;varying float vZ;varying vec3 vNo;uniform mat4 mCarInv2;
void main(){vec3 o=aPos.xyz*uPartC.w+uPartC.xyz;vL=o;vNo=aNrm.xyz;vec4 w=modelMatrix*vec4(o,1.);vP=w.xyz;vO=(mCarInv2*w).xyz;vN=mat3(modelMatrix)*aNrm.xyz;vUv=aUv*uUvS.x;vUvE=aUv1*uUvS.y;vAO=aAO;w.y*=uMir;vec4 v=viewMatrix*w;vZ=-v.z;gl_Position=projectionMatrix*v;}`;
window.FS_CAR=`
${'$'}{COMMON}
uniform sampler2DArray tC;uniform sampler2DArray tN;uniform samplerCube tCube;uniform float uCube;uniform vec4 uSH[8];uniform vec4 uCol;uniform vec4 uPar;uniform ivec4 uTy;uniform float uProbe;uniform float uProbe2;uniform float uPB;uniform float uSpin;uniform vec3 uL3;uniform vec3 uL3n;uniform float uHead,uRun,uBrake;uniform float uRimR;uniform float uRough;
centroid varying vec3 vP;centroid varying vec3 vN;centroid varying vec3 vO;centroid varying vec3 vL;centroid varying vec2 vUv;centroid varying vec2 vUvE;centroid varying float vAO;varying float vZ;varying vec3 vNo;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 irr(vec3 n){float k=clamp(vO.z*.26+.45,0.,1.);vec3 a=mix(uSH[0].rgb,uSH[4].rgb,k),b=mix(uSH[1].rgb,uSH[5].rgb,k),c=mix(uSH[2].rgb,uSH[6].rgb,k),d=mix(uSH[3].rgb,uSH[7].rgb,k);return max(PI*(a+2.*(b*n.x+c*n.y+d*n.z)),a*.35);}
vec3 env(vec3 d,float r){vec3 e;if(uCube>.5){float l=r*r*4.+r*2.2;e=textureLod(tCube,d,l).rgb;}else e=mix(envP(d,r,uProbe),envP(d,r,uProbe2),uPB);
 // the car's own footprint: panels that look down at the ground close to the body see its shadow, not lit road
 if(d.y<-.02){vec3 od=mat3(mCarInv)*d;vec3 g=vO+od*(vO.y/max(-od.y,.03));vec2 q=abs(g.xz-vec2(0.,.27))-vec2(.82,1.85);float o=max(q.x,q.y);e*=mix(.10,1.,smoothstep(-.35,.55,o));}return e;}
void main(){
 int ty=uTy.x;vec3 N=normalize(vN);if(!gl_FrontFacing==(uPass!=1))N=-N;vec3 V=uCam-vP;float dist=length(V);V/=dist;
 vec3 c=uCol.rgb;float met=uPar.x,ro=uPar.y,sp=uPar.z,a=uCol.a;vec3 n=N;float coat=0.,cr=.05;vec3 cn=N;vec3 em=vec3(0.);float ao=vAO;
 vec2 dx=dFdx(vUv),dy=dFdy(vUv);
 if(uTy.y>=0){vec4 t=texture(tC,vec3(vUv,float(uTy.y)));c*=pow(t.rgb,vec3(2.2));if(ty==0)a*=t.a;}
 if(uTy.z>=0){vec3 t=texture(tN,vec3(vUv,float(uTy.z))).rgb*2.-1.;vec3 q0=dFdx(vP),q1=dFdy(vP);float sg=sign(dx.x*dy.y-dy.x*dx.y);vec3 T=normalize(q0*dy.t-q1*dx.t+1e-9)*sg,B=normalize(-q0*dy.s+q1*dx.s+1e-9)*sg;vec3 m=normalize(T*t.x+B*t.y+N*max(t.z,.3));if(dot(m,N)>.05&&abs(dx.x*dy.y-dy.x*dx.y)>1e-12)n=m;}
 float dirtN=n3(vO*vec3(9.,14.,9.))*.55+n3(vO*vec3(31.,47.,31.))*.45;
 float low=smoothstep(.58,.08,vO.y+(dirtN-.5)*.16);vec3 dust=vec3(.060,.052,.043);float dirt=0.;
 if(ty==1){ // body paint: deep red base with fine flake under clear lacquer
  c=vec3(.058,.0007,.0015);met=.0;ro=.46;sp=1.;coat=1.;cr=.035;
  float fw=length(fwidth(vO));float ff=clamp(1.-fw*1100.*.6,0.,1.);vec3 fl=vec3(h3(floor(vO*1100.)),h3(floor(vO*1100.)+7.),h3(floor(vO*1100.)+13.))-.5;n=normalize(N+fl*.26*ff);
  vec3 pe=vec3(n3(vO*260.),n3(vO*260.+31.),n3(vO*260.+67.))-.5+(vec3(n3(vO*90.),n3(vO*90.+31.),n3(vO*90.+67.))-.5)*1.4;cn=normalize(N+pe*.010*clamp(1.-fw*160.,0.,1.));
  float spr=n3(vO*vec3(60.,85.,60.))*.5+n3(vO*vec3(190.,190.,190.))*.5;dirt=low*(.10+.42*smoothstep(.35,.85,spr*.6+dirtN*.4))+.035*smoothstep(.5,.8,dirtN);
  // dried water spots, mostly on flat and lower panels
  vec3 cel=floor(vO*70.);vec3 ce=fract(vO*70.)-.5;float hs=h3(cel);float sd=length(ce+(vec3(h3(cel+3.),h3(cel+5.),h3(cel+9.))-.5)*.5);float spt=step(.80,hs)*(smoothstep(.34,.28,sd)-.65*smoothstep(.27,.18,sd))*(.30+.5*low);dirt=max(dirt,spt*.40);
 }else if(ty==2){ // wheel: one mesh split into tyre, rim and disc by radius and depth
  float rr=length(vL.yz),x=abs(vL.x),k=smoothstep(uRimR-.004,uRimR+.004,rr);float outx=vL.x*uL3.x;vec3 tx=c;float g=lum(tx);
  float ang=atan(vL.y,vL.z);
  if(k>.5){ // tyre: matte rubber, sidewall ribs and lettering relief, tread blocks
   float tread=smoothstep(.0,.012,rr-(uL3.y-.016));float ribs=.5+.5*sin(rr*1500.);float side=1.-tread;
   float blk=smoothstep(.45,.55,fract(ang*22.+floor(vL.x*24.)*.5))*.5+.5;float gro=smoothstep(.10,.16,abs(fract(vL.x*20.)-.5));
   float let=step(.5,fract(ang*3.))*step(.55,n3(vec3(ang*60.,rr*90.,3.)))*smoothstep(.258,.262,rr)*smoothstep(.286,.282,rr);
   c=mix(vec3(.011)*(1.+.22*ribs)+let*.010,vec3(.012)*mix(.25,1.,gro)*mix(.6,1.,mix(blk,.8,uSpin)),tread);c+=dust*.12*smoothstep(.35,.8,n3(vL*vec3(40.,24.,24.)))*(.4+tread);ro=mix(.72,.86,tread);met=0.;sp=.55;n=normalize(N+(vec3(0.,vL.y,vL.z)/rr)*(ribs-.5)*.10*side);coat=0.;
  }else{
   float disc=step(outx,.018)*step(.055,rr)*step(rr,.152);
   if(disc>.5){c=vec3(.36,.345,.33)*(.7+.3*sin(rr*2600.));met=.9;ro=.34;c=mix(c,vec3(.20,.10,.05),.28*n3(vL*30.));sp=1.;}
   else{float s=smoothstep(.10,.42,g);c=mix(vec3(.028),vec3(.30,.30,.305),s);met=mix(.35,.92,s);ro=mix(.6,.36,s)+.10*n3(vL*60.);sp=1.;vec3 br=vec3(.16,.11,.07);c=mix(c,br*.35,.42*smoothstep(.35,.85,n3(vL*22.))*(1.-.4*s));}
   ao*=mix(.55,1.,smoothstep(-.03,.07,outx));
   if(uSpin>.02){ // spokes smear into a translucent disc at speed
    float av=mix(.55,.35,smoothstep(.08,.2,rr));vec3 sm=mix(vec3(.05),vec3(.20,.198,.195),av);c=mix(c,sm,uSpin*.85);n=normalize(mix(n,normalize(vN*0.+(modelMatrixN(vec3(uL3.x,0.,0.)))),uSpin*.8));ro=mix(ro,.42,uSpin);}
  }
  ao*=mix(1.,.34,smoothstep(.30,.60,vO.y));dirt=.16*dirtN;
 }else if(ty==3){ // glass
  sp=1.;ro=.03;
 }else if(ty==4){ // exterior lamps (logic kept from the original file)
  vec3 tE=pow(texture(tC,vec3(vUvE,7.)).rgb,vec3(1.));float lt=dot(tE,vec3(.3,.59,.11)),lm=dot(c,vec3(.3,.59,.11));vec3 op=vO;op.z-=.292;
  if(op.z>1.&&abs(op.x)<.8){float lens=step(.55,vUvE.x)*step(.45,vUvE.y)*step(vUvE.y,.93);float drl=step(.80,vUvE.x)*step(vUvE.y,.22);em+=vec3(1.,.80,.50)*pow(lt,1.3)*30.*lens*uHead;em+=vec3(.90,.95,1.)*lt*24.*drl*uHead;}
  else if(op.z<-1.5&&abs(op.x)<.8){float ring=step(vUvE.x,.662)*step(vUvE.y,.662);float d=length(vUvE-vec2(.331));float outer=ring*step(.2,d),inner=ring*(1.-step(.2,d));vec3 red=vec3(tE.r,tE.g*.30,tE.b*.30);em+=red*(outer*(1.5*uRun+9.*uBrake)+inner*12.*uBrake);
   float plate=step(.665,vUvE.x)*step(vUvE.x,.81)*step(vUvE.y,.41)*step(op.z,-1.9);em+=vec3(.95,.97,1.)*lt*2.*plate*uRun;float hm=step(.82,op.y)*step(op.z,-1.8);em+=vec3(1.,.05,.03)*(.25+1.5*lm)*hm*(.3*uRun+10.*uBrake);}
  coat=.6;cr=.05;ro=.35;met=.2;
 }else if(ty==5){coat=.8;cr=.08;ro=.4;met=0.;sp=1.;dirt=low*.5;} // carbon, gloss black
 else if(ty==6){ro=max(ro,.45);met*=.2;ao*=.75;}                        // cabin and engine bay
 else if(ty==7){met=0.;ro=.92;c=vec3(.012);ao*=.6;}                    // arches and floor
 else {dirt=low*.5;met=min(met,.6);ro=max(ro,.28);if(uTy.y==13)c*=.42;}
 c=mix(c,dust,dirt);ro=mix(ro,.92,dirt*.9);coat*=1.-dirt*.9;met*=1.-dirt;
 // light: route probes for the sky and bounce, two shadow maps for the sun
 vec4 q=mWorldSh*vec4(vP+N*.03,1.);float s1=shPcf(tWorldSh,q.xyz*.5+.5,1.6,.002);q=mCarSh*vec4(vP+N*.010,1.);float s2=shPcf(tCarSh,q.xyz*.5+.5,1.4,.0016);float sv=s1*s2;
 {vec3 q0=dFdx(n),q1=dFdy(n);float k=min((dot(q0,q0)+dot(q1,q1))*.5,.3);ro=sqrt(ro*ro+k);q0=dFdx(cn);q1=dFdy(cn);cr=sqrt(cr*cr+min((dot(q0,q0)+dot(q1,q1))*.5,.12));}
 float sao=clamp(ao*1.25-.05,0.,1.);float dn=smoothstep(-.2,.6,n.y);float gnd=mix(mix(.35,1.,smoothstep(.0,.6,vO.y)),1.,dn);
 vec3 Ei=irr(n)*ao*gnd;vec3 S=uSunE*sv;float nl=max(dot(n,uSun),0.);
 vec3 f0=mix(vec3(.04*sp),c,met);float nv=max(dot(n,V),.03);vec2 eb=envB(ro,nv);
 {float q=dot(n,V);if(q<.12)n=normalize(n+V*(.12-q));q=dot(cn,V);if(q<.12)cn=normalize(cn+V*(.12-q));}
 vec3 col=c*(1.-met)*(Ei+S*nl)/PI;vec3 R=reflect(-V,n);
 vec3 fb=f0;if(ty==1)fb=mix(vec3(.150,.0026,.0044),vec3(.04),dirt);
 col+=env(R,ro)*(fb*eb.x+(ty==1?fb*eb.y:vec3(eb.y)))*sao+S*ggx(n,V,uSun,ro)*fb*(ty==1?.8:1.);
 if(coat>.01){float cv=max(dot(cn,V),.02);float F=(.04+.96*pow(1.-cv,5.))*coat;F=min(F,.62);vec3 e=env(reflect(-V,cn),cr);if(ty==1)e*=mix(vec3(.62,.40,.38),vec3(.80),smoothstep(.10,.5,F));col=col*(1.-F)+e*F*mix(sao,1.,.25)+S*ggx(cn,V,uSun,max(cr,.045))*(.04+.96*pow(1.-max(dot(V,normalize(V+uSun)),0.),5.))*coat;}
 col+=em;
 if(ty==3){float F=.04+.96*pow(1.-max(dot(n,V),0.),5.);vec3 e=env(reflect(-V,n),.02);vec3 tint=uCol.rgb;float ds=.05+.10*smoothstep(.45,.8,dirtN);col=e*F+S*ggx(n,V,uSun,.05)*.05+em+dust*ds*(Ei+S*max(nl,.15))/PI+tint*tint*Ei*.05;
  if(uTy.w==1){em=tint*(uBrake*1.2+uRun*.15);col+=em;}a=clamp(max(uCol.a,F)+ds*.6,0.,1.);col/=max(a,.05);col*=min(1.,1.);}
 if(any(isnan(col))||any(isinf(col)))col=c*irr(N)*ao/PI;if(any(isnan(col)))col=vec3(.004);col=min(col,vec3(300.));
 if(ty==0&&a<.35&&uTy.w==2)discard;
 gl_FragColor=vec4(tmo(col),(ty==3||uTy.w==2)?a:8.+1./max(vZ,.1));
}`.replace('modelMatrixN(vec3(uL3.x,0.,0.))','uL3n');
for(const k of ['FS_WORLD','FS_CAR'])window[k]=window[k].replace('${COMMON}',GL_COMMON).replace('${BEAM}',GL_BEAM);
