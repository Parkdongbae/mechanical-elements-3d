import C from 'clipper-lib';
import S10 from './step10.json';
const K=1000,PI=Math.PI,TAU=2*PI,D=PI/180;
export const T=6, GAP=1, P=T+GAP, CAP=4;           // 판 두께, 판 사이, 층 간격, 멈춤 단추
const PF=8.5,COL=17, AX=13, BORE=13.4, CAX=16, CCOL=21, CBORE=16.4, PIN=14, SLOT=14.6, SKEW=5.35;
const sin=Math.sin,cos=Math.cos,hyp=Math.hypot,at2=Math.atan2;
/* ---------- 2D 도형 ---------- */
const toC=ps=>ps.map(p=>p.map(([x,y])=>({X:Math.round(x*K),Y:Math.round(y*K)})));
const fromC=ps=>ps.map(p=>p.map(o=>[o.X/K,o.Y/K])).filter(p=>p.length>2);
const op=(t,a,b)=>{const c=new C.Clipper(),s=new C.Paths();if(a.length)c.AddPaths(toC(a),C.PolyType.ptSubject,true);if(b&&b.length)c.AddPaths(toC(b),C.PolyType.ptClip,true);c.Execute(t,s,C.PolyFillType.pftNonZero,C.PolyFillType.pftNonZero);return fromC(C.Clipper.CleanPolygons(s,4))};
export const U=(...a)=>op(C.ClipType.ctUnion,a.flat());
export const X=(a,...b)=>op(C.ClipType.ctDifference,a,b.flat());
export const I=(a,b)=>op(C.ClipType.ctIntersection,a,b);
export const off=(a,d)=>{const o=new C.ClipperOffset(2,20),s=new C.Paths();o.AddPaths(toC(a),C.JoinType.jtRound,C.EndType.etClosedPolygon);o.Execute(s,d*K);return fromC(s)};
export const area=a=>a.reduce((s,p)=>s+p.reduce((t,[x,y],i)=>{const q=p[(i+1)%p.length];return t+(x*q[1]-q[0]*y)/2},0),0);
export const xf=(a,r=0,x=0,y=0)=>{const c=cos(r),s=sin(r);return a.map(p=>p.map(([u,v])=>[u*c-v*s+x,u*s+v*c+y]))};
export const circ=(x,y,r,n)=>{n=n||Math.max(20,Math.min(96,Math.round(r*3)));return [Array.from({length:n},(_,i)=>[x+r*cos(TAU*i/n),y+r*sin(TAU*i/n)])]};
export const rect=(x0,y0,x1,y1,r=0)=>{let p=[[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]];if(x1<x0||y1<y0)p=[p[0].map(([x,y])=>[x,y])].map(q=>area([q])<0?q.reverse():q);r=Math.min(r,Math.abs(x1-x0)/2-.05,Math.abs(y1-y0)/2-.05);return r>0?off(off(p,-r),r):p};
export const bar=(x0,y0,x1,y1,w)=>{const a=at2(y1-y0,x1-x0),n=14,p=[];for(let i=0;i<=n;i++)p.push([x1+w/2*cos(a-PI/2+PI*i/n),y1+w/2*sin(a-PI/2+PI*i/n)]);for(let i=0;i<=n;i++)p.push([x0+w/2*cos(a+PI/2+PI*i/n),y0+w/2*sin(a+PI/2+PI*i/n)]);return [p]};
const pol=(r,a)=>[r*cos(a),r*sin(a)];
export const outers=a=>{const c=new C.Clipper(),t=new C.PolyTree();c.AddPaths(toC(a),C.PolyType.ptSubject,true);c.Execute(C.ClipType.ctUnion,t,C.PolyFillType.pftNonZero,C.PolyFillType.pftNonZero);return C.JS.PolyTreeToExPolygons(t).map(e=>({o:fromC([e.outer])[0],h:fromC(e.holes||[])})).filter(e=>e.o)};
/* ---------- 톱니 ---------- */
function gear(n,m){const r=n*m/2,rb=r*cos(20*D),ra=r+m,rf=r-1.25*m,inv=a=>Math.tan(a)-a,half=PI/2/n+inv(20*D)-.12/r,p=[];
 for(let i=0;i<n;i++){const c=TAU*i/n,L=[];for(let k=0;k<=6;k++){const q=Math.max(rb,rf)+(ra-Math.max(rb,rf))*k/6,al=Math.acos(Math.min(1,rb/q));L.push([q,half-inv(al)])}
  p.push(pol(rf,c-PI/n*.98));p.push(pol(rf,c-L[0][1]-.3*m/r*.3));L.forEach(([q,h])=>p.push(pol(q,c-h)));L.reverse().forEach(([q,h])=>p.push(pol(q,c+h)));p.push(pol(rf,c+L[L.length-1][1]+.3*m/r*.3))}
 return U([p])}
function saw(n,r){const p=[],rr=r-Math.min(7,r*.22);for(let i=0;i<n;i++){p.push(pol(rr,TAU*i/n-.05));p.push(pol(r,TAU*i/n));for(let k=1;k<6;k++)p.push(pol(r-(r-rr)*k/6,TAU*i/n+(TAU/n-.05)*k/6))}return [p]}
function geneva(n,Cc){const a=Cc*sin(PI/n),b=Cc*cos(PI/n),rl=a-PIN/2-2.5;let s=circ(0,0,b,140);for(let i=0;i<n;i++){const t=TAU*i/n;s=X(s,bar(...pol(Cc-a-.6,t),...pol(b+20,t),SLOT));s=X(s,circ(...pol(Cc,t+PI/n),rl+.35,120))}
 s=off(off(s,-1.3),1.3);const lock=X(circ(0,0,rl,120),xf(circ(Cc,0,b+.9,160),0));return {a,b,rl,star:s,lock}}
/* ---------- 꾸미기 도형 ---------- */
function bez(d){ // 간단한 SVG path: M L H V C S Q T A Z (대소문자)
 const t=d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g)||[],out=[];let p=[],x=0,y=0,c='',i=0,L=null;const n=()=>+t[i++],flag=()=>{const v=t[i];if(v&&v.length>1&&/^[01]/.test(v)){t[i]=v.slice(1);return +v[0]}return n()};
 while(i<t.length){if(/[a-zA-Z]/.test(t[i]))c=t[i++];const l=c===c.toLowerCase(),ox=l?x:0,oy=l?y:0;
  switch(c.toUpperCase()){case'M':if(p.length)out.push(p);x=ox+n();y=oy+n();p=[[x,y]];c=l?'l':'L';break;case'L':x=ox+n();y=oy+n();p.push([x,y]);break;case'H':x=ox+n();p.push([x,y]);break;case'V':y=oy+n();p.push([x,y]);break;
  case'C':case'S':{const S=c.toUpperCase()==='S',a=[x,y],r=S&&L&&L[0]==='C'?[2*x-L[1],2*y-L[2]]:[x,y],q=S?[...r,ox+n(),oy+n(),ox+n(),oy+n()]:[ox+n(),oy+n(),ox+n(),oy+n(),ox+n(),oy+n()];for(let k=1;k<=12;k++){const s=k/12,u=1-s;p.push([u*u*u*a[0]+3*u*u*s*q[0]+3*u*s*s*q[2]+s*s*s*q[4],u*u*u*a[1]+3*u*u*s*q[1]+3*u*s*s*q[3]+s*s*s*q[5]])}x=q[4];y=q[5];L=['C',q[2],q[3]];continue}
  case'Q':case'T':{const a=[x,y],r=c.toUpperCase()==='T'?(L&&L[0]==='Q'?[2*x-L[1],2*y-L[2]]:[x,y]):[ox+n(),oy+n()],q=[...r,ox+n(),oy+n()];for(let k=1;k<=10;k++){const s=k/10,u=1-s;p.push([u*u*a[0]+2*u*s*q[0]+s*s*q[2],u*u*a[1]+2*u*s*q[1]+s*s*q[3]])}x=q[2];y=q[3];L=['Q',q[0],q[1]];continue}
  case'A':{let rx=Math.abs(n()),ry=Math.abs(n());const f=n()*D,lg=flag(),sw=flag(),x2=ox+n(),y2=oy+n(),co=cos(f),si=sin(f),dx=(x-x2)/2,dy=(y-y2)/2,u=co*dx+si*dy,v=-si*dx+co*dy;if(rx&&ry&&(u||v)){const la=u*u/rx/rx+v*v/ry/ry;if(la>1){rx*=Math.sqrt(la);ry*=Math.sqrt(la)}const m=(lg===sw?-1:1)*Math.sqrt(Math.max(0,(rx*rx*ry*ry-rx*rx*v*v-ry*ry*u*u)/(rx*rx*v*v+ry*ry*u*u))),cu=m*rx*v/ry,cv=-m*ry*u/rx,mx=co*cu-si*cv+(x+x2)/2,my=si*cu+co*cv+(y+y2)/2,t0=at2((v-cv)/ry,(u-cu)/rx);let dt=at2((-v-cv)/ry,(-u-cu)/rx)-t0;if(sw&&dt<0)dt+=TAU;if(!sw&&dt>0)dt-=TAU;const N=Math.max(4,Math.ceil(Math.abs(dt)/.15));for(let k=1;k<N;k++){const w=t0+dt*k/N,e=rx*cos(w),g=ry*sin(w);p.push([mx+co*e-si*g,my+si*e+co*g])}}p.push([x2,y2]);x=x2;y=y2;break}
  case'Z':if(p.length){out.push(p);p=[];}c='';break;default:throw Error(`path에서 "${c}" 명령은 쓸 수 없어요 (M L H V C S Q T A Z만 가능)`)}L=null}
 if(p.length)out.push(p);return out}
