/* camera, passes, controls, loop */
const R={};let outW=0,outH=0,inW=0,inH=0,dyn=1;
const mat4=()=>new THREE.Matrix4(),v3=(x,y,z)=>new THREE.Vector3(x,y,z);
function alloc(){
 const dpr=Math.min(window.devicePixelRatio||1,2),cw=Math.max(2,$('view').clientWidth),ch=Math.max(2,$('view').clientHeight);
 let w=cw*dpr,h=ch*dpr;const k=Math.min(1,(Q.maxW*(QN==='low'?1.15:1.2))/w);outW=Math.round(w*k);outH=Math.round(h*k);
 renderer.setSize(outW,outH,false);inW=Math.min(Q.maxW,outW*Q.scale)*dyn|0;inH=inW*outH/outW|0;
 for(const n of ['main','lens','mot','refl'])if(R[n])R[n].dispose();if(R.bl)R.bl.forEach(t=>t.dispose());if(R.bu)R.bu.forEach(t=>t.dispose());
 const o={type:HF,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,stencilBuffer:false,depthBuffer:true};
 const sm=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES),ms=Math.min(Q.msaa,sm&&sm.length?sm[0]:0);
 if(ms>1){R.main=new THREE.WebGLMultisampleRenderTarget(inW,inH,o);R.main.samples=ms;}else R.main=new THREE.WebGLRenderTarget(inW,inH,o);
 R.lens=rt(outW,outH);R.mot=rt(outW,outH);
 if(Q.planar){R.refl=rt(inW*Q.planar,inH*Q.planar,{depthBuffer:true,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});GU.tRefl.value=R.refl.texture;}
 R.bl=[];R.bu=[];let bw=outW>>1,bh=outH>>1;for(let i=0;i<Q.bloom;i++){R.bl.push(rt(bw,bh));R.bu.push(rt(bw,bh));bw=Math.max(2,bw>>1);bh=Math.max(2,bh>>1);}
 const as=outW/outH,nm=Math.hypot(as,1);R.asp=new THREE.Vector2(as/nm,1/nm);const th=CFG.lens.fov*Math.PI/180;R.lensV=new THREE.Vector4(th,Math.tan(th),2/outW*R.asp.x,2/outH*R.asp.y);
 R.tan=new THREE.Vector2(R.asp.x*Math.tan(th),R.asp.y*Math.tan(th));cam.aspect=R.tan.x/R.tan.y;cam.fov=2*Math.atan(R.tan.y)*180/Math.PI;cam.updateProjectionMatrix();
 for(const k in P)if(P[k].uniforms.uAsp)P[k].uniforms.uAsp.value=R.asp;for(const k of ['lens','motion'])P[k].uniforms.uLens.value=R.lensV;P.motion.uniforms.uTan.value=R.tan;P.lens.uniforms.uTx.value.set(1.2/inW,1.2/inH);
 P.motion.uniforms.uPx.value=new THREE.Vector2(1/outW,1/outH);P.final.uniforms.uPx.value=P.motion.uniforms.uPx.value;P.final.uniforms.uOut.value=new THREE.Vector2(outW,outH);
}
const P={};
function initPost(){
 const L=CFG.lens,E=CFG.exposure,C=CFG.colour,Sn=CFG.sensor,dt={value:dirtTex()};R.dirt=dt;
 P.lens=PM(POST.lens,{tS:{value:null},uTx:{value:new THREE.Vector2()},uAsp:{value:null},uLens:{value:null},uEdge:{value:new THREE.Vector4(L.edgeStart,L.smear,L.fringe,0)},tDirt:dt,uDrops:{value:L.drops}},{TAPS:Q.lensTaps});
 P.motion=PM(POST.motion,{tS:{value:null},uAsp:{value:null},uLens:{value:null},mInv:{value:mat4()},mPrev:{value:mat4()},uTan:{value:null},uShut:{value:0},uRoll:{value:0},uPx:{value:null}},{TAPS:Q.taps});
 P.down=PM(POST.down,{tS:{value:null},uPx:{value:new THREE.Vector2()},uTh:{value:0}});P.up=PM(POST.up,{tS:{value:null},tB:{value:null},uPx:{value:new THREE.Vector2()},uW:{value:.6}});
 P.meter=PM(POST.meter,{tS:{value:null}});P.adapt=PM(POST.adapt,{tM:{value:null},tP:{value:null},uK:{value:new THREE.Vector4()}});
 P.final=PM(POST.final,{tS:{value:null},tB:{value:null},tH:{value:null},tE:{value:null},tDirt:dt,tNoise:GU.tNoise,uAsp:{value:null},uPx:{value:null},uOut:{value:null},uT:{value:0},
  uExp:{value:new THREE.Vector4(E.key,E.minEV,E.maxEV,E.white)},uTone:{value:new THREE.Vector4(C.glow,C.halation,C.crush,C.saturation)},uCol:{value:new THREE.Vector4(C.warmHighlights,C.coolShadows,C.autoWB,0)},
  uSens:{value:new THREE.Vector4(Sn.noise,Sn.darkNoise,Sn.sharpen,Sn.compression)},uVig:{value:new THREE.Vector4(L.vignette.start,L.vignette.strength,L.vignette.uneven,L.vignette.corner)},uDirt:{value:new THREE.Vector4(L.dust,L.dirtShade,0,0)}});
 R.met=rt(1,1,{type:THREE.FloatType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});if(!gl.getExtension('EXT_color_buffer_float'))R.met=rt(1,1);R.ad=[0,1].map(()=>rt(1,1,{type:R.met.texture.type,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}));
 const dep=(n)=>{const t=new THREE.WebGLRenderTarget(n,n,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,stencilBuffer:false});t.depthTexture=new THREE.DepthTexture(n,n,THREE.UnsignedIntType);return t;};
 R.shC=dep(Q.shadow);R.shW=dep(Q.shadow);GU.tCarSh.value=R.shC.depthTexture;GU.tWorldSh.value=R.shW.depthTexture;
 if(Q.cube){R.cube=new THREE.WebGLCubeRenderTarget(Q.cube,{type:HF,format:THREE.RGBAFormat,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});car.U.tCube.value=R.cube.texture;}
}
// ---------- visibility ----------
const fr=new THREE.Frustum(),fm=mat4(),sph=new THREE.Sphere();let pvsCell=-2,seen=null;
function pvs(x,z){const V=WD.H.vis,i=Math.floor((x-V[0])/V[2]),j=Math.floor((z-V[1])/V[2]),c=i<0||j<0||i>=V[3]||j>=V[4]?-1:WD.o.vmap[j*V[3]+i];if(c===pvsCell)return;pvsCell=c;if(c<0){seen=null;return;}
 // union with the neighbouring cells so nothing pops at a cell border
 seen=new Uint8Array(V[5]);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const q=(j+b)*V[3]+i+a,k=WD.o.vmap[q];if(k>=0)for(let m=0;m<V[5];m++)seen[m]|=WD.o.pvs[k*V[5]+m];}}
