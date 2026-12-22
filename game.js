/* ============================================================================================
   SIMFLATTC - Alfa Romeo 4C, one realistic camera.  Every image strength lives in this object.
   ============================================================================================ */
const CFG={
 lens:{ fov:57,            // degrees from the image centre to the corner (57 = about 98 deg wide on 16:9)
        edgeStart:.74,     // where the soft outer zone begins (0 centre .. 1 corner)
        smear:.058,        // how far the edge zone smears
        fringe:.060,       // orange / blue fringing, edge zone only
        vignette:{start:.50,strength:.90,uneven:.045,corner:.97},
        drops:.55, dust:.16, dirtShade:.16 },
 motion:{ shutter:.50,     // share of 1/60 s the shutter is open... x refShutter below
        refFps:42, rolling:.35, maxBlur:.2 },
 exposure:{ key:.165, minEV:-3.4, maxEV:4.4, white:1.0, toBright:.75, toDark:1.35 }, // adaptation times in s
 colour:{ glow:.085, halation:.012, crush:.62, saturation:.80, warmHighlights:.045, coolShadows:.075, autoWB:.28 },
 sensor:{ noise:.028, darkNoise:1.5, sharpen:.75, compression:.7 },
 camera:{ behindTail:1.3, height:1.60, minPole:1, maxPole:6, poleHz:1.9, poleDamping:.42, accelFlex:.55, rollFollow:.55, pitchFollow:.55, cornerRoll:.010, impact:.05 },
 quality:{
  low:   {scale:.70,maxW:960, msaa:2,tile:512, prop:256,dec:256,light:1024,ground:1024,planar:0,  cube:0,  shadow:512, taps:6, lensTaps:7, bloom:4,detail:70, uQ:0,aniso:2},
  medium:{scale:.92,maxW:1600,msaa:4,tile:1024,prop:512,dec:512,light:2048,ground:2048,planar:.5, cube:128,shadow:1024,taps:10,lensTaps:11,bloom:5,detail:130,uQ:1,aniso:4},
  high:  {scale:1.25,maxW:2560,msaa:4,tile:1024,prop:512,dec:512,light:2048,ground:2048,planar:.75,cube:256,shadow:2048,taps:16,lensTaps:15,bloom:6,detail:220,uQ:1,aniso:8}}
};
const $=id=>document.getElementById(id),clamp=SIM.clamp,s=SIM.s,W=SIM.W;
const qs=new URLSearchParams(location.search);
const isTouch=('ontouchstart' in window)||navigator.maxTouchPoints>0||(window.matchMedia&&matchMedia('(pointer:coarse)').matches);
let store={};try{store=JSON.parse(localStorage.getItem('simflattc')||'{}');}catch(e){}
const save=()=>{try{localStorage.setItem('simflattc',JSON.stringify(store));}catch(e){}};
const QN=qs.get('q')||store.q||(isTouch?'low':'medium'),Q=CFG.quality[QN]||CFG.quality.medium;
if(qs.has('scale'))Q.scale=+qs.get('scale');
let noteT=0;function showNote(t){const n=$('note');n.textContent=t;n.style.opacity=1;clearTimeout(noteT);noteT=setTimeout(()=>n.style.opacity=0,2600);}
const prog=(f,t)=>{$('loadbar').style.width=Math.round(f*100)+'%';if(t)$('loadtxt').textContent=t;};

// ---------- renderer ----------
const renderer=new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:qs.has('shot')});
renderer.autoClear=false;renderer.setPixelRatio(1);$('view').appendChild(renderer.domElement);
const gl=renderer.getContext();if(!renderer.capabilities.isWebGL2)throw new Error('This game needs WebGL 2');
gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float');gl.getExtension('OES_texture_float_linear');
const HF=THREE.HalfFloatType;
const rt=(w,h,o={})=>new THREE.WebGLRenderTarget(Math.max(1,w|0),Math.max(1,h|0),Object.assign({type:HF,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,stencilBuffer:false},o));