export function shape(s){let g;const w=s.w||10,h=s.h||w;switch(s.shape){
 case'circle':g=circ(0,0,(s.d||2*s.r||10)/2);break;case'ellipse':g=circ(0,0,50).map(p=>p.map(([x,y])=>[x/100*w,y/100*h]));break;
 case'rect':g=rect(-w/2,-h/2,w/2,h/2,s.round||0);break;case'poly':{const q=s.points.map(p=>[+p[0],+p[1]]);if(q.length===2)g=bar(...q[0],...q[1],Math.max(1.6,2*(s.round||0)));else g=[q];break}case'path':g=bez(s.d);if(!/z/i.test(s.d)&&(s.w||s.stroke)){const W=+(s.w||s.stroke);g=U(...g.flatMap(p=>p.slice(1).map((q,i)=>bar(...p[i],...q,W))))}break;
 case'star':{const n=s.n||5,R=(s.d||20)/2;g=[Array.from({length:2*n},(_,i)=>pol(i%2?R*(s.inner||.45):R,PI/2+PI*i/n))];break}
 case'bar':g=bar(...s.from,...s.to,s.w||6);break;default:throw Error(`모르는 도형: "${s.shape}"`)}
 g=g.map(p=>area([p])<0?[...p].reverse():p);if(s.round&&s.shape==='poly')g=off(off(g,-s.round),s.round);
 const k=s.scale||1;g=g.map(p=>p.map(([x,y])=>[x*k*(s.flip?-1:1),y*k]));if(s.flip)g=g.map(p=>[...p].reverse());
 return xf(U(g),(s.rot||0)*D,...(s.at||[0,0]))}