function cull(camera,mode,cx,cy,cz){ // mode 0 main, 1 mirrored, 2 cube
 fm.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);fr.setFromProjectionMatrix(fm);let n=0,t=0;const D=Q.detail;
 for(const c of chunks){let v=true;const s0=c.s;if(seen&&!(seen[c.cl>>3]>>(c.cl&7)&1))v=false;
  if(v){const d=Math.hypot(s0.center.x-cx,s0.center.z-cz)-s0.radius;if(c.k===1||c.k===2)v=d<D;else if(c.k===4)v=d<D*1.3;if(mode===1)v=v&&c.k!==2&&(c.k===0||c.k===3||d<D*.5);if(mode===2)v=v&&c.k!==2&&c.k!==4&&d<(c.k===0?160:28);}
  if(v){sph.center.copy(s0.center);if(mode===1)sph.center.y*=-1;sph.radius=s0.radius;v=fr.intersectsSphere(sph);}
  c.m.visible=v;if(v){n++;t+=c.m.geometry.index.count/3;}}
 return [n,t];}
let noCar=false;
function pass(target,camera,mode,face){
 GU.uPass.value=mode;GU.uMir.value=mode===1?-1:1;const w=target?target.width:outW,h=target?target.height:outH;GU.uRes.value.set(w,h);
 const cp=camera.position;GU.uCam.value.set(cp.x,mode===1?-cp.y:cp.y,cp.z);
 for(let k=0;k<5;k++)if(k!==3&&k!==4)mats[k].m.side=mode===1?THREE.BackSide:THREE.FrontSide;
 const st=cull(camera,mode,cp.x,cp.y,cp.z);
 renderer.setRenderTarget(target,face||0);renderer.clear(true,true,false);
 renderer.render(scene,camera);
 if(mode!==2&&!noCar){car.meshes.forEach(m=>m.visible=!m.userData.blend);renderer.render(carScene,camera);}
 renderer.render(skyScene,camera);
 return st;}
