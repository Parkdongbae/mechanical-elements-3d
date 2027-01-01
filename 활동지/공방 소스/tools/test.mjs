// 검증된 배치 전부(양방향) + 완성 예시 + samples 점검
import {json} from './root.mjs';import fs from 'fs';const {build,check,missing507}=await import('../dist/core.mjs');
let n=0,bad=0;const A=[...json('data/pairs.json'),...Object.entries(json('data/single.json')).map(([k,o])=>[k,'',o])];
for(const [a,b,o] of A){if(!o)continue;for(const turn of ['cw','ccw']){n++;const M=build({...o,turn}),c=check(M,100),w=M.warn.filter(w=>/빠질 수|1개뿐|벗어나/.test(w));if(c.hits.length||c.out.length||c.low.length||w.length){bad++;console.log('문제',a,b,turn,c.hits[0]?.a,c.hits[0]?.b,c.out,c.low,w)}}}
console.log(`배치 ${n}개 중 문제 ${bad}개`);
const one=(name,J,expectBad)=>{let r;try{const M=build(J),c=check(M,72);r=[...c.hits.map(h=>`${h.a} ↔ ${h.b}`),...c.out,...c.low,...missing507(J).map(x=>x.text)]}catch(e){r=['오류: '+e.message]}const ok=expectBad?r.length>0:!r.length;if(!ok)bad++;console.log(ok?'정상':'문제',name,expectBad?'(걸러져야 함)':'',ok?'':r.slice(0,4).join(' / '))};
for(const x of json('src/examples.json'))one('예시: '+x.title,x);
for(const f of fs.readdirSync('samples').filter(f=>f.endsWith('.json')))one('samples: '+f,json('samples/'+f),f.startsWith('실패_'));
process.exitCode=bad?1:0;