// ---------- files ----------
async function inflate(u){const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);const b=await r.arrayBuffer(),h=new Uint8Array(b,0,2);let a=b;if(h[0]===0x1f&&h[1]===0x8b)a=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const n=new Uint32Array(a,0,1)[0],H=JSON.parse(new TextDecoder().decode(new Uint8Array(a,4,n))),o={};
 const CT={int16:Int16Array,int8:Int8Array,uint8:Uint8Array,uint16:Uint16Array,uint32:Uint32Array,float16:Uint16Array};
 for(const k in H.arr){const [t,off,len,sh]=H.arr[k],it=CT[t].BYTES_PER_ELEMENT,m=len/it,src=new Uint8Array(a,4+n+off,len),d=new Uint8Array(len);if(it===1)d.set(src);else for(let j=0;j<it;j++){const b0=j*m;for(let i=0,p=j;i<m;i++,p+=it)d[p]=src[b0+i];}o[k]=new CT[t](d.buffer);o[k].shape=sh;}
 return {H,o};}
async function bmp(u){const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);const b=await r.blob();try{return await createImageBitmap(b,{premultiplyAlpha:'none',colorSpaceConversion:'none'});}catch(e){return await createImageBitmap(b);}}
const cvs=document.createElement('canvas'),ctx=cvs.getContext('2d',{willReadFrequently:true});
function px(im,sx,sy,sw,sh,w,h){cvs.width=w;cvs.height=h;ctx.imageSmoothingQuality='high';ctx.drawImage(im,sx,sy,sw,sh,0,0,w,h);return ctx.getImageData(0,0,w,h).data;}
function texArr(data,w,h,n,srgb,rep=true,an=Q.aniso){const t=new THREE.DataTexture2DArray(data,w,h,n);t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;if(srgb)t.internalFormat='SRGB8_ALPHA8';t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=rep?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;t.generateMipmaps=true;t.anisotropy=an;t.needsUpdate=true;return t;}
function img2D(im,o={}){const t=new THREE.Texture(im);Object.assign(t,{flipY:false,generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,needsUpdate:true},o);return t;}
async function shrink(im,m){const k=Math.max(im.width,im.height)/m;if(k<=1)return im;cvs.width=im.width/k|0;cvs.height=im.height/k|0;ctx.imageSmoothingQuality='high';ctx.drawImage(im,0,0,cvs.width,cvs.height);return createImageBitmap(cvs);}

// ---------- globals ----------
const GU={},scene=new THREE.Scene(),carScene=new THREE.Scene(),skyScene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(60,1.6,.08,1400);
scene.autoUpdate=carScene.autoUpdate=skyScene.autoUpdate=false;
let WD=null,chunks=[],mats=[],car=null,ENVN=1;
const car3=new THREE.Group(),body=new THREE.Group();car3.add(body);carScene.add(car3);
const fsq=(()=>{const c=new THREE.OrthographicCamera(-1,1,1,-1,0,1),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));const m=new THREE.Mesh(g),sc=new THREE.Scene();m.frustumCulled=false;sc.add(m);return(mat,t)=>{m.material=mat;renderer.setRenderTarget(t||null);renderer.render(sc,c);};})();
const PM=(fs,u,def)=>new THREE.ShaderMaterial({vertexShader:POST.vs,fragmentShader:fs,uniforms:u,defines:def||{},depthTest:false,depthWrite:false});

function noiseTex(){ // four independent tiling value-noise fields
 const n=256,d=new Uint8Array(n*n*4);let sd=7;const R=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;};
 for(let c=0;c<4;c++){const f=new Float32Array(n*n);let a=1,t=0;for(let o=0;o<6;o++){const m=4<<o,g=new Float32Array(m*m).map(R);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/n*m,v=y/n*m,i=u|0,j=v|0;let p=u-i,q=v-j;p=p*p*(3-2*p);q=q*q*(3-2*q);const i1=(i+1)%m,j1=(j+1)%m;f[y*n+x]+=a*((g[j*m+i]*(1-p)+g[j*m+i1]*p)*(1-q)+(g[j1*m+i]*(1-p)+g[j1*m+i1]*p)*q);}t+=a;a*=.55;}
  let lo=9,hi=-9;for(const v of f){lo=Math.min(lo,v);hi=Math.max(hi,v);}for(let i=0;i<n*n;i++)d[i*4+c]=(f[i]-lo)/(hi-lo)*255;}
 const t=new THREE.DataTexture(d,n,n,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;}