// the sky must fill only empty pixels: it is drawn last with depth test, except that blended layers already lie on top of it - so draw order is opaque, sky, blended
function passMain(target,camera,mode,face){
 const bl=[mats[2].m,mats[4].m];bl.forEach(m=>m.visible=false);const st=pass(target,camera,mode,face);bl.forEach(m=>m.visible=true);
 const o=[mats[0].m,mats[1].m,mats[3].m];o.forEach(m=>m.visible=false);if(mode!==2)renderer.render(scene,camera);o.forEach(m=>m.visible=true);
 if(mode!==2&&!noCar){car.meshes.forEach(m=>{m.visible=m.userData.blend;});renderer.render(carScene,camera);car.meshes.forEach(m=>m.visible=true);}
 return st;}
// ---------- shadows ----------
const shCam=[new THREE.OrthographicCamera(-3.1,3.1,3.1,-3.1,1,40),new THREE.OrthographicCamera(-4.4,4.4,4.4,-4.4,.5,90)];shCam.forEach(c=>c.matrixAutoUpdate=true);
let shTick=0;
function shadows(){
 const S=GU.uSun.value,T=v3(s.X,.5,s.Z);
 const setup=(c,d,half,N)=>{c.position.copy(T).addScaledVector(S,d);c.up.set(0,1,0);c.lookAt(T);c.updateMatrixWorld(true);const ts=2*half/N,p=v3(0,0,0).applyMatrix4(c.matrixWorldInverse);const r=v3(1,0,0).applyQuaternion(c.quaternion),u=v3(0,1,0).applyQuaternion(c.quaternion);c.position.addScaledVector(r,-((p.x%ts)+0)).addScaledVector(u,-(p.y%ts));c.updateMatrixWorld(true);};
 setup(shCam[0],20,3.1,Q.shadow);GU.mCarSh.value.multiplyMatrices(shCam[0].projectionMatrix,shCam[0].matrixWorldInverse);
 car.meshes.forEach(m=>{m.userData.m0=m.material;m.material=car.depth;m.visible=!m.userData.blend&&m.userData.ty!==6;});
 renderer.setRenderTarget(R.shC);renderer.clear(true,true,false);renderer.render(carScene,shCam[0]);car.meshes.forEach(m=>{m.material=m.userData.m0;m.visible=true;});
 if(QN!=='low'||shTick++%3===0){
  setup(shCam[1],60,4.4,Q.shadow);GU.mWorldSh.value.multiplyMatrices(shCam[1].projectionMatrix,shCam[1].matrixWorldInverse);
  fm.copy(GU.mWorldSh.value);fr.setFromProjectionMatrix(fm);
  for(const c of chunks){c.m.visible=c.k!==2&&c.k!==4&&fr.intersectsSphere(c.s)&&(c.k!==1||Math.hypot(c.s.center.x-s.X,c.s.center.z-s.Z)<45+c.s.radius);if(c.m.visible)c.m.material=mats[c.k].d;}
  renderer.setRenderTarget(R.shW);renderer.clear(true,true,false);renderer.render(scene,shCam[1]);for(const c of chunks)c.m.material=mats[c.k].m;}
}
// ---------- live reflections on the car (medium / high): one face of the cube per frame ----------
const cubeCams=[[1,0,0,0,-1,0],[-1,0,0,0,-1,0],[0,1,0,0,0,1],[0,-1,0,0,0,-1],[0,0,1,0,-1,0],[0,0,-1,0,-1,0]].map(a=>{const c=new THREE.PerspectiveCamera(90,1,.15,600);c.up.set(a[3],a[4],a[5]);c.userData.d=v3(a[0],a[1],a[2]);return c;});
let cubeN=0;
function cubeFace(i,x,y,z,T){const c=cubeCams[i];c.position.set(x,y,z);c.lookAt(c.position.clone().add(c.userData.d));c.updateMatrixWorld(true);passMain(T,c,2,i);}
function reflections(){if(!R.cube)return;GU.tRefl.value=GU.tNoise.value;const n=cubeN<6?6:1;for(let k=0;k<n;k++)cubeFace(cubeN++%6,s.X,.85,s.Z,R.cube);car.U.uCube.value=1;}
// ---------- light for the car from the probe grid ----------
const HF2F=(()=>{const f=new Float32Array(1),t=new Float32Array(65536);for(let h=0;h<65536;h++){const e=h>>10&31,m=h&1023,g=h&32768?-1:1;t[h]=e===0?g*m*2**-24:e===31?0:g*(1+m/1024)*2**(e-15);}return t;})();
function probeAt(x,z,o,k){const G=WD.H.probe,u=clamp((x-G[0])/G[2],0,G[3]-1.001),v=clamp((z-G[1])/G[2],0,G[4]-1.001),i=u|0,j=v|0,a=u-i,b=v-j,D=WD.o.probe;const w=[(1-a)*(1-b),a*(1-b),(1-a)*b,a*b],q=[(j*G[3]+i)*12,(j*G[3]+i+1)*12,((j+1)*G[3]+i)*12,((j+1)*G[3]+i+1)*12];let W0=0;for(let m=0;m<4;m++)if(HF2F[D[q[m]]]>0)W0+=w[m];
 for(let c=0;c<4;c++){const t=[0,0,0];for(let m=0;m<4;m++)for(let e=0;e<3;e++)t[e]+=w[m]*HF2F[D[q[m]+c*3+e]];const n=1/Math.max(W0,.05);o[k+c].set(t[0]*n,t[1]*n,t[2]*n,0);}}
