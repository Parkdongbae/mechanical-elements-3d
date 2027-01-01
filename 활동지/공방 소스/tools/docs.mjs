// body.md + data → out/제미나이 오토마타 스킬 (제미나이용 파일 묶음)
import {json} from './root.mjs';import fs from 'fs';import {zipSync,strToU8} from 'three/examples/jsm/libs/fflate.module.js';
const L=json('data/map.json'),P=json('data/pairs.json'),S=json('data/single.json'),R0=json('data/room.json'),PL=json('data/place.json'),E=json('src/examples.json'),b=fs.readFileSync('src/body.md','utf8').replace(/\r\n/g,'\n');
const ko={gear:'기어',friction:'마찰 바퀴',belt:'벨트',step:'한 칸씩',ratchet:'래칫',swing:'급속 귀환',yoke:'홈 요크',slider:'미끄럼 막대',fourbar:'네 막대 링크',cam:'캠',tongs:'레이지 통즈'};
const kk={rot:'돎',arm:'흔들림',link:'굽은 길',slide:'밀고 당김',point:'늘어남'},j=JSON.stringify;
const t='# 507 움직임표\n\n형식: 번호|이름|직접·비슷·없음|공방 부품(type)|움직임 설명\n\n- 직접: 공방에서 같은 원리로 만든다.\n- 비슷: 공방 부품으로 닮은 움직임을 만든다. 만드는 방법은 다르다고 말한다.\n- 없음: 공방에서 만들 수 없다.\n- 더 보기: https://mechanical-elements-3d.vercel.app/#/mm/번호\n\n'+L.map(l=>l.join('|')).join('\n')+'\n';
let p='# 검증된 배치\n\n공방에서 손잡이를 여러 바퀴, 양쪽 방향으로 돌려 겹치지 않는 것을 확인한 배치다. `board`와 `mechanisms`의 숫자를 그대로 쓰고, `name`, `title`, `story`, `figures`만 더한다. `driver`가 없으면 손잡이가 움직인다. 507의 두 번호가 같은 부품이면 "같은 부품 2개" 줄을 쓴다.\n\n';
const room=k=>'그림 자리: '+Object.entries(R0[k]).map(([i,v])=>`\`${i}\`(${kk[v.kind]||v.kind}) `+(v.d?`지름 ${v.d} 이하`+(v.l?`, lift ${v.l}`:''):'그림을 붙이지 않는다')+(v.f?`, fixed 지름 ${v.f} 이하`:'')).join(', ');
// 빠르기는 분수로 정확히 계산
const gcd=(a,b)=>b?gcd(b,a%b):a,fr=(n,d=1)=>{while(!Number.isInteger(n)||!Number.isInteger(d)){n=+(n*10).toFixed(6);d=+(d*10).toFixed(6)}const g=gcd(n,d);return [n/g,d/g]},mul=(a,n,d=1)=>fr(a[0]*n,a[1]*d),q=f=>f[1]===1?`${f[0]}`:`${f[0]}/${f[1]}`;
const speed=o=>{const T={crank:[1,1]},out=[];for(const m of o.mechanisms.slice(1)){const y=m.type,d=T[m.driver||'crank']||[1,1],i=m.id;
  if(['gear','friction','belt'].includes(y)){const [a,c]=y==='gear'?['driverTeeth','teeth']:['driverR','r'],x={gear:[20,20],friction:[25,35],belt:[18,30]}[y];T[i]=mul(d,m[c]??x[1],m[a]??x[0]);out.push(`손잡이 ${q(T[i])}바퀴에 \`${i}\` 한 바퀴`)}
  else if(y==='step'){T[i]=mul(d,m.n??10);out.push(`손잡이 ${q(d)}바퀴에 \`${i}\` 한 칸, ${q(T[i])}바퀴에 한 바퀴`)}
  else if(y==='ratchet'){T[i]=mul(d,m.teeth??10);out.push(`손잡이 ${q(d)}바퀴에 \`${i}_arm\` 한 번 흔들리고 \`${i}\` 한 칸, ${q(T[i])}바퀴에 \`${i}\` 한 바퀴`)}
  else{T[i]=mul(d,1,y==='cam'?(m.lobes??1):1);out.push(`손잡이 ${q(T[i])}바퀴에 \`${i}\` 한 번 왕복`)}}
  return '빠르기: '+out.join('; ')};
