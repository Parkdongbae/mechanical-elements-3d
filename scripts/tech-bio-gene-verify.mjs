// 생명기술 박물관 유전자와 생명 윤리의 관(gene) 검증 촬영(tech-bio-body-verify.mjs 를 본뜸) — 실제 마우스·키보드로 체험을 끝까지 눌러 본다.
//  node scripts/tech-bio-gene-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | k:<data-k>(창 안 단추를 실제 마우스로) | kx:<data-k>=<번>(여러 번) | type:<data-k>=<글>(글 상자에 실제 글쇠로)
//        | say:<이름>(지금 결과 줄) | want:<ok|bad|info|none>=<글 조각>(결과 줄이 그런지 확인 — 다르면 FAIL) | until:<글>(그 글이 나올 때까지) | wait:<ms>
//        | shot:<이름> | dump | overlap(창 넘침) | close | key:<글쇠> | place:x,z,yaw | walk:<글쇠>=<ms> | view:x,y,z>x,y,z | top
//        | allopen | ekey(전시대마다 실제 [E]) | door:<to> | quiz:ok | quiz | sweep(그리기 호출) | entry:<id>(진입 때 가장 긴 한 프레임)
//        | stack(★ 상태 window.__geneRecomb) | fast:<배속> | result:<글 조각|->(★ 끝 상자) | flow:<이름>(FLOWS 의 길) | flows(모두) | body | state | eval:<식>
//        | hold:<data-k>(누른 채 밖으로 끌고 나가 떼기) | logic(나선 감김·염기 짝·자르고 잇기 전수 대조). 길 이름: 전시대 이름 + reset*(처음부터) + cut*(시범 도중 끼어들기) + left*(시범 뒤 한 번 누르기)
//  HALL=gene(기본) | body | lobby. 크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/bio-gene-<이름>-<크기>-<밝기>.png. 콘솔 오류와 경고를 끝에 모아 보인다
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [prog = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const HALL = process.env.HALL ?? 'gene';
const [W, H] = size.split('x').map(Number);
const BASE = `http://localhost:${process.env.PORT ?? 5282}/`;
/** 퀴즈 정답 자리(0부터) */
const ANSWERS = [2, 0, 1, 3, 0, 3];
const IDEA = 'k:idea1|want:bad|k:idea0|want:ok';
/** 쉬움·보통의 맞는 글자(빈 가로대 차례대로) */
const DNA_E = 'k:b0_2|k:b1_0|k:b2_3';
const DNA_N = 'k:n0_3|k:n1_0|k:n2_3|k:n3_1|k:n4_1';
/** 전시대마다 틀리기 → 맞히기 → 보통 → 닫고 다시 열기(앞 결과가 남지 않는가) → 시범. flow:<이름> 하나, flows 모두 */
const FLOWS = {
  dna: `open:gene-dna|wait:600|shot:dna-0|k:go|want:info=4번|k:b0_0|k:b1_0|k:b2_3|k:go|want:bad=4번 가로대를 봐요. C의 짝은 G|k:b0_2|want:none|k:go|until:두 가닥이에요|want:bad|shot:dna-one|k:str1|want:none|k:go|until:왼쪽으로 감긴|want:bad|shot:dna-left|k:turn1|k:go|until:이중 나선이 되었어요|want:ok|wait:500|shot:dna-ok|k:go|until:이중 나선이 되었어요|${IDEA}|k:lv1|want:none|shot:dna-normal|k:go|want:info=3번|${DNA_N}|k:str1|k:turn1|k:go|until:이중 나선이|want:ok|close|open:gene-dna|want:none|k:demo|until:이중 나선이`,
  medicine: `open:gene-medicine|shot:med-0|k:go|until:영양 물이 없어서|want:bad|k:food1|want:none|k:go|until:약 성분이 없어요|want:bad|shot:med-nogene|k:gene1|k:go|wait:2600|shot:med-run|until:고르게 찼어요|want:ok|shot:med-ok|${IDEA}|k:lv1|want:none|k:food1|k:gene1|k:go|until:미생물까지|want:bad|shot:med-raw|k:take1|k:go|until:고르게 찼어요|want:ok|close|open:gene-medicine|want:none|k:demo|until:고르게 찼어요`,
  cell: `open:gene-cell|shot:cell-0|k:go|want:info=먼저 보낼|k:to0|k:go|until:그대로 보내면|want:bad|k:back|wait:800|shot:cell-back|until:되돌아갔어요|k:back|want:info=이미|k:to1|k:to0|k:go|until:신경 세포로|want:info=다른 칸도|k:back|until:되돌아갔어요|k:to0|k:go|want:info=이미 찼어요|k:to1|k:go|until:칸마다 다른|want:ok|wait:700|shot:cell-ok|${IDEA}|k:lv1|want:none|k:back|until:되돌아갔어요|k:to0|k:go|until:신경 세포로|want:info=다른 세포로도|k:start1|k:back|want:info=배아 줄기세포는|k:to1|k:go|until:근육 세포로|k:to2|k:go|until:길은 하나가|want:ok|shot:cell-normal|k:reset|k:start1|k:to0|k:go|until:신경 세포로|k:to1|k:go|until:근육 세포로|k:to2|k:go|until:피부 세포로|want:info=다른 세포로도|k:start0|k:back|until:되돌아갔어요|k:to2|k:go|until:길은 하나가|want:ok|close|open:gene-cell|want:none|k:demo|until:칸마다 다른`,
  dolly: `open:gene-dolly|shot:dolly-0|k:time|want:bad=핵이 있어야|k:move|want:bad=원래 있던 핵|k:out1|want:none|k:move|want:info=옮겼어요|k:move|want:info=이미|k:time|want:info=나뉘었어요|wait:700|shot:dolly-1|k:time|want:info=배 속에서|wait:900|shot:dolly-2|k:time|want:bad=검은 얼굴 새끼|wait:700|shot:dolly-wrong|k:nuc0|want:none|k:born2|k:move|kx:time=3|want:info=흰 얼굴 새끼|wait:700|shot:dolly-3|k:time|want:ok=흰 얼굴 새끼가 자라서|wait:1500|shot:dolly-ok|k:time|want:info=이미 어른|${IDEA}|k:lv1|want:none|k:nuc2|k:out1|k:move|k:time|want:info=예상을 골라요|k:guess1|kx:time=3|want:bad=예상과 달라요|k:guess0|want:none|k:time|want:ok=난자를 준 양과|shot:dolly-normal|close|open:gene-dolly|want:none|k:demo|until:자라서 어른`,
  genome: `open:gene-genome|shot:genome-0|k:check|want:bad=다른 자리가 있어요|k:pos0|k:check|want:bad=1번 자리는|k:pos0|k:pos2|k:check|want:info=더 있어요|k:pos6|k:check|want:info=가 구간을 다 읽었어요. 다른 자리는 2곳|shot:genome-1|k:seg1|want:none|wait:900|k:pos5|k:check|want:ok=거의 같아요|shot:genome-ok|k:seg0|want:none|k:check|want:ok|${IDEA}|k:lv1|want:none|shot:genome-normal|k:seg2|wait:800|k:pos3|k:check|want:bad=4번|k:pos3|k:check|want:info=모두 같아요|k:seg0|k:pos2|k:pos6|k:check|want:info|k:seg1|k:pos5|k:check|want:info|k:seg3|k:pos1|k:pos6|k:check|want:ok|close|open:gene-genome|want:none|k:demo|until:맡은 구간을`,
  scissors: `open:gene-scissors|shot:sci-0|k:stick|want:info=먼저 안내|k:cut|want:info=먼저 안내|k:guide2|k:cut|want:bad=찾지 못해요|k:stick|want:bad=띠에 없어요|k:guide1|want:none|k:stick|want:info=붙었어요|k:cut|want:bad=목표가 아닌|wait:900|shot:sci-wrong|k:cut|want:bad=목표가 아닌|k:guide0|k:stick|wait:1400|shot:sci-stick|k:cut|want:ok=목표 자리만|wait:1200|shot:sci-ok|k:cut|want:info=이미|${IDEA}|k:lv1|want:none|shot:sci-normal|k:guide3|k:stick|want:bad=없어요|k:guide0|k:join|want:info=먼저 목표|k:stick|k:cut|want:info=이제 글자를|k:join|want:info=먼저 이을|k:fix1|k:join|want:bad=똑같아요|k:fix2|k:join|want:bad=셋째 글자만|k:fix0|k:join|want:ok|wait:1200|shot:sci-fix|close|open:gene-scissors|want:none|k:demo|until:목표 자리만`,
  therapy: `open:gene-therapy|shot:ther-0|k:check|want:info=모두 놓아|k:card1|k:card0|k:card2|k:check|want:bad=먼저 세포를|k:reset|want:none|k:card0|k:card2|k:card1|k:check|want:bad=먼저 고쳐요|k:card2|k:card2|k:check|want:info=이제 아래에서|k:b0|want:info=먼저 위|k:a0|want:info=첫째 사람|k:b1|want:bad=무늬가 맞지|k:b0|want:info=다른 사람|k:a1|k:b1|want:info|k:a2|k:b2|want:ok|wait:900|shot:ther-ok|${IDEA}|k:lv1|want:none|shot:ther-normal|k:a0|k:b1|want:bad=몸 상태 색|k:b0|k:a1|k:b1|k:a2|k:b2|want:info=차례도|k:card0|k:card1|k:card2|k:check|want:ok|close|open:gene-therapy|want:none|k:demo|until:고쳐 넣는 차례를`,
  ethics: `open:gene-ethics|shot:eth-0|k:done|want:info=좋은 점|k:good0|k:done|want:info=걱정되는|k:care1|k:done|want:ok|shot:eth-ok|k:c1|want:none|wait:900|shot:eth-1|k:c2|wait:900|shot:eth-2|k:c3|wait:900|shot:eth-3|k:c4|wait:900|shot:eth-4|k:c5|wait:900|shot:eth-5|k:lv1|want:none|k:care0|k:done|want:info=좋은 점|k:good1|k:done|want:info=한 줄 적어|type:line=누가 정하면 좋을까요? 가족과 의사가 함께 이야기하면 어떨까요?|k:done|want:ok|shot:eth-normal|close|open:gene-ethics|want:none|k:lv1|eval:document.querySelector('.mk-exp textarea').value|k:demo|until:생각 카드가`,
  recomb1: `open:gene-recomb|wait:600|shot:rec-1|k:check1|want:info=첫째|k:let0_0|k:let1_0|k:let2_1|k:let3_0|k:check1|want:bad=첫째 글자를 봐요. A의 짝은 T|k:let0_1|want:none|k:check1|want:info=글자는 모두|k:enz1|k:check1|want:bad=파랑 효소가 남기는 끝은 AGCT|k:enz0|k:check1|want:ok|wait:1200|shot:rec-1ok|k:let0_2|want:none|k:check1|want:bad`,
  recomb2: `k:stage1|want:none|wait:900|shot:rec-2|k:cut|want:info=저마다|k:place|want:info=아직 자르지|k:glue|want:info=이을 끝|k:shake|want:info=맞댄 조각|k:donor1|k:ring0|k:cut|want:bad=한쪽 끝만|wait:900|shot:rec-2side|k:place|want:bad=한쪽 끝만|k:donor0|want:none|k:ring1|k:cut|want:bad=꼭 필요한|k:ring0|k:cut|want:info=잘렸어요|wait:1200|shot:rec-2cut|k:cut|want:info=이미|k:glue|want:bad=다시 닫혔|wait:900|k:cut|k:place|want:info=맞물렸|wait:2200|shot:rec-2place|k:shake|want:bad=떨어져요|wait:900|k:place|k:glue|want:info=뼈대를|k:shake|want:ok|wait:2200|shot:rec-2ok|k:glue|want:info=완성되어`,
  recomb3: `k:stage2|want:none|shot:rec-3|k:grow|want:info=모두 골라|k:what2|k:where0|k:grow|until:디엔에이만으로는|want:bad|k:where1|k:what0|k:grow|until:유전자가 없어요|want:bad|k:what1|k:grow|until:이어지지 않은|want:bad|k:what2|k:grow|until:차올랐어요|want:ok|wait:400|shot:rec-3ok|result:세 단계를`,
  recombAll: `open:gene-recomb|result:-|k:let0_1|k:let1_0|k:let2_1|k:let3_0|k:enz0|k:check1|want:ok|k:stage1|k:donor0|k:ring0|k:cut|k:place|k:glue|k:shake|want:ok|k:stage2|k:what2|k:where1|k:grow|until:차올랐어요|want:ok|result:세 단계를|k:stage0|want:none|k:check1|want:ok|k:reset|want:none|result:-`,
  recombN: `open:gene-recomb|k:lv1|want:none|shot:recN-1|k:let0_0|k:let1_2|k:let2_3|k:let3_1|k:enz0|k:check1|want:bad=빨강|k:enz1|k:check1|want:ok|k:stage1|wait:900|shot:recN-2|k:donor1|k:ring0|k:cut|want:bad=안쪽이|k:donor0|k:ring2|k:cut|want:info|k:place|want:bad=조각의 끝은 TATA, 고리의 끝은 ACGT|wait:900|shot:recN-2miss|k:ring0|k:cut|k:place|k:glue|k:shake|want:ok|k:donor2|want:none|k:ring2|k:cut|want:info|k:place|k:glue|k:shake|want:ok|wait:2400|shot:recN-2ok|k:stage2|k:what2|k:where1|k:grow|until:차올랐어요|want:info=견줘|k:what0|k:grow|until:늘기만|want:ok|shot:recN-3|result:세 단계를|close`,
  recombDemo: `open:gene-recomb|want:none|result:-|fast:2|k:demo|until:딱 맞물렸|k:stage1|k:demo|until:완성되었어요|k:stage2|k:demo|until:차올랐어요|want:ok|result:-|k:lv1|k:stage0|k:demo|until:딱 맞물렸|k:stage1|k:demo|until:완성되었어요|k:stage2|k:demo|until:늘기만|want:ok|result:-|fast:1|close`,
  // 시범을 끝까지 본 뒤 한 번만 눌러서는 「마침」이 되지 않는다 — 다음 조작 때 처음 꼴로
  leftA: `open:gene-dna|k:demo|until:이중 나선이|k:go|want:info=4번|open:gene-medicine|k:demo|until:고르게 찼어요|k:go|until:영양 물이 없어서|open:gene-cell|k:demo|until:칸마다 다른|k:go|want:info=먼저 보낼|close`,
  leftB: `open:gene-dolly|k:demo|until:자라서 어른|k:time|want:bad=핵이 있어야|open:gene-genome|k:demo|until:맡은 구간을|k:check|want:bad=다른 자리가|open:gene-scissors|k:demo|until:목표 자리만|k:cut|want:info=먼저 안내|open:gene-therapy|k:demo|until:고쳐 넣는 차례를|k:a0|want:info=첫째 사람|k:check|want:info=모두 놓아|open:gene-ethics|k:lv1|k:demo|until:생각 카드가|k:done|want:info=좋은 점|close`,
  leftC: `open:gene-recomb|fast:2|k:demo|until:딱 맞물렸|k:check1|want:info=첫째|k:stage1|k:demo|until:완성되었어요|k:shake|want:info=맞댄 조각|k:stage2|k:demo|until:차올랐어요|k:grow|want:info=모두 골라|eval:window.__geneRecomb.state().done.join()|result:-|fast:1|close`,
  // 보통 난이도의 시범도 끝까지
  demoN: `open:gene-dna|k:lv1|k:demo|until:이중 나선이|open:gene-medicine|k:lv1|k:demo|until:고르게 찼어요|open:gene-cell|k:lv1|k:demo|until:길은 하나가|open:gene-dolly|k:lv1|k:demo|until:자라서 어른|want:ok=갈색`,
  demoM: `open:gene-genome|k:lv1|k:demo|until:맡은 구간을|open:gene-scissors|k:lv1|k:demo|until:셋째 글자만 바꾼|open:gene-therapy|k:lv1|k:demo|until:고쳐 넣는 차례를|open:gene-ethics|k:lv1|k:demo|until:생각 카드가|type:line=내 물음|want:none|eval:document.querySelector('.mk-exp textarea').value|k:done|want:info=좋은 점|close`,
  // 「처음부터」: 조작하고, 시범 도중에도 눌러 본다. 뒤에 결과가 저절로 나오지 않는가
  resetA: `open:gene-dna|${DNA_E}|k:str1|k:turn1|k:go|k:reset|want:none|wait:3500|want:none|k:go|want:info=4번|k:demo|wait:2500|k:reset|want:none|wait:9000|want:none|open:gene-medicine|k:food1|k:gene1|k:go|wait:900|k:reset|want:none|wait:5000|want:none|k:go|until:영양 물이|open:gene-cell|k:back|k:reset|want:none|wait:2500|want:none|k:to0|k:go|until:그대로 보내면|close`,
  resetB: `open:gene-dolly|k:nuc0|k:out1|k:move|kx:time=2|k:reset|want:none|k:time|want:bad=핵이 있어야|open:gene-genome|k:pos2|k:pos6|k:check|k:reset|want:none|k:check|want:bad=다른 자리가|open:gene-scissors|k:guide0|k:stick|k:cut|want:ok|k:reset|want:none|k:cut|want:info=먼저 안내|open:gene-therapy|k:a0|k:b0|k:card0|k:reset|want:none|k:check|want:info=모두 놓아|k:b0|want:info=먼저 위|open:gene-ethics|k:good0|k:care0|k:reset|want:none|k:done|want:info=좋은 점|close`,
  // 시범이 도는 중에 다른 단추 — 시범이 멈추고 뒤에 결과가 저절로 나오지 않는가
  cutA: `open:gene-dna|k:demo|wait:2600|k:b1_3|want:none|wait:9000|want:none|hold:go|want:none|open:gene-medicine|k:demo|wait:4000|k:gene1|want:none|wait:13000|want:none|open:gene-cell|k:demo|wait:4600|k:to2|want:none|wait:12000|want:none|close`,
  cutB: `open:gene-dolly|k:demo|wait:5000|k:egg2|want:none|wait:11000|want:none|hold:move|want:none|open:gene-genome|k:demo|wait:2600|k:pos1|want:none|wait:7000|want:none|open:gene-scissors|k:demo|wait:3000|k:guide1|want:none|wait:5000|want:none|close`,
  cutC: `open:gene-therapy|k:demo|wait:8000|k:a1|want:info=둘째 사람|wait:9000|want:info=둘째 사람|hold:check|want:info=둘째 사람|open:gene-ethics|k:lv1|k:demo|wait:4000|type:line=내 생각|want:none|wait:6000|want:none|eval:document.querySelector('.mk-exp textarea').value|close`,
  cutD: `open:gene-recomb|k:demo|wait:3000|k:let2_2|want:none|wait:7000|want:none|hold:check1|want:none|k:stage1|k:demo|wait:5200|k:ring1|want:none|wait:10000|want:none|k:demo|wait:3000|k:place|want:info=아직 자르지|wait:9000|want:info=아직 자르지|k:stage2|k:demo|wait:4200|k:what0|want:none|wait:7000|want:none|k:demo|wait:2000|k:stage0|want:none|wait:6000|want:none|close`
};
mkdirSync('shots/tech', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
let fails = 0;
const touch = W < 700;
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
// 다른 작업자가 파일을 고쳐도 화면이 새로 뜨지 않게 자동 새로 고침을 끊는다
await page.route(/\/@vite\/client(\?.*)?$/, (r) =>
  r.fulfill({
    contentType: 'application/javascript',
    body: `export function createHotContext(){return{accept(){},acceptExports(){},dispose(){},prune(){},invalidate(){},on(){},off(){},send(){},decline(){},data:{}}}
export function updateStyle(id,css){let s=document.querySelector('style[data-vite-dev-id="'+id+'"]');if(!s){s=document.createElement('style');s.setAttribute('data-vite-dev-id',id);document.head.appendChild(s)}s.textContent=css}
export function removeStyle(id){document.querySelector('style[data-vite-dev-id="'+id+'"]')?.remove()}
export function injectQuery(u){return u}
export class ErrorOverlay extends HTMLElement{}`
  })
);
page.on('pageerror', (e) => errors.push(String(e)));
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
});
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`);
});
await page.addInitScript((t) => {
  const s = JSON.parse(localStorage.getItem('mech3d-settings-v1') || '{}');
  s.quality = 'high';
  localStorage.setItem('mech3d-settings-v1', JSON.stringify(s));
  localStorage.setItem('musk-theme-v1', t);
}, env === 'dark' ? 'dark' : 'bright');
const tag = `${W}x${H}-${env}`;
const wait = (ms) => page.waitForTimeout(ms);
const status = () =>
  page.evaluate(() => {
    const e = [...document.querySelectorAll('.mk-exp [role=status]')].filter((q) => q.textContent.trim()).pop();
    return { kind: e?.dataset.kind ?? 'none', text: e?.textContent.trim() ?? '' };
  });
const calls = () => page.evaluate(() => window.__museum.info()?.calls);
const shot = async (name) => {
  const file = `shots/tech/bio-gene-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  const s = await status();
  console.log('shot', file, 'calls', await calls(), '|', s.kind, s.text.slice(0, 120));
};
const ids = () => page.evaluate(() => window.__museum.state().stations.map((s) => s.id ?? s));
/** 창 안 요소를 보이게 굴린 뒤 가운데 자리 */
const center = async (q) => {
  const loc = page.locator(q).first();
  if (!(await loc.count())) throw new Error('없음 ' + q);
  // 결과 글이 나오면 창이 그 글까지 부드럽게 굴러간다. 굴러가는 도중에 누르면 옆 단추를 누르게 되므로, 멈춘 뒤 그 자리에 정말 그 단추가 있는지 보고 돌려준다
  for (let n = 0; n < 8; n++) {
    await loc.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await wait(180);
    const a = await loc.boundingBox();
    await wait(120);
    const b = await loc.boundingBox();
    if (!b) throw new Error('보이지 않음 ' + q);
    const same = !!a && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.x - b.x) < 0.5;
    if (same && (await loc.evaluate((e) => {
      const r = e.getBoundingClientRect();
      const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return !!t && (t === e || e.contains(t));
    }))) return b;
  }
  throw new Error('가려져서 누를 수 없음 ' + q);
};