function carLight(){const S=Math.sin(s.psi),C=Math.cos(s.psi);probeAt(s.X-S*1.3,s.Z-C*1.3,car.U.uSH.value,0);probeAt(s.X+S*1.9,s.Z+C*1.9,car.U.uSH.value,4);
 const E=WD.H.envs;if(E){let a=0,b=0,da=1e9,db=1e9;for(let i=0;i<E.length;i++){const d=Math.hypot(E[i][0]-s.X,E[i][1]-s.Z);if(d<da){db=da;b=a;da=d;a=i;}else if(d<db){db=d;b=i;}}car.U.uProbe.value=a;car.U.uProbe2.value=b;car.U.uPB.value=clamp(da/Math.max(da+db,.01),0,.5);}}
// ---------- camera: a 360 camera on an unseen, damped pole ----------
const KC=CFG.camera,HULL=[.96,.62,2.0],PIV=[0,.62,.27];
const hull=(x,y,z)=>Math.pow((Math.abs(x)/HULL[0])**4+(Math.abs(y)/HULL[1])**4+(Math.abs(z)/HULL[2])**4,-.25);
const D0=(()=>{const dz=-(1.72+KC.behindTail)-PIV[2],dy=KC.height-PIV[1],L=Math.hypot(dz,dy),el=Math.atan2(dy,-dz);return{yaw:0,el,L:L-hull(0,dy/L,dz/L)};})();
const CO={yaw:0,el:D0.el,L:D0.L,back:false,cut:9};
const PO={f:[0,0,0],v:[0,0,0],r:0,rv:0,p:0,pv:0,h:0,hv:0,yl:0};
function camReset(){CO.back=true;CO.yaw=Math.atan2(Math.sin(CO.yaw),Math.cos(CO.yaw));}
function blocked(x,y,z,m){for(const c of WD.near(x,z)){if(c.h!==undefined&&y>c.h+m)continue;const dx=x-c.x,dz=z-c.z;if(c.r!==undefined){if(Math.hypot(dx,dz)<c.r+m)return true;}else{const a=dx*c.c-dz*c.s,b=dx*c.s+dz*c.c;if(Math.abs(a)<c.hx+m&&Math.abs(b)<c.hz+m)return true;}}return Math.abs(x)>1499||Math.abs(z)>1499;}
function roofAt(x,z){if(x>423&&x<447&&z>83&&z<97)return 4.35;if(x>185.5&&x<304.5&&z>270.5&&z<309.5)return 6.3;return 99;}
function poleCam(fd,snap){
 if(CO.back){const k=1-Math.exp(-fd*6);CO.yaw+=(0-CO.yaw)*k;CO.el+=(D0.el-CO.el)*k;CO.L+=(D0.L-CO.L)*k;if(Math.abs(CO.yaw)+Math.abs(CO.el-D0.el)+Math.abs(CO.L-D0.L)<.002)CO.back=false;}
 const w=2*Math.PI*KC.poleHz,z=KC.poleDamping,n=Math.max(1,Math.ceil(fd/.004)),h=fd/n;
 const S=Math.sin(s.psi),C=Math.cos(s.psi);
 for(let i=0;i<n;i++){ // the pole bends against acceleration; body roll, pitch and heave arrive through it slightly late
  const hx=(s.hitX*C-s.hitZ*S)*s.hit*KC.impact*9,hz=(s.hitX*S+s.hitZ*C)*s.hit*KC.impact*9;
  const t=[-(s.ayf+hx)*KC.accelFlex/(w*w)*1.4,0,-(s.axf+hz)*KC.accelFlex/(w*w)*1.6];
  for(let k=0;k<3;k++){PO.v[k]+=(w*w*(t[k]-PO.f[k])-2*z*w*PO.v[k])*h;PO.f[k]+=PO.v[k]*h;}
  const w2=w*1.6,sp=(a,b,g)=>{PO[b]+=(w2*w2*(g-PO[a])-2*.5*w2*PO[b])*h;PO[a]+=PO[b]*h;};
  sp('r','rv',s.roll*KC.rollFollow+s.ayf*KC.cornerRoll);sp('p','pv',s.pitch*KC.pitchFollow-s.axf*.0028);sp('h','hv',s.heave);}
 if(snap){PO.f=[0,0,0];PO.v=[0,0,0];}
 const ce=Math.cos(CO.el),d=[Math.sin(CO.yaw)*ce,Math.sin(CO.el),-Math.cos(CO.yaw)*ce];let dist=hull(...d)+CO.L;
 const at=q=>{const lx=PIV[0]+d[0]*q+PO.f[0],ly=PIV[1]+d[1]*q+PO.h,lz=PIV[2]+d[2]*q+PO.f[2];return[s.X+lx*C+lz*S,ly,s.Z-lx*S+lz*C];};
 // never through scenery: shorten the pole until the camera is clear (min 0.35 m from the bodywork)
 const mn=hull(...d)+.35;let free=dist;for(let q=hull(...d)*.9;q<dist+.01;q+=.12){const p=at(q);if(blocked(p[0],p[1],p[2],.26)){free=Math.max(mn,q-.2);break;}}
 const cut=free-hull(...d);CO.cut=cut<CO.cut||snap?CO.cut+(cut-CO.cut)*(snap?1:1-Math.exp(-fd*22)):Math.min(cut,CO.cut+fd*2.2);dist=hull(...d)+Math.min(CO.L,CO.cut);
 const p=at(dist);p[1]=clamp(p[1],.24,roofAt(p[0],p[2]));
 cam.position.set(p[0],p[1],p[2]);cam.up.set(0,1,0);
 const ty=1.12-.35*clamp((CO.el-.35)/.9,0,1)-.30*clamp((.18-CO.el)/.3,0,1);cam.lookAt(s.X+PIV[2]*S,ty+PO.h,s.Z+PIV[2]*C);
 const f=Math.cos(CO.yaw),si=Math.sin(CO.yaw);cam.rotateZ((PO.r*f-PO.p*si)*1);cam.rotateX(-(PO.p*f+PO.r*si)*.8-PO.f[2]*.10*f);cam.rotateY(PO.f[0]*.08);
 cam.updateMatrixWorld(true);}