const ALL={crank:'손잡이',gear:'기어',friction:'마찰 바퀴',belt:'벨트 바퀴',step:'간헐 바퀴',ratchet:'래칫 바퀴',swing:'급속 귀환 지레',yoke:'홈 요크',slider:'크랭크와 미끄럼 막대',fourbar:'네 막대 링크',cam:'캠과 막대',tongs:'레이지 통즈'};
/* ---------- 조립 ---------- */
export function build(J){
 const err=[],warn=[],parts=[],nodes={},pairs=new Set(),pend=[];const board=Object.assign({w:240,h:180},J.board||{});
 const list=(J.mechanisms||[]);if(!list.length||list[0].type!=='crank')throw Error('mechanisms의 첫 번째는 type이 "crank"인 손잡이여야 해요.');
 const add=o=>{o.id=o.id||`p${parts.length}`;parts.push(o);return o};
 const ok=(a,b)=>{pairs.add(a+'|'+b);pairs.add(b+'|'+a)};
 const num=(m,k,d,lo,hi)=>{let v=m[k]===undefined?d:+m[k];if(!isFinite(v))throw Error(`${m.id}: ${k} 값이 숫자가 아니에요.`);if(v<lo||v>hi){warn.push(`${m.id}: ${k}=${v}은(는) 쓸 수 있는 범위(${lo}~${hi})를 벗어나 ${Math.min(hi,Math.max(lo,v))}(으)로 바꿨어요.`);v=Math.min(hi,Math.max(lo,v))}return v};
 const rotor=(m,x,y,z,ang,crank)=>{const R={id:m.id,kind:'rot',x,y,zb:z,top:z,ang,plates:[],crank,name:m.name||ALL[m.type],color:m.color,pin:null,fz:null};nodes[m.id]=R;return R};
 const plate=(R,poly,what,o={})=>{const z=R.plates.length?R.top+GAP:R.zb,r=Math.sqrt(Math.max(...poly.flat().map(([a,b])=>a*a+b*b)));const p={poly,z,what,r,...o};R.plates.push(p);R.top=z+(o.t||T);return p};
 const need=m=>{const R=nodes[m.driver||'crank'];if(!R)throw Error(`${m.id}: driver "${m.driver}"을(를) 찾지 못했어요. 먼저 만든 부품의 id를 쓰세요.`);if(R.kind!=='rot')throw Error(`${m.id}: driver "${m.driver}"은(는) 도는 부품이 아니에요.`);if(R.fz!==null)throw Error(`${m.id}: "${R.id}"에 막대를 단 뒤에는 바퀴를 더 붙일 수 없어요. 바퀴를 쓰는 부품(gear, friction, belt, step, cam)을 목록에서 먼저 적으세요.`);return R};
 const arm=m=>{const R=nodes[m.driver||'crank'];if(!R||R.kind!=='rot')throw Error(`${m.id}: driver "${m.driver}"은(는) 도는 부품이어야 해요.`);
  if(R.fz===null){if(!R.plates.length||R.own)plate(R,circ(0,0,R.pinR+11),'크랭크 판');R.fz=R.top+CAP+2.5}const z=R.fz;R.fz+=PF;if(!R.pin)R.pin={r:R.pinR,ph:R.pinPh};R.pin.z1=R.fz;return [R,z,t=>{const a=R.ang(t)+R.pin.ph;return [R.x+R.pin.r*cos(a),R.y+R.pin.r*sin(a)]}]};
 const pivots=[];const pivot=(id,x,y,z0,z1,own,crank,name)=>pivots.push({id,x,y,z0,z1,own,crank,name});
 const hub=(poly,x,y,b)=>X(poly,circ(x,y,b/2));
 const turn=J.turn==='ccw'?1:-1;
 for(const [i,m0] of list.entries()){const m={...m0};m.id=m.id||(i?m.type+i:'crank');if(nodes[m.id])throw Error(`id "${m.id}"이(가) 두 번 나와요.`);if(!ALL[m.type])throw Error(`모르는 type "${m.type}". 쓸 수 있는 것: ${Object.keys(ALL).join(', ')}`);
  const name=m.name||ALL[m.type];const rotInit=R=>{R.pinR=num(m,'pin',R.crank?24:16,12,45);R.pinPh=(+m.pinAngle||0)*D};
  if(m.type==='crank'){const R=rotor(m,...(m.at||[-50,70]),8,t=>turn*t,true);rotInit(R);continue}
  if(['gear','friction','belt'].includes(m.type)){const R=need(m);let r1,r2,x,y,f;const dir=(m.dir===undefined?0:+m.dir)*D;
   if(m.type==='gear'){const mod=num(m,'module',2.5,2,4),a=num(m,'driverTeeth',20,12,48),b=num(m,'teeth',20,12,60);r1=a*mod/2;r2=b*mod/2;const d=r1+r2+.15;x=R.x+d*cos(dir);y=R.y+d*sin(dir);
     const bm=(R.crank?CBORE:BORE)/2+4;if(r1-1.25*mod<bm||r2-1.25*mod<BORE/2+4)throw Error(`${m.id}: 기어가 작아서 축 구멍을 뚫으면 살이 얇아져요. driverTeeth는 ${Math.ceil((bm+1.25*mod)*2/mod)} 이상, teeth는 ${Math.ceil((BORE/2+4+1.25*mod)*2/mod)} 이상으로 하세요(module ${mod}).`);const pa=plate(R,gear(a,mod),`기어 ${a}이`);const Q=rotor(m,x,y,pa.z,t=>dir+PI-PI/b+(dir-R.ang(t))*a/b);rotInit(Q);plate(Q,gear(b,mod),`기어 ${b}이`);ok(R.id,m.id);f=a/b}
   else if(m.type==='friction'){r1=num(m,'driverR',25,15,60);r2=num(m,'r',35,15,70);x=R.x+(r1+r2)*cos(dir);y=R.y+(r1+r2)*sin(dir);const pa=plate(R,circ(0,0,r1-.1),`V자 돌기 바퀴 반지름 ${r1}`,{vee:1});const Q=rotor(m,x,y,pa.z,t=>-(R.ang(t))*r1/r2);rotInit(Q);plate(Q,circ(0,0,r2-.1),`V자 홈 바퀴 반지름 ${r2}`,{vee:-1});ok(R.id,m.id);warn.push(`${name}: 마찰로 돌기 때문에 미끄러질 수 있어요. 두 바퀴가 꼭 눌리게 하고, 칸을 정확히 맞춰야 하는 곳에는 쓰지 마세요.`)}
   else{r1=num(m,'driverR',18,12,50);r2=num(m,'r',30,12,60);[x,y]=m.at||[R.x+90,R.y];const d=hyp(x-R.x,y-R.y);if(d<r1+r2+6)throw Error(`${m.id}: 두 벨트 바퀴가 너무 가까워요(축 사이 ${d.toFixed(0)}mm, 최소 ${(r1+r2+6).toFixed(0)}mm).`);const pa=plate(R,circ(0,0,r1),`벨트 바퀴 반지름 ${r1}`,{groove:1});const s=m.cross?-1:1;const Q=rotor(m,x,y,pa.z,t=>s*R.ang(t)*r1/r2);rotInit(Q);plate(Q,circ(0,0,r2),`벨트 바퀴 반지름 ${r2}`,{groove:1});Q.belt={a:[R.x,R.y,r1],b:[x,y,r2],cross:!!m.cross,z:pa.z+T/2};warn.push(`${name}: 고무줄 둘레는 약 ${(2*Math.sqrt(d*d-(m.cross?(r1+r2)**2:(r1-r2)**2))+PI*(r1+r2)).toFixed(0)}mm보다 10%쯤 짧은 것을 쓰세요.`)}
   continue}
  if(m.type==='step'){const R=need(m),n=+m.n||10,dir=(+m.dir||0)*D;let x,y;
   if(n===10){const d=70;x=R.x+d*cos(dir);y=R.y+d*sin(dir);const ph=(+m.phase||0)*D,pa=plate(R,xf([S10.wheel],ph),'톱니 하나 바퀴');const tab=S10.tab,end=tab[tab.length-1][1];
     const F=t=>{let a=(R.ang(t)+ph-dir)/D;const k=Math.round(a/360),c=a-360*k;let v;if(c>=40)v=0;else if(c<=-40)v=36;else{const q=(40-c)/.5,i0=Math.min(tab.length-2,Math.floor(q));v=(tab[i0][1]+(tab[i0+1][1]-tab[i0][1])*(q-i0))*36/end}return dir+(-k*36+v)*D};
     const Q=rotor(m,x,y,pa.z,F);rotInit(Q);plate(Q,[S10.star],'홈 10개 바퀴')}
   else if(n>=4&&n<=6){const d=num(m,'dist',70,55,90),g=geneva(n,d);x=R.x+d*cos(dir);y=R.y+d*sin(dir);const ph=(+m.phase||0)*D;plate(R,circ(0,0,g.a+PIN/2+4),'받침 원판');const q=plate(R,U(xf(g.lock,ph),circ(...pol(g.a,ph),PIN/2)),'잠금 원판과 핀');q.z-=GAP;R.top-=GAP;
     const F=t=>{const a=R.ang(t)+ph-dir,k=Math.round(a/TAU),c=a-TAU*k,lim=PI/2-PI/n;let v;if(c>=lim)v=0;else if(c<=-lim)v=TAU/n;else v=PI/n-at2(g.a*sin(c),d-g.a*cos(c));return dir+PI+(-k*TAU/n+v)+ -PI/n};
     const Q=rotor(m,x,y,q.z+.6,F);rotInit(Q);plate(Q,g.star,`홈 ${n}개 제네바 바퀴`,{t:T-1})}
   else throw Error(`${m.id}: step의 n은 4, 5, 6, 10만 쓸 수 있어요.`);ok(R.id,m.id);continue}
  if(m.type==='cam'){const R=need(m),dir=(m.dir===undefined?90:+m.dir)*D,lift=num(m,'lift',16,4,30),r0=num(m,'base',20,15,40),nr=5,prof=m.profile||'heart',lobes=Math.round(num(m,'lobes',1,1,6));
   const f=a=>{a=((a%TAU)+TAU)%TAU;switch(prof){case'heart':{const s=Math.abs(a/PI-1);return lift*(1-s)}case'round':return lift*(1-cos(a*lobes))/2;case'snail':{const s=a/TAU;return lift*(s<.9?s/.9:(1-s)/.1)}case'dwell':return a<PI*.5||a>PI*1.5?0:lift*(1+cos((a-PI)*2))/2;default:throw Error(`${m.id}: profile은 heart, round, snail, dwell 중 하나예요.`)}};
   const N=360,pc=[Array.from({length:N},(_,k)=>pol(r0+nr+f(TAU*k/N),TAU*k/N))];const pol2=off(pc,-nr);const ph=(+m.phase||0)*D,pa=plate(R,xf(pol2,ph),`캠(${prof})`);
   const len=num(m,'length',60,25,160),y0=r0+nr;const at=t=>[R.x+(y0+f(dir-R.ang(t)-ph))*cos(dir),R.y+(y0+f(dir-R.ang(t)-ph))*sin(dir)];
   const n=nodes[m.id]={id:m.id,kind:'slide',name,dir,at,z:pa.z,top:pa.z+T,len,x0:y0,rng:[y0,y0+lift],ox:R.x,oy:R.y,color:m.color};
   add({id:m.id+':rod',node:m.id,name:`${name} 막대`,poly:U(circ(0,0,nr),rect(0,-5,len,5,1)),z:pa.z,t:T,pose:t=>[dir,...at(t)],color:m.color||'#f2994a',flat:1});ok(R.id,m.id);guides(n,m);if(sin(dir)<.5)warn.push(`${name}: 막대가 위쪽으로 서 있지 않아서, 캠으로 되돌아오게 하려면 고무줄이 필요해요.`);continue}
  if(m.type==='yoke'||m.type==='slider'){const [R,z,pin]=arm(m),dir=(m.dir===undefined?90:+m.dir)*D,len=num(m,'length',60,20,170),r=R.pin.r,c=cos(dir),s=sin(dir);
   if(m.type==='yoke'){const at=t=>{const [px,py]=pin(t),q=(px-R.x)*c+(py-R.y)*s;return [R.x+q*c,R.y+q*s]};const w=r+PIN/2+1;const po=X(U(rect(-12,-w-6,12,w+6,5),rect(8,-5,12+len,5,1)),bar(0,-w+SLOT/2-.5,0,w-SLOT/2+.5,SLOT));
     nodes[m.id]={id:m.id,kind:'slide',name,dir,at,z,top:z+T,len:12+len,x0:0,rng:[-r,r],ox:R.x,oy:R.y,clear:Math.max(r+14,Math.max(...R.plates.map(p=>p.r))+1),color:m.color};add({id:m.id+':rod',node:m.id,name:`${name} 틀`,poly:po,z,t:T,pose:t=>[dir,...at(t)],color:m.color||'#f2994a',flat:1})}
   else{const L=num(m,'rod',Math.max(60,r*2.6),r+15,160),z2=R.fz;R.fz+=PF;const q=t=>{const [px,py]=pin(t),u=(px-R.x)*c+(py-R.y)*s,v=-(px-R.x)*s+(py-R.y)*c;return [u+Math.sqrt(L*L-v*v),v]};const at=t=>{const [u]=q(t);return [R.x+u*c,R.y+u*s]};
     add({id:m.id+':con',node:m.id,name:`${name} 연결봉`,poly:X(bar(0,0,L,0,20),circ(0,0,SLOT/2),circ(L,0,SLOT/2)),z,t:T,pose:t=>{const [px,py]=pin(t),[ax,ay]=at(t);return [at2(ay-py,ax-px),px,py]},color:'#e0b04a',flat:1});
     R.pin.z1=z+P;nodes[m.id]={id:m.id,kind:'slide',name,dir,at,z:z2,top:z2+T,len,x0:0,rng:[L-r,L+r],ox:R.x,oy:R.y,clear:L-r+11,clearFrom:1,color:m.color};
     add({id:m.id+':rod',node:m.id,name:`${name} 미끄럼 막대`,poly:X(U(rect(0,-5,len,5,2),circ(0,0,11)),circ(0,0,PIN/2+.1)),z:z2,t:T,pose:t=>[dir,...at(t)],color:m.color||'#f2994a',flat:1});add({id:m.id+':jp',node:m.id,name:`${name} 이음 핀`,poly:circ(0,0,PIN/2),z:z,t:z2-z+T,extra:[{poly:circ(0,0,10),z:z-2,t:2}],pose:t=>[0,...at(t)],color:'#eee',joint:1,cap:z-2})}
   guides(nodes[m.id],m);continue}
  if(m.type==='swing'){const [R,z,pin]=arm(m),r=R.pin.r,pd=(m.pivotDir===undefined?90:+m.pivotDir)*D,mr=Math.max(...R.plates.map(p=>p.r)),dist=num(m,'dist',Math.max(r+28,mr+10.5),r+27,r+90),px=R.x+dist*cos(pd),py=R.y+dist*sin(pd),al=num(m,'arm',60,0,150),aa=(+m.armAngle||0)*D;
   const A=t=>{const [x,y]=pin(t);return at2(y-py,x-px)},rest=at2(R.y-py,R.x-px);const s0=dist-r-12-SLOT/2+SLOT/2,s1=dist+r+12;let po=X(U(bar(0,0,s1+3,0,24),bar(0,0,...pol(Math.max(1,al),aa-rest),16)),bar(Math.max(s0,18.5),0,s1-3,0,SLOT));po=hub(U(po,X(circ(0,0,13),[])),0,0,BORE);
   po=X(po,bar(Math.max(s0,18.5),0,s1-3,0,SLOT));const tip=pol(al,aa-rest);nodes[m.id]={id:m.id,kind:'arm',name,x:px,y:py,z,top:z+T,ang:A,tip,tipAng:aa-rest,color:m.color};
   add({id:m.id+':arm',node:m.id,name,poly:po,z,t:T,pose:t=>[A(t),px,py],color:m.color||'#f2994a',flat:1});pivot(m.id,px,py,z,z+T,[m.id+':arm'],0,name);const g=2*Math.acos(r/dist)/D;warn.push(`${name}: 갈 때와 올 때의 빠르기 비는 약 ${((360-g)/g).toFixed(2)} : 1, 흔들리는 폭은 ±${(Math.asin(r/dist)/D).toFixed(0)}°예요.`);continue}
  if(m.type==='fourbar'){const [R,z,pin]=arm(m),r=R.pin.r,[qx,qy]=m.pivot||[R.x+90,R.y+10],d=hyp(qx-R.x,qy-R.y),L=num(m,'rod',d,30,200),b=num(m,'rocker',45,28,140),s=[r,L,b,d].sort((a,b)=>a-b);
   if(r!==s[0]||s[0]+s[3]>s[1]+s[2]-3)throw Error(`${m.id}: 이 길이로는 손잡이가 한 바퀴 돌지 못해요(크랭크 ${r}, 막대 ${L}, 흔들이 ${b}, 축 사이 ${d.toFixed(0)}). "가장 짧은 것 + 가장 긴 것"이 "나머지 둘의 합"보다 3mm 이상 작아야 하고, 크랭크가 가장 짧아야 해요.`);
   const sg=m.flip?-1:1,B=t=>{const [px,py]=pin(t),e=hyp(qx-px,qy-py),a=at2(qy-py,qx-px),g=Math.acos(Math.max(-1,Math.min(1,(L*L+e*e-b*b)/(2*L*e))));return [px+L*cos(a+sg*g),py+L*sin(a+sg*g)]};const A=t=>{const [px,py]=pin(t),[x,y]=B(t);return at2(y-py,x-px)};const z2=R.fz;R.fz+=PF;R.pin.z1=z+P;const cp=m.point||[L/2,0];
   let po=bar(0,0,L,0,20);if(hyp(cp[1],Math.max(0,cp[0]-L,-cp[0]))>6)po=U(po,bar(Math.max(8,Math.min(L-8,cp[0])),0,cp[0],cp[1],12));
   add({id:m.id+':con',node:m.id,name:`${name} 긴 막대`,poly:X(po,circ(0,0,SLOT/2),circ(L,0,SLOT/2)),z,t:T,pose:t=>{const [px,py]=pin(t);return [A(t),px,py]},color:m.color||'#f2994a',flat:1});
   add({id:m.id+':rok',node:m.id,name:`${name} 흔들이`,poly:X(bar(0,0,b,0,24),circ(0,0,BORE/2),circ(b,0,PIN/2+.1)),z:z2,t:T,pose:t=>{const [x,y]=B(t);return [at2(y-qy,x-qx),qx,qy]},color:'#e0b04a',flat:1});
   add({id:m.id+':jp',node:m.id,name:`${name} 이음 핀`,poly:circ(0,0,PIN/2),z:z,t:z2-z+T,extra:[{poly:circ(0,0,10),z:z-2,t:2}],pose:t=>[0,...B(t)],color:'#eee',joint:1,cap:z-2});pivot(m.id,qx,qy,z2,z2+T,[m.id+':rok'],0,`${name} 흔들이`);
   nodes[m.id]={id:m.id,kind:'link',name,z,top:z+T,figZ:z2+T+.5,pin,ang:A,point:cp,color:m.color};continue}
  if(m.type==='ratchet'){const [R,z,pin]=arm(m),n=Math.round(num(m,'teeth',10,6,16)),rw=num(m,'r',34,26,50),[qx,qy]=m.at||[R.x+95,R.y],d=hyp(qx-R.x,qy-R.y),pit=TAU/n,sw=pit*1.35,Ra=R.pin.r/sin(sw/2),z0=z;
   if(Ra>d*.8||Ra<rw+10)throw Error(`${m.id}: 래칫 팔 길이가 맞지 않아요(계산한 팔 ${Ra.toFixed(0)}mm, 가능한 범위 ${rw+10}~${(d*.8).toFixed(0)}mm). pin(지금 ${R.pin.r})이나 teeth(지금 ${n})를 바꾸세요: 팔 = pin ÷ sin(243÷teeth°).`);
   const L=Math.sqrt(d*d-Ra*Ra),sg=m.flip?-1:1;const B=t=>{const [px,py]=pin(t),e=hyp(qx-px,qy-py),a=at2(qy-py,qx-px),g=Math.acos(Math.max(-1,Math.min(1,(L*L+e*e-Ra*Ra)/(2*L*e))));return [px+L*cos(a+sg*g),py+L*sin(a+sg*g)]};const W=t=>{const [x,y]=B(t);return at2(y-qy,x-qx)};
   // 흔들이 각의 최대/최소
   let lo=1e9,hi=-1e9,tl=0,th=0;const w0=W(0),un=t=>{let a=W(t)-w0;a=((a+PI)%TAU+TAU)%TAU-PI;return a};for(let k=0;k<720;k++){const t=TAU*k/720,a=un(t);if(a<lo){lo=a;tl=t}if(a>hi){hi=a;th=t}}
   const rp=rw+9,dl=13/rp,OFS=.05+1.6/rw;const F=t=>{const k=Math.floor((t-tl)/TAU),u=t-tl-TAU*k,up=((th-tl)%TAU+TAU)%TAU;const a=un(t);let v=u<=up?Math.max(0,a-(hi-pit)):pit;return w0+hi+(k*pit+v-pit)+dl+OFS};
   const zA=z,zW=zA-P;const wz=zW;const Q=rotor(m,qx,qy,wz,t=>F(t));rotInit(Q);plate(Q,saw(n,rw),`래칫 바퀴 ${n}이`);Q.top=zA+T+.4;R.fz=Math.max(R.fz,zA+P);R.pin.z1=zA+P;
   add({id:m.id+':arm',node:m.id,name:`${name} 흔들 팔`,poly:hub(U(bar(0,0,Ra,0,20),circ(0,0,16.5)),0,0,22),z:zA,t:T,pose:t=>[W(t),qx,qy],color:'#e0b04a',flat:1,hole:[Ra,0,SLOT]});
   parts[parts.length-1].poly=X(parts[parts.length-1].poly,circ(Ra,0,PIN/2+.1),circ(rp,0,SKEW/2));
   add({id:m.id+':con',node:m.id,name:`${name} 연결봉`,poly:X(bar(0,0,L,0,20),circ(0,0,SLOT/2),circ(L,0,SLOT/2)),z:zA+P,t:T,pose:t=>{const [px,py]=pin(t),[x,y]=B(t);return [at2(y-py,x-px),px,py]},color:'#f2994a',flat:1});R.fz=zA+P+PF+1;R.pin.z1=R.fz;
   add({id:m.id+':jp',node:m.id,name:`${name} 이음 핀`,poly:circ(0,0,PIN/2),z:zA,t:P+T+.5,extra:[{poly:circ(0,0,10),z:zA+P+T+.5,t:2}],pose:t=>[0,...B(t)],color:'#eee',joint:1,cap:zA-2});
   // 폴: 팔 끝의 핀에 매달려 톱니를 민다
   const sawR=a=>{a=((a%pit)+pit)%pit;const rr=rw-Math.min(7,rw*.22);return a>pit-.05?rr+(rw-rr)*(a-pit+.05)/.05:rw-(rw-rr)*a/(pit-.05)};const top=a=>{let q=0;for(let k=-3;k<=3;k++)q=Math.max(q,sawR(a+k*.5/rw));return q+1.3};const nose=t=>{const a=W(t)+dl;const r=top(a-F(t));return [qx+r*cos(a),qy+r*sin(a)]};const Lp=hyp(rp*sin(dl)*.98,rp*cos(dl)-rw+4);
   add({id:m.id+':pawl',node:m.id,name:`${name} 미는 폴`,poly:X(U(circ(0,0,5.5),bar(0,0,Lp,0,2.4),[[[0,-4.5],[Lp-1,-1.1],[Lp-1,1.1],[0,4.5]]]),circ(0,0,2.8)),z:wz,t:T-.4,pose:t=>{const a=W(t),x=qx+rp*cos(a),y=qy+rp*sin(a),[u,v]=nose(t);return [at2(v-y,u-x),x,y]},color:'#d1495b',flat:1});ok(m.id+':pawl',m.id);
   let ha=(m.hold===undefined?-90:+m.hold)*D;{const g=F(tl)-OFS;ha=g+Math.round((ha-g)/pit)*pit}const hx=qx+rp*cos(ha-dl),hy=qy+rp*sin(ha-dl);add({id:m.id+':hold',node:m.id,name:`${name} 멈춤 폴`,poly:X(U(circ(0,0,5.5),bar(0,0,Lp,0,2.4),[[[0,-4.5],[Lp-1,-1.1],[Lp-1,1.1],[0,4.5]]]),circ(0,0,2.8)),z:wz,t:T-.4,pose:t=>{const r=top(ha-F(t)),u=qx+r*cos(ha),v=qy+r*sin(ha);return [at2(v-hy,u-hx),hx,hy]},color:'#d1495b',flat:1});ok(m.id+':hold',m.id);
   add({id:m.id+':hp',node:'board',name:`${name} 멈춤 폴 기둥`,poly:circ(0,0,5),z:0,t:wz-.5,pose:()=>[0,hx,hy],color:'#e9e6df',post:1});Q.own=[m.id+':arm'];nodes[m.id+'_arm']={id:m.id+'_arm',kind:'arm',name:name+' 팔',x:qx,y:qy,z:zA,top:zA+P+T+3,ang:W,tip:[Ra,0]};warn.push(`${name}: 두 폴이 톱니에 늘 닿도록 작은 고무줄을 걸어 주세요. ${R.id==='crank'?'손잡이가':(R.name||R.id)+(/[가-힣]$/.test(R.name||'')?((R.name.charCodeAt(R.name.length-1)-44032)%28?'이':'가'):'이(가)')} 한 바퀴 돌 때마다 한 칸(${(360/n).toFixed(0)}°)씩 돌아요.`);continue}
  if(m.type==='tongs'){const S=nodes[m.driver];if(!S||S.kind!=='slide')throw Error(`${m.id}: tongs의 driver는 yoke, slider, cam처럼 곧게 움직이는 부품이어야 해요.`);const n=Math.round(num(m,'cells',4,3,6)),dr=S.dir,cc=cos(dr),ss=sin(dr),gap=num(m,'gap',18,16,40);
   // 막대 끝 = 첫 마디(움직임), 그 뒤 gap 만큼 앞에 고정점을 두면 막대가 다가올 때 펴진다
   const tipOf=t=>{const [x,y]=S.at(t);return (x-S.ox)*cc+(y-S.oy)*ss+S.len-6};let mn=1e9,mx=-1e9;for(let k=0;k<120;k++){const v=tipOf(TAU*k/120);mn=Math.min(mn,v);mx=Math.max(mx,v)}
   const wMin=gap,wMax=gap+mx-mn,L=wMax*1.12,F0=mx+gap;const w=t=>F0-tipOf(t);const zt=S.top+5,bw=9;
   const cen=(t,k)=>{const q=F0+w(t)*(k-1);return [S.ox+q*cc,S.oy+q*ss]};const gam=t=>Math.acos(Math.min(1,w(t)/L));
   const bl=bar(-L/2,0,L/2,0,bw);const po=X(bl,circ(0,0,SKEW/2),circ(-L/2,0,SKEW/2),circ(L/2,0,SKEW/2));
   for(let k=0;k<n;k++)for(const s of [1,-1])add({id:`${m.id}:b${k}${s>0?'a':'b'}`,node:m.id,name:`${name} 막대`,same:m.id,poly:po,z:zt+(s>0?0:P-3),t:3.4,pose:t=>{const a=cen(t,k+.5);return [dr+s*gam(t),...a]},color:s>0?'#f2c14e':'#f78154',flat:1,thin:1});
   if(L*1.15>70)warn.push(`${name}: 막대 하나가 ${L.toFixed(0)}mm로 커요. driver의 움직임(pin)을 줄이면 작아져요.`);nodes[m.id]={id:m.id,kind:'point',name,z:zt,top:zt+8,at:t=>cen(t,n),dir:dr,color:m.color,fix:[...cen(0,1),zt+P+.4,1]};
   warn.push(`${name}: 막대가 ${(mx-mn).toFixed(0)}mm 움직일 때 끝은 반대쪽으로 ${((mx-mn)*(n-1)).toFixed(0)}mm 움직여요. 막대가 당겨질 때 길게 펴져요.`);const a0=cen(0,1);add({id:m.id+':fx',node:'board',name:`${name} 고정 기둥`,poly:circ(0,0,5),z:0,t:zt-.5,pose:()=>[0,...a0],color:'#e9e6df',post:1});continue}
 }
 function guides(n,m){const c=cos(n.dir),s=sin(n.dir);let a=n.x0===0&&!n.clearFrom?n.clear:n.clearFrom?n.rng[1]+11:n.rng[1]+6;const b=n.rng[0]+n.len;const g1=m.guide||a+8;const g2=Math.max(g1+18,Math.min(b-26,g1+40));if(b<g1+12)warn.push(`${n.id}: 막대가 짧아서 안내 받침에서 빠질 수 있어요. length를 ${Math.ceil(g1+14-n.rng[0])} 이상으로 하세요.`);
  const pos=b>=g2+8?[g1,g2]:[g1];if(pos.length<2)warn.push(`${n.id}: 안내 받침이 1개뿐이라 막대가 기울 수 있어요. length를 ${Math.ceil(g1+26-n.rng[0]-(n.len-(m.length||60)))} 이상으로 하면 2개가 돼요.`);{const q=pos[pos.length-1];n.fix=[n.ox+q*c,n.oy+q*s,n.z+T+3.6,0]}pos.forEach((q,i)=>{const gx=n.ox+q*c,gy=n.oy+q*s;const B=(y0,y1)=>rect(-6,y0,6,y1);add({id:`${n.id}:g${i}`,node:'board',name:`${n.name} 안내 받침`,same:n.id+':g',poly:B(-14,14),z:0,t:n.z-.4,pose:()=>[n.dir,gx,gy],color:'#e9e6df',post:1,guide:1,extra:[{poly:U(B(-14,-5.4),B(5.4,14)),z:n.z-.4,t:T+1},{poly:B(-14,14),z:n.z+T+.6,t:3}]})})}
 /* 회전 부품 마무리 */
 for(const R of Object.values(nodes).filter(n=>n.kind==='rot')){if(!R.plates.length)plate(R,circ(0,0,R.pinR+11),'원판');const bore=R.crank?CBORE:BORE;if(R.crank&&!R.pin)R.pin={r:R.pinR,ph:R.pinPh,z1:R.top+1};
  const top0=R.plates[R.plates.length-1].z+(R.plates[R.plates.length-1].t||T);const big=Math.max(...R.plates.map(p=>p.r));
  if(R.pin&&R.plates[R.plates.length-1].r<R.pin.r+PIN/2+1.5){plate(R,U(circ(0,0,14),bar(0,0,...pol(R.pin.r,R.pin.ph),PIN+6)),'핀 받침 팔')}
  const rt=R.plates[R.plates.length-1];R.top=Math.max(R.top,rt.z+(rt.t||T));
  R.plates.forEach((p,i)=>{const nx=R.plates[i+1];const last=i===R.plates.length-1,ex=[];let po=hub(p.poly,0,0,bore);const col=R.own&&i===0;if(col)ex.push({poly:hub(circ(0,0,10.6),0,0,bore),z:p.z+(p.t||T),t:(nx?nx.z:R.top)-p.z-(p.t||T)});else if(p.r>24&&R.plates.length>1&&!R.own)po=X(po,circ(0,bore/2+5.5,SKEW/2,20),circ(0,-bore/2-5.5,SKEW/2,20));
   if(!col&&nx&&nx.z>p.z+(p.t||T)+.01)ex.push({poly:hub(circ(0,0,Math.min(p.r-.5,nx.r-.5,15)),0,0,bore),z:p.z+(p.t||T),t:nx.z-p.z-(p.t||T)});
   if(last&&R.pin)ex.push({poly:circ(...pol(R.pin.r,R.pin.ph),PIN/2),z:p.z+(p.t||T),t:R.pin.z1-p.z-(p.t||T)+(R.crank?23:3)});
   add({id:R.id+(i?':'+i:''),rot:R.id,node:R.id,name:R.plates.length>1?`${R.name} ${i+1}층 — ${p.what}`:`${R.name} — ${p.what}`,poly:po,z:p.z,t:p.t||T,pose:t=>[R.ang(t),R.x,R.y],color:R.color||(R.crank?'#2a9d8f':['#ffd166','#8ecae6','#90be6d','#cdb4db'][Object.keys(nodes).indexOf(R.id)%4]),flat:!p.vee&&!p.groove&&!(last&&R.pin),vee:p.vee,groove:p.groove,rr:p.r,bore,extra:ex})});
  if(R.pin)add(R.crank?{id:R.id+':grip',rot:R.id,node:R.id,name:'손잡이',poly:X(circ(...pol(R.pin.r,R.pin.ph),9),circ(...pol(R.pin.r,R.pin.ph),PIN/2+.15)),z:R.pin.z1+.5,t:23.5,extra:[{poly:circ(...pol(R.pin.r,R.pin.ph),9),z:R.pin.z1+24,t:1.5}],pose:t=>[R.ang(t),R.x,R.y],color:'#d1495b',grip:1}:{id:R.id+':pc',rot:R.id,node:R.id,name:`${R.name} 핀 멈춤 고리`,poly:X(circ(...pol(R.pin.r,R.pin.ph),10),circ(...pol(R.pin.r,R.pin.ph),PIN/2+.1)),z:R.pin.z1,t:3,pose:t=>[R.ang(t),R.x,R.y],color:'#fbf3e4',ring:1});
  pivot(R.id,R.x,R.y,R.zb,R.top,R.plates.map((_,i)=>R.id+(i?':'+i:'')).concat(R.own||[]),R.crank,R.name)}
 const SK=circ(0,0,SKEW/2,24);for(const q of pivots){q.len=q.z1+.5+CAP-.5+T+3;const a=q.crank?CAX:AX,c=q.crank?CCOL:COL;add({id:'post:'+q.id,node:'board',name:`축 기둥(${q.name})`,poly:X(circ(0,0,c/2),SK),z:-T,t:q.z0-.5+T,pose:()=>[0,q.x,q.y],color:'#e9e6df',post:1,axle:1,own:q.own,extra:[{poly:X(circ(0,0,q.crank?15.5:13),SK),z:-T-3,t:3},{poly:X(circ(0,0,a/2),SK),z:q.z0-.5,t:q.z1-q.z0+1}]});add({id:'cap:'+q.id,node:'board',name:`멈춤 단추(${q.name})`,poly:X(circ(0,0,a/2+3),SK),z:q.z1+.5,t:CAP-.5,pose:()=>[0,q.x,q.y],color:'#fbf3e4',cap1:1,own:q.own})}
 /* 그림 */
 const anchor=(f)=>{if(!f.on||f.on==='board')return {pose:()=>[0,0,0],z:0,b:1};const n=nodes[f.on];if(!n)throw Error(`그림 "${f.name||''}": on "${f.on}"을(를) 찾지 못했어요.`);
  if(f.fixed){const q=pivots.find(q=>q.id===f.on.replace(/_arm$/,'')),F=n.fix||(q&&[q.x,q.y,q.z1+CAP,0]);if(!F)throw Error(`그림 "${f.name||''}": "${f.on}"에는 fixed로 붙일 자리가 없어요.`);return {pose:()=>[0,F[0],F[1]],z:F[2],fx:1,F}}
  if(n.kind==='rot')return {pose:t=>[n.ang(t)-n.ang(0),n.x,n.y],z:n.top+(n.pin?0:0),n,rot:1};if(n.kind==='slide')return {pose:t=>{const [x,y]=n.at(t);return [0,x+(n.len-6)*cos(n.dir),y+(n.len-6)*sin(n.dir)]},z:n.top};
  if(n.kind==='arm'){const a0=n.ang(0);return {pose:t=>{const a=n.ang(t);return [a-a0,n.x+n.tip[0]*cos(a)-n.tip[1]*sin(a),n.y+n.tip[0]*sin(a)+n.tip[1]*cos(a)]},z:n.top}}
  if(n.kind==='link'){const a0=n.ang(0);return {pose:t=>{const a=n.ang(t),[px,py]=n.pin(t);return [f.upright?0:a-a0,px+n.point[0]*cos(a)-n.point[1]*sin(a),py+n.point[0]*sin(a)+n.point[1]*cos(a)]},z:n.top}}
  return {pose:t=>[0,...n.at(t)],z:n.top}};
 /* fixed 그림은 같은 부품에 붙은 움직이는 그림보다 앞에 놓는다 */
 const ftop={};(J.figures||[]).forEach(f=>{if(f.fixed||f.behind||!f.on||f.on==='board'||!nodes[f.on])return;const A=anchor(f),nl=Math.max(0,...(f.shapes||[]).map(s=>+(s.layer||0)))+1;ftop[f.on]=Math.max(ftop[f.on]||0,A.z+Math.max(0,+(f.lift||0))+nl*(f.t||3))});
 (J.figures||[]).forEach((f,i)=>{const A=anchor(f);if(f.behind&&A.rot&&(f.shapes||[]).some(s=>+(s.layer||0)>1)){warn.push(`그림 "${f.name||i+1}": 바퀴 뒤에는 2겹까지만 들어가서 나머지를 둘째 겹에 붙였어요.`);f={...f,shapes:f.shapes.map(s=>({...s,layer:Math.min(1,+(s.layer||0))}))}}const lift=A.b?0:Math.max(0,+(f.lift||0));const bh=f.behind&&A.rot,nl=Math.max(0,...(f.shapes||[]).map(s=>+(s.layer||0)))+1;let z=bh?A.n.zb-.3-nl*(f.t||3):A.z+lift+.01;if(bh&&z<.4)throw Error(`그림 "${f.name||i+1}": behind는 2겹(layer 0, 1)까지만 쓸 수 있어요.`);const hubR=(A.n&&A.n.crank?CAX:AX)/2+3.6;const fg=A.fx?'fix:'+f.on:f.on||'board',nd=A.fx?'board':f.on||'board';
  if(A.fx){const b=A.F[2];z=Math.max(b+(A.F[3]?3:0),ftop[f.on]||0)+.5+lift;if(z-b>.6)add({id:`fig${i}:s`,node:'board',name:`${f.name||'그림 '+(i+1)} 받침`,poly:X(circ(0,0,7),SK),z:b,t:z-b,pose:A.pose,color:'#e9e6df',fig:fg,fx:1})}
  else if(lift>0&&!A.b)add({id:`fig${i}:s`,node:f.on,name:`${f.name||'그림 '+(i+1)} 받침`,poly:A.rot?X(circ(0,0,hubR+4),circ(0,0,hubR)):circ(...(f.at||[0,0]),5),z:A.z,t:lift,pose:A.pose,color:'#e9e6df',fig:f.on});const it=[];(f.shapes||[]).forEach((s,k)=>{let g;try{g=shape(s)}catch(e){throw Error(`그림 "${f.name||i+1}"의 ${k+1}번째 도형: ${e.message}`)}if(A.rot&&f.behind){}if(f.scale)g=g.map(p=>p.map(([x,y])=>[x*f.scale,y*f.scale]));g=xf(g,0,...(f.at||[0,0]));let lay=+(s.layer||0);const col=s.color||f.color||'#888';
  for(;;){const o=it.filter(q=>q.lay===lay&&q.g.length&&Math.abs(area(I(q.g,g)))>1);if(!o.length)break;const d=o.filter(q=>q.col!==col);if(!d.length){const q=o[0];q.g=U(q.g,g);for(const r of o.slice(1)){q.g=U(q.g,r.g);r.g=[]}return}if(!A.b&&!bh&&lay<(f.maxLayer===undefined?2:+f.maxLayer)){lay++;continue}for(const q of d)q.g=X(q.g,off(g,.1)).filter(p=>Math.abs(area([p]))>3);break}
  it.push({g,lay,col,k})});it.forEach(({g,lay,col,k})=>{const lz=lay*(f.t||3)+lift;if(bh)g=X(g,circ(0,0,(A.n.crank?CCOL:COL)/2+.4));else if(A.rot&&lz<CAP+.6)g=X(g,circ(0,0,hubR));if(A.fx&&A.F[3]&&!lay)g=X(g,SK);if(!g.length)return;add({id:`fig${i}:${k}`,fx:A.fx,node:nd,name:`${f.name||'그림 '+(i+1)}${f.shapes.length>1?' '+(k+1):''}`,poly:g,z:z+lay*(f.t||3),t:f.t||3,pose:A.pose,color:col,fig:fg,flat:1})})});
 return {J,pivots,board,parts,nodes,pairs,err,warn,name:J.title||'오토마타'}}
