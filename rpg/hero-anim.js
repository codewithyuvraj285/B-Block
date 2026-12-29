// From game_character_v67_detail.html: the character's own skeleton and animation code, plus dagger/dual combat.
export function createRig(){
const CUP_RIM=[(228-244)/530,(726-789)/530,36/530];
const {PI,sin,cos,abs,max,min,exp,sqrt,hypot,atan2,sign}=Math;
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v, ss=v=>{v=clamp(v);return v*v*(3-2*v)}, mix=(a,b,t)=>a+(b-a)*t;
// Sab measurements reference image ke pixels me: x = beech se doori, y = photo ki row, z = aage(+)
const S=530, W=(x,y,z)=>[x/S,(1565-y)/S,z/S];

// ================= SKELETON =================
const bones=[],B={};
function joint(name,parent,x,y,z=0){const b={name,i:bones.length,p:parent?B[parent]:null,w:W(x,y,z),r:[0,0,0],q:[0,0,0,1],off:[0,0,0],m:new Float32Array(16)};
 b.l=b.p?b.w.map((v,k)=>v-b.p.w[k]):b.w.slice();bones.push(b);B[name]=b;return b}
joint('hips',null,0,715);joint('spine','hips',0,610);joint('chest','spine',0,490);joint('neck','chest',0,305,-4);joint('head','neck',0,235,0);
for(const [k,s] of [['L',-1],['R',1]]){
 joint('cl'+k,'chest',s*24,366,-8);joint('sh'+k,'cl'+k,s*126,392,-8);joint('el'+k,'sh'+k,s*194,552,-10);joint('wr'+k,'el'+k,s*244,726,0);
 joint('fg'+k,'wr'+k,s*257,801,2);joint('ft'+k,'fg'+k,s*261,838,4);joint('th'+k,'wr'+k,s*240,749,18);
 joint('hp'+k,'hips',s*56,750);joint('kn'+k,'hp'+k,s*90,1092,2);joint('an'+k,'kn'+k,s*118,1462,-8);
 joint('lid'+k,'head',s*22,171,38);
}
joint('hem','hips',0,720,0);joint('hair','head',0,115,15);
for(const [k,s] of [['L',-1],['R',1]]){joint('st1'+k,'chest',s*17,395,66);joint('st2'+k,'chest',s*19,445,66)}
const SIDE=b=>/L$/.test(b)?-1:/R$/.test(b)?1:0;

// ================= ANIMATION + PHYSICS =================
const key=(k,p)=>{const n=k.length,x=((p%1)+1)%1*n,i=x|0,t=x-i,a=k[(i+n-1)%n],b=k[i%n],c=k[(i+1)%n],d=k[(i+2)%n];return .5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t)};
const D=PI/180;
const WALK={hp:[-28,-22,-8,6,12,-4,-24,-32],kn:[4,18,8,4,14,40,62,28],an:[0,6,0,-8,-14,14,6,0]};
const RUN={hp:[-32,-18,2,16,8,-28,-55,-48],kn:[22,42,28,26,75,110,88,40],an:[-5,12,8,-22,18,16,0,-6]};
const ARM_A=.29,LEG_A=.085;   // A-pose ka jhukav
// ---- vector / quaternion ----
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mulv=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>hypot(...a),unit=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]},lerp3=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
const qm=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const qc=q=>[-q[0],-q[1],-q[2],q[3]],qrot=(q,v)=>{const t=mulv(cross(q,v),2);return add(add(v,mulv(t,q[3])),cross(q,t))};
function mat2q(c0,c1,c2){const m00=c0[0],m10=c0[1],m20=c0[2],m01=c1[0],m11=c1[1],m21=c1[2],m02=c2[0],m12=c2[1],m22=c2[2],tr=m00+m11+m22;let s;
 if(tr>0){s=sqrt(tr+1)*2;return[(m21-m12)/s,(m02-m20)/s,(m10-m01)/s,s/4]}
 if(m00>m11&&m00>m22){s=sqrt(1+m00-m11-m22)*2;return[s/4,(m01+m10)/s,(m02+m20)/s,(m21-m12)/s]}
 if(m11>m22){s=sqrt(1+m11-m00-m22)*2;return[(m01+m10)/s,s/4,(m12+m21)/s,(m02-m20)/s]}
 s=sqrt(1+m22-m00-m11)*2;return[(m02+m20)/s,(m12+m21)/s,s/4,(m10-m01)/s]}
const frameQ=(p,s)=>{const x=unit(p);let y=sub(s,mulv(x,dot3(s,x)));if(len(y)<1e-4)y=cross(x,abs(x[1])<.9?[0,1,0]:[1,0,0]);y=unit(y);return mat2q(x,y,cross(x,y))};
const look=(p0,s0,p1,s1)=>qm(frameQ(p1,s1),qc(frameQ(p0,s0)));   // rest jodi (p0,s0) -> target jodi (p1,s1)
// do haddi wala IK: root S se target T tak, kohni/ghutna pole ki taraf
function ik2(S0,T,pole,u0,l0,pole0){
 const a=len(u0),b=len(l0),v=sub(T,S0),n=unit(v),d=clamp(len(v),abs(a-b)+.02,(a+b)*.9985),c=clamp((a*a+d*d-b*b)/(2*a*d),-1,1),
  p=unit(sub(pole,mulv(n,dot3(pole,n)))),E=add(S0,add(mulv(n,a*c),mulv(p,a*sqrt(1-c*c)))),Tr=add(S0,mulv(n,d)),
  u=sub(E,S0),l=sub(Tr,E),h=cross(n,p),h0=cross(u0,pole0);
 return{up:look(u0,h0,u,h),lo:look(l0,h0,l,h)}}