// ---------- lamps ----------
const A4L={head:0,run:0,brake:0,force:null};window.A4L=A4L;let lights=false;
function lamps(fd){const f=A4L.force,t=f||{head:lights?1:0,run:lights?1:0,brake:s.braking?1:0},a=(v,g,r)=>v+((g?1:0)-v)*(1-Math.exp(-fd*r));A4L.head=a(A4L.head,t.head,16);A4L.run=a(A4L.run,t.run,30);A4L.brake=a(A4L.brake,t.brake,70);
 car.U.uHead.value=A4L.head;car.U.uRun.value=A4L.run;car.U.uBrake.value=A4L.brake;const m=body.matrixWorld,z=1.5845+.292;
 GU.uLamp.value[0].set(.6475,.552,z).applyMatrix4(m);GU.uLamp.value[1].set(-.6475,.552,z).applyMatrix4(m);GU.uF.value.set(0,0,1).transformDirection(m);GU.uL.value.set(1,0,0).transformDirection(m);GU.uU.value.set(0,1,0).transformDirection(m);
 GU.uK.value=A4L.head;GU.uTailP.value.set(0,.5,-1.95).applyMatrix4(m);GU.uTailI.value=.10*A4L.run+.95*A4L.brake;} // brake glow on the road (this line was trapped in a comment before)