function dirtTex(){ // lens water beads (xy = refraction, z = blur/shade) and dust (a); kept out of the middle of the frame
 const w=512,h=288,d=new Uint8Array(w*h*4);for(let i=0;i<w*h;i++){d[i*4]=d[i*4+1]=128;}let sd=91;const R=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;};
 const drop=(cx,cy,r,k)=>{for(let y=Math.max(0,cy-r|0);y<Math.min(h,cy+r+1);y++)for(let x=Math.max(0,cx-r|0);x<Math.min(w,cx+r+1);x++){const u=(x-cx)/r,v=(y-cy)/r*(1+.12*Math.sin(cx)),q=Math.hypot(u,v);if(q<1){const e=Math.min(1,(1-q)*3),i=(y*w+x)*4;d[i]=128+u*q*110*k*e;d[i+1]=128+v*q*110*k*e;d[i+2]=Math.max(d[i+2],255*k*e*(.35+.65*q*q));}}};
 for(let i=0;i<34;i++){let x=R(),y=R();const e=Math.max(Math.abs(x-.5)*2,Math.abs(y-.5)*2);if(e<.52)continue;drop(x*w,y*h,2+R()*R()*13,.35+.65*R());}
 for(let i=0;i<260;i++){const x=R()*w,y=R()*h,r=.6+R()*R()*5,a=30+R()*90;for(let v=-r|0;v<=r;v++)for(let u=-r|0;u<=r;u++){const X=x+u|0,Y=y+v|0;if(X<0||Y<0||X>=w||Y>=h)continue;const q=Math.hypot(u,v)/r;if(q<1)d[(Y*w+X)*4+3]=Math.max(d[(Y*w+X)*4+3],a*(1-q*q));}}
 const t=new THREE.DataTexture(d,w,h,THREE.RGBAFormat);t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;}