// ---- timing helpers ----
// keyframes [[t,[values]],...] — smooth (ease in/out)
function kf(t,K){if(t<=K[0][0])return K[0][1];for(let i=1;i<K.length;i++)if(t<K[i][0]){const u=ss((t-K[i-1][0])/(K[i][0]-K[i-1][0]));return K[i-1][1].map((v,j)=>mix(v,K[i][1][j],u))}return K[K.length-1][1]}
const kv=(t,K)=>kf(t,K.map(([a,v])=>[a,[v]]))[0];
const punch=(c,a,d)=>{const u=(c-a)/d;return u<=0||u>=1?0:u<.38?ss(u/.38):1-ss((u-.38)/.62)};
const bump=(t,c,w)=>exp(-(((t-c)/w)**2));
const DUR={jump:1.9,flip:2.1,kick:1.9};
// pair: x,z zameen par, lift = uthan, yaw = panja kidhar, pitch = edi uthi (+)
const foot=(s,x,z,yaw=0,lift=0,pitch=0,pole)=>{const c=cos(pitch),sn=sin(pitch),dy=max(0,.19*c+.14*sn-.19),dz=.19*sn-.14*c+.14;
 return{p:[x+dz*sin(yaw),.194+lift+dy,z+dz*cos(yaw)],yaw,pitch,pole:pole||[sin(yaw)+s*.06,0,cos(yaw)]}};