function placeCar(){car3.position.set(s.X,0,s.Z);car3.rotation.y=s.psi;body.position.y=s.heave;body.rotation.set(s.pitch,0,s.roll);
 W.forEach((w,i)=>{const h=car.hub[i];h.g.position.y=h.y+clamp(w.zu,-.05,.05)*.8;h.g.rotation.y=w.steer;h.sp.quaternion.setFromAxisAngle(h.axis,w.ang%(2*Math.PI));});
 let sp=0;for(const w of W)sp=Math.max(sp,Math.abs(w.w));car.U.uSpin.value=clamp((sp-9)/38,0,1);
 car3.updateMatrixWorld(true);GU.mCarInv.value.copy(car3.matrixWorld).invert();}
// ---------- one frame ----------
const prevVP=mat4();let adI=0,first=true,stat=[0,0],lastV=null;
function renderFrame(fd,o={}){
 placeCar();poleCam(fd,first||o.snap);lamps(fd);carLight();pvs(cam.position.x,cam.position.z);GU.uTime.value+=fd;
 shadows();if(!o.noCube)reflections();
 if(Q.planar){mats[2].m.visible=false;const q=GU.uRW.value;GU.uRW.value=0;GU.tRefl.value=GU.tNoise.value;passMain(R.refl,cam,1);GU.uRW.value=q;GU.tRefl.value=R.refl.texture;}
 GU.uTM.value=1;stat=passMain(R.main,cam,0);GU.uTM.value=0;
 const U=(p,k,v)=>{P[p].uniforms[k].value=v;};
 U('lens','tS',R.main.texture);fsq(P.lens,R.lens);
 const vp=mat4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);if(first||o.snap)prevVP.copy(vp);
 P.motion.uniforms.mInv.value.copy(cam.matrixWorld);P.motion.uniforms.mPrev.value.copy(prevVP);const dt=Math.max(fd,1/240);U('motion','uShut',CFG.motion.shutter/CFG.motion.refFps/dt);U('motion','uRoll',CFG.motion.rolling/60/dt);U('motion','tS',R.lens.texture);fsq(P.motion,R.mot);prevVP.copy(vp);
 // glow pyramid
 let src=R.mot;for(let i=0;i<Q.bloom;i++){U('down','tS',src.texture);P.down.uniforms.uPx.value.set(1/src.width,1/src.height);U('down','uTh',i?0:45);fsq(P.down,R.bl[i]);src=R.bl[i];}
 let up=R.bl[Q.bloom-1];for(let i=Q.bloom-2;i>=0;i--){U('up','tS',R.bl[i].texture);U('up','tB',up.texture);P.up.uniforms.uPx.value.set(1/up.width,1/up.height);U('up','uW',.62);fsq(P.up,R.bu[i]);up=R.bu[i];}
 // light meter
 U('meter','tS',R.bl[Math.min(3,Q.bloom-1)].texture);fsq(P.meter,R.met);const E=CFG.exposure;U('adapt','tM',R.met.texture);U('adapt','tP',R.ad[adI].texture);P.adapt.uniforms.uK.value.set(1-Math.exp(-fd/E.toBright*1.6),1-Math.exp(-fd/E.toDark*1.6),first||o.meter?1:0,1-Math.exp(-fd/2.2));adI^=1;fsq(P.adapt,R.ad[adI]);
 U('final','tS',R.mot.texture);U('final','tB',up.texture);U('final','tH',R.bl[0].texture);U('final','tE',R.ad[adI].texture);P.final.uniforms.uT.value=GU.uTime.value;fsq(P.final,null);first=false;
}
// ---------- controls ----------
const keys={},touchPed={g:0,b:0},tilt={on:false,v:0};
function readInput(){const T=document.body.classList.contains('touch'),ps=keys.ShiftLeft||keys.ShiftRight?1:.5,up=keys.KeyW||keys.ArrowUp,dn=keys.KeyS||keys.ArrowDown,I=SIM.input;I.up=!!up;I.dn=!!dn;I.thr=up?(touchPed.g||(T&&touchPed.used?0:ps)):0;I.brk=dn?(touchPed.b||(T&&touchPed.used?0:ps)):0;
 I.steer=tilt.on?tilt.v:((keys.KeyA||keys.ArrowLeft)?1:0)-((keys.KeyD||keys.ArrowRight)?1:0);I.hb=!!keys.Space;}