/* ---------- 점검 ---------- */
const gcd=(a,b)=>b?gcd(b,a%b):a;
export function turns(M){let L=1;const by={};for(const m of M.J.mechanisms){const id=m.id||'';let d=1;if(m.type==='gear'){const a=m.driverTeeth||20,b=m.teeth||20;d=b/gcd(b,a)}else if(m.type==='friction'||m.type==='belt'){const fr=m.type==='friction',a=Math.round(m.driverR||(fr?25:18)),b=Math.round(m.r||(fr?35:30));d=b/gcd(b,a)}else if(m.type==='step')d=+m.n||10;else if(m.type==='ratchet')d=+m.teeth||10;const k=(by[m.driver]||1)*d;by[id]=k;L=L*k/gcd(L,k)}return Math.max(1,Math.min(24,Math.round(L)))}
export function check(M,N=72,fast=0,only){const isO=p=>p.id.startsWith('fig'+only+':');const TN=turns(M);N=Math.max(24,TN>6?Math.round(N*.6):N);const out={},vols=[],soft={};const moving=p=>!(p.node==='board');
 for(const p of M.parts)for(const e of [{poly:p.poly,z:p.z,t:p.t},...(p.extra||[])])vols.push({p,poly:e.poly,z0:e.z,z1:e.z+e.t,r:Math.sqrt(Math.max(...e.poly.flat().map(([a,b])=>a*a+b*b)))});
 const grp=p=>p.rot||p.id,base=i=>i.split(':')[0];
 const cand=[];for(let i=0;i<vols.length;i++)for(let j=i+1;j<vols.length;j++){const a=vols[i],b=vols[j];if(a.p===b.p||Math.min(a.z1,b.z1)-Math.max(a.z0,b.z0)<.15)continue;if(!moving(a.p)&&!moving(b.p)&&!((a.p.fx||b.p.fx)&&a.p.fig!==b.p.fig))continue;if(only!==undefined&&!isO(a.p)&&!isO(b.p))continue;if(a.p.rot&&a.p.rot===b.p.rot)continue;if(a.p.fig&&(a.p.fig===b.p.fig||a.p.fig===b.p.node&&!b.p.post))continue;if(b.p.fig&&b.p.fig===a.p.node&&!a.p.post)continue;
  const own=(x,y)=>x.own&&(x.own.includes(y.id)||(y.fig&&x.own.some(o=>base(o)===y.fig)));if(own(a.p,b.p)||own(b.p,a.p))continue;if(a.p.same&&a.p.same===b.p.same)continue;
  if(a.p.node===b.p.node&&(a.p.joint||b.p.joint))continue;const ga=grp(a.p),gb=grp(b.p);const sf=M.pairs.has(ga+'|'+gb)||M.pairs.has(base(ga)+'|'+base(gb))&&(a.p.rot||b.p.rot);cand.push([a,b,sf?4:1.2])}
 for(let k=0;k<N*TN;k++){const t=TAU*(k+Math.floor(k/N)*.382)/N,ps=new Map();const pose=v=>{let q=ps.get(v);if(!q){const [r,x,y]=v.p.pose(t);q={x,y,r,g:null};ps.set(v,q)}return q};
  for(const [a,b,lim] of cand){const A=pose(a),B=pose(b);if(hyp(A.x-B.x,A.y-B.y)>a.r+b.r)continue;A.g=A.g||xf(a.poly,A.r,A.x,A.y);B.g=B.g||xf(b.poly,B.r,B.x,B.y);const ar=Math.abs(area(I(A.g,B.g)));if(lim>2)soft[a.p.name+'|'+b.p.name]=Math.max(soft[a.p.name+'|'+b.p.name]||0,ar);if(ar>lim){if(fast)return {hits:[1],out:[],low:[]};const key=a.p.name+' ↔ '+b.p.name;const o=out[key]=out[key]||{a:a.p.name,b:b.p.name,ids:[a.p.node,b.p.node],at:[],max:0,fig:!!(a.p.fig||b.p.fig),figs:[a.p.id,b.p.id].map(x=>/^fig(\d+):/.exec(x)).filter(Boolean).map(m=>+m[1])};o.n=(o.n||0)+1;if(o.at.length<40)o.at.push(Math.round(t/D)%360);o.max=Math.max(o.max,ar)}}}
 const outB=[];const {w,h}=M.board;for(const p of M.parts.filter(p=>p.axle||p.guide||p.post)){const [,x,y]=p.pose(0);if(x<-w/2+14||x>w/2-14||y<16||y>h-14)outB.push(`${p.name}이(가) 뒤판 밖이나 가장자리에 있어요 (x=${x.toFixed(0)}, y=${y.toFixed(0)}). 뒤판은 가로 ±${w/2}, 높이 ${h}예요.`)}
 const low=new Set();for(const p of M.parts.filter(p=>p.node!=='board'))for(let k=0;k<24;k++){const [r,x,y]=p.pose(TAU*k/24);if(Math.min(...xf(p.poly,r,x,y).flat().map(q=>q[1]))<1){low.add(p.name);break}}
 const ax=M.parts.filter(p=>p.axle);for(let i=0;i<ax.length;i++)for(let j=i+1;j<ax.length;j++){const a=ax[i].pose(0),b=ax[j].pose(0);if(hyp(a[1]-b[1],a[2]-b[2])<27)outB.push(`${ax[i].name}과 ${ax[j].name}이 너무 가까워요(27mm 이상 떨어져야 해요).`)}
 Object.values(out).forEach(o=>{o.frac=o.n/(N*TN);o.at=[...new Set(o.at)].sort((a,b)=>a-b)});return {turns:TN,soft,hits:Object.values(out).sort((a,b)=>b.max-a.max),out:outB,low:[...low]}}
