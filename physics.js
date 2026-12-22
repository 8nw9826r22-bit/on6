/* SIMFLATTC vehicle physics - Alfa Romeo 4C on a damp, worn industrial estate.
   Runs in the browser and in Node (tests). No rendering code in here.
   Axes: x' = car left, z' = car forward; psi = heading (0 = +z). Units: SI.
   Values marked (est) are engineering estimates, not published Alfa data. */
(function(root){
'use strict';
const G=9.81,RHO=1.25;
const CAR={
 // published: kerb 1118 kg, 41/59, wheelbase 2.380, track 1.639/1.604, Cd 0.335, ratios, 350 Nm, 177 kW, 6500 rpm cut-off
 M:1193,A:1.404,B:0.976,TF:1.639,TR:1.604,            // kerb mass + 75 kg driver
 H:0.43,IZ:1420,IX:330,IY:1250,                        // CG height, yaw / roll / pitch inertia (est)
 R:[0.315,0.323],IW:[0.85,1.05],MU_:[33,38],            // rolling radius, wheel inertia, unsprung mass per corner (est)
 KS:[25500,45000],CB:[1500,2500],CR:[2900,4700],        // wheel rates, bump / rebound damping (est, ~1.75 / 1.9 Hz)
 ARB:[15500,0],                                        // front anti-roll bar only: the standard 4C has none at the rear
 KT:[215000,235000],CT:350,RC:[0.045,0.085],            // tyre vertical stiffness, roll-centre heights (est)
 AD:0.18,AS:0.22,TRAVEL:0.075,KSTOP:260000,             // anti-dive, anti-squat, bump stop
 CDA:0.67,CLF:0.02,CLR:0.05,                            // drag area; tiny downforce areas (est)
 // tyres (Pirelli P Zero 205/40 R18, 235/35 R19): peak grip on dry warm road, cornering / slip stiffness per N of load, load sensitivity
 MUF:1.16,MUR:1.20,CAF:19,CAR:25,CKF:24,CKR:26,LSENS:0.115,FZ0:[2400,3450],
 SHY:1.33,SHX:1.42,RLY:[0.42,0.46],RLX:[0.13,0.15],TRAIL:0.032,
 STEER_MAX:0.56,ACK:0.6,RSTEER:0.035,                   // road-wheel lock (12.1 m turning circle), Ackermann share, rear roll-steer
 GEARS:[0,4.154,2.269,1.435,0.978,0.755,0.622],FD:4.118,REV:3.6,ETA:0.93,IE:0.135,
 TC:[[800,90],[1000,135],[1250,200],[1500,275],[1750,335],[2000,358],[2200,366],[4250,366],[5000,331],[5500,309],[6000,284],[6500,256],[6600,0]],
 RL:6480,RMAX:6620,IDLE:850,SHIFT:0.10,
 BRKF:2750,BRKR:1450,HBT:1500,                          // full-pedal disc torque per wheel, handbrake torque
 DIFF_C:14,DIFF_P:22,Q2MAX:520,                         // open differential (friction only) + Electronic Q2: brakes the spinning rear wheel
 CF:2.27,CB_:1.72,CW:0.93                               // body outline used for contact
};
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
const lut=(t,x)=>{if(x<=t[0][0])return t[0][1];for(let i=1;i<t.length;i++)if(x<t[i][0]){const a=t[i-1],b=t[i];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);}return 0;};

// ---------- surface: replaced by the world map in the game ----------
// returns grip factor (1 = dry clean road), standing water depth in mm, extra roughness 0..1
const DAMP={mu:0.80,water:0.1,rough:0.3};
let surface=()=>DAMP;
let colliders=null;                                    // set by the world: {near(x,z)->array of boxes / posts}
let airT=7;                                            // winter afternoon, deg C
// road profile (m): slab joints and long waves, deterministic so it is the same every lap (this is what the suspension and camera feel)
function road(x,z,rough){
 const a=0.0016*Math.sin(x*2.1+z*1.3)+0.0014*Math.sin(z*3.7-x*2.9)+0.0009*Math.sin(x*7.3+z*6.1);
 const b=0.005*Math.sin(x*0.31+1.7*Math.sin(z*0.043))+0.006*Math.sin(z*0.37+1.3*Math.sin(x*0.051))+0.003*Math.sin((x+z)*0.83);
 const j=t=>{const f=t/5-Math.floor(t/5);return f<0.02?-0.004*Math.sin(f/0.02*Math.PI):0;};
 return (a*(0.5+1.6*rough)+b*0.8)+(j(x)+j(z))*(0.4+rough);
}

// ---------- state ----------
const W=[[CAR.A,CAR.TF/2,1],[CAR.A,-CAR.TF/2,1],[-CAR.B,CAR.TR/2,0],[-CAR.B,-CAR.TR/2,0]].map(([x,y,f])=>({x,y,f,i:f?0:1,w:0,ang:0,steer:0,Fz:0,k:0,sa:0,kx:0,ky:0,zu:0,vzu:0,T:14,mu:1,water:0,fx:0,fy:0,comp:0,slide:0,tq:0,abs:1}));
const s={};
const opt={tc:true,auto:true};
const input={thr:0,brk:0,steer:0,hb:0,up:false,dn:false};  // steer +1 = left
function reset(x,z,psi){
 Object.assign(s,{X:x||0,Z:z||0,psi:psi||0,u:0,v:0,r:0,ax:0,ay:0,axf:0,ayf:0,gear:1,shiftT:0,hold:0,rpm:850,boost:0,thr:0,ped:0,hb:0,steerIn:0,delta:0,cl:0,
  roll:0,rollV:0,pitch:0,pitchV:0,heave:0,heaveV:0,braking:false,tm:0,hit:0,hitX:0,hitZ:0,tcF:1,ice:0});
 W.forEach(w=>{Object.assign(w,{w:0,steer:0,kx:0,ky:0,zu:0,vzu:0,T:14,abs:1,sa:0,k:0});});
 for(const w of W){w.Fz=CAR.M*G*(w.f?CAR.B:CAR.A)/(CAR.A+CAR.B)/2;}
}
const setGear=g=>{s.gear=g;s.shiftT=g===0?0.1:CAR.SHIFT;s.hold=0.35;};
const ratioOf=g=>g>0?CAR.GEARS[g]*CAR.FD:g<0?-CAR.REV*CAR.FD:0;

// tyre force shape: slope 1 at the origin, peak 1, falls to sin(C*pi/2) when sliding
const shape=(k,C)=>{const b=k/C;return Math.sin(C*Math.atan(b-0.05*(b-Math.atan(b))));};

function controls(dt){
 let thrIn=input.thr,brkIn=input.brk;const up=input.up||thrIn>0,dn=input.dn||brkIn>0;
 const wAvg=(W[2].w+W[3].w)/2;
 if(opt.auto&&s.shiftT<=0){
  if(s.gear<=0){if(up&&!dn&&s.u>-0.6)setGear(1);else if(s.gear===0&&dn&&!up)setGear(-1);}
  else if(dn&&!up&&s.u<0.5)setGear(-1);
  else{const gv=Math.max(Math.abs(s.u)/CAR.R[1],0),rin=g=>gv*ratioOf(g)*9.549,t=s.thr;   // road speed, so wheelspin cannot trigger an upshift by itself
   const spin=Math.abs(wAvg)*ratioOf(s.gear)*9.549;
   if(s.gear<6&&!dn&&(rin(s.gear)>2300+(s.gear===5?3450:3950)*t||spin>CAR.RL-60&&rin(s.gear)>3800)&&s.hold<=0&&Math.abs(s.ayf)<9)setGear(s.gear+1);
   else if(s.gear>1&&rin(s.gear)<1350+1250*t+(dn?500:0)&&rin(s.gear-1)<5500&&s.hold<=0)setGear(s.gear-1);}
 }
 if(s.gear===-1&&opt.auto){const a=thrIn;thrIn=brkIn;brkIn=a;}
 s.thr+=clamp(thrIn-s.thr,-9*dt,9*dt);s.ped+=clamp(brkIn-s.ped,-9*dt,7*dt);s.hb+=clamp((input.hb?1:0)-s.hb,-6*dt,6*dt);
 s.shiftT=Math.max(0,s.shiftT-dt);s.hold=Math.max(0,s.hold-dt);
 // steering: unassisted rack. A key press asks for a fraction of the lock a driver would use at this speed; with the keys released the tyres' own
 // self-aligning torque turns the wheels toward the direction of travel, so a slide can be caught the way it is in the real car.
 const sp=Math.hypot(s.u,s.v),beta=s.u>2?Math.atan2(s.v+s.r*CAR.A,s.u):0;
 const base=CAR.STEER_MAX/(1+Math.pow(sp/9.5,2))+0.035;
 const t=input.steer;let tgt;
 if(t===0)tgt=s.u>2?beta*0.85*clamp((sp-2)/6,0,1):0;
 else{const side=Math.sign(t),help=side*beta>0?Math.abs(beta):0;tgt=clamp(t*base+side*help*Math.abs(t),-CAR.STEER_MAX,CAR.STEER_MAX);}
 const rate=(t===0?0.9+1.1*clamp(sp/12,0,1):1.55)*(t!==0&&t*s.delta<0?1.6:1);   // hands: about 1.5 rad/s at the road wheels at most
 s.delta+=clamp(tgt-s.delta,-rate*dt,rate*dt);s.steerIn=s.delta/CAR.STEER_MAX;
 const d=s.delta,L=CAR.A+CAR.B,cot=Math.abs(d)>1e-4?1/Math.tan(d):0;
 for(let i=0;i<2;i++){W[i].steer=cot?d+(Math.atan(1/(cot-(W[i].y)/L))-d)*CAR.ACK:0;}   // inner wheel turns more
 const rs=CAR.RSTEER*s.roll;W[2].steer=W[3].steer=-rs;
 s.braking=s.ped>0.04;
}

const HN=4;                                            // sub-steps per 1/240 s
function sub(dt){
 const C=CAR,sp=Math.hypot(s.u,s.v),L=C.A+C.B;
 // ---- engine, clutch, differential
 const wAvg=(W[2].w+W[3].w)/2,ratio=ratioOf(s.gear),rin=wAvg*ratio*9.549;
 const flow=clamp((s.rpm-1300)/1500,0,1),tb=s.thr*flow;s.boost+=(tb-s.boost)*dt*(tb>s.boost?1.6+4.2*flow:5);
 const fr=11+s.rpm*0.0046;                             // friction + pumping
 const slipR=(Math.max(W[2].w,W[3].w)*C.R[1]-s.u)/Math.max(Math.abs(s.u),5.5);
 const tcT=opt.tc&&s.gear>0&&s.thr>0.05&&s.u>0.3?clamp(1-(slipR-0.11)*5,0.25,1):1;s.tcF+=(tcT-s.tcF)*Math.min(1,dt*(tcT<s.tcF?40:12));
 let Te=(lut(C.TC,s.rpm)+fr)*s.thr*s.tcF*(0.48+0.52*s.boost)-fr*(0.35+0.65*clamp((s.rpm-900)/1500,0,1));
 if(s.rpm<C.IDLE)Te+=(C.IDLE-s.rpm)*0.6;
 if(s.rpm>C.RL)Te=-fr;
 let Tc=0;                                             // clutch torque (engine side)
 if(ratio){
  if(s.shiftT>0&&s.gear>1){                            // twin-clutch upshift / downshift: revs are matched while torque is handed over
   s.rpm+=(rin-s.rpm)*Math.min(1,dt*26);Tc=Te*0.8;
   s.rpm=clamp(s.rpm,700,CAR.RMAX+250);const keep=s.rpm;Te=Tc;s.rpm=keep;s.cl=1;
  }else{
   const biting=clamp((Math.abs(rin)-950)/900,0,1),launch=(opt.tc?70+215*s.thr*s.tcF:90+330*s.thr)*clamp((s.rpm-950-1500*s.thr)/900,0,1);
   const cap=s.thr>0.02?Math.max(biting*biting*620,launch):Math.max(biting*620,s.ped<0.05&&Math.abs(s.u)>0.4?16:0);
   const dw=(s.rpm-rin)/9.549;
   Tc=clamp(dw*14+(Math.abs(dw)<4?Te:0),-cap,cap);s.cl=Math.abs(dw)<4&&Math.abs(Tc)<cap?1:0;
  }
 }
 s.rpm=clamp(s.rpm+dt*(Te-Tc)/C.IE*9.549,500,C.RMAX+250);
 const Td=Tc*ratio*C.ETA;                              // at the differential case
 const dwR=W[2].w-W[3].w,lock=clamp(dwR*C.DIFF_C,-C.DIFF_P,C.DIFF_P);
 // Electronic Q2: brake the faster rear wheel when it runs away under power
 let q2=[0,0];
 if(Math.abs(s.thr)>0.1&&s.gear>0){const lim=0.9+0.05*sp,ex=Math.abs(dwR)-Math.abs(s.r)*C.TR/C.R[1]-lim;if(ex>0)q2[dwR>0?0:1]=Math.min(C.Q2MAX,ex*90);}
 // ---- chassis attitude -> suspension forces
 let Fx=0,Fy=0,Mz=0,Fsum=0,Mrol=0,Mpit=0;
 const S=Math.sin(s.psi),Co=Math.cos(s.psi);
 for(let i=0;i<4;i++){const w=W[i];
  const zb=s.heave+w.y*s.roll-w.x*s.pitch, vb=s.heaveV+w.y*s.rollV-w.x*s.pitchV; // body height at the corner (roll>0 lifts the left side, pitch>0 = nose down)
  w.comp=w.zu-zb;w.cv=w.vzu-vb;}
 for(const w of W){const i=w.i,o=w.y>0?W[w.f?1:3]:W[w.f?0:2];
  let F=C.KS[i]*w.comp+(w.cv>0?C.CB[i]:C.CR[i])*w.cv*(1/(1+Math.abs(w.cv)*0.9))+C.ARB[i]*(w.comp-o.comp);
  if(w.comp>C.TRAVEL)F+=C.KSTOP*(w.comp-C.TRAVEL);if(w.comp<-C.TRAVEL)F+=C.KSTOP*(w.comp+C.TRAVEL);
  w.Fs=F;                                              // change from the static load, + = pushes the body up
 }
 for(const w of W){
  const i=w.i,sta=C.M*G*(w.f?C.B:C.A)/L/2;
  const c=Math.cos(w.steer),sn=Math.sin(w.steer);
  const px=s.X+w.x*S+w.y*Co,pz=s.Z+w.x*Co-w.y*S;
  const sf=surface(px,pz);
  const zr=road(px,pz,sf.rough);w.vzr=clamp((zr-(w.zr===undefined?zr:w.zr))/dt,-4,4);w.zr=zr;
  // load reaching the road through the tyre spring, plus the part of the cornering / braking load that goes straight through the links
  const geoLat=(w.y>0?-1:1)*(w.f?C.M*C.B/L*C.RC[0]/C.TF:C.M*C.A/L*C.RC[1]/C.TR)*s.ayf;
  const geoLon=(w.f?-1:1)*(s.axf<0?C.AD:C.AS)*C.M*s.axf*C.H/L/2;
  const aero=0.5*RHO*sp*sp*(w.f?C.CLF:C.CLR);
  const Ft=C.KT[i]*(zr-w.zu)+C.CT*(w.vzr-w.vzu);       // change of tyre load from its static deflection
  w.Fz=Math.max(0,sta+Ft+geoLat+geoLon+aero);
  w.vzu+=((w.Fz-sta-geoLat-geoLon-aero)-w.Fs)/C.MU_[i]*dt;w.zu+=w.vzu*dt;
  // ---- contact patch
  const vx=s.u-s.r*w.y,vy=s.v+s.r*w.x,vl=vx*c+vy*sn,vt=-vx*sn+vy*c,Rr=C.R[i];
  const roll=w.w*Rr,av=Math.abs(vl),den=Math.max(av,1.6);
  const ks=(roll-vl)/den,as=-vt/den;
  const rv=Math.max(av,Math.abs(roll)*0.6,2.2);
  w.kx+=(ks-w.kx)*Math.min(1,dt*rv/C.RLX[i]);w.ky+=(as-w.ky)*Math.min(1,dt*rv/C.RLY[i]);
  w.k=w.kx;w.sa=w.ky;w.mus=sf.mu;w.water=sf.water;
  // grip: load, temperature, sliding speed, water film
  const vs=Math.hypot(roll-vl,vt);
  const wet=clamp(sf.water/1.2,0,1),Vp=26;               // full aquaplaning near 94 km/h at 220 kPa (Horne) in deep water
  const hyd=1-clamp(sf.water/7,0,1)*clamp((av-9)/(Vp-9),0,1)*0.85;
  const fT=1-0.10*clamp((62-w.T)/55,0,1)-0.10*clamp((w.T-105)/50,0,1);
  const mu=Math.max(0.05,(w.f?C.MUF:C.MUR)*sf.mu*(1-C.LSENS*(w.Fz/C.FZ0[i]-1))*fT*hyd*(1-(0.0035+0.0035*wet)*Math.min(vs,30))*(1-0.35*Math.abs(s.roll)*(w.f?1:0.7)));
  const kx=(w.f?C.CKF:C.CKR)*w.kx/mu,ca=(w.f?C.CAF:C.CAR)*(1.12-0.12*w.Fz/C.FZ0[i]),ky=ca*Math.tan(clamp(w.ky,-1.3,1.3))/mu,kk=Math.hypot(kx,ky);
  let fx=0,fy=0;
  if(kk>1e-6){const cc=C.SHY+(C.SHX-C.SHY)*Math.abs(kx)/kk,F=mu*w.Fz*shape(kk,cc);fx=F*kx/kk;fy=F*ky/kk;}
  if(sp<2.5){const q=1-sp/2.5;fx+=clamp((roll-vl)*900*q,-300,300);fy-=clamp(vt*1800*q,-500,500);} // carcass damping at walking pace
  w.sat=kk;w.slide=vs*clamp(kk/3-0.6,0,1);
  const drag=(0.0095+0.00003*av)*w.Fz*Math.tanh(vl/0.25)+(sf.water>0.8?0.5*1000*0.19*Math.min(sf.water,8)*0.001*0.35*vl*av:0); // rolling + water drag
  const Fw=fx-drag;w.fx=fx;w.fy=fy;
  Fx+=Fw*c-fy*sn;const fyb=Fw*sn+fy*c;Fy+=fyb;Mz+=w.x*fyb-w.y*(Fw*c-fy*sn)-fy*C.TRAIL*clamp(1-kk/3.2,-0.05,1);
  // ---- wheel spin: brakes with ABS (ABS does not act on the handbrake)
  let tb=(w.f?C.BRKF:C.BRKR)*s.ped;
  if(s.ped>0.05&&av>1.8){const tg=w.kx<-0.125?0.3:w.kx<-0.095?0.8:1;w.abs+=(tg-w.abs)*Math.min(1,dt*(tg<w.abs?60:22));tb*=w.abs;}else w.abs=1;
  if(!w.f)tb+=C.HBT*s.hb;
  let T=-fx*Rr,I=C.IW[i];
  if(!w.f){T+=Td/2+(w===W[2]?-lock:lock);tb+=w===W[2]?q2[0]:q2[1];}
  let nw=w.w+dt*T/I;const db=dt*tb/I;nw=Math.abs(nw)<=db?0:nw-Math.sign(nw)*db;
  w.w=nw;w.ang+=nw*dt;
  // tread temperature: friction work in, air and water out
  const P=Math.abs(fx*(roll-vl))+Math.abs(fy*vt);
  w.T+=dt*(P*0.55/7500-(w.T-airT)*(0.010+0.0011*av)*(1+2.2*wet)+ (0.0105*w.Fz*av*1.6)/7500);
  // ---- reactions on the body
  Fsum+=w.Fs;Mrol+=w.Fs*w.y;Mpit+=-w.Fs*w.x;
 }
 // ---- planar body
 const fa=0.5*RHO*C.CDA*sp;
 const ax=(Fx-fa*s.u)/C.M,ay=(Fy-fa*s.v*1.6)/C.M;
 s.ax=ax;s.ay=ay;
 s.u+=(ax+s.r*s.v)*dt;s.v+=(ay-s.r*s.u)*dt;s.r+=(Mz-0.5*RHO*0.9*s.r*sp)/C.IZ*dt;
 const f=dt/(0.012+dt);s.axf+=(ax-s.axf)*f;s.ayf+=(ay-s.ayf)*f;
 if(sp<0.05&&s.thr<0.02&&Math.abs(s.r)<0.03&&(s.ped>0.05||s.hb>0.1||s.gear===0)){s.u=s.v=s.r=0;}
 const S2=Math.sin(s.psi),C2=Math.cos(s.psi);
 s.X+=(s.u*S2+s.v*C2)*dt;s.Z+=(s.u*C2-s.v*S2)*dt;s.psi+=s.r*dt;
 // ---- sprung body: heave, roll, pitch (inertial moments act at the CG above the roll axis; the anti-dive share bypasses the springs)
 const ms=C.M-2*(C.MU_[0]+C.MU_[1]),hr=C.H-(C.RC[0]*C.B+C.RC[1]*C.A)/L;
 s.heaveV+=Fsum/ms*dt;s.heave+=s.heaveV*dt;
 s.rollV+=(Mrol+ms*s.ayf*hr)/C.IX*dt;s.roll+=s.rollV*dt;       // ay>0 (turning left) lifts the left side
 s.pitchV+=(Mpit-C.M*s.axf*C.H*(1-(s.axf<0?C.AD:C.AS)))/C.IY*dt;s.pitch+=s.pitchV*dt;
}
function step(dt){
 controls(dt);const h=dt/HN;for(let i=0;i<HN;i++)sub(h);
 s.tm+=dt;s.hit*=0.96;contact();
}

// ---------- scenery contact: runs after the vehicle step and changes nothing unless something is touched ----------
// Rigid impulse at the contact point: 15 % rebound (the original wall value) plus sliding friction, so glancing hits scrape and off-centre hits spin the car.
function hit(px,pz,nx,nz,depth){                       // n points away from the obstacle
 s.X+=nx*depth;s.Z+=nz*depth;
 const S=Math.sin(s.psi),C=Math.cos(s.psi),rx=px-s.X,rz=pz-s.Z;
 let vx=s.u*S+s.v*C,vz=s.u*C-s.v*S;                    // world velocity of the CG; yaw rate r turns +z toward +x
 const pvx=vx+s.r*rz,pvz=vz-s.r*rx,vn=pvx*nx+pvz*nz;
 if(vn>=0)return;
 const rn=rz*nx-rx*nz,im=1/CAR.M+rn*rn/CAR.IZ,jn=-(1.15)*vn/im;
 const tx=-nz,tz=nx,vt=pvx*tx+pvz*tz,rt=rz*tx-rx*tz,jt=clamp(-vt/(1/CAR.M+rt*rt/CAR.IZ),-0.35*jn,0.35*jn);
 vx+=(jn*nx+jt*tx)/CAR.M;vz+=(jn*nz+jt*tz)/CAR.M;s.r+=(jn*rn+jt*rt)/CAR.IZ;
 s.u=vx*S+vz*C;s.v=vx*C-vz*S;
 const g=jn/CAR.M;if(g>s.hit){s.hit=g;s.hitX=nx;s.hitZ=nz;}
 s.pitchV+=clamp((nx*S+nz*C)*-g*0.10,-1,1);s.rollV+=clamp((nx*C-nz*S)*-g*0.12,-1,1);
}
function contact(){
 const S=Math.sin(s.psi),C=Math.cos(s.psi),cor=[];
 for(let c=0;c<4;c++){const lx=c<2?CAR.CF:-CAR.CB_,ly=(c&1)?-CAR.CW:CAR.CW;cor.push([s.X+lx*S+ly*C,s.Z+lx*C-ly*S]);}
 for(const [cx,cz] of cor){if(Math.abs(cx)>1500)hit(cx,cz,-Math.sign(cx),0,Math.abs(cx)-1500);if(Math.abs(cz)>1500)hit(cx,cz,0,-Math.sign(cz),Math.abs(cz)-1500);}
 if(!colliders)return;
 const hl=(CAR.CF+CAR.CB_)/2,off=(CAR.CF-CAR.CB_)/2,hw=CAR.CW;
 for(const b of colliders.near(s.X,s.Z)){
  const mx=s.X+off*Math.sin(s.psi),mz=s.Z+off*Math.cos(s.psi);
  const F=[Math.sin(s.psi),Math.cos(s.psi)],Lf=[Math.cos(s.psi),-Math.sin(s.psi)];
  const dx=mx-b.x,dz=mz-b.z;
  if(b.r!==undefined){                                 // round post / drum
   const a=clamp(-(dx*F[0]+dz*F[1]),-hl,hl),l=clamp(-(dx*Lf[0]+dz*Lf[1]),-hw,hw);
   const px=mx+F[0]*a+Lf[0]*l,pz=mz+F[1]*a+Lf[1]*l,ex=px-b.x,ez=pz-b.z,d=Math.hypot(ex,ez);
   if(d<b.r&&d>1e-6)hit(px,pz,ex/d,ez/d,b.r-d);else if(d<=1e-6)hit(px,pz,-Math.sign(s.u||1)*F[0],-Math.sign(s.u||1)*F[1],0.05);
   continue;}
  const U=[b.c,-b.s],V=[b.s,b.c];                      // box axes (rotated by its angle)
  let best=1e9,bn=null,ok=true;
  for(const [ax,az] of [U,V,F,Lf]){
   const d=dx*ax+dz*az,ra=hl*Math.abs(F[0]*ax+F[1]*az)+hw*Math.abs(Lf[0]*ax+Lf[1]*az),rb=b.hx*Math.abs(U[0]*ax+U[1]*az)+b.hz*Math.abs(V[0]*ax+V[1]*az);
   const o=ra+rb-Math.abs(d);if(o<=0){ok=false;break;}
   if(o<best){best=o;const g=d<0?-1:1;bn=[ax*g,az*g];}}
  if(!ok)continue;
  // contact point: average of car corners inside the box, else the box corners inside the car
  let px=0,pz=0,n=0;
  for(const [cx,cz] of cor){const ex=cx-b.x,ez=cz-b.z;if(Math.abs(ex*U[0]+ez*U[1])<=b.hx+0.03&&Math.abs(ex*V[0]+ez*V[1])<=b.hz+0.03){px+=cx;pz+=cz;n++;}}
  if(!n)for(const q of [[1,1],[1,-1],[-1,1],[-1,-1]]){const cx=b.x+U[0]*b.hx*q[0]+V[0]*b.hz*q[1],cz=b.z+U[1]*b.hx*q[0]+V[1]*b.hz*q[1],ex=cx-mx,ez=cz-mz;
   if(Math.abs(ex*F[0]+ez*F[1])<=hl+0.03&&Math.abs(ex*Lf[0]+ez*Lf[1])<=hw+0.03){px+=cx;pz+=cz;n++;}}
  if(!n){px=mx-bn[0]*hw;pz=mz-bn[1]*hw;n=1;}
  hit(px/n,pz/n,bn[0],bn[1],best);
 }
}
reset();
root.SIM={CAR,W,s,opt,input,step,reset,setGear,ratioOf,road,clamp,
 setSurface:f=>{surface=f;},setColliders:c=>{colliders=c;},setAir:t=>{airT=t;},contact};
if(typeof module!=='undefined')module.exports=root.SIM;
})(typeof window!=='undefined'?window:globalThis);