addEventListener('keydown',e=>{const k=e.code;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))e.preventDefault();if(e.repeat)return;keys[k]=true;
 if(k==='KeyM'){SIM.opt.auto=!SIM.opt.auto;showNote(SIM.opt.auto?'Automatic gearbox':'Manual gearbox: E up, Q down');}
 if(k==='KeyL'){lights=!lights;showNote('Lights '+(lights?'on':'off'));}if(k==='KeyT'){SIM.opt.tc=!SIM.opt.tc;showNote('Traction control '+(SIM.opt.tc?'on':'off'));}
 if(k==='Enter'){SIM.reset(0,0,0);first=true;}if(k==='KeyV')camReset();if(k==='KeyF')$('fps').classList.toggle('on');if(k==='KeyH')document.body.classList.toggle('nohelp');if(k==='KeyG')openSet();
 if(!SIM.opt.auto&&s.shiftT<=0){const d=k==='KeyE'?1:k==='KeyQ'?-1:0;if(d){const g=clamp(s.gear+d,-1,6);if(g===-1&&Math.abs(s.u)>2)return;if(g!==s.gear)SIM.setGear(g);}}});
addEventListener('keyup',e=>{keys[e.code]=false;});addEventListener('blur',()=>{for(const c in keys)keys[c]=false;});
function openSet(){$('set').classList.toggle('on');}
document.querySelectorAll('#set [data-q]').forEach(b=>{if(b.dataset.q===QN)b.classList.add('on');b.addEventListener('click',()=>{store.q=b.dataset.q;save();location.search='';location.reload();});});
$('gear').addEventListener('click',openSet);$('setx').addEventListener('click',openSet);
// drag = orbit, wheel / pinch = pole length 1-6 m, double click / tap or V = default. Only the picture listens, so buttons and pedals are never affected.
(function(){const el=renderer.domElement,Pt=new Map();let pd=0,tap=0,mv=0,mx=0;
 el.addEventListener('pointerdown',e=>{Pt.set(e.pointerId,{x:e.clientX,y:e.clientY});if(Pt.size===1){mv=0;mx=1;}mx=Math.max(mx,Pt.size);try{el.setPointerCapture(e.pointerId);}catch(_){}if(Pt.size===2){const a=[...Pt.values()];pd=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);}});
 el.addEventListener('pointermove',e=>{const p=Pt.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;mv+=Math.abs(dx)+Math.abs(dy);if(mv<4)return;CO.back=false;
  if(Pt.size===1){CO.yaw-=dx*.0062;CO.el=clamp(CO.el+dy*.0045,-.16,1.38);}else if(Pt.size===2){const a=[...Pt.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);if(pd>0&&d>0)CO.L=clamp(CO.L*pd/d,KC.minPole,KC.maxPole);pd=d;}});
 const up=e=>{if(!Pt.has(e.pointerId))return;Pt.delete(e.pointerId);pd=0;if(e.type==='pointerup'&&!Pt.size&&mv<8&&mx===1){const n=performance.now();if(n-tap<330){camReset();tap=0;}else tap=n;}};
 el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('wheel',e=>{e.preventDefault();CO.back=false;CO.L=clamp(CO.L*Math.exp(e.deltaY*.0011),KC.minPole,KC.maxPole);},{passive:false});})();