const place=k=>{const o=PL[k],out=[];for(const [i,v] of Object.entries(o)){if(i==='__empty'||i.endsWith('_r'))continue;if(i.endsWith('_f')){out.push(`\`${i.slice(0,-2)}\` fixed 자리 [${v[0]},${v[1]}]`);continue}out.push(v.length===2?`\`${i}\` 축 [${v[0]},${v[1]}]`:`\`${i}\` 끝 x ${v[0]}~${v[1]}, y ${v[2]}~${v[3]}`)}
  return '위치(뒤판 좌표): '+out.join('; ')+'\n\n빈자리: '+(o.__empty.map(([a,b,c,d])=>`x ${a}~${b}, y ${c}~${d}`).join(' / ')||'없음(배경은 바퀴 뒤로만)')};
const info=(k,o)=>[j(o),room(k),place(k),speed(o)].join('\n\n');
for(const [a,c,o] of P)p+=`## ${a} + ${c} (${ko[a]} + ${ko[c]})`+(a!==c?` = ${c} + ${a}`:'')+'\n\n'+(o?info(a+'+'+c,o):'확인된 배치가 없다. tongs 대신 slider를 쓰는 `ratchet + slider`를 권한다.')+'\n\n';
p+='# 부품 1개만 쓸 때\n\n'+Object.entries(S).map(([k,o])=>`## ${k} (${ko[k]})\n\n${info(k,o)}\n\n`).join('');
const e='# 완성 예시\n\n모두 점검을 통과한 설계도다. 형식과 그림 그리는 법을 참고하고, 이야기와 그림을 그대로 베끼지 않는다.\n\n'+E.map(x=>`## ${x.title} (${x.from507.join(', ')}번)\n\n\`\`\`json\n${j(x)}\n\`\`\`\n\n`).join('');
const R='out/제미나이 오토마타 스킬',d=R+'/automata-507-workshop';fs.rmSync('out',{recursive:true,force:true});fs.mkdirSync(d+'/references',{recursive:true});
const fm="---\nname: automata-507-workshop\ndescription: 507 기계 운동(507 Mechanical Movements)의 번호를 조합해 중학생용 오토마타를 구상하고, '오토마타 공방'에서 3D로 움직이고 STL·DXF로 내보낼 수 있는 설계도(JSON)를 쓴다. 학생이 '507의 45번과 76번을 합쳐 줘'처럼 번호를 말하거나, 오토마타 아이디어를 묻거나, 공방의 점검 결과를 붙여넣을 때 쓴다.\n---\n\n";
const ref='\n## 자료\n\n- `references/507-movements.md`: 507 움직임표\n- `references/verified-layouts.md`: 검증된 배치\n- `references/examples.md`: 완성 예시\n\n번호를 답하거나 설계도를 쓰기 전에 앞의 두 자료를 꼭 읽는다.\n';
const F={'SKILL.md':fm+b+ref,'references/507-movements.md':t,'references/verified-layouts.md':p,'references/examples.md':e};
for(const [n,x] of Object.entries(F))fs.writeFileSync(d+'/'+n,x);
fs.writeFileSync(R+'/automata-507-workshop.zip',zipSync(Object.fromEntries(Object.entries(F).map(([n,x])=>[n,strToU8(x)]))));
fs.writeFileSync(R+'/제미나이에 첨부할 파일.md',b+'\n\n---\n\n'+p+'\n---\n\n'+e+'\n---\n\n'+t);
fs.writeFileSync(R+'/Gem 요청 사항.txt','첨부한 지식 파일 "제미나이에 첨부할 파일.md"에 규칙, 검증된 배치, 완성 예시, 507 움직임표가 있다. 답하기 전에 꼭 읽고 그대로 따른다.\n\n'+b);
fs.copyFileSync('dist/오토마타 공방.html',R+'/오토마타 공방.html');fs.copyFileSync('src/guide.html',R+'/0_먼저 읽기.html');
console.log(R,'완성');