function pose(act,t,e){
 const q={},set=(n,x=0,y=0,z=0)=>q[n]=[x,y,z];for(const b of bones)set(b.name);
 const br=sin(t*1.7);let off=[0,0,0],spin=0,float=0,ik=false,feet=null,hands={},flex={},open=ARM_A*.45,stance=LEG_A*.25;
 set('chest',br*.014);set('neck',-br*.007);set('head',sin(t*.53)*.025,sin(t*.37)*.09+sin(t*.91)*.03);
 const fist=(k,s,a=1)=>{set('fg'+k,0,0,-s*1.55*a);set('ft'+k,0,0,-s*1.7*a);set('th'+k,.25*a,0,s*.25*a)};
 for(const [k,s] of [['L',-1],['R',1]]){set('sh'+k,0,0,s*br*.014);set('el'+k,-.14-.015*br);set('fg'+k,0,0,-s*(.2+.04*br));set('ft'+k,0,0,-s*.24);set('wr'+k,0,0,-s*.04)}

 if(act=='idle'){ // vazan ek pair se doosre par, saans, idhar-udhar dekhna
   ik=true;const w=Math.tanh(sin(t*.55)*2.2),look_=Math.tanh(sin(t*.23+1)*3);
   off=[w*.045,-.022-.006*br,0];set('hips',0,w*.035,w*.05);set('spine',.01,-w*.02,-w*.038);set('chest',.012*br,-w*.02,-w*.022);
   set('head',.02+sin(t*.53)*.03,look_*.18+sin(t*.91)*.03,w*.012);
   for(const [k,s] of [['L',-1],['R',1]]){set('sh'+k,sin(t*.9+s)*.03,0,s*br*.018-w*.02);set('el'+k,-.2-.03*sin(t*.9+s))}
   feet={L:foot(-1,-.23,.01,-.14),R:foot(1,.23,-.02,.14)}}

 if(act=='pose'){stance=0;set('hips',0,0,.045);set('head',.08,-.14,.04);set('chest',br*.014-.03,.07);set('spine',0,0,-.05);
   ik=true;off=[.04,-.02,0];feet={L:foot(-1,-.27,.09,-.32),R:foot(1,.21,-.03,.1)};
   hands.R={at:[.34,1.72,-.02],f:[-.45,-.85,.15],n:[-1,.2,.1],pole:[1,.1,-.45]};q.lids=1}

 if(act=='walk'||act=='run'){const run=act=='run',G_=run?RUN:WALK,ph=t*(run?1.42:.9),sw=cos(ph*2*PI),s2=sin(ph*2*PI);open=ARM_A*(run?.65:.45);stance=LEG_A*.82;
   for(const [k,o,s] of [['L',0,-1],['R',.5,1]]){const p=ph+o;set('hp'+k,key(G_.hp,p)*D);set('kn'+k,key(G_.kn,p)*D);set('an'+k,key(G_.an,p)*D);
    // baanh ulte pair ke saath, kohni thodi der se (follow-through)
    const a=sin((p-.25)*2*PI),lag=sin((p-.33)*2*PI);
    set('sh'+k,a*(run?.9:.34)+(run?.12:.02),run?-s*.12*max(0,-a):0,s*(run?.12:.025));
    set('el'+k,run?-1.48+lag*.34:-.3-max(0,-lag)*.42);set('wr'+k,lag*(run?.1:.12),0,-s*.05);
    if(run)fist(k,s,.75);else{set('fg'+k,0,0,-s*(.3-.08*a));set('ft'+k,0,0,-s*.3)}}
   set('hips',run?.07:.015,sw*(run?.14:.09),s2*(run?.045:.04));set('spine',run?.12:.025,-sw*.08,-s2*.025);
   set('chest',run?.13:.015,-sw*(run?.2:.11),-s2*.018);set('neck',run?-.08:0,sw*.04);set('head',run?-.16:-.025,sw*.05,0);
   off[0]=s2*(run?.012:.028);off[1]=run?max(0,-cos(ph*4*PI))*.085:0}

 if(act=='jump'){ik=true;
   const hy=kv(e,[[0,-.02],[.34,-.36],[.5,.03],[.55,.06],[1.07,.02],[1.16,-.03],[1.3,-.32],[1.55,-.08],[1.9,-.02]]),u=clamp((e-.5)/.66),air=4*u*(1-u),
     lift=kv(e,[[0,0],[.5,0],[.84,.22],[1.06,.05],[1.16,0]]),lean=kv(e,[[0,0],[.34,.42],[.52,-.06],[.84,.06],[1.16,.1],[1.32,.36],[1.9,0]]),
     tip=kv(e,[[0,0],[.34,.12],[.52,.75],[.84,.3],[1.08,.45],[1.18,0]]),arm=kv(e,[[0,0],[.34,.95],[.56,-1.7],[.84,-1.8],[1.16,-1],[1.32,-.75],[1.9,0]]);
   off=[0,hy+air*.52,-lean*.1];float=air>0?1:0;
   feet={L:foot(-1,-.24,lift*.35,-.1,air*.52+lift,tip),R:foot(1,.24,lift*.05,.1,air*.52+lift*.85,tip)};
   set('hips',lean*.35);set('spine',lean*.4);set('chest',lean*.3);set('neck',-lean*.3);set('head',-lean*.4);
   for(const [k,s] of [['L',-1],['R',1]]){set('sh'+k,arm,0,s*(.1+air*.25));set('el'+k,kv(e,[[0,-.14],[.34,-.45],[.56,-.6],[.84,-.75],[1.32,-.8],[1.9,-.14]]))}}

 if(act=='flip'){const tuck=kv(e,[[0,0],[.55,0],[.86,1],[1.18,1],[1.42,0]]),u=clamp((e-.5)/.98),air=4*u*(1-u),
     hy=kv(e,[[0,-.02],[.34,-.4],[.5,.03],[1.48,-.02],[1.62,-.38],[1.85,-.1],[2.1,-.02]]),
     lean=kv(e,[[0,0],[.34,.5],[.52,-.3],[.86,.5],[1.18,.5],[1.46,0],[1.62,.45],[2.1,0]]),
     arm=kv(e,[[0,0],[.34,1.05],[.56,-2.0],[.88,-1.15],[1.18,-1.15],[1.5,-1.5],[1.62,-.8],[2.1,0]]);
   off=[0,hy+air*.9,0];spin=-kv(e,[[.5,0],[.78,1.25],[1.1,4.2],[1.48,2*PI]]);
   for(const [k,s] of [['L',-1],['R',1]]){set('sh'+k,arm,0,s*.16*(1-tuck));set('el'+k,-.2-tuck*1.35)}
   set('spine',lean*.45);set('chest',lean*.35);set('head',-lean*.15+tuck*.25);
   if(e>.5&&e<1.46){float=1;for(const [k,s] of [['L',-1],['R',1]]){set('hp'+k,-tuck*1.95,0,s*tuck*.06);set('kn'+k,tuck*2.15+.04);set('an'+k,.45*(1-tuck))}}
   else{ik=true;feet={L:foot(-1,-.23,0,-.1),R:foot(1,.23,0,.1)}}}

 if(act=='box'){ik=true;const c=e%3.4,jab=max(punch(c,.25,.36),punch(c,.62,.38)),cross_=punch(c,1.13,.5),hook=punch(c,1.82,.56),upc=punch(c,2.55,.62),
     load=bump(c,2.6,.12),bob=sin(t*7.2),weave=sin(t*3.1),yaw=.46-cross_*.62+jab*.1-hook*.5+upc*-.3;
   off=[weave*.03+cross_*.02,-.13+bob*.014-load*.09+upc*.04,-.02+jab*.07+cross_*.09];
   set('hips',.05,yaw);set('spine',.08+load*.08,-cross_*.16+jab*.05-hook*.16,weave*.02);set('chest',.11-upc*.14,-cross_*.26+jab*.12-hook*.26-upc*.12,-weave*.02);
   set('neck',.06,-yaw*.4);set('head',.1,-yaw*.45+cross_*.3+hook*.3);
   feet={L:foot(-1,-.17,.27+jab*.07,.12),R:foot(1,.25,-.3,.62+cross_*-.75,0,.28+cross_*.3+upc*.15)};
   // guard dhad ke saath ghumta hai, kohniyan pasliyon ke paas
   const tw=yaw-cross_*.42+jab*.17-hook*.42-upc*.12-.46,ry=([x,y,z])=>[x*cos(tw)+z*sin(tw),y,z*cos(tw)-x*sin(tw)],
     G_=(at,f,n,pole)=>({at:ry(at),f:ry(f),n:ry(n),pole:ry(pole)}),
     gL=G_([-.12,2.2+bob*.012,.47],[.12,.86,.48],[1,0,-.15],[-.22,-1,0]),
     gR=G_([.14,2.23+bob*.012,.34],[-.12,.9,.42],[-1,0,-.1],[.28,-1,0]);
   const go=(g,h,u,arc=[0,0,0])=>{const a=sin(u*PI);return{at:add(lerp3(g.at,h.at,u),mulv(arc,a)),f:unit(lerp3(g.f,h.f,u)),n:unit(lerp3(g.n,h.n,u)),pole:lerp3(g.pole,h.pole,u)}};
   hands.L=go(gL,{at:[-.03,2.34,.86],f:[.05,0,1],n:[0,-1,0],pole:[-.9,-.35,0]},jab);
   if(hook)hands.L=go(gL,{at:[.1,2.3,.55],f:[1,0,.22],n:[0,-1,.1],pole:[-.8,-.38,-.25]},hook,[-.24,-.03,.14]);
   hands.R=go(gR,{at:[-.04,2.32,.84],f:[-.08,0,1],n:[0,-1,0],pole:[.9,-.3,0]},cross_);
   if(upc||load){const low=go(gR,{at:[.2,1.95,.3],f:[0,.5,.86],n:[-.4,0,-.9],pole:[.5,-.8,-.4]},load);
     hands.R=go(low,{at:[.02,2.42,.52],f:[0,1,.1],n:[0,0,-1],pole:[.25,-1,.1]},upc,[0,-.1,.08])}
   for(const [k,s] of [['L',-1],['R',1]])fist(k,s)}

 if(act=='kick'){ik=true;const g=kv(e,[[0,0],[.28,1],[1.45,1],[1.9,0]]),ext=punch(e,.66,.62),ch=kv(e,[[0,0],[.26,0],[.66,1],[1.08,1],[1.45,0]]);
   off=[-.11*ch,-.07*g+.035*ch,.05*ext];
   set('hips',-.2*ch-.1*ext,.3*g-.42*ext,-.1*ch);set('spine',-.08*ch-.1*ext,-.1*g);set('chest',.06*ch,-.12*g+.3*ext,.06*ch);set('neck',.1*ch);set('head',.12*ch,.05);
   // chamber -> seedhi laat -> wapas
   const f=kf(e,[[0,[.23,.194,-.05]],[.26,[.23,.194,-.24]],[.5,[.2,.6,-.05]],[.66,[.17,1.1,.3]],[.82,[.1,1.52,1.2]],[.92,[.1,1.5,1.18]],[1.1,[.17,1.05,.34]],[1.45,[.23,.194,-.05]],[1.9,[.23,.194,-.02]]]);
   feet={L:foot(-1,-.2,.04,-.55*g-.15),R:{p:f,yaw:.1,pitch:kv(e,[[0,0],[.26,.35],[.66,.55],[.82,-.25],[.95,-.2],[1.45,.1],[1.9,0]]),pole:[.15,.55*ch,1]}};
   for(const [k,s] of [['L',-1],['R',1]]){const guard={at:[s*.17,2.16,.34],f:[-s*.1,.9,.4],n:[-s,0,0],pole:[s*.5,-.85,-.1]},rest={at:[s*.45,1.33,.03],f:[s*.1,-1,.04],n:[-s,0,0],pole:[s*.35,-.3,-1]};
     const sw=s>0?ext:0,a=lerp3(rest.at,guard.at,g);
     hands[k]={at:lerp3(a,[.5,1.75,-.25],sw),f:unit(lerp3(lerp3(rest.f,guard.f,g),[.2,-.6,-.6],sw)),n:guard.n,pole:lerp3(rest.pole,guard.pole,g)};fist(k,s,g)}}

 if(act=='sword'){ik=true;const c=e%4.2,
     //  t      haath (x,y,z)         blade ki disha        kamar yaw, aage, neeche
     K=[[0,  [.14,1.82,.46, -.32,.88,.35,  -.38,0,-.12]],
        [.55, [.14,1.84,.45, -.32,.88,.35,  -.38,0,-.12]],
        [1.0, [.42,2.55,-.02, .25,.55,-.8,  .42,-.03,-.09]],
        [1.14,[.44,2.57,-.04, .28,.5,-.82,  .5,-.04,-.09]],
        [1.34,[-.04,1.94,.66, -.55,-.12,.83, -.42,.14,-.22]],
        [1.55,[-.24,1.58,.34, -.7,-.66,.12, -.72,.1,-.24]],
        [2.0, [-.2,1.92,.3,  -.95,.15,-.22, -.62,.02,-.14]],
        [2.34,[.18,1.96,.68,  -.15,.02,1,    0,.12,-.19]],
        [2.54,[.54,1.92,.24,  .92,.06,-.3,   .5,.04,-.16]],
        [2.95,[.18,1.9,.14,   .0,.18,1,      .35,-.07,-.13]],
        [3.2, [.1,2.02,.82,   -.05,.04,1,   -.5,.2,-.24]],
        [3.45,[.1,2.02,.8,    -.05,.04,1,   -.5,.19,-.24]],
        [4.2, [.14,1.82,.46, -.32,.88,.35,  -.38,0,-.12]]],
     v=kf(c,K),at=v.slice(0,3),blade=unit(v.slice(3,6)),yaw=v[6],fwd=v[7],dn=v[8];
   off=[0,dn+br*.006,fwd];
   set('hips',.04,yaw*.55);set('spine',.06+fwd*.45,yaw*.25);set('chest',.04+fwd*.35,yaw*.3);set('neck',0,-yaw*.45);set('head',.02,-yaw*.5);
   feet={L:foot(-1,-.21,.3+fwd*.35,.08),R:foot(1,.27,-.33,.72,0,.12+max(0,fwd)*1.4)};
   let fg_=sub(at,[.2,2.0,0]);fg_=unit(sub(fg_,mulv(blade,dot3(fg_,blade))));
   hands.R={at,f:fg_,n:unit(cross(fg_,blade)),pole:[.75,-.65,-.15]};fist('R',1);
   const sp=kv(c,[[0,0],[1,1],[1.55,.6],[2.5,1],[3.2,1],[4.2,0]]);
   hands.L={at:lerp3([-.16,2.02,.3],[-.55,1.75,-.05],sp),f:unit(lerp3([.3,.8,.5],[-.4,-.55,.3],sp)),n:[1,0,0],pole:[-.6,-.7,-.3]};fist('L',-1,.7)}

 if(act=='dagger'||act=='dual'){ik=true;const c=e%4.8,dual=act=='dual',
     //  t      haath (x,y,z)         blade ki disha        kamar yaw, aage, neeche
     R=[[0,   [.24,1.74,.42, -.15,.45,.88,  -.3,0,-.12]],
        [.2,  [.56,2.12,.12,  .7,.45,.55,    .45,0,-.1]],
        [.45, [-.24,1.78,.62, -.85,0,.52,   -.6,.14,-.18]],
        [.7,  [.24,1.74,.42, -.15,.45,.88,  -.3,0,-.12]],
        [1.2, [.24,1.74,.42, -.15,.45,.88,  -.3,0,-.12]],
        [1.4, [-.26,2.02,.34,-.9,.25,.35,   -.65,0,-.12]],
        [1.65,[.64,1.86,.44,  .9,0,.43,      .5,.12,-.18]],
        [1.9, [.24,1.74,.42, -.15,.45,.88,  -.3,0,-.12]],
        [2.4, [.24,1.74,.42, -.15,.45,.88,  -.3,0,-.12]],
        [2.6, [.4,1.66,-.06,   0,.05,1,      .55,-.04,-.14]],
        [2.82,[.08,1.9,.96,    0,0,1,       -.65,.24,-.26]],
        [3.1, [.24,1.74,.42, -.15,.45,.88,  -.3,0,-.12]],
        [3.6, [.24,1.74,.42, -.15,.45,.88,  -.3,0,-.12]],
        [3.85,[.24,2.74,.16,   0,.55,.83,    .25,-.06,0]],
        [4.12,[.06,1.42,.74,   0,-.75,.66,  -.35,.26,-.38]],
        [4.8, [.24,1.74,.42, -.15,.45,.88,  -.3,0,-.12]]],
     v=kf(c,R),yaw=v[6],fwd=v[7],dn=v[8];
   off=[0,dn+br*.006,fwd];
   set('hips',.05,yaw*.5);set('spine',.1+fwd*.5,yaw*.25);set('chest',.07+fwd*.4,yaw*.3);set('neck',0,-yaw*.45);set('head',0,-yaw*.5);
   feet={L:foot(-1,-.22,.3+fwd*.35,.08),R:foot(1,.27,-.3,.7,0,.14+max(0,fwd)*1.2)};
   const grip=(k,s,a)=>{const at=a.slice(0,3),blade=unit(a.slice(3,6));let f=sub(at,[s*.2,2.0,0]);f=unit(sub(f,mulv(blade,dot3(f,blade))));
     hands[k]={at,f,n:unit(cross(f,blade)),pole:[s*.75,-.65,-.15]};fist(k,s,1)};
   grip('R',1,v);
   if(dual){const m=kf((c+1.2)%4.8,R);grip('L',-1,[-m[0],m[1],m[2],-m[3],m[4],m[5]])}
   else{hands.L={at:[-.2,2.02,.36],f:unit([.25,.85,.45]),n:[1,0,-.1],pole:[-.5,-.85,-.2]};fist('L',-1,.8)}}

 if(act=='sip'){ik=true;const c=e%6.4,
     up=kv(c,[[0,0],[.9,0],[2.05,1],[3.7,1],[4.9,0]]),tip=kv(c,[[0,0],[1.9,0],[2.5,1],[3.3,1],[3.8,0]]),
     gulp=bump(c,2.65,.1)+bump(c,3.1,.1),ah=bump(c,5.15,.35);
   off=[-.035,-.022-.006*br,0];set('hips',0,.04,-.04);set('spine',0,-.02,.03);set('chest',-.02*tip+.015*br-.04*ah,0,.015);
   set('head',.1*up*(1-tip)-.24*tip-.04*gulp-.06*ah,.06*(1-up),0);set('neck',-.08*tip-.03*gulp);
   feet={L:foot(-1,-.23,.03,-.18),R:foot(1,.22,-.03,.12)};
   hands.R={cup:true,up,tip,f0:unit([-.3,-.05,1]),at:[.3,1.66,.34],pole:[.55,-.82,-.16]};
   set('fgR',0,0,-1.15);set('ftR',0,0,-1.15);set('thR',.3,0,.2);
   set('shL',sin(t*.9)*.03,0,-.01);set('elL',-.22);if(tip>.5)q.lids=1}

 if(act=='shoot'){ik=true;const n=(e/.62)|0,d=e-n*.62,burst=e>.5,k_=burst?exp(-d*13)*clamp(d/.025):0,sweep=sin(e*.55)*.2;
   off=[0,-.1+br*.005,.02-k_*.015];
   set('hips',.05,.24+sweep*.4);set('spine',.09-k_*.02,sweep*.3);set('chest',.07-k_*.06,-.14+sweep*.3);set('neck',.03,-.06);set('head',.04,-.04,.06);
   feet={L:foot(-1,-.21,.24,.02),R:foot(1,.27,-.24,.45,0,.1)};
   const aim=unit([sin(sweep),k_*.2+br*.006,cos(sweep)]),base=[sin(sweep)*.66+.03,2.29+k_*.05+br*.006,cos(sweep)*.66-k_*.09];
   hands.R={at:base,f:aim,n:[-1,0,0],pole:[.8,-.6,0]};
   hands.L={at:add(base,[-.11,-.055,-.03]),f:unit(add(aim,[.45,.15,0])),n:[1,.25,0],pole:[-.6,-.8,0]};
   set('fgR',0,0,-1.3);set('ftR',0,0,-1.35);set('thR',.15,0,.2);set('fgL',0,0,1.25);set('ftL',0,0,1.3);set('thL',0,0,-.2);
   flex.flash=burst&&d<.07}

 // ---- game ke one-shot animations (e = seconds) ----
 if(act=='dash'){const a=kv(e,[[0,0],[.08,1],[.25,1],[.4,0]]);open=ARM_A*.5;
   off=[0,-.2*a,0];set('spine',.35*a);set('chest',.25*a);set('head',-.45*a);
   for(const [k,s] of [['L',-1],['R',1]]){set('sh'+k,1.1*a,0,s*.25*a);set('el'+k,-.3)}
   set('hpL',-1.1*a);set('knL',1.2*a);set('hpR',.5*a);set('knR',.5*a)}

 if(act=='hurt'){ik=true;const a=kv(e,[[0,0],[.07,1],[.18,.8],[.42,0]]);
   off=[0,-.09*a,-.1*a];set('spine',-.22*a);set('chest',-.3*a,.2*a);set('head',-.35*a,-.2*a);
   for(const [k,s] of [['L',-1],['R',1]]){set('sh'+k,.45*a,0,s*.55*a);set('el'+k,-.9*a-.15)}
   feet={L:foot(-1,-.23,.08,-.14),R:foot(1,.25,-.2*a,.25)}}

 if(act=='pick'){ik=true;const a=kv(e,[[0,0],[.35,1],[.65,1],[1.05,0]]);
   off=[0,-.55*a,-.08*a];set('hips',.35*a);set('spine',.4*a);set('chest',.3*a);set('head',-.2*a);
   set('shL',-.25*a);set('elL',-.4);set('shR',-.9*a);set('elR',-.25-.2*a);
   feet={L:foot(-1,-.23,.18,-.14),R:foot(1,.23,-.2,.14,0,.5*a)}}

 if(act=='wave'){ik=true;const a=kv(e,[[0,0],[.45,1],[1.3,1],[1.8,0]]),w=sin((e-.45)*11)*kv(e,[[.3,0],[.55,1],[1.2,1],[1.4,0]]);
   off=[0,-.02,0];set('head',.04,.05,.06*a);set('chest',br*.014,.05*a);feet={L:foot(-1,-.23,0,-.12),R:foot(1,.23,0,.12)};
   // kohni neeche-bahar, hatheli saamne; forearm kohni se hilta hai
   hands.R={at:add(lerp3([.40,1.50,.03],[.60+.11*w,2.42-.02*abs(w),.20],a),[0,0,.3*sin(a*PI)]),
     f:unit(add(lerp3([.1,-1,.04],[.08+.4*w,1,.06],a),[0,0,.9*sin(a*PI)])),n:unit(lerp3([-1,0,0],[0,0,1],a)),pole:lerp3([.35,-.3,-1],[.55,-1,.05],a)};
   set('shL',0);set('elL',-.2)}

 if(act=='cheer'){ik=true;const a=kv(e,[[0,0],[.45,1],[1.35,1],[1.8,0]]),hop=abs(sin(e*7))*a;
   off=[0,.06*hop-.04*a,0];set('chest',-.1*a);set('head',-.2*a);
   for(const [k,s] of [['L',-1],['R',1]]){
     hands[k]={at:add(lerp3([s*.40,1.50,.03],[s*.54,2.64+.08*hop,.16],a),[0,0,.34*sin(a*PI)]),
       f:unit(add(lerp3([s*.1,-1,.04],[s*.1,1,.08],a),[0,0,.9*sin(a*PI)])),n:unit(lerp3([-s,0,0],[-s*.4,0,1],a)),pole:lerp3([s*.35,-.3,-1],[s,-.55,-.05],a)};fist(k,s,a)}
   feet={L:foot(-1,-.25,0,-.14,.04*hop),R:foot(1,.25,0,.14,.04*hop)}}

 if(act=='revive'){ // girna -> leta rehna -> uthna
   const lie=kv(e,[[0,0],[.45,1],[1.5,1],[2.3,0]]),sit=kv(e,[[1.5,0],[1.9,1],[2.4,0]]);
   off=[0,-1.42*lie,0];spin=-PI/2*lie;float=lie>.02?1:0;
   for(const [k,s] of [['L',-1],['R',1]]){set('sh'+k,-.2*sit,0,s*.5*lie);set('el'+k,-.2-.7*sit);set('hp'+k,-.7*sit,0,s*.05);set('kn'+k,1.3*sit+.05)}
   set('spine',.4*sit);set('head',.2*sit,.25*lie);if(e>.4&&e<1.3)q.lids=1}

 for(const [k,s] of [['L',-1],['R',1]]){q['sh'+k][2]-=s*open;q['hp'+k][2]+=-s*-stance*-1;q['an'+k][2]+=s*stance}
 return{q,off,spin,float,ik,feet,hands,flex}}