/* 뒤판에 붙인 그림이 장치에 얼마나 가려지는지 (배경처럼 큰 그림은 빼고) */
export function hidden(M){const {w,h}=M.board,out=[],mv=M.parts.filter(p=>p.node!=='board'),TN=turns(M);(M.J.figures||[]).forEach((f,i)=>{if(f.on&&f.on!=='board')return;const F=U(...M.parts.filter(p=>p.id.startsWith('fig'+i+':')).map(p=>p.poly)),a=Math.abs(area(F));if(!a||a>w*h*.2)return;let c=0;const n=16;for(let k=0;k<n;k++){const t=TAU*TN*k/n+.3;c+=1-Math.abs(area(X(F,...mv.map(p=>xf(p.poly,...p.pose(t))))))/a}c/=n;if(c>.35)out.push({name:f.name||`그림 ${i+1}`,frac:c})});return out}
/* 걸리는 그림을 앞으로 띄우거나 줄여서 맞춘다. 장치의 숫자는 바꾸지 않는다. */
export function fitFigures(J){const F=J.figures||[],done=[],log=[];
 F.forEach((f,i)=>{const o=[+f.lift||0,f.at||[0,0]],c=[],mv=f.on&&f.on!=='board';if(!mv){done.push(f);return}
  const {behind,...g}=f,ls=[...new Set([o[0],0,6,12])];c.push(f);for(const s of [1,.85,.7,.55,.4])for(const at of (o[1][0]||o[1][1])?[o[1],[0,0]]:[o[1]])for(const l of ls){if(s===1&&!behind&&l===o[0]&&at===o[1])continue;c.push({...g,at,lift:l,scale:+((f.scale||1)*s).toFixed(3)})}
  /* 3겹 그림은 2겹으로 줄인 것도 해 본다 */if((f.shapes||[]).some(s=>+(s.layer||0)>1)){const cap=q=>({...q,flat2:1,maxLayer:1,shapes:q.shapes.map(s=>({...s,layer:Math.min(1,+(s.layer||0))}))});c.splice(1,0,cap(f));c.push(...c.slice(2).map(cap))}
  let pick=null;for(const q of c){let M;try{M=build({...J,figures:[...done,q]})}catch(e){continue}const n=done.length,r=check(M,36,1,n);if(!r.hits.length&&!r.low.length){if(!check(M,72,1,n).hits.length){pick=q;break}}}
  if(!pick){/* 그 자리에 들어가는 가장 큰 원을 찾아 알려 준다 */let room=0;for(let d=10;d<=90;d+=5){let M;try{M=build({...J,figures:[...done,{on:f.on,fixed:f.fixed,lift:+f.lift||0,shapes:[{shape:'circle',d},{shape:'circle',d,layer:1}]}]})}catch(e){break}const r=check(M,36,1,done.length);if(r.hits.length||r.low.length)break;room=d}log.push({name:f.name||`그림 ${i+1}`,ok:false,room});done.push(f)}else{if(pick!==f)log.push({name:f.name||`그림 ${i+1}`,ok:true,lift:(+pick.lift||0)!==o[0]?(+pick.lift||0):null,scale:pick.scale!==(f.scale||1)?Math.round(pick.scale*100):null,at:(pick.at||o[1])!==o[1],front:!!behind,flat2:!!pick.flat2});const {flat2,...pk}=pick;pick=pk;done.push(pick)}});
 return {J:{...J,figures:done},log}}
