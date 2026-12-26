// 생명기술 박물관 몸속을 보고 돕는 관(body) 검증 촬영(tech-bio-germ-verify.mjs 를 본뜸) — 실제 마우스·키보드로 체험을 끝까지 눌러 본다.
//  node scripts/tech-bio-body-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | k:<data-k>(창 안 단추를 실제 마우스로) | kx:<data-k>=<번>(여러 번) | type:<data-k>=<글>(글 상자에 실제 글쇠로)
//        | say:<이름>(지금 결과 줄) | want:<ok|bad|info|none>=<글 조각>(결과 줄이 그런지 확인 — 다르면 FAIL) | until:<글>(그 글이 나올 때까지) | wait:<ms>
//        | shot:<이름> | dump | overlap(창 넘침) | close | key:<글쇠> | place:x,z,yaw | walk:<글쇠>=<ms> | view:x,y,z>x,y,z | top
//        | allopen | ekey(전시대마다 실제 [E]) | door:<to> | quiz:ok | quiz | sweep(그리기 호출) | entry:<id>(진입 때 가장 긴 한 프레임)
//        | stack(★ 상태 window.__bodyBlood) | fast:<배속> | ct(단면 화면에 맞는 카드를 누른다) | result:<글 조각|->(★ 끝 상자) | flow:<이름>(FLOWS 의 길) | flows(모두) | body | state | eval:<식>
//        | hold:<data-k>(누른 채 밖으로 끌고 나가 떼기). 길 이름: 전시대 이름 + cut*(시범 도중 끼어들기)
//  HALL=body(기본) | germ | lobby. 크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/bib-<이름>-<크기>-<밝기>.png. 콘솔 오류와 경고를 끝에 모아 보인다
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [prog = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const HALL = process.env.HALL ?? 'body';
const [W, H] = size.split('x').map(Number);
const BASE = `http://localhost:${process.env.PORT ?? 5282}/`;
/** 퀴즈 정답 자리(0부터) */
const ANSWERS = [3, 0, 2, 1, 2, 1];
const IDEA = 'k:idea1|want:bad|k:idea0|want:ok';
/** 전시대마다 틀리기 → 맞히기 → 보통 → 닫고 다시 열기(앞 결과가 남지 않는가) → 시범. flow:<이름> 하나, flows 모두 */
const FLOWS = {
  steth: `open:body-steth|wait:600|shot:steth-0|k:go|want:bad=관이 없어서|k:tool1|want:none|k:go|want:bad=떨어져 있어요. 그 틈|k:touch1|k:go|want:bad=조금 떨어져|k:spot2|k:go|want:bad=멀어요|k:spot1|k:go|want:ok=종이 관을 따라|wait:900|shot:steth-ok|k:tool2|k:go|want:ok=고무관|wait:900|shot:steth-two|${IDEA}|k:lv1|want:none|k:tool1|k:spot1|k:touch1|k:go|want:info=두 귀 청진기로도|shot:steth-normal|k:tool2|k:go|want:ok=두 방법|close|open:body-steth|want:none|k:demo|until:종이 관을 따라`,
  find: `open:body-xray-find|shot:find-0|k:go|until:받는 판이 없어서|want:bad|k:plate1|k:block1|k:go|until:두꺼운 금속 판이|want:bad|shot:find-block|k:block0|k:go|until:뼈는 엑스선을|want:ok|shot:find-hand|k:item1|want:none|k:go|until:나무는|want:ok=두 가지를|shot:find-key|${IDEA}|k:lv1|want:none|k:plate1|k:go|want:info=먼저 어디가|k:guess1|k:go|until:예상과 달라요|want:bad|k:guess0|k:go|until:나무 상자도|want:info|k:item1|k:go|until:두 가지를 모두|want:ok|close|open:body-xray-find|want:none|k:demo|until:뼈는 엑스선을`,
  how: `open:body-xray-how|shot:how-0|k:card0|want:info=먼저 「돌려|k:go|until:줄무늬만|shot:how-1|k:card0|want:bad=한 방향으로는|k:dir1|want:none|k:go|until:네 방향을|k:card0|want:bad=네 방향으로는|k:dir3|k:go|until:열여섯 방향을|shot:how-16|k:card1|want:bad=화면의 꼴|k:card0|want:ok|${IDEA}|k:lv1|want:none|k:dir2|k:go|until:여덟 방향을|shot:how-normal|ct|want:ok|close|open:body-xray-how|want:none|k:demo|until:맞아요.`,
  imaging: `open:body-imaging|shot:img-0|k:b0|want:info=먼저 위|k:check|want:info=먼저 위에서 넷|k:a2|want:info=도움말|k:b0|want:bad=자기 공명|k:b2|want:info=강한 자석|k:a0|k:b0|want:info|k:a3|k:b3|want:info|k:a1|k:b1|want:info=넷을 모두|k:check|want:info=아직 고르지|k:no1|k:check|want:bad=컴퓨터 단층|k:no1|k:no0|k:check|want:bad=이름 그대로|k:no0|k:no2|k:check|want:info=하나 더|k:no3|k:check|want:ok|shot:img-ok|k:b1|want:ok|${IDEA}|k:lv1|want:none|k:a2|want:none|k:b2|want:info|k:a0|k:b0|k:a1|k:b1|k:a3|k:b3|k:no2|k:no3|k:check|want:ok|close|open:body-imaging|want:none|k:demo|until:맞아요. 자기 공명`,
  insulin: `open:body-insulin|shot:ins-0|k:check|want:info=모두 놓아|k:card3|k:card0|k:card1|k:card2|k:check|want:bad=1982년|k:reset|want:none|k:card1|k:card0|k:card2|k:card3|k:check|want:bad=거르려면|k:reset|k:card0|k:card2|k:card1|k:card3|k:check|want:bad=더해진 뒤에|k:card2|k:card1|k:card3|k:card1|k:card2|k:card3|k:check|want:ok|wait:4000|shot:ins-ok|${IDEA}|k:lv1|want:none|shot:ins-normal|k:card0|k:card1|k:card2|k:card3|k:check|want:ok|close|open:body-insulin|want:none|k:demo|until:차례가 맞아요`,
  kidney: `open:body-kidney|shot:kid-0|k:go|until:너무 좁아요|want:bad|k:hole2|k:go|until:너무 넓어요|want:bad|k:hole1|k:go|wait:3600|shot:kid-run|until:작은 방울은 막을|want:ok|shot:kid-ok|${IDEA}|k:lv1|want:none|k:n3|k:go|until:초록 방울까지|want:bad|k:n1|k:go|until:작은 방울은 막을|want:ok|k:n2|k:go|until:작은 방울은 막을|want:ok|shot:kid-normal|close|open:body-kidney|want:none|k:demo|until:작은 방울은 막을`,
  organ: `open:body-organ|shot:org-0|k:go|until:빈 칸에서|want:bad|k:piece0|k:go|until:틈이 남았어요|want:bad|shot:org-short|k:piece2|k:go|until:막혀 있어요|want:bad|shot:org-block|k:piece1|k:go|until:맞는 조각이|want:info=지지대에서|k:way1|k:go|until:아직 다|want:bad|kx:grow=3|want:info=모두 덮을|k:grow|want:info=이미|k:go|until:두 방법을|want:ok|shot:org-ok|${IDEA}|k:lv1|want:none|k:way1|kx:grow=3|k:go|until:조각으로 대신해|want:info|k:way0|k:n1|k:go|until:두 방법을|want:ok|close|open:body-organ|want:none|k:demo|until:두 방법을`,
  heart: `open:body-heart|shot:heart-0|k:push|want:info=비어|k:pull|want:info=첫째 밸브가 열려|shot:heart-pull|k:pull|want:info=이미 차|k:push|want:info=둘째 밸브가 열려|shot:heart-push|k:pull|k:push|k:pull|k:push|want:ok|${IDEA}|k:flip0|want:info=뒤집었|k:pull|want:bad=들어올 물길이|k:flip1|k:pull|want:bad=두 밸브가 모두|k:push|want:bad=그릇 쪽으로|k:flip0|k:pull|want:bad=둘째 밸브가 거꾸로예요|k:push|want:bad=나갈 물길이|k:flip1|k:push|want:info=둘째|k:pull|k:flip0|k:push|want:bad=첫째 밸브가 거꾸로예요|k:lv1|want:none|shot:heart-normal|k:flip0|k:flip1|k:pull|k:push|k:pull|k:push|k:pull|k:push|want:ok|close|open:body-heart|want:none|k:demo|until:세 번 이어서`,
  robot: `open:body-robot|shot:robot-0|k:drop|want:info=아직|k:grab|want:bad=벗어났어요|kx:move0=2|k:grab|want:bad=크게 움직이면|k:scale1|k:grab|want:bad=조금 더|kx:move0=2|wait:900|shot:robot-near|k:grab|want:info=집었어요|k:drop|want:bad=컵에서|k:scale0|kx:move1=5|k:drop|want:bad=작게 줄이면|k:scale1|kx:move1=3|k:drop|want:ok|wait:900|shot:robot-ok|k:grab|want:info=모두 옮겼|k:move0|want:info=모두 옮겼|${IDEA}|k:lv1|want:none|kx:move1=6|want:info=끝까지|kx:move0=7|k:scale1|k:move1|k:grab|want:info=집었|k:scale0|kx:move1=5|k:scale1|kx:move1=2|k:drop|want:info=둘째|k:scale0|k:move0|k:scale1|kx:move0=2|k:grab|want:info=집었|k:scale0|k:move1|k:scale1|kx:move1=2|k:drop|want:ok|shot:robot-normal|close|open:body-robot|want:none|k:demo|until:구슬을 컵에`,
  long: `open:body-longevity|shot:long-0|k:done|want:info=먼저 기술|k:tech1|k:done|want:info=바라는|k:wish0|k:wish3|k:done|want:ok|shot:long-ok|k:tech2|want:none|k:lv1|want:none|k:tech5|k:wish2|k:done|want:info=함께|k:care0|k:care3|k:done|want:info=한 줄|type:line=누구나 쉽게 배워 쓸 수 있으면 좋겠어요. 그러면 도움이 필요한 사람이 더 가까이에서 만나요.|k:done|want:ok|shot:long-normal|close|open:body-longevity|want:none|k:demo|until:제안 카드가`,
  blood1: `open:body-blood|shot:blood-1|k:check1|want:bad=표지가 있어요|k:part0|k:part1|k:check1|want:bad=표지가 없어요|k:part1|k:part2|k:check1|want:bad=함께 있으면|k:part2|k:check1|want:bad=핏속 액체에는|k:part3|k:check1|want:info=맞아요|shot:blood-1a|k:type1|want:none|k:part1|k:part2|k:check1|want:info|k:type2|k:part0|k:part1|k:check1|want:info|shot:blood-1ab|k:type3|k:part2|k:part3|k:check1|want:ok=네 혈액형|k:type0|k:check1|want:ok`,
  blood2: `k:stage1|want:none|shot:blood-2|k:mix|want:info=먼저 엉길지|k:guess1|k:mix|until:예상과 달라요|want:bad|shot:blood-2clump|k:guess0|k:mix|until:예상이 맞았어요|want:info|k:give0|k:guess1|k:mix|until:같은 혈액형이라|want:info|k:give2|k:take3|k:guess0|k:mix|until:3짝을|want:ok|wait:1200|shot:blood-2ab|k:mix|until:3짝을`,
  blood3: `k:stage2|want:none|shot:blood-3|k:check3_0|want:info=아직 하나도|k:rule0_0|want:info=먼저 위에서|k:set0_1|k:check3_0|want:bad=빼야 해요|wait:1800|shot:blood-3bad|k:set0_1|k:set0_3|k:check3_0|want:info=같은 혈액형도|k:set0_0|k:check3_0|want:info=모두 찾았어요|k:rule0_3|want:bad=엉기지 않지만|k:rule0_1|want:bad=이 체험에서도|k:rule0_0|want:ok|shot:blood-3ok|result:세 단계를|k:stage0|want:none|k:check1|want:ok`,
  bloodN: `open:body-blood|want:none|result:-|k:lv1|shot:bloodN-1|k:table|shot:bloodN-table|k:table|k:part0|k:part3|k:check1|want:info|k:type1|k:part1|k:part2|k:check1|k:type2|k:part0|k:part1|k:check1|k:type3|k:part2|k:part3|k:check1|want:ok|k:stage1|k:guess0|k:mix|until:예상이 맞|k:give3|k:guess1|k:mix|until:표지가 없어서|k:give0|k:take3|k:guess0|k:mix|until:예상이 맞|k:give2|k:take2|k:guess1|k:mix|until:같은 혈액형이라|k:take1|k:guess0|k:mix|until:5짝을|want:ok|k:stage2|k:set0_1|k:set0_3|k:check3_0|want:info=모두 찾|k:rule0_1|want:info=다른 받는|k:who1|want:none|k:set1_2|k:check3_1|want:info=엉김 물질이 있는지|k:set1_0|k:set1_1|k:set1_3|k:check3_1|want:info=모두 찾|k:rule1_2|want:ok|shot:bloodN-3|result:세 단계를|k:reset|want:none|result:-|close|open:body-blood|want:none|result:-|fast:2|k:demo|until:네 혈액형을 모두|k:stage1|k:demo|until:3짝을|k:stage2|k:demo|until:원칙은 하나|result:-|fast:1|close`,
  // 시범을 끝까지 본 뒤 한 번만 눌러서는 「마침」이 되지 않는다 — 다음 조작 때 처음 꼴로
  bloodDemo: `open:body-blood|fast:3|k:demo|until:네 혈액형을 모두|k:check1|want:bad=표지가 있어요|k:stage1|k:demo|until:3짝을|k:guess0|want:none|k:mix|until:예상이 맞았어요|want:info|k:stage2|k:demo|until:원칙은 하나|k:rule0_0|want:info=먼저 위에서|eval:window.__bodyBlood.state().done.join()|result:-|fast:1|close`,
  // 「처음부터」: 조작하고, 시범 도중에도 눌러 본다. 뒤에 결과가 저절로 나오지 않는가
  resetA: `open:body-steth|k:tool1|k:go|k:reset|want:none|k:go|want:bad=관이 없어서|k:demo|wait:2000|k:reset|want:none|wait:5000|want:none|open:body-xray-find|k:plate1|k:go|until:뼈는|k:reset|want:none|k:go|until:받는 판이 없어서|k:go|wait:500|k:reset|want:none|wait:3500|want:none|open:body-xray-how|k:dir3|k:go|until:열여섯 방향을|k:reset|want:none|k:card0|want:info=먼저 「돌려|open:body-imaging|k:a0|k:b0|k:reset|want:none|k:check|want:info=먼저 위에서 넷|close`,
  resetB: `open:body-kidney|k:hole1|k:go|until:작은 방울은|k:reset|want:none|k:go|until:너무 좁아요|open:body-organ|k:piece1|k:go|until:맞는 조각이|k:reset|want:none|k:go|until:빈 칸에서|open:body-heart|k:pull|k:push|k:pull|k:reset|want:none|k:push|want:info=비어|open:body-robot|kx:move0=2|k:scale1|kx:move0=2|k:grab|want:info=집었|k:reset|want:none|k:drop|want:info=아직|open:body-longevity|k:tech1|k:wish0|k:done|want:ok|k:reset|want:none|k:done|want:info=먼저 기술|close`,
  // 시범이 도는 중에 다른 단추 — 시범이 멈추고 뒤에 결과가 저절로 나오지 않는가. hold = 누른 채 밖으로 끌고 나가 떼기
  cutA: `open:body-steth|k:demo|wait:2200|k:spot2|want:none|wait:8000|want:none|hold:go|want:none|open:body-xray-find|k:demo|wait:2800|k:item1|want:none|wait:8000|want:none|open:body-xray-how|k:demo|wait:3500|k:dir2|want:none|wait:9500|want:none|close`,
  cutB: `open:body-imaging|k:demo|wait:4200|k:a3|want:info=도움말|wait:9000|want:info=도움말|open:body-insulin|k:demo|wait:2800|k:check|want:info=모두 놓아|wait:4500|want:info=모두 놓아|open:body-kidney|k:demo|wait:4000|k:hole0|want:none|wait:9000|want:none|close`,
  cutC: `open:body-organ|k:demo|wait:4000|k:way1|want:none|wait:9000|want:none|open:body-heart|k:demo|wait:4600|k:flip0|want:info=뒤집었|wait:7000|want:info=뒤집었|hold:pull|want:info=뒤집었|open:body-robot|k:demo|wait:4000|k:drop|want:info=아직|wait:7000|want:info=아직|close`,
  cutD: `open:body-longevity|k:lv1|k:demo|wait:2600|type:line=내 생각|want:none|wait:6000|want:none|eval:document.querySelector('.mk-exp textarea').value|open:body-blood|k:demo|wait:2400|k:part1|want:none|wait:5000|want:none|hold:check1|want:none|k:stage1|k:demo|wait:4200|k:mix|want:info=먼저 엉길지|wait:6000|want:info=먼저 엉길지|k:guess0|k:mix|wait:700|k:give3|want:none|wait:3500|want:none|k:stage2|k:demo|wait:3000|k:set0_2|want:none|wait:7000|want:none|k:demo|wait:2000|k:stage0|want:none|wait:5000|want:none|close`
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
  const file = `shots/tech/bib-${name}-${tag}.png`;
  await page.screenshot({ path: file });
  const s = await status();
  console.log('shot', file, 'calls', await calls(), '|', s.kind, s.text.slice(0, 120));
};
const ids = () => page.evaluate(() => window.__museum.state().stations.map((s) => s.id ?? s));
/** 창 안 요소를 보이게 굴린 뒤 가운데 자리 */
const center = async (q) => {
  const loc = page.locator(q).first();
  if (!(await loc.count())) throw new Error('없음 ' + q);
  await loc.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await wait(180);
  const b = await loc.boundingBox();
  if (!b) throw new Error('보이지 않음 ' + q);
  return b;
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
    console.log('STACK', JSON.stringify(await page.evaluate(() => window.__bodyBlood?.state())));
  },
  async fast(a) {
    await page.evaluate((v) => {
      if (window.__bodyBlood) window.__bodyBlood.fast = v;
    }, Number(a));
  },
  /** 단면 화면에 맞는 카드(보통은 뽑기라 개발용 훅에서 읽는다) */
  async ct() {
    await run.k(`card${await page.evaluate(() => window.__bodyCt)}`);
  },
  /** ★ 끝 상자의 글(- = 비어 있어야 함) */
  async result(a) {
    const r = await page.evaluate(() => window.__bodyBlood.state().result);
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
      if (!/^blood[12]$/.test(k)) await run.close();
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
  await page.screenshot({ path: `shots/tech/bib-_error-${tag}.png` }).catch(() => {});
}
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors', '| fails', fails);
await browser.close();
