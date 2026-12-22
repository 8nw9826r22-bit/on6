/* The simulated camera: lens -> motion -> exposure -> colour -> sensor. Every strength comes from CFG in game.js. */
window.POST={
vs:`varying vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
// 1. LENS: rectilinear HDR render -> curved wide-angle image, soft smeared edge zone, orange/blue fringing there only
lens:`uniform sampler2D tS;uniform vec2 uTx;uniform vec2 uAsp;uniform vec4 uLens;uniform vec4 uEdge;uniform sampler2D tDirt;uniform float uDrops;varying vec2 vU;
// uLens: theta max, tan(theta max), size of one output pixel   uEdge: zone start, smear, fringe, taps
vec2 src(vec2 p){float r=length(p);float t=tan(r*uLens.x)/uLens.y;return p*(r>1e-4?t/r:uLens.x/uLens.y);}
vec4 S(vec2 p){vec2 q=src(p)/uAsp;vec4 c=texture2D(tS,clamp(q*.5+.5,vec2(.001),vec2(.999)));float m=max(c.r,max(c.g,c.b));c.rgb/=max(1.-m*.25,.004);return c;}
vec3 I(vec2 u){vec3 c=texture2D(tS,u).rgb;float m=max(c.r,max(c.g,c.b));return c/max(1.-m*.25,.004);}
void main(){vec2 p=(vU*2.-1.)*uAsp;
 vec4 dr=texture2D(tDirt,vU);vec2 off=(dr.xy-.5)*uDrops;p+=off*.16; // water beads bend the picture
 float r=length(p);float e=smoothstep(uEdge.x,1.02,r);vec2 d=p/max(r,1e-4),tn=vec2(-d.y,d.x);
 vec4 c0=S(p);vec2 o=uLens.zw;vec3 c=(S(p+o*vec2(.42,.18)).rgb+S(p+o*vec2(-.18,.42)).rgb+S(p+o*vec2(-.42,-.18)).rgb+S(p+o*vec2(.18,-.42)).rgb)*.25; // the optics soften the finest pixel, the sensor then over-sharpens it
 {vec2 k=uTx;vec2 q=src(p)/uAsp*.5+.5;vec3 a=I(q+vec2(k.x,0.)),b=I(q-vec2(k.x,0.)),d1=I(q+vec2(0.,k.y)),e1=I(q-vec2(0.,k.y));c=clamp(c,min(min(a,b),min(d1,e1)),max(max(a,b),max(d1,e1)));} // hot-pixel correction

 if(e>.002||dr.z>.02){vec3 s=vec3(0.),w=vec3(0.);const int N=TAPS;float sm=e*uEdge.y,fr=e*uEdge.z;float bl=dr.z*uDrops*.02;
  for(int i=0;i<N;i++){float f=(float(i)+.5)/float(N);float a=f*2.-1.;float tw=(float(i&1)*2.-1.)*sm*.42*(1.-abs(a)*.4);
   vec3 k=vec3(1.-smoothstep(.45,1.,f)*1.0,1.-abs(a)*.8,smoothstep(.0,.55,f));k=max(k,0.);
   vec3 q=min(S(p+d*(a*(sm+fr))+tn*(tw+a*bl)).rgb,vec3(60.));s+=q*k;w+=k;}
  c=mix(c,s/w,max(smoothstep(0.,.12,e),smoothstep(.02,.3,dr.z*uDrops)));}
 gl_FragColor=vec4(c,c0.a);}`,
// 2. MOTION: blur along the true per-pixel path of the camera during the shutter time, with row-by-row readout
motion:`uniform sampler2D tS;uniform vec2 uAsp;uniform vec4 uLens;uniform mat4 mInv;uniform mat4 mPrev;uniform vec2 uTan;uniform float uShut;uniform float uRoll;uniform vec2 uPx;varying vec2 vU;
vec2 fwd(vec2 q){float t=length(q);return q*(t>1e-5?atan(t*uLens.y)/uLens.x/t:uLens.y/uLens.x);}
vec2 src(vec2 p){float r=length(p);return p*(r>1e-4?tan(r*uLens.x)/uLens.y/r:uLens.x/uLens.y);}
void main(){vec4 c=texture2D(tS,vU);vec2 p=(vU*2.-1.)*uAsp;vec2 vel=vec2(0.);
 float iz=c.a;if(iz<4.){float z=1./max(iz,.0005);vec2 n=src(p)/uAsp;vec4 v=vec4(n*uTan*z,-z,1.);vec4 w=mPrev*(mInv*v);if(w.w>.05){vec2 q=w.xy/w.w;vec2 o=fwd(q*uAsp)/uAsp;vel=(vU-(o*.5+.5));}}
 vel=clamp(vel,vec2(-.2),vec2(.2));
 float row=(vU.y-.5)*uRoll;vec2 b=vel*uShut;float L=length(b/uPx);
 vec2 sh=vel*row;if(iz>=4.)sh=vec2(0.);
 float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec3 s=vec3(0.);float W=0.;const int N=TAPS;
 if(L<.6){s=texture2D(tS,vU+sh).rgb;W=1.;}
 else for(int i=0;i<N;i++){float f=(float(i)+n)/float(N)-.5;vec4 t=texture2D(tS,vU+sh+b*f);float w=(iz<4.&&t.a>=4.)?.0:1.;if(iz>=4.)w=t.a>=4.?1.:0.;s+=min(t.rgb,vec3(80.))*w;W+=w;}
 gl_FragColor=vec4(W>0.?s/W:c.rgb,c.a);}`,
down:`uniform sampler2D tS;uniform vec2 uPx;uniform float uTh;varying vec2 vU;void main(){vec3 s=vec3(0.);
 vec3 a=texture2D(tS,vU+uPx*vec2(-1.,-1.)).rgb,b=texture2D(tS,vU+uPx*vec2(1.,-1.)).rgb,c=texture2D(tS,vU+uPx*vec2(-1.,1.)).rgb,d=texture2D(tS,vU+uPx*vec2(1.,1.)).rgb,e=texture2D(tS,vU).rgb;
 if(uTh>0.){a=min(a,vec3(uTh));b=min(b,vec3(uTh));c=min(c,vec3(uTh));d=min(d,vec3(uTh));e=min(e,vec3(uTh));}
 s=(a+b+c+d)*.19+e*.24;gl_FragColor=vec4(s,1.);}`,
up:`uniform sampler2D tS;uniform sampler2D tB;uniform vec2 uPx;uniform float uW;varying vec2 vU;void main(){vec3 s=vec3(0.);
 s+=texture2D(tB,vU+uPx*vec2(-1.,0.)).rgb*2.+texture2D(tB,vU+uPx*vec2(1.,0.)).rgb*2.+texture2D(tB,vU+uPx*vec2(0.,1.)).rgb*2.+texture2D(tB,vU+uPx*vec2(0.,-1.)).rgb*2.;
 s+=texture2D(tB,vU+uPx).rgb+texture2D(tB,vU-uPx).rgb+texture2D(tB,vU+uPx*vec2(1.,-1.)).rgb+texture2D(tB,vU+uPx*vec2(-1.,1.)).rgb+texture2D(tB,vU).rgb*4.;
 gl_FragColor=vec4(mix(texture2D(tS,vU).rgb,s/16.,uW),1.);}`,
// 3. EXPOSURE: centre-weighted meter, adapts over 1-2 s
meter:`uniform sampler2D tS;varying vec2 vU;void main(){float s=0.,w=0.;vec3 col=vec3(0.);for(int y=0;y<12;y++)for(int x=0;x<16;x++){vec2 u=(vec2(float(x),float(y))+.5)/vec2(16.,12.);vec3 c=texture2D(tS,u).rgb;float l=dot(c,vec3(.2126,.7152,.0722));vec2 d=(u-vec2(.5,.46))*vec2(1.5,1.9);float k=exp(-dot(d,d)*1.6)+.12;s+=log2(max(l,1e-4))*k;col+=c/(l+.02)*k;w+=k;}
 gl_FragColor=vec4(s/w,col/w);}`,
adapt:`uniform sampler2D tM;uniform sampler2D tP;uniform vec4 uK;varying vec2 vU;void main(){vec4 m=texture2D(tM,vec2(.5)),p=texture2D(tP,vec2(.5));float k=m.x>p.x?uK.x:uK.y;if(uK.z>.5)gl_FragColor=m;else gl_FragColor=vec4(mix(p.x,m.x,k),mix(p.yzw,m.yzw,uK.w));}`,
// 4 + 5. COLOUR and SENSOR
final:`uniform sampler2D tS;uniform sampler2D tB;uniform sampler2D tH;uniform sampler2D tE;uniform sampler2D tDirt;uniform sampler2D tNoise;uniform vec2 uAsp,uPx,uOut;uniform float uT;
uniform vec4 uExp;   // key, min EV, max EV, white point
uniform vec4 uTone;  // glow, halation, crush, saturation
uniform vec4 uCol;   // warm highlights, cool shadows, white-balance correction, tint
uniform vec4 uSens;  // noise, dark-noise growth, sharpen, compression
uniform vec4 uVig;   // start, strength, unevenness, corner floor
uniform vec4 uDirt;varying vec2 vU;
vec3 lin(vec2 u){return texture2D(tS,u).rgb;}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 curve(vec3 x){x=max(x*uExp.w-uTone.z*.010,0.);vec3 y=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);vec3 g=pow(y,vec3(1./2.2));vec3 s=g*g*(3.-2.*g);return mix(g,s,uTone.z*.55);}
vec3 grade(vec3 c,vec2 u,vec3 ex,vec3 wb){vec3 b=texture2D(tB,u).rgb;c=mix(c,b,uTone.x);c+=b*vec3(1.,.42,.22)*uTone.y;c*=ex*wb;
 vec4 dr=texture2D(tDirt,u);c+=b*ex*wb*dr.a*uDirt.x;c*=1.-dr.z*uDirt.y;
 float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uTone.w);c*=mix(vec3(1.),mix(vec3(1.-uCol.y*.55,1.-uCol.y*.12,1.+uCol.y),vec3(1.+uCol.x*.9,1.+uCol.x*.2,1.-uCol.x),smoothstep(.02,.55,l)),1.);return curve(c);}