// ---------- world ----------
async function loadWorld(){
 prog(.02,'Loading the estate');
 const T=[];const get=(k,u)=>T.push(bmp(u).then(b=>{I[k]=b;done++;prog(.05+.6*done/T.length);}));const I={};let done=0;
 for(let i=0;i<21;i++){const n=String(i).padStart(2,'0');get('a'+i,'t'+n+'a.webp');get('b'+i,'t'+n+'b.webp');}
 for(const k of ['pa','pb','pm','da','db','ga','gb','la','ld','ls','sky','ca','cb','cm'])get(k,k+'.webp');
 if(!qs.has('noenv'))T.push(bmp('env.webp').then(b=>{I.env=b;done++;}).catch(()=>{}));
 const wp=inflate('world.dat'),cp=inflate('car.dat');await Promise.all(T);WD=await wp;const CD=await cp;prog(.7,'Preparing materials');await 0;
 const H=WD.H,n=Q.tile,A=new Uint8Array(n*n*4*21),B=new Uint8Array(n*n*4*21);
 for(let i=0;i<21;i++){A.set(px(I['a'+i],0,0,1024,1024,n,n),i*n*n*4);const q=[0,1,2,3].map(k=>new Uint8Array(px(I['b'+i],(k&1)*1024,(k>>1)*1024,1024,1024,n,n).filter((_,j)=>(j&3)===0)));const o=i*n*n*4;for(let j=0;j<n*n;j++){B[o+j*4]=q[0][j];B[o+j*4+1]=q[1][j];B[o+j*4+2]=q[2][j];B[o+j*4+3]=q[3][j];}I['a'+i].close();I['b'+i].close();if(i%4===0){prog(.7+i*.006);await new Promise(r=>setTimeout(r));}}
 const sheet=(c,a,num,sz)=>{const D=new Uint8Array(sz*sz*4*num);for(let i=0;i<num;i++){const x=i%(c.width/512)*512,y=Math.floor(i/(c.width/512))*512,p=px(c,x,y,512,512,sz,sz);D.set(p,i*sz*sz*4);if(a){const q=px(a,x,y,512,512,sz,sz);for(let j=0;j<sz*sz;j++)D[i*sz*sz*4+j*4+3]=q[j*4];}}return D;};
 const tA=texArr(A,n,n,21,true),tB=texArr(B,n,n,21,false),pA=texArr(sheet(I.pa,null,32,Q.prop),Q.prop,Q.prop,32,true),pB=texArr(sheet(I.pb,I.pm,32,Q.prop),Q.prop,Q.prop,32,false),dA=texArr(sheet(I.da,I.db,36,Q.dec),Q.dec,Q.dec,36,true);
 // surface map for the tyres
 {const g=px(I.ga,0,0,I.ga.width,I.ga.height,1024,1024),g2=px(I.gb,0,0,I.gb.width,I.gb.height,1024,1024),[x0,z0,gs]=H.g,out={mu:.8,water:0,rough:.3};
  const at=(x,z)=>{const u=(x-x0)/gs*1024-.5,v=(z-z0)/gs*1024-.5,i=Math.floor(u),j=Math.floor(v);if(i<0||j<0||i>1022||j>1022)return null;const f=u-i,h=v-j,o=[0,0,0];for(let c=0;c<3;c++){const p=(j*1024+i)*4+c;o[c]=((g[p]*(1-f)+g[p+4]*f)*(1-h)+(g[p+4096]*(1-f)+g[p+4100]*f)*h)/255;}return o;};
  SIM.setSurface((x,z)=>{const o=at(x,z);if(!o){out.mu=.45;out.water=.2;out.rough=1;return out;}const lv=(o[0]-.5)*2,cn=clamp((o[1]-.35)/.3,0,1),md=clamp((o[2]-.4)/.2,0,1);
   const damp=clamp((lv+.62)/.57,0,1);let mu=(.90-.09*damp)*(1-cn)+(.89-.12*damp)*cn;mu=mu*(1-md)+.50*md;out.mu=mu;out.water=.08+damp*.12+clamp(lv/.18,0,1)*4.5;out.rough=.25+.2*cn+.55*md;return out;});}
 const mts=renderer.capabilities.maxTextureSize,lm=await shrink(I.la,Math.min(mts,4096)),ld=await shrink(I.ld,Q.light===2048?2048:1024),ls=await shrink(I.ls,Math.min(mts,Q.light===2048?8192:2496));
 const gA=img2D(await shrink(I.ga,Q.ground)),gB=img2D(await shrink(I.gb,Q.ground));
 // colliders in a grid
 {const cell=16,G=new Map();for(const c of H.col){if(c.a!==undefined){c.c=Math.cos(c.a);c.s=Math.sin(c.a);}const R=c.r!==undefined?c.r:Math.hypot(c.hx,c.hz);const ex=c.r!==undefined?c.r:Math.abs(c.c)*c.hx+Math.abs(c.s)*c.hz,ez=c.r!==undefined?c.r:Math.abs(c.s)*c.hx+Math.abs(c.c)*c.hz;
   for(let i=Math.floor((c.x-ex-4)/cell);i<=Math.floor((c.x+ex+4)/cell);i++)for(let j=Math.floor((c.z-ez-4)/cell);j<=Math.floor((c.z+ez+4)/cell);j++){const k=i*4096+j;(G.get(k)||G.set(k,[]).get(k)).push(c);}}
  const none=[];const near=(x,z)=>G.get(Math.floor(x/cell)*4096+Math.floor(z/cell))||none;WD.near=near;SIM.setColliders({near});}
 // environment probes (octahedral, HDR)
 {let N=1,D;const E=128;if(I.env){N=(H.envs||[]).length||Math.round(I.env.width/E*I.env.height/E);const cols=I.env.width/E;D=new Uint16Array(E*E*4*N);for(let i=0;i<N;i++){const p=px(I.env,i%cols*E,Math.floor(i/cols)*E,E,E,E,E);for(let j=0;j<E*E;j++){for(let c=0;c<3;c++)D[(i*E*E+j)*4+c]=THREE.DataUtils.toHalfFloat(.004*(Math.pow(2,p[j*4+c]/255*14)-1));D[(i*E*E+j)*4+3]=15360;}}}
  else{D=new Uint16Array(E*E*4);const sp=px(I.sky,0,0,I.sky.width,I.sky.height,512,145);for(let y=0;y<E;y++)for(let x=0;x<E;x++){let u=(x+.5)/E*2-1,v=(y+.5)/E*2-1,h=1-Math.abs(u)-Math.abs(v);if(h<0){const a=(1-Math.abs(v))*(u>=0?1:-1),b=(1-Math.abs(u))*(v>=0?1:-1);u=a;v=b;}const l=Math.hypot(u,h,v),el=Math.asin(h/l)*57.3,az=(Math.atan2(u,v)/6.2832+1)%1,q=(Math.min(144,Math.max(0,(90-el)/102*145|0))*512+(az*512|0))*4;for(let c=0;c<3;c++)D[(y*E+x)*4+c]=THREE.DataUtils.toHalfFloat(.02*(Math.pow(2,12*sp[q+c]/255)-1)*(el<0?.3:1));D[(y*E+x)*4+3]=15360;}}
  const t=new THREE.DataTexture2DArray(D,E,E,N);t.format=THREE.RGBAFormat;t.type=HF;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;GU.tEnv={value:t};ENVN=N;}
 const V3=(a)=>new THREE.Vector3(...a);
 Object.assign(GU,{uCam:{value:new THREE.Vector3()},uSun:{value:V3(H.sun)},uSunE:{value:V3(H.sunE)},uPass:{value:0},uQ:{value:Q.uQ},uTime:{value:0},tNoise:{value:noiseTex()},tCarSh:{value:null},mCarSh:{value:new THREE.Matrix4()},tWorldSh:{value:null},mWorldSh:{value:new THREE.Matrix4()},mCarInv:{value:new THREE.Matrix4()},mCarInv2:{value:null},uFog:{value:new THREE.Vector3(.95,.97,1.0)},
  uLamp:{value:[new THREE.Vector3(),new THREE.Vector3()]},uF:{value:new THREE.Vector3()},uL:{value:new THREE.Vector3()},uU:{value:new THREE.Vector3()},uK:{value:0},uT:{value:new THREE.Vector3(1,.89,.70)},uTailP:{value:new THREE.Vector3()},uTailI:{value:0},
  lA:{value:img2D(lm,{minFilter:THREE.LinearFilter})},lD:{value:img2D(ld)},lS:{value:img2D(ls,{format:THREE.RedFormat})},gA:{value:gA},gB:{value:gB},tRefl:{value:null},uRes:{value:new THREE.Vector2()},uG:{value:new THREE.Vector4(...H.g,0)},uTile:{value:H.tile},uMir:{value:1},uRW:{value:Q.planar>0?1:0},uTM:{value:0},tSky:{value:img2D(I.sky,{wrapS:THREE.RepeatWrapping})}});
 GU.mCarInv2=GU.mCarInv;
 const defs=[{tA,tB},{tA:pA,tB:pB},{tA:dA,tB:dA},{tA:dA,tB:dA},{tA:dA,tB:dA}],keys=['uCam','uSun','uSunE','uPass','uQ','uTime','tEnv','tNoise','tCarSh','mCarSh','tWorldSh','mWorldSh','mCarInv','uFog','uLamp','uF','uL','uU','uK','uT','uTailP','uTailI','lA','lD','lS','gA','gB','tRefl','uRes','uG','uTile','uMir','uRW','uTM'];
 for(let k=0;k<5;k++){const u={uChunk:{value:new THREE.Vector4()},uProbe:{value:0},tA:{value:defs[k].tA},tB:{value:defs[k].tB}};for(const q of keys)u[q]=GU[q];
  const m=new THREE.ShaderMaterial({vertexShader:VS_WORLD,fragmentShader:FS_WORLD,uniforms:u,defines:{KIND:k,MIRROR_CLIP:1},side:k===3?THREE.DoubleSide:THREE.FrontSide,transparent:k===2||k===4,depthWrite:k!==2&&k!==4,extensions:{derivatives:true}});
  if(m.transparent)Object.assign(m,{blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,polygonOffset:k===2,polygonOffsetFactor:-1.5,polygonOffsetUnits:-2});
  if(k===4)m.side=THREE.DoubleSide;
  const d=new THREE.ShaderMaterial({vertexShader:VS_WORLD,fragmentShader:FS_DEPTH,uniforms:{uChunk:u.uChunk,uProbe:u.uProbe,uMir:{value:1},tA:u.tA},defines:{KIND:k},side:THREE.DoubleSide});mats.push({m,d});}
 // geometry
 const o=WD.o,mk=(a,n,nz)=>new THREE.InterleavedBufferAttribute?new THREE.BufferAttribute(a,n,nz):null;
 H.chunks.forEach((c,i)=>{const [k,cl,vb,vn,ib,ic,x,y,z,sc,hs]=c,g=new THREE.BufferGeometry(),sub=(a,n)=>a.subarray(vb*n,(vb+vn)*n);
  g.setAttribute('aPos',mk(sub(o.pos,4),4,true));g.setAttribute('aNrm',mk(sub(o.nrm,4),4,true));g.setAttribute('aUv',mk(sub(o.uv,2),2,true));g.setAttribute('aLm',mk(sub(o.lm,2),2,true));g.setAttribute('aMat',mk(sub(o.mat,4),4,true));g.setAttribute('aTint',mk(sub(o.tint,4),4,true));
  let ix=o.idx.subarray(ib,ib+ic);if(vn<65536)ix=Uint16Array.from(ix);g.setIndex(new THREE.BufferAttribute(ix,1));g.boundingSphere=new THREE.Sphere(new THREE.Vector3(x,y,z),Math.hypot(...hs)+.2);
  const m=new THREE.Mesh(g,mats[k].m);m.frustumCulled=false;m.matrixAutoUpdate=false;m.renderOrder=[0,1,3,2,4][k];const u4=new THREE.Vector4(x,y,z,sc);
  let pi=0;if(H.envs){let b=1e9;H.envs.forEach((e,j)=>{const d=Math.hypot(e[0]-x,e[1]-z);if(d<b){b=d;pi=j;}});}
  m.onBeforeRender=(r,sn,cm,gg,mt)=>{mt.uniforms.uChunk.value=u4;mt.uniforms.uProbe.value=pi;mt.uniformsNeedUpdate=true;};
  scene.add(m);chunks.push({m,k,cl,s:g.boundingSphere,far:Math.max(...hs)});});
 // sky
 {const m=new THREE.Mesh(new THREE.SphereGeometry(1,48,24),new THREE.ShaderMaterial({vertexShader:VS_SKY,fragmentShader:FS_SKY,uniforms:{tSky:GU.tSky,uSun:GU.uSun,uSunE:GU.uSunE,uPass:GU.uPass,uMir:GU.uMir,uTM:GU.uTM},side:THREE.DoubleSide,depthWrite:false,depthFunc:THREE.LessEqualDepth}));m.frustumCulled=false;m.matrixAutoUpdate=false;skyScene.add(m);}
 prog(.88,'Building the car');buildCar(CD,I);
}