const quat=([x,y,z])=>{const c1=cos(x/2),c2=cos(y/2),c3=cos(z/2),s1=sin(x/2),s2=sin(y/2),s3=sin(z/2);return[s1*c2*c3+c1*s2*s3,c1*s2*c3-s1*c2*s3,c1*c2*s3+s1*s2*c3,c1*c2*c3-s1*s2*s3]};
function slerp(a,b,t){let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];const g=d<0?-1:1;const o=a.map((v,i)=>mix(v,b[i]*g,t)),l=hypot(...o);return o.map(v=>v/l)}
// ---- IK: target quaternions ----
function clavicle(P,tq){
 for(const [k,s] of [['L',-1],['R',1]]){const H=P.hands[k];let up,fwd;
  if(H){const at=H.cup?[0,2.4,.3]:H.at;up=clamp((at[1]-(2.05+P.off[1]))/.55);fwd=clamp((at[2]-.3)/.5)}
  else{const d=qrot(tq['sh'+k],unit(B['el'+k].l));up=clamp((d[1]+.75)/1.5);fwd=clamp(d[2])*.6}
  tq['cl'+k]=quat([0,-s*fwd*.2,s*up*(.27+.16*up)])}}
function solveIK(P,tq,hipPos){
 const W_={},world=b=>{if(W_[b.name])return W_[b.name];if(!b.p)return W_[b.name]={p:hipPos,q:tq[b.name]};const w=world(b.p);return W_[b.name]={p:add(w.p,qrot(w.q,b.l)),q:qm(w.q,tq[b.name])}};
 const reset=()=>{for(const k in W_)delete W_[k]};
 if(P.feet)for(const [k,s] of [['L',-1],['R',1]]){const F=P.feet[k];if(!F)continue;const hp=B['hp'+k],kn=B['kn'+k],an=B['an'+k];reset();
   const root_=world(hp).p,par=world(B.hips).q,r=ik2(root_,F.p,F.pole,kn.l,an.l,[0,0,1]);
   tq[hp.name]=qm(qc(par),r.up);tq[kn.name]=qm(qc(r.up),r.lo);
   tq[an.name]=qm(qc(r.lo),qm(quat([0,F.yaw,0]),quat([F.pitch,0,0])))}
 for(const [k,s] of [['L',-1],['R',1]]){const H=P.hands[k];if(!H)continue;const sh=B['sh'+k],el=B['el'+k],wr=B['wr'+k],fg=B['fg'+k];reset();
   const root_=world(sh).p,par=world(sh.p).q,f0=unit(fg.l),n0=[-s,0,0];let at=H.at,f=H.f,n=H.n;
   if(H.cup){ // cup seedha rahe; upar uthate waqt kinara seedha honthon par
     const h=world(B.head),mouth=add(h.p,qrot(h.q,[0,.012,.165])),axis=unit([0,cos(H.tip*.8),-sin(H.tip*.8)]);
     f=unit(lerp3(H.f0,[-1,.05,.12],H.up));f=unit(sub(f,mulv(axis,dot3(f,axis))));n=unit(cross(f,axis));
     const R=look(f0,n0,f,n),rim=sub(mouth,qrot(R,CUP_RIM));at=add(lerp3(H.at,rim,H.up),[0,0,sin(H.up*PI)*.1])}
   const r=ik2(root_,at,H.pole,el.l,wr.l,[0,0,-1]);let lo=r.lo,hand=look(f0,n0,f,n);
   // kalai ka marod aadha forearm me baant do (candy-wrapper nahi)
   const rel=qm(qc(lo),hand),ax=unit(wr.l),p=dot3(rel,ax),tw=unit4([ax[0]*p,ax[1]*p,ax[2]*p,rel[3]]);
   lo=qm(lo,slerp([0,0,0,1],tw,.6));
   tq[sh.name]=qm(qc(par),r.up);tq[el.name]=qm(qc(r.up),lo);tq[wr.name]=qm(qc(lo),hand)}
}
const unit4=a=>{const l=hypot(...a);return l<1e-6?[0,0,0,1]:a.map(v=>v/l)};
function compose(b,t){const [x,y,z,w]=b.q,m=b.m;m[0]=1-2*(y*y+z*z);m[1]=2*(x*y+w*z);m[2]=2*(x*z-w*y);m[3]=0;m[4]=2*(x*y-w*z);m[5]=1-2*(x*x+z*z);m[6]=2*(y*z+w*x);m[7]=0;m[8]=2*(x*z+w*y);m[9]=2*(y*z-w*x);m[10]=1-2*(x*x+y*y);m[11]=0;m[12]=t[0];m[13]=t[1];m[14]=t[2];m[15]=1}
const apply=(m,p)=>[0,1,2].map(r=>m[r]*p[0]+m[4+r]*p[1]+m[8+r]*p[2]+m[12+r]);
// spring physics: [bone, stiffness, damping, max doori, gravity]
const SPRINGS=[['hem',130,9,.07],['hair',260,11,.035],
 ['st1L',110,6,.09],['st1R',110,6,.09],['st2L',70,4,.16],['st2R',70,4,.16]].map(([n,k,c,m])=>({b:B[n],k,c,m,p:null,v:[0,0,0]}));