// touch buttons, pedals and tilt (same behaviour as before)
if(isTouch)(function(){document.body.classList.add('touch');touchPed.used=true;const fire=(t,c)=>window.dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true,cancelable:true}));
 document.querySelectorAll('#touch .b').forEach(b=>{if(b.hasAttribute('data-tilt')||b.hasAttribute('data-pedal'))return;const c=b.dataset.k,hold=b.hasAttribute('data-hold');let a=null;
  b.addEventListener('pointerdown',e=>{e.preventDefault();if(a!==null)return;a=e.pointerId;try{b.setPointerCapture(a);}catch(_){}b.classList.add('on');fire('keydown',c);if(!hold)setTimeout(()=>fire('keyup',c),60);});
  const rl=e=>{if(e.pointerId!==a)return;a=null;b.classList.remove('on');if(hold)fire('keyup',c);};for(const t of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(t,rl);b.addEventListener('contextmenu',e=>e.preventDefault());});
 {const btn=$('tTilt');let got=0,ls=false;const on=e=>{if(e.beta==null||e.gamma==null)return;got++;const r=Math.PI/180,b=e.beta*r,g=e.gamma*r,ux=-Math.cos(b)*Math.sin(g),uy=Math.sin(b),a=((screen.orientation&&screen.orientation.angle)!=null?screen.orientation.angle:(window.orientation||0)+360)%360,phi=a===90?Math.atan2(uy,ux):a===270?Math.atan2(-uy,-ux):a===180?Math.atan2(ux,-uy):Math.atan2(-ux,uy);let x=-phi/.6;const dz=.035;x=Math.abs(x)<dz?0:(x-Math.sign(x)*dz)/(1-dz);x=clamp(x,-1,1);tilt.v=Math.sign(x)*Math.pow(Math.abs(x),1.25);};
  const set=o=>{tilt.on=o;tilt.v=0;btn.classList.toggle('on',o);document.body.classList.toggle('tilt',o);showNote(o?'Tilt to steer ON - turn the phone like a wheel':'Tilt to steer off');};
  btn.addEventListener('click',async()=>{if(tilt.on){set(false);return;}let no=false;try{if(typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission==='function'){if(await DeviceOrientationEvent.requestPermission()!=='granted')no=true;}}catch(_){}if(no){showNote('Tilt permission denied - allow Motion & Orientation for this site');return;}if(!ls){addEventListener('deviceorientation',on);ls=true;}got=0;set(true);setTimeout(()=>{if(tilt.on&&!got){set(false);showNote('No tilt data - allow Motion & Orientation access and use https');}},1500);});}
 document.querySelectorAll('#touch .b[data-pedal]').forEach(el=>{const key=el.dataset.pedal,code=el.dataset.k,fill=el.querySelector('i');let pid=null;const set=y=>{const r=el.getBoundingClientRect(),v=clamp(1-(y-r.top)/r.height,0,1);touchPed[key]=v;fill.style.height=v*100+'%';};
  const end=e=>{if(e.pointerId!==pid)return;pid=null;touchPed[key]=0;fill.style.height='0';el.classList.remove('on');fire('keyup',code);};el.addEventListener('pointerdown',e=>{e.preventDefault();if(pid!==null)return;pid=e.pointerId;try{el.setPointerCapture(pid);}catch(_){}el.classList.add('on');set(e.clientY);fire('keydown',code);});el.addEventListener('pointermove',e=>{if(e.pointerId===pid)set(e.clientY);});['pointerup','pointercancel','lostpointercapture'].forEach(t=>el.addEventListener(t,end));el.addEventListener('contextmenu',e=>e.preventDefault());});
 document.addEventListener('touchmove',e=>{if(!e.target.closest('#set'))e.preventDefault();},{passive:false});['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault()));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)document.querySelectorAll('#touch .b[data-hold],#touch .b[data-pedal]').forEach(b=>fire('keyup',b.dataset.k));});})();
// ---------- HUD, loop ----------
function hud(){$('spd').textContent=Math.round(Math.abs(s.u)*3.6);$('mph').textContent=Math.round(Math.abs(s.u)*2.23694);$('g').textContent=(s.gear<0?'R':s.gear===0?'N':s.gear)+(SIM.opt.auto?' A':' M');$('rpm').style.width=clamp(s.rpm/SIM.CAR.RMAX,0,1)*100+'%';$('tcs').textContent=SIM.opt.tc?'':'TC OFF';}
let last=0,acc=0,fA=0,fN=0,slow=0,good=0;const DT=1/240;
function loop(t){requestAnimationFrame(loop);const rd=(t-last)/1000;const fd=Math.min(Math.max(rd,.001),.05);last=t;acc+=fd;readInput();while(acc>=DT){SIM.step(DT);acc-=DT;}renderFrame(fd);hud();
 fA+=rd;fN++;if(fN>=45){const f=fN/fA;$('fps').textContent=f.toFixed(0)+' fps  '+inW+'x'+inH+'  '+stat[0]+' draws '+(stat[1]/1000|0)+'k tris';fA=fN=0;
  // hold the frame rate by lowering the internal resolution in steps, and try to win it back later
  const goal=QN==='low'?31:54;if(document.hidden)return;if(f<goal){good=0;if(++slow>=2&&dyn>.56){dyn=Math.max(.55,dyn*.86);slow=0;alloc();}}else{slow=0;if(f>58&&dyn<1&&++good>14){dyn=Math.min(1,dyn/.86);good=0;alloc();}}}}
let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{alloc();first=true;},120);});
(async()=>{try{await loadWorld();initPost();alloc();SIM.reset(0,0,0);SIM.input.brk=0;prog(.96,'Warming up the camera');await new Promise(r=>setTimeout(r,30));
 if(!qs.has('shot')){renderFrame(1/60,{snap:true});$('load').classList.add('off');setTimeout(()=>{$('load').remove();},900);last=performance.now();requestAnimationFrame(loop);setTimeout(()=>document.body.classList.add('dimhelp'),14000);}else{$('load').remove();window.READY=true;}
}catch(e){console.error(e);$('loadtxt').textContent='Could not start: '+e.message;}})();