// ---------- the Alfa Romeo 4C ----------
function buildCar(CD,I){
 const H=CD.H,o=CD.o,CC=[0,6,8,11,12,20,21,22,16,14,3,2,18,23],CNR=[1,7,10,13,4,17,15,19],sz=QN==='low'?256:512;
 const arr=(c,a,n)=>{const D=new Uint8Array(sz*sz*4*n);for(let i=0;i<n;i++){const p=px(c,i%4*512,(i>>2)*512,512,512,sz,sz);D.set(p,i*sz*sz*4);if(a){const q=px(a,i%4*512,(i>>2)*512,512,512,sz,sz);for(let j=0;j<sz*sz;j++)D[i*sz*sz*4+j*4+3]=q[j*4];}}return texArr(D,sz,sz,n,false);};
 const tC=arr(I.ca,I.cm,CC.length),tN=arr(I.cb,null,CNR.length);
 car={meshes:[],mats:[],hub:[],depth:null};
 const sh=[];for(let i=0;i<8;i++)sh.push(new THREE.Vector4());
 car.U={tCube:{value:null},uCube:{value:0},uSH:{value:sh},uProbe:{value:0},uProbe2:{value:0},uPB:{value:0},uSpin:{value:0},uHead:{value:0},uRun:{value:0},uBrake:{value:0},uRough:{value:0}};
 const keys=['uCam','uSun','uSunE','uPass','uQ','uTime','tEnv','tNoise','tCarSh','mCarSh','tWorldSh','mWorldSh','mCarInv','mCarInv2','uFog','uMir','uTM'];
 for(let i=0;i<4;i++){const h=H.hubs[i],g=new THREE.Group(),sp=new THREE.Group();g.position.set(h[0],h[1],h[2]);g.add(sp);car3.add(g);car.hub.push({g,sp,axis:new THREE.Vector3(h[3],h[4],h[5]),y:h[1],side:h[0]>0?1:-1});}
 car.depth=new THREE.ShaderMaterial({vertexShader:VS_CAR,fragmentShader:'void main(){gl_FragColor=vec4(1.);}',uniforms:{uMir:{value:1},uPartC:{value:new THREE.Vector4()},uUvS:{value:new THREE.Vector2()},mCarInv2:GU.mCarInv},side:THREE.DoubleSide});
 for(const p of H.parts){const g=new THREE.BufferGeometry(),sub=(a,n)=>a.subarray(p.vb*n,(p.vb+p.vn)*n),at=(k,a,n)=>g.setAttribute(k,new THREE.BufferAttribute(sub(a,n),n,true));
  {const s3=sub(o.pos,3),q=new Int16Array(p.vn*4);for(let i=0;i<p.vn;i++){q[i*4]=s3[i*3];q[i*4+1]=s3[i*3+1];q[i*4+2]=s3[i*3+2];}g.setAttribute('aPos',new THREE.BufferAttribute(q,4,true));}
  at('aNrm',o.nrm,4);at('aUv',o.uv,2);at('aUv1',o.uv1,2);{const a=sub(o.ao,1),q=new Uint8Array(p.vn*4);for(let i=0;i<p.vn;i++)q[i*4]=a[i];const b=new THREE.BufferAttribute(q,4,true);g.setAttribute('aAO',b);}
  g.setIndex(new THREE.BufferAttribute(o.idx.slice(p.ib,p.ib+p.in),1));g.boundingSphere=new THREE.Sphere(new THREE.Vector3(...p.ctr),p.sc*1.8);
  let ty=0,w=0,blend=false;const n=p.m,col=p.col.slice();
  if(/Paint_Material/.test(n))ty=1;else if(p.w>=0)ty=2;else if(/Window_Material1|glass$/.test(n)){ty=3;blend=true;if(/red/.test(n))w=1;if(/Window_/.test(n)){col[0]=.03;col[1]=.035;col[2]=.035;col[3]=.52;}else if(/orange/.test(n)){col[0]=.25;col[1]=.08;col[2]=.0;col[3]=.55;}else if(/red/.test(n)){col[0]=.22;col[1]=.004;col[2]=.004;col[3]=.42;}else{col[3]=.12;}}
  else if(/LightA/.test(n))ty=4;else if(/Carbon|^color_2/.test(n))ty=5;else if(/Interior|Int_Color|EngineA/.test(n))ty=6;else if(/Base_Material/.test(n))ty=7;
  if(/Badge|Grille/.test(n)&&p.blend)w=2;if(n==='phong7'){col[0]=.045;col[1]=.045;col[2]=.05;}
  const hb=p.w>=0?p.w:p.c,H4=hb>=0?car.hub[hb]:null,u={tC:{value:tC},tN:{value:tN},uPartC:{value:new THREE.Vector4(...p.ctr,p.sc)},uUvS:{value:new THREE.Vector2(p.us,p.u1s)},uCol:{value:new THREE.Vector4(...col)},uPar:{value:new THREE.Vector4(p.met,p.rgh,p.spec===undefined?1:Math.max(.25,p.spec),0)},uTy:{value:[ty,p.map>=0?CC.indexOf(p.map):-1,p.nm>=0&&ty!==2?CNR.indexOf(p.nm):-1,w]},uL3:{value:new THREE.Vector3(H4?H4.side:1,hb<2?.308:.323,0)},uL3n:{value:new THREE.Vector3(1,0,0)},uRimR:{value:hb<2?.2315:.2445}};
  Object.assign(u,car.U);for(const k of keys)u[k]=GU[k];
  const m=new THREE.ShaderMaterial({vertexShader:VS_CAR,fragmentShader:FS_CAR,uniforms:u,side:THREE.DoubleSide,transparent:blend||w===2,depthWrite:!blend,extensions:{derivatives:true}});
  if(m.transparent)Object.assign(m,{blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
  const me=new THREE.Mesh(g,m);me.frustumCulled=false;me.renderOrder=blend?(/Window_/.test(n)?6:5):w===2?4:0;me.userData={ty,w,part:u.uPartC.value,hub:H4,blend};
  me.onBeforeRender=(r,a,b,c,mt)=>{if(mt===car.depth){mt.uniforms.uPartC.value=me.userData.part;mt.uniformsNeedUpdate=true;}};
  if(p.w>=0)car.hub[p.w].sp.add(me);else if(p.c>=0)car.hub[p.c].g.add(me);else body.add(me);car.meshes.push(me);}
}