export function boardPoly(M){const {w,h}=M.board;let p=rect(-w/2,0,w/2,h,M.board.round||12);p=U(p,rect(-w/2,0,w/2,20),rect(-w/2+30,-T,-w/2+60,1),rect(w/2-60,-T,w/2-30,1));if(M.board.shapes)for(const s of M.board.shapes)p=U(p,shape(s));const hol=[];for(const q of M.parts)if(q.axle){const [,x,y]=q.pose(0);hol.push(circ(x,y,(q.id==='post:crank'||M.nodes[q.id.slice(5)]?.crank?CCOL:COL)/2+.1))}else if(q.post&&!q.axle){const [r,x,y]=q.pose(0);hol.push(...(q.guide?[xf(circ(0,-9,SKEW/2),r,x,y),xf(circ(0,9,SKEW/2),r,x,y)]:[circ(x,y,SKEW/2)]))}
 for(const s of [-1,1])hol.push(rect(s*(w/2-15)-T/2-.05,28,s*(w/2-15)+T/2+.05,48));return X(p,...hol)}
export function basePoly(M){const {w}=M.board,d1=M.board.front||75,d2=45;let p=rect(-w/2,-d1,w/2,d2,8);const s=T+.1;p=X(p,rect(-w/2+29.95,0,-w/2+60.05,s),rect(w/2-60.05,0,w/2-29.95,s));for(const q of [-1,1])p=X(p,rect(q*(w/2-15)-s/2,20,q*(w/2-15)+s/2,36.1));return p}
export function gussetPoly(M){const h=Math.min(90,M.board.h-30);return U([[[0,0],[40,0],[40,10],[8,h],[0,h]]],rect(-T,28.1,1,47.9),rect(14.05,-T,29.95,1))}
export {T as THICK,SKEW,CAX,AX,CCOL,COL};

import MAP from './map507.json';
const KO={gear:'기어',friction:'마찰 바퀴',belt:'벨트',step:'한 칸씩',ratchet:'래칫',swing:'급속 귀환',yoke:'홈 요크',slider:'미끄럼 막대',fourbar:'네 막대 링크',cam:'캠',tongs:'레이지 통즈'};
/* from507에 적은 번호의 움직임이 실제 부품에 들어 있는지 */
export function missing507(J){const have={},out=[];for(const m of J.mechanisms||[])have[m.type]=(have[m.type]||0)+1;for(const n of [...new Set((J.from507||[]).map(Number))]){const e=MAP[n];if(!e){out.push({n,text:`${n}번은 507에 없는 번호예요.`});continue}if(!e[1]){out.push({n,text:`${n}번(${e[0]})은 공방에서 만들 수 없는 움직임이에요. 이 설계에는 들어 있지 않아요.`});continue}if(have[e[1]]>0)have[e[1]]--;else out.push({n,type:e[1],text:`${n}번(${e[0]})의 움직임이 빠졌어요. ${KO[e[1]]}(${e[1]}) 부품이 있어야 해요.`})}return out}
