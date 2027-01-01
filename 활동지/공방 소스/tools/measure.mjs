// 배치를 바꿨을 때만: 그림 자리(room.json)와 위치·빈자리(place.json)를 다시 계산. 몇 분 걸린다.
import {json} from './root.mjs';import fs from 'fs';const {build,check,turns}=await import('../dist/core.mjs');
const L=[...json('data/pairs.json').filter(x=>x[2]).map(x=>[x[0]+'+'+x[1],x[2]]),...Object.entries(json('data/single.json'))],R={},Q={},T=Math.PI*2;
L.forEach(([key,J])=>{const M0=build(J);const o={};
 for(const id of Object.keys(M0.nodes)){if(id==='crank')continue;const nd=M0.nodes[id];let best=null;
  const ok=(d,l,fixed)=>{for(const turn of ['cw','ccw']){let M;try{M=build({...J,turn,figures:[{on:id,lift:l,fixed,shapes:[{shape:'circle',d},{shape:'circle',d,layer:1}]}]})}catch(e){return false}const r=check(M,36,1,0);if(r.hits.length||r.low.length)return false}return true};
  for(const l of [0,6,12]){let b=0;for(let lo=20,hi=90;lo<=hi;){const m=Math.round((lo+hi)/10)*5;if(ok(m,l)){b=m;lo=m+5}else hi=m-5}if(b&&(!best||b>best.d+12))best={d:b,l}}
  let f=0;for(let lo=20,hi=90;lo<=hi;){const m=Math.round((lo+hi)/10)*5;if(ok(m,0,true)){f=m;lo=m+5}else hi=m-5} // 움직이지 않는 축 위(fixed)에 붙일 수 있는 크기
  o[id]={kind:nd.kind,rot:!!nd.rot||nd.kind==='rot',...best,...(f?{f}:{})}}
 R[key]=o});

fs.writeFileSync('data/room.json',JSON.stringify(R));
const inside=(p,x,y)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[d,e]=p[j];if((b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c};
for(const [key,J] of L){const M0=build(J),ids=Object.keys(M0.nodes).filter(k=>k!=='crank');const o={};
 const M=build({...J,figures:ids.map(id=>({on:id,shapes:[{shape:'rect',w:2,h:2,at:[0,0]}]}))});const N=turns(M);
 ids.forEach((id,i)=>{let p=M.parts.find(q=>q.id===`fig${i}:0`);if(M0.nodes[id].kind==='rot'){o[id]=[Math.round(M0.nodes[id].x),Math.round(M0.nodes[id].y)];return}if(!p)return;const flat=p.poly.flat(),cx=(Math.min(...flat.map(a=>a[0]))+Math.max(...flat.map(a=>a[0])))/2,cy=(Math.min(...flat.map(a=>a[1]))+Math.max(...flat.map(a=>a[1])))/2;let X=[],Y=[],tr=[];for(let k=0;k<72*N;k++){const [r,x,y]=p.pose(T*k/72);X.push(x+cx*Math.cos(r)-cy*Math.sin(r));Y.push(y+cx*Math.sin(r)+cy*Math.cos(r));tr.push(r/Math.PI*180)}o[id]=[Math.round(Math.min(...X)),Math.round(Math.max(...X)),Math.round(Math.min(...Y)),Math.round(Math.max(...Y))];o[id+'_r']=Math.round(tr[0])});
 for(const id of ids){if(!R[key][id].f)continue;const p=build({...J,figures:[{on:id,fixed:true,shapes:[{shape:'rect',w:20,h:20}]}]}).parts.find(q=>q.id==='fig0:0'),[,x,y]=p.pose(0);o[id+'_f']=[Math.round(x),Math.round(y)]}
 // empty cells
 const {w,h}=M0.board,s=10,nx=Math.floor((w-20)/s),ny=Math.floor((h-20)/s),g=[];const vs=M0.parts.map(p=>({p,ps:[p.poly,...(p.extra||[]).map(e=>e.poly)].flat()}));
 for(let j=0;j<ny;j++)g.push(Array(nx).fill(0));
 for(const {p,ps} of vs){const st=p.node==='board'?1:36*N;const rr=Math.sqrt(Math.max(...ps.flat().map(([a,b])=>a*a+b*b)))+2;for(let k=0;k<st;k++){const [r,x,y]=p.pose(T*k/36);const c=Math.cos(r),q=Math.sin(r);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){if(g[j][i])continue;const X=-w/2+10+(i+.5)*s-x,Y=10+(j+.5)*s-y;if(X*X+Y*Y>rr*rr)continue;const u=X*c+Y*q,v=-X*q+Y*c;if(ps.some(z=>inside(z,u,v)))g[j][i]=1}}}
 const E=[];for(let n=0;n<2;n++){let b=null;for(let a=0;a<ny;a++){const ok=Array(nx).fill(1);for(let d=a;d<ny;d++){let run=0;for(let i=0;i<nx;i++){if(g[d][i])ok[i]=0;run=ok[i]?run+1:0;const hh=d-a+1;if(run>=4&&hh>=4){const sc=Math.min(run,hh*2)*Math.min(hh,run*2);if(!b||sc>b.sc)b={sc,a,d,i0:i-run+1,i1:i}}}}}if(!b)break;E.push([-w/2+10+b.i0*s,-w/2+10+(b.i1+1)*s,10+b.a*s,10+(b.d+1)*s]);for(let j=b.a;j<=b.d;j++)for(let i=b.i0;i<=b.i1;i++)g[j][i]=1}
 o.__empty=E;Q[key]=o}

fs.writeFileSync('data/place.json',JSON.stringify(Q));console.log('data/room.json, data/place.json 갱신',L.length);