let root=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),jiggle=true;
// bone matrix -> dual quaternion (volume bachta hai, jod pichakte nahi)
function toDQ(o,i){const c=j=>[o[j*4],o[j*4+1],o[j*4+2]],r=unit4(mat2q(c(0),c(1),c(2))),d=qm([o[12],o[13],o[14],0],r);
 DQ.set(r,i*8);for(let k=0;k<4;k++)DQ[i*8+4+k]=d[k]*.5}
function solve(dt){
 for(const b of bones){const sp=SPRINGS.find(s=>s.b==b);compose(b,b.l.map((v,k)=>v+b.off[k]));
  const world=mul(b.p?b.p.world:root,b.m,b.world||(b.world=new Float32Array(16)));
  if(sp){const tgt=[world[12],world[13],world[14]];if(!sp.p||!jiggle){sp.p=tgt.slice();sp.v=[0,0,0]}
   else{const n=Math.ceil(dt/.004),h=dt/n;for(let i=0;i<n;i++)for(let k=0;k<3;k++){sp.v[k]+=((tgt[k]-sp.p[k])*sp.k-sp.v[k]*sp.c)*h;sp.p[k]+=sp.v[k]*h}
    let d=sp.p.map((v,k)=>v-tgt[k]),l=hypot(...d);if(l>sp.m){d=d.map(v=>v*sp.m/l);sp.p=tgt.map((v,k)=>v+d[k])}
    if(/^st/.test(b.name)&&sp.p[2]<tgt[2]-.012)sp.p[2]=tgt[2]-.012;   // strings chest ke andar na ghusein
    for(let k=0;k<3;k++)world[12+k]=sp.p[k]}}
  }
 for(const b of bones){const w=b.world,T=b.w,o=palette.subarray(b.i*16,b.i*16+16);o.set(w);for(let r=0;r<3;r++)o[12+r]=w[12+r]-(w[r]*T[0]+w[4+r]*T[1]+w[8+r]*T[2]);toDQ(o,b.i)}}