const run = {
  async open(id) {
    if (await page.locator('.mk-exp').count()) await run.close();
    await page.evaluate((x) => window.__museum.goto(x), id);
    await wait(500);
    await page.evaluate((x) => window.__museum.open(x), id);
    await wait(touch ? 4000 : 2000);
  },
  async k(a) {
    const b = await center(`.mk-exp [data-k="${a}"]`);
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await wait(280);
  },
  async kx(a) {
    const [k, n] = a.split('=');
    for (let i = 0; i < Number(n); i++) await run.k(k);
  },
  /** 글 상자에 실제 글쇠로 적기(한글은 insertText) */
  async type(a) {
    const [k, v] = a.split('=');
    const b = await center(`.mk-exp [data-k="${k}"]`);
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await page.keyboard.insertText(v);
    await wait(300);
  },
  /** 단추를 누른 채 창 밖으로 끌고 나가 뗀다 — 눌린 것으로 치지 않아야 한다 */
  async hold(a) {
    const b = await center(`.mk-exp [data-k="${a}"]`);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await wait(400);
    await page.mouse.move(W / 3, H / 5, { steps: 6 });
    await page.mouse.up();
    await wait(400);
  },
  async say(a) {
    const s = await status();
    console.log('SAY', a, '=>', s.kind, s.text);
  },
  async want(a) {
    const [kind, part = ''] = a.split('=');
    const s = await status();
    const ok = s.kind === kind && s.text.includes(part);
    if (!ok) fails++;
    console.log(ok ? 'PASS' : 'FAIL', a, ok ? '' : `<= ${s.kind} ${s.text}`);
  },
  async until(a) {
    for (let n = 0; n < 160; n++) {
      if ((await status()).text.includes(a)) return;
      await wait(250);
    }
    fails++;
    console.log('FAIL until', a, JSON.stringify(await status()));
  },
  wait: (a) => wait(Number(a)),
  shot,
  async dump() {
    console.log(
      'DUMP',
      await page.evaluate(() => {
        const ex = document.querySelector('.mk-exp');
        if (!ex) return 'no panel';
        const r = ex.getBoundingClientRect();
        return `panel ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}\n${[...ex.querySelectorAll('[data-k]')].filter((b) => b.offsetParent).map((b) => `[${b.dataset.k}: ${b.textContent.trim().slice(0, 30)}]`).join(' ')}\n${ex.innerText.replace(/\s+/g, ' ').slice(0, 1500)}`;
      })
    );
  },
  async overlap() {
    console.log(
      'OVER',
      JSON.stringify(
        await page.evaluate(() => {
          const ex = document.querySelector('.mk-quiz, .mk-exp'); // 퀴즈 창도 잰다
          if (!ex) return null;
          const r = ex.getBoundingClientRect();
          const bad = [...ex.querySelectorAll('*')].filter((e) => {
            const q = e.getBoundingClientRect();
            return q.width > 0 && (q.right > Math.min(innerWidth, r.right) + 1 || q.left < Math.max(0, r.left) - 1);
          });
          return { panel: [r.left, r.top, r.width, r.height].map(Math.round), scrollW: document.documentElement.scrollWidth, innerWidth, bad: bad.map((e) => e.tagName + ':' + (e.textContent || '').slice(0, 20)).slice(0, 8) };
        })
      )
    );
  },
  async close() {
    await page.keyboard.press('Escape');
    await wait(900);
  },
  async key(a) {
    await page.keyboard.press(a);
    await wait(400);
  },
  async place(a) {
    await page.evaluate(([x, z, y]) => window.__museum.place(x, z, y), a.split(',').map(Number));
    await wait(900);
  },
  async walk(a) {
    const [k, ms] = a.split('=');
    await page.keyboard.down(k);
    await wait(Number(ms));
    await page.keyboard.up(k);
    await wait(500);
  },
  async view(a) {
    await page.evaluate(([p, t]) => window.__museum.view(p, t), a.split('>').map((s) => s.split(',').map(Number)));
    await wait(1300);
  },
  top: () => run.view('0,48,0.01>0,0,0'),
  async allopen() {
    for (const id of await ids()) {
      await page.evaluate((x) => window.__museum.goto(x), id);
      await wait(400);
      await page.evaluate((x) => window.__museum.open(x), id);
      await wait(1800);
      console.log('OPEN', id, await calls(), await page.evaluate(() => !!document.querySelector('.mk-exp, .mk-quiz, .mk-modal')));
      await run.overlap();
      await run.close();
    }
  },
  async ekey() {
    for (const id of await ids()) {
      await page.evaluate((x) => window.__museum.goto(x), id);
      await wait(900);
      await page.keyboard.press('e');
      await wait(2200);
      console.log('EKEY', id, '=>', await page.evaluate(() => (document.querySelector('.mk-exp, .mk-quiz, .mk-modal')?.innerText ?? '안 열림').replace(/\s+/g, ' ').slice(0, 60)));
      await run.close();
    }
  },
  async door(a) {
    await page.evaluate((to) => {
      const d = window.__museum.state().doors.find((x) => x.to === to);
      window.__museum.place(d.x, d.z, d.yaw);
    }, a);
    await wait(900);
    await page.keyboard.press('e');
    await wait(5000);
    console.log('HALL', JSON.stringify(await page.evaluate(() => ({ hall: window.__museum.state().hall, player: window.__museum.state().player, doors: window.__museum.state().doors.map((d) => d.to) }))));
  },
  async quiz(a) {
    for (let q = 0; q < 6; q++) {
      const opts = page.locator('button').filter({ hasText: /^[1-4]/ });
      await opts.first().waitFor();
      await opts.nth(a === 'ok' ? ANSWERS[q] : q % 2 ? 3 : 1).click();
      await wait(400);
      const right = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => /^[1-4]/.test(b.textContent.trim()) && b.offsetParent).findIndex((b) => b.classList.contains('is-right')));
      if (right !== ANSWERS[q]) fails++;
      console.log(`  Q${q + 1} 정답 자리 ${right + 1}`, right === ANSWERS[q] ? 'PASS' : 'FAIL');
      await run.overlap();
      const next = page.locator('button.mk-btn-primary');
      if (await next.count()) await next.first().click();
      await wait(500);
    }
    await shot('quiz-end');
  },
  /** 걷는 눈높이 자리마다 여덟 방향 그리기 호출(가장 큰 다섯) + 위 시점 */
  async sweep() {
    const r = await page.evaluate(async () => {
      const f = () => new Promise((q) => requestAnimationFrame(q));
      const out = [];
      for (const z of [-4.2, 0, 4.2])
        for (let x = -24; x <= 24; x += 4)
          for (let n = 0; n < 8; n++) {
            window.__museum.place(x, z, (n * Math.PI) / 4);
            await f();
            await f();
            await f();
            out.push([window.__museum.info()?.calls ?? 0, x, z, n * 45]);
          }
      return out.sort((a, b) => b[0] - a[0]).slice(0, 5);
    });
    console.log('SWEEP', JSON.stringify(r));
    for (const v of ['0,48,0.01>0,0,0', '0,34,30>0,0,0', '-25,5.4,0>26,0,0', '25,5.4,0>-26,0,0']) {
      await run.view(v);
      console.log('  VIEW', v, await calls());
    }
  },
  async entry(id) {
    await page.evaluate((x) => window.__museum.goto(x), id);
    await wait(4000);
    const r = await page.evaluate(
      (x) =>
        new Promise((ok) => {
          const f = [];
          const s = performance.now();
          let last = s;
          window.__museum.open(x);
          const sync = performance.now() - s;
          const tick = () => {
            const n = performance.now();
            f.push([Math.round(n - last), Math.round(n - s)]);
            last = n;
            if (n - s < 4000) requestAnimationFrame(tick);
            else ok({ sync: Math.round(sync), frames: f.length, top: f.sort((a, b) => b[0] - a[0]).slice(0, 4) });
          };
          requestAnimationFrame(tick);
        }),
      id
    );
    console.log('ENTRY', id, JSON.stringify(r));
  },
  async stack() {
    console.log('STACK', JSON.stringify(await page.evaluate(() => window.__geneRecomb?.state())));
  },
  async fast(a) {
    await page.evaluate((v) => {
      if (window.__geneRecomb) window.__geneRecomb.fast = v;
    }, Number(a));
  },
  /** 셈 대조(실제 관 코드의 함수를 불러서): 나선 감김·두 홈, 염기 짝 전수, 자르는 차례가 짝 가닥에서도 같은가, 모든 효소 짝의 결과, 새 고리의 짝 */
  async logic() {
    const r = await page.evaluate(async () => {
      const d = await import('/src/tech/bio/halls/gene/dna.ts');
      const s = await import('/src/tech/bio/halls/gene/recomb/sim.ts');
      const g = await import('/src/tech/bio/halls/gene/d/scissors.ts');
      const out = {};
      const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const sub = (a, b) => a.map((v, i) => v - b[i]);
      const dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
      // 오른쪽 감김: 이어진 네 점의 비틀림(삼중곱)이 양수
      const twist = (w) =>
        [0, 1].map((k) => {
          let lo = Infinity, hi = -Infinity;
          for (let i = 0; i + 3 < 20; i++) {
            const p = [0, 1, 2, 3].map((q) => d.helixPoint(i + q, 20, k, w, 0.27, 0.07));
            const v = dot(cross(sub(p[1], p[0]), sub(p[2], p[1])), sub(p[3], p[2]));
            lo = Math.min(lo, v);
            hi = Math.max(hi, v);
          }
          return lo > 0 ? 'right' : hi < 0 ? 'left' : 'mixed';
        });
      out.twist = { ok: twist(1), wrong: twist(-1) };
      out.turnStep = (Math.PI * 2) / d.PER_TURN;
      out.grooveDeg = [360 - (d.PHASE * 180) / Math.PI, (d.PHASE * 180) / Math.PI];
      const B = d.BASES;
      out.pairs = B.flatMap((a) => B.filter((b) => d.paired(a, b)).map((b) => a + b)).join(' ');
      out.palindrome = s.REC.map((q) => d.revComp(q) === q);
      out.ends = s.REC.map((_, e) => s.endOf(e));
      out.mols = s.MOLS.map((m) => {
        const res = [];
        for (let a = 0; a < m.enz; a++)
          for (let b = 0; b < m.enz; b++) {
            const x = s.cutDonor(m, a).kind;
            const y = s.cutRing(m, b).kind;
            let t = `${a}${b}:${x}/${y}`;
            if (x === 'ok' && y === 'ok') {
              const fit = s.endsMatch(m, a, b);
              t += fit ? '/fit' : '/miss';
              if (fit) {
                const j = s.joined(m, a, b);
                t += `/len${j.length}/gene${(j + j).includes(m.donor.slice(...m.gene))}/ori${(j + j).includes(m.ring.slice(...m.ori))}`;
              }
            }
            res.push(t);
          }
        return { sites: s.REC.slice(0, m.enz).map((_, e) => [s.sites(m.donor, e), s.sites(m.ring, e, true)]), res };
      });
      out.stick = s.REC.map((_, e) => [...s.stuckOut(e)].every((b, i) => d.paired(b, s.endOf(e)[i])));
      out.guides = g.GUIDES.map((q) => [q, g.find(q), g.find([...q].reverse().map((b) => d.PAIR[b]).reverse().join(''))]);
      return out;
    });
    console.log('LOGIC', JSON.stringify(r, null, 1));
    const good = r.twist.ok.every((q) => q === 'right') && r.pairs === 'AT TA GC CG' && r.palindrome.every(Boolean) && r.stick.every(Boolean);
    if (!good) fails++;
    console.log(good ? 'PASS logic' : 'FAIL logic');
  },
  /** 장면의 짝 막대: 틀린 짝이 하나도 없어야 한다 */
  async links(a) {
    const r = await page.evaluate(() => window.__geneRecomb.state().links);
    const ok = r[1] === 0 && (!a || r[0] === Number(a));
    if (!ok) fails++;
    console.log(ok ? 'PASS' : 'FAIL', 'links', JSON.stringify(r), a);
  },
  /** ★ 끝 상자의 글(- = 비어 있어야 함) */
  async result(a) {
    const r = await page.evaluate(() => window.__geneRecomb.state().result);
    const ok = a === '-' ? r === '' : r.includes(a);
    if (!ok) fails++;
    console.log(ok ? 'PASS' : 'FAIL', 'result', a, ok ? '' : `<= ${r}`);
  },
  async flow(a) {
    if (!FLOWS[a]) throw new Error('모르는 길 ' + a);
    console.log('── FLOW', a);
    const f0 = fails;
    for (const cmd of FLOWS[a].split('|')) await step(cmd);
    console.log('── END', a, 'fails', fails - f0, 'errors', errors.length);
  },
  async flows() {
    for (const k of Object.keys(FLOWS)) {
      await run.flow(k);
      if (!/^recomb[12]$/.test(k)) await run.close();
    }
  },
  async body(a) {
    console.log('BODY', (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, Number(a) || 600));
  },
  async state() {
    console.log('STATE', JSON.stringify(await page.evaluate(() => window.__museum.state())).slice(0, 1200));
  },
  async eval(a) {
    console.log('EVAL', JSON.stringify(await page.evaluate(a)));
  }
};

/** 명령 하나 돌리기 */
async function step(cmd) {
  const i = cmd.indexOf(':');
  const op = i < 0 ? cmd : cmd.slice(0, i);
  if (!run[op]) throw new Error('모르는 명령 ' + op);
  await run[op](i < 0 ? '' : cmd.slice(i + 1));
}

try {
  await page.goto(BASE + (process.env.QUERY ?? '') + '#/tech/bio' + (HALL === 'lobby' ? '' : '/' + HALL), { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction((h) => window.__museum && window.__museum.state().ready && window.__museum.state().hall === h && !document.querySelector('.mk-fade.is-on'), HALL, { timeout: 200000 });
  await wait(800);
  for (const cmd of prog.split('|').filter(Boolean)) await step(cmd);
} catch (e) {
  fails++;
  console.log('ERROR', e.message.split('\n')[0]);
  await page.screenshot({ path: `shots/tech/bio-gene-_error-${tag}.png` }).catch(() => {});
}
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors', '| fails', fails);
await browser.close();
