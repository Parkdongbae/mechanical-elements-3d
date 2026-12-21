// 전기·부품관 점검: node scripts/lee-parts-check.mjs [bright|dark] [wide]
// 전시대 열기·닫기, 조작(슬라이더·단추), 쌓기 체험 성공/실패, 퀴즈 끝까지, 호출 수, 콘솔 오류.
import { launch, openHall } from './lee-parts-lib.mjs';
const env = process.argv[2] === 'dark' ? 'dark' : 'bright';
const size = process.argv[3] === 'mobile' ? '390x844' : undefined; // openHall 은 'WxH' 글자를 받는다
const errors = [];
const b = await launch();
const p = await openHall(b, { env, size, errors });
const click = (t) => p.evaluate((t) => { const x = [...document.querySelectorAll('.mk-exp button')].find((q) => q.textContent.trim() === t); if (x) x.click(); return !!x; }, t);
const slider = (i, v) => p.evaluate(([i, v]) => { const e = document.querySelectorAll('.mk-exp input[type=range]')[i]; if (!e) return; e.value = String(v); e.dispatchEvent(new Event('input', { bubbles: true })); }, [i, v]);
const card = () => p.evaluate(() => [...document.querySelectorAll('.mk-exp-card')].map((d) => d.textContent.trim()).join(' | '));
const shot = (n) => p.screenshot({ path: `shots/lee/parts-chk-${n}-${env}.png`, timeout: 120000 });
const info = await p.evaluate(() => window.__museum.info());
console.log('전체 호출', JSON.stringify(info));
const PLAN = {
  'parts-tv-parts': [['explode', ['분해하기']], ['pick', []]],
  'parts-crt-tube': [['air', ['공기 넣기']], ['vac', ['공기 빼기']]],
  'parts-crt-glass': [['thin', [['s', 0, 1]]], ['thick', [['s', 0, 10]]]],
  'parts-capacitor': [['size', [['s', 0, 3], ['s', 1, 1]]], ['wire', ['콘덴서 이어 보기']]],
  'parts-capacitor-stack': [['demo', ['시범 보기']]],
  'parts-camera-actuator': [['ois', ['보정 켜기']], ['zoom', ['접이식 줌 보기']]],
  'parts-board': [['l3', [['s', 0, 3]]], ['follow', ['길 따라가기']]]
};
for (const [id, steps] of Object.entries(PLAN)) {
  const ok = await p.evaluate((i) => window.__museum.open(i), id);
  await p.waitForTimeout(1500);
  console.log(id, 'open', ok);
  await shot(`${id}-0`);
  for (const [name, acts] of steps) {
    for (const a of acts) {
      if (Array.isArray(a)) await slider(a[1], a[2]);
      else if (!(await click(a))) console.log('  단추 없음', a);
    }
    await p.waitForTimeout(id.endsWith('stack') ? 14000 : 1500);
    await shot(`${id}-${name}`);
    console.log(' ', name, (await card()).slice(0, 90));
  }
  if (id === 'parts-capacitor-stack') {
    // 실패: 전극 연달아 → 같은 쪽 → 얇은 시트
    await click('처음부터 다시');
    for (const t of ['유전체 시트 올리기', '왼쪽 전극 올리기', '왼쪽 전극 올리기']) { await click(t); await p.waitForTimeout(300); }
    console.log('  실패(연달아):', (await card()).slice(0, 80));
    await shot('stack-fail-touch');
    await click('처음부터 다시');
    for (const t of ['유전체 시트 올리기', '왼쪽 전극 올리기', '유전체 시트 올리기', '왼쪽 전극 올리기']) { await click(t); await p.waitForTimeout(300); }
    console.log('  실패(같은 쪽):', (await card()).slice(0, 80));
    await shot('stack-fail-same');
  }
  await p.evaluate(() => window.__museum.close());
  await p.waitForTimeout(700);
}
// 퀴즈
await p.evaluate(() => window.__museum.goto('parts-quiz'));
await p.waitForTimeout(600);
await p.evaluate(() => window.__museum.interact());
await p.waitForTimeout(800);
let n = 0;
for (let k = 0; k < 12; k++) {
  if (await p.evaluate(() => !!document.querySelector('.mk-q-result'))) break;
  await p.evaluate((k) => document.querySelector(`.mk-q-choices button[data-k="${k}"]`)?.click(), [2, 0, 3, 1, 2, 0][k] ?? 0);
  await p.waitForTimeout(250);
  await p.evaluate(() => document.querySelector('.mk-q-explain button')?.click());
  await p.waitForTimeout(250);
  n++;
}
console.log('quiz', n, '문제, 결과:', await p.evaluate(() => document.querySelector('.mk-q-result')?.textContent?.trim()));
await shot('quiz-end');
console.log('호출(끝)', JSON.stringify(await p.evaluate(() => window.__museum.info())));
console.log(errors.length ? '콘솔 오류:\n' + errors.join('\n') : '콘솔 오류 없음');
await b.close();
