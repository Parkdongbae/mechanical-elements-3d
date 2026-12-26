// 생명기술 박물관 작은 생명과 감염병의 관(germ) 검증 촬영(tech-bio-grow-verify.mjs 를 본뜸) — 실제 마우스·키보드로 체험을 끝까지 눌러 본다.
//  node scripts/tech-bio-germ-verify.mjs "<명령|명령|…>" [크기] [밝기]
//  명령: open:<전시대 id> | k:<data-k>(창 안 단추를 실제 마우스로) | kr:<data-k>=<값>(슬라이더를 실제 글쇠로) | drag:<data-k>=<0~1>(실제 마우스로 끌기)
//        | say:<이름>(지금 결과 줄) | want:<ok|bad|info|none>=<글 조각>(결과 줄이 그런지 확인 — 다르면 FAIL) | until:<글>(그 글이 나올 때까지) | wait:<ms>
//        | shot:<이름> | dump | overlap(창 넘침) | close | key:<글쇠> | place:x,z,yaw | walk:<글쇠>=<ms> | view:x,y,z>x,y,z | top
//        | allopen | ekey(전시대마다 실제 [E]) | door:<to> | quiz:ok | quiz | sweep(그리기 호출) | entry:<id>(진입 때 가장 긴 한 프레임)
//        | stack(★ 상태 window.__germPcr) | fast:<배속> | untilStack:<ok|bad|info|글> | real(★ 보통: 찾는 유전자가 있는 시료 번호) | result:<글 조각|->(★ 끝 상자) | flow:<이름>(FLOWS 의 길) | flows(모두) | body | state | eval:<식>
//        | hold:<data-k>(누른 채 밖으로 끌고 나가 떼기). 길 이름: 전시대 이름 + norm*(보통 끝까지) + cut*(시범 도중 끼어들기)
//  HALL=germ(기본) | grow | lobby. 크기 1280x800(기본) | 390x844, 밝기 bright(기본) | dark. 그림은 shots/tech/bie-<이름>-<크기>-<밝기>.png. 콘솔 오류와 경고를 끝에 모아 보인다
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [prog = 'dump', size = '1280x800', env = 'bright'] = process.argv.slice(2);
const HALL = process.env.HALL ?? 'germ';
const [W, H] = size.split('x').map(Number);
const BASE = `http://localhost:${process.env.PORT ?? 5282}/`;
/** 퀴즈 정답 자리(0부터) */
const ANSWERS = [0, 1, 2, 3, 0, 2];
const IDEA = 'k:idea1|want:bad|k:idea0|want:ok';
/** 전시대마다 틀리기 → 맞히기 → 보통 → 닫고 다시 열기(앞 결과가 남지 않는가) → 시범. flow:<이름> 하나, flows 모두 */
const FLOWS = {
  scope: `open:germ-scope|shot:scope-0|k:go|want:bad=너무 멀어서|kr:knob=64|k:go|want:bad=작게|k:lens1|kr:knob=5|k:go|want:bad=너무 가까워서|kr:knob=30|k:go|want:ok=물방울|shot:scope-drop|k:sample1|kr:knob=36|k:go|want:ok=코르크|shot:scope-cork|${IDEA}|k:lv1|want:none|k:lens1|kr:knob=30|k:go|want:info=코르크|k:sample1|kr:knob=36|k:go|want:ok|close|open:germ-scope|want:none|k:demo|until:물방울 속 작은 생물이`,
  bacteria: `open:germ-bacteria|shot:bac-0|k:b0|want:bad=먼저|k:go|until:한데 섞여|shot:bac-mix|k:way1|k:go|until:칸마다|k:b2|want:info=카드를 하나|k:a0|k:b2|want:bad=쓸모|k:b0|want:bad=저마다 특정한|k:b1|want:info=이어졌어요|k:a1|k:b0|want:ok|shot:bac-ok|${IDEA}|k:lv1|want:none|shot:bac-normal|close|open:germ-bacteria|want:none|k:demo|until:병 하나에 세균`,
  clean: `open:germ-clean|shot:clean-0|k:shelf|want:bad=없애는 칸|k:dis|want:bad=때가 묻은|k:wash|want:info=아직 남아|k:dis|want:info|k:shelf|want:bad=손에 있던|k:hand|want:info|k:dis|k:shelf|want:info=놓았어요|k:wash|k:dis|k:shelf|k:wash|shot:clean-wash|k:dis|k:shelf|want:ok|wait:1200|shot:clean-ok|${IDEA}|k:lv1|want:none|k:hand|k:wash|k:dis|k:shelf|want:bad=손에 있던|close|open:germ-clean|want:none|k:demo|until:기구 셋을 모두`,
  why: `open:germ-pox-why|shot:why-0|k:check|want:bad=아직 불이|kr:year=21|want:info=1721|kr:year=96|want:info=1796|k:check|want:info=모두 놓아|k:card1|k:card0|k:check|want:bad=1721년에|k:card1|k:card0|k:card0|k:card1|k:check|want:ok|wait:900|shot:why-ok|${IDEA}|k:lv1|want:none|close|open:germ-pox-why|want:none|k:demo|until:인두법이 먼저`,
  who: `open:germ-pox-who|shot:who-0|k:check|want:info=모두 놓아|k:card2|k:card0|k:card1|k:check|want:bad=결과를|k:card2|k:card0|k:card1|k:card1|k:card0|k:card2|k:check|want:bad=1774년|k:card1|k:card0|k:card2|k:card0|k:card1|k:card2|k:check|want:ok|wait:3800|shot:who-ok|${IDEA}|k:lv1|want:none|close|open:germ-pox-who|want:none|k:demo|until:차례가 맞아요`,
  kr: `open:germ-pox-kr|shot:kr-0|k:go|want:bad=먼저 부산|k:place0|k:job0|k:go|want:info=1879|k:place2|k:job2|k:go|want:bad=종두장을 열기 전에|k:place1|k:go|want:bad=충주에서는|k:job1|k:go|want:info=40여 명|k:place0|k:go|want:info=이미|k:place2|k:job2|k:go|want:ok|wait:2500|shot:kr-ok|${IDEA}|k:lv1|want:none|k:place0|k:job3|k:go|want:bad=허준|close|open:germ-pox-kr|want:none|k:demo|until:부산에서 배우고`,
  dong: `open:germ-donguibogam|shot:dong-0|k:a1|k:b0|want:bad=1610|k:b1|want:info=1613|k:a2|k:b1|want:bad=요즘|k:b2|want:info=2009|k:a0|k:b0|want:ok|wait:900|shot:dong-ok|${IDEA}|k:lv1|want:none|k:a0|k:b3|want:bad=1798|close|open:germ-donguibogam|want:none|k:demo|until:세 해를 모두`,
  mold: `open:germ-mold|shot:mold-0|k:ans0|want:info=먼저|k:go|until:맑은 둘레가|k:ans1|want:bad=맑은 둘레|k:ans0|want:info=세균에는 들었어요|k:dish1|k:go|until:그대로예요|k:ans0|want:bad=바이러스에는|k:ans1|want:ok|shot:mold-ok|${IDEA}|k:lv1|want:none|k:go|want:info=예상을|k:ans0|k:go|until:세균에는 들었어요|k:dish1|k:ans0|k:go|until:듣지 않아요|want:bad|k:ans1|k:go|until:두 접시를|want:ok|close|open:germ-mold|want:none|k:demo|until:두 접시를`,
  vaccine: `open:germ-vaccine|shot:vac-0|k:meet|until:뒤늦게|want:bad|k:b0|want:info=카드를 하나|k:a2|k:b0|want:bad=지시문|k:b2|want:info=그대로|wait:1000|shot:vac-rna|k:meet|until:이은 칸은|want:bad|k:a0|k:b1|want:bad=비활성화|k:b0|want:info|k:a1|k:b1|want:info=셋을 모두|wait:2500|k:meet|wait:1900|shot:vac-meet|until:세 갈래 모두|want:ok|${IDEA}|k:lv1|want:none|close|open:germ-vaccine|want:none|k:demo|until:세 갈래 모두`,
  pcr1: `open:germ-pcr|shot:pcr-1|k:check|want:info=모두 놓아|k:card2|k:card0|k:card1|k:check|want:bad=먼저 검체|k:card2|k:card0|k:card1|k:card0|k:card2|k:card1|k:check|want:bad=늘리기 전에는|k:card2|k:card1|k:card1|k:card2|k:check|want:ok|k:stage1|want:none|k:temp1|want:bad=아직 붙어|k:temp2|want:bad=틀이 없어요|k:temp0|want:info=갈라져요|wait:1300|shot:pcr-2-hot|k:temp0|want:bad=이미 갈라|k:temp2|want:bad=먼저 식혀|k:temp1|want:info=시작 조각|wait:1300|shot:pcr-2-cool|k:temp0|want:bad=떨어져요|k:temp1|want:bad=이미 붙었|k:temp2|want:info=1개가 2개|wait:1800|shot:pcr-2-grow|k:temp0|k:temp1|k:temp2|want:info=2개가 4개|k:temp0|wait:1200|shot:pcr-2-hot3|k:temp1|k:temp2|want:ok=3번 돌려 8개|wait:1800|shot:pcr-2-ok`,
  pcr2: `k:stage2|want:none|k:ans0|want:info=먼저 바퀴|k:go|until:1,024개|k:ans0|want:bad=1,024개|kr:cycles=30|k:go|until:신호가 떴어요|shot:pcr-3-yes|k:ans1|want:bad=있다는 뜻|k:ans0|want:info=찾았어요|k:sample1|k:go|until:뜨지 않아요|k:ans0|want:bad=뜨지 않았어요|k:ans1|want:ok|shot:pcr-3-ok|k:stage3|want:none|k:why0|want:info=두 눈금|k:scale1|shot:pcr-4-log|k:why1|want:bad=105만|k:why2|want:bad=새로 들어온|k:why0|want:ok|shot:pcr-4-ok|result:네 단계를 모두`,
  pcrN: `open:germ-pcr|want:none|result:-|k:lv1|k:card0|k:card1|k:card2|k:check|want:ok|k:stage1|k:temp0|k:temp1|k:temp2|k:temp0|k:temp1|k:temp2|k:temp0|k:temp1|k:temp2|k:temp0|k:temp1|k:temp2|want:ok=4번 돌려 16개|wait:1800|shot:pcrN-2|k:stage2|real:0|kr:cycles=20|k:go|until:아직 뜨지|k:ans1|want:bad|kr:cycles=36|k:go|until:뜨지 않아요|k:ans1|want:info=없어요|real:1|k:go|until:신호가 떴어요|shot:pcrN-3|k:ans0|want:ok|k:stage3|k:scale1|k:why0|want:info=넘는 때|k:at1|want:bad=적어요|k:at3|want:bad=앞에서|k:at2|want:ok|result:네 단계를 모두|k:reset|result:-|close|open:germ-pcr|want:none|result:-|k:demo|until:맞아요. 검체|k:stage1|k:demo|until:3번 돌려|k:stage2|k:demo|until:두 시료를 모두|k:stage3|k:demo|until:맞아요. 10번|result:-|close`,
  // 보통을 끝까지(위 길에서 보통을 끝까지 풀지 않는 전시대)
  normA: `open:germ-bacteria|k:lv1|k:way1|k:go|until:칸마다|k:a1|k:b0|want:info|k:a0|k:b1|want:ok|k:b2|want:ok|open:germ-clean|k:lv1|k:hand|k:wash|k:hand|k:dis|k:shelf|want:info=놓았어요|k:wash|k:hand|k:dis|k:shelf|want:info=놓았어요|k:wash|k:dis|k:hand|k:shelf|want:ok|wait:900|shot:clean-normal|k:shelf|want:ok|k:wash|want:ok|close`,
  normB: `open:germ-pox-why|k:lv1|kr:year=21|want:info=1721|kr:year=96|want:info=1796|k:card0|k:card1|k:check|want:ok|open:germ-pox-who|k:lv1|k:card0|k:card1|k:card2|k:check|want:ok|open:germ-pox-kr|k:lv1|k:place0|k:job0|k:go|want:info|k:place1|k:job1|k:go|want:info|k:place2|k:job2|k:go|want:ok|close`,
  normC: `open:germ-donguibogam|k:lv1|k:a0|k:b0|want:info=1610|k:a1|k:b1|want:info=1613|k:a2|k:b2|want:ok|wait:900|shot:dong-normal|open:germ-vaccine|k:lv1|k:a0|k:b0|want:info|k:a1|k:b1|want:info|k:a2|k:b2|want:info=셋을 모두|k:meet|until:세 갈래 모두|want:ok|k:reset|want:none|close`,
  // 시범이 도는 중에 다른 단추 — 시범이 멈추고 뒤에 결과가 저절로 나오지 않는가. hold = 누른 채 밖으로 끌고 나가 떼기
  cutA: `open:germ-scope|k:demo|wait:2200|k:sample1|want:none|wait:5000|want:none|hold:go|wait:300|want:none|open:germ-bacteria|k:demo|wait:3000|k:way0|want:none|wait:8000|want:none|open:germ-clean|k:demo|wait:2600|k:hand|want:info=손을 씻었어요|wait:6000|want:info=손을 씻었어요|hold:wash|want:info=손을 씻었어요|close`,
  cutB: `open:germ-pox-why|k:demo|wait:3500|kr:year=5|want:none|wait:9000|want:none|open:germ-pox-who|k:demo|wait:2600|k:check|want:info=모두 놓아|wait:4000|want:info=모두 놓아|open:germ-pox-kr|k:demo|wait:4600|k:place0|want:none|wait:6500|want:none|hold:go|want:none|close`,
  cutC: `open:germ-donguibogam|k:demo|wait:3300|k:a1|want:none|wait:6000|want:none|open:germ-mold|k:demo|wait:2800|k:dish1|want:none|wait:9000|want:none|open:germ-vaccine|k:demo|wait:4500|k:meet|until:뒤늦게|want:bad|wait:7000|want:bad|close`,
  cutP: `open:germ-pcr|k:demo|wait:2400|k:check|want:info=모두 놓아|wait:4000|want:info=모두 놓아|k:stage1|k:demo|wait:4200|k:temp0|want:info=갈라져요|wait:5000|want:info=갈라져요|hold:temp1|want:info=갈라져요|k:temp1|k:temp2|k:temp0|k:temp1|k:temp2|k:temp0|k:temp1|k:temp2|want:ok|k:temp0|want:info=갈라져요|k:stage2|k:demo|wait:3200|k:sample1|want:none|wait:7000|want:none|k:go|wait:800|drag:cycles=0.9|want:none|wait:3500|want:none|k:stage3|k:demo|wait:2500|k:scale0|want:none|wait:4500|want:none|k:lv1|k:stage3|k:demo|wait:2500|k:at0|want:bad|wait:4500|want:bad|close`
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
  const file = `shots/tech/bie-${name}-${tag}.png`;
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
    await wait(touch ? 5000 : 2500);
  },
  async k(a) {
    const b = await center(`.mk-exp [data-k="${a}"]`);
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await wait(320);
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
  async kr(a) {
    const [k, v] = a.split('=');
    const r = page.locator(`.mk-exp input[data-k="${k}"]`);
    await r.scrollIntoViewIfNeeded();
    await r.focus();
    for (let n = 0; n < 400; n++) {
      const cur = Number(await r.inputValue());
      if (cur === Number(v)) break;
      await page.keyboard.press(cur < Number(v) ? 'ArrowRight' : 'ArrowLeft');
    }
    await wait(350);
  },
  async drag(a) {
    const [k, f] = a.split('=');
    const q = `.mk-exp input[data-k="${k}"]`;
    const b = await center(q);
    const r = page.locator(q);
    const at = await r.evaluate((e) => (Number(e.value) - Number(e.min)) / (Number(e.max) - Number(e.min)));
    const px = (u) => b.x + 10 + (b.width - 20) * u;
    await page.mouse.move(px(at), b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(px(Number(f)), b.y + b.height / 2, { steps: 12 });
    await page.mouse.up();
    await wait(350);
    console.log('DRAG', k, at.toFixed(2), '->', await r.inputValue());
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
      await opts.nth(a === 'ok' ? ANSWERS[q] : q % 2 ? 3 : 0).click();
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
    console.log('STACK', JSON.stringify(await page.evaluate(() => window.__germPcr?.state())));
  },
  async fast(a) {
    await page.evaluate((v) => {
      if (window.__germPcr) window.__germPcr.fast = v;
    }, Number(a));
  },
  async untilStack(a) {
    for (let n = 0; n < 200; n++) {
      const s = await page.evaluate(() => window.__germPcr?.state());
      if (s && (s.kind_ === a || s.text.includes(a))) return;
      await wait(200);
    }
    fails++;
    console.log('FAIL untilStack', a);
  },
  /** ★ 3단계 보통: 찾는 유전자가 있는 쪽(real:1) 또는 없는 쪽(real:0) 시료를 실제로 누른다 */
  async real(a) {
    const r = await page.evaluate(() => window.__germPcr.state().real);
    await run.k(`sample${a === '1' ? r : 1 - r}`);
  },
  /** ★ 끝 상자의 글(- = 비어 있어야 함) */
  async result(a) {
    const r = await page.evaluate(() => window.__germPcr.state().result);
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
      if (k !== 'pcr1') await run.close();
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
  await page.screenshot({ path: `shots/tech/bie-_error-${tag}.png` }).catch(() => {});
}
console.log(errors.length ? 'console errors:\n' + errors.join('\n') : 'no console errors', '| fails', fails);
await browser.close();