void main(){vec2 p=(vU*2.-1.)*uAsp;float r=length(p*vec2(1.,1.04)+vec2(.012,-.018));float an=atan(p.y,p.x);
 vec4 m=texture2D(tE,vec2(.5));float ev=clamp(log2(uExp.x)-m.x,uExp.y,uExp.z);vec3 ex=vec3(exp2(ev));vec3 wb=mix(vec3(1.),1./max(m.yzw,vec3(.2)),uCol.z);wb/=dot(wb,vec3(.2126,.7152,.0722));
 // sensor block grid for the compression step
 vec2 px=uPx;vec3 c=lin(vU);
 vec3 o=grade(c,vU,ex,wb);
 vec3 nb=(grade(lin(vU+vec2(px.x*1.4,0.)),vU,ex,wb)+grade(lin(vU-vec2(px.x*1.4,0.)),vU,ex,wb)+grade(lin(vU+vec2(0.,px.y*1.4)),vU,ex,wb)+grade(lin(vU-vec2(0.,px.y*1.4)),vU,ex,wb))*.25;
 float lo=dot(o,vec3(.299,.587,.114)),ln=dot(nb,vec3(.299,.587,.114));
 float ed=1.-smoothstep(.70,.95,r);o+=clamp((lo-ln)*uSens.z,-.16,.16)*ed;
 // chroma is stored at a quarter of the resolution, like 4:2:0 video
 vec3 cc=grade(texture2D(tH,vU).rgb,vU,ex,wb);float l1=dot(o,vec3(.299,.587,.114)),l2=dot(cc,vec3(.299,.587,.114));o=mix(o,cc+(l1-l2),.55*uSens.w);
 // compression: flat 8 px blocks lose their finest shades, mostly in the shadows
 vec2 bk=floor(vU*uOut/8.);float act=abs(lo-ln);float q=mix(1./60.,1./255.,smoothstep(.0,.02,act));float bm=dot(grade(texture2D(tH,(bk+.5)*8./uOut).rgb,vU,ex,wb),vec3(.299,.587,.114));float lq=floor(bm/q+.5)*q;o+=clamp(lq-bm,-.02,.02)*uSens.w*(1.-smoothstep(.25,.7,l1))+(clamp(bm-l1,-.012,.012))*uSens.w*.5*(1.-smoothstep(.0,.03,act));
 // vignette: rounded, uneven, corners almost black
 float un=1.+uVig.z*(.55*sin(an*2.+.7)+.35*sin(an*3.-1.1)+.25*sin(an+2.));float vr=r*un;float v=1.-uVig.y*smoothstep(uVig.x,1.0,vr);v*=1.-smoothstep(.84,1.05,vr)*uVig.w;v=max(v,0.);o*=pow(v,.75);
 // noise: photon noise plus read noise, coarser and stronger in the dark
 vec2 np=vU*uOut;float t=floor(uT*30.);vec3 n1=vec3(h2(np+t*17.3),h2(np+t*31.7+9.),h2(np+t*11.1+77.))-.5;vec2 np2=floor(np/2.);vec3 n2=vec3(h2(np2+t*5.3),h2(np2+t*3.7+5.),h2(np2+t*9.1+3.))-.5;float dk=1.-smoothstep(0.,.55,dot(o,vec3(.33)));
 float g=uSens.x*(1.+uSens.y*dk)*(1.+clamp(ev-1.,0.,3.)*.35);o+=(mix(vec3(n1.x),n1,.45)*.62+mix(vec3(n2.x),n2,.6)*.5)*g*mix(.35,1.,smoothstep(0.,.05,v));
 gl_FragColor=vec4(clamp(o,0.,1.),1.);}`
};