let act='idle',t0=0,clock=0;
const hipsRest=B.hips.l.slice();let hipsNow=hipsRest.slice(),flashOn=false;
function step(dt,snap){clock+=dt;const P=pose(act,clock,clock-t0),fast=act!='idle'&&act!='pose'&&act!='sip',k=snap?1:1-exp(-dt*(fast?24:9));
 const tq={};for(const b of bones)tq[b.name]=quat(P.q[b.name]);
 const hipT=add(hipsRest,P.off);clavicle(P,tq);
 if(P.ik||P.feet||Object.keys(P.hands).length)solveIK(P,tq,hipT);
 for(const b of bones)if(!/^lid/.test(b.name))b.q=slerp(b.q,tq[b.name],k);
 const shut=P.q.lids||(clock%3.7)<.13;for(const n of ['lidL','lidR'])B[n].q=quat([shut?1.0:0,0,0]);
 root.set([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
 let want=hipT;
 if(!P.ik){ // walk/run: nichla pair zameen par
   B.hips.l=hipsRest.slice();for(const b of bones){compose(b,b.l);mul(b.p?b.p.world:root,b.m,b.world||(b.world=new Float32Array(16)))}
   let low=9;for(const [n,s] of [['anL',-1],['anR',1]]){const a=B[n];for(const z of [-40,88]){const p=apply(a.world,[(s*(z>0?132:120))/S-a.w[0],(1565-1564)/S-a.w[1],z/S-a.w[2]]);low=min(low,p[1])}}
   want=[hipsRest[0]+P.off[0],hipsRest[1]-low*(1-P.float)+P.off[1],hipsRest[2]+P.off[2]]}
 hipsNow=lerp3(hipsNow,want,snap?1:1-exp(-dt*(fast?28:10)));B.hips.l=hipsNow.slice();
 if(P.spin){const c=B.hips.l[1]+.1,cs=cos(P.spin),sn=sin(P.spin);root.set([1,0,0,0,0,cs,sn,0,0,-sn,cs,0,0,c*(1-cs),-c*sn,1])}
 solve(dt||.001);
}
const mul=(a,b,o=new Float32Array(16))=>{for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o};
const palette=new Float32Array(16*bones.length),DQ=new Float32Array(8*bones.length),meshes=[];
// motion.js (smooth movement + hathiyar) isi skeleton aur IK ko use karta hai
const kit={bones,B,pose,quat,slerp,qm,qc,clavicle,solveIK,solve,foot,hipsRest,compose,mul,
 root(spin,hipY){root.set([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);if(spin){const c=hipY+.1,cs=cos(spin),sn=sin(spin);root.set([1,0,0,0,0,cs,sn,0,0,-sn,cs,0,0,c*(1-cs),-c*sn,1])}}};
return{bones,B,palette,kit,
 set(a){if(a!==act){act=a;t0=clock}},
 step(dt,elapsed){if(elapsed!==undefined)t0=clock+dt-elapsed;step(dt)}};
}
