// 「요즘 기계 150」 번역 검사 — 사전에 빠진 것 + 실제 앱 화면에 남은 한글.
//   node scripts/modern100/i18n_check.mjs en 2 3 4         (번호는 2,3,4 · 11-20 도 된다)
//   옵션: --no-app (사전만 본다) --base http://localhost:5273/ --shots <폴더>(앱 그림을 남김)
// 먼저 i18n_extract.mjs 로 그 번호를 뽑고(shots/md/i18n/src/NNN.json), i18n_merge.mjs 로 <lang>.json 을 만들어 둔다.
// (a) 사전: 목록 글 칸, 단계·조작·이름표·수치 이름이 사전에 있는지, 수치 값 틀이 phrases 로 모두 옮겨지는지(앱과 같은 방식)
// (b) 앱: #/md/N 을 그 언어로 열어 설명 칸 4개, 모든 단계, 조작 막대 양 끝·빠른 선택마다 화면 글·title·aria 이름·3D 이름표에서 한글을 찾는다.
// 종료 코드: 0 통과 · 1 문제 있음 · 2 쓰는 법이 틀림
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { BASE, I18N_DIR, LANGS, LAUNCH, SRC_DIR, hasHangul, mergedModel, pad3, parseNums, readJson, segmentsOf, translateNoteSim, translateValue } from './i18n_common.mjs';

const argv = process.argv.slice(2);
const opt = (name, def) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : def;
};
const lang = argv[0];
const noApp = argv.includes('--no-app');
const base = opt('--base', BASE);
const shotsDir = opt('--shots', null);
const nums = parseNums(argv.slice(1).filter((a, i, arr) => !a.startsWith('--') && !(i > 0 && ['--base', '--shots'].includes(arr[i - 1]))));
if (!LANGS.includes(lang) || nums.length === 0) {
  console.error(`쓰는 법: node scripts/modern100/i18n_check.mjs <${LANGS.join('|')}> 2 3 4 [--no-app] [--shots 폴더]`);
  process.exit(2);
}

const dict = readJson(join(I18N_DIR, `${lang}.json`), { common: {}, models: {} });
const problems = new Map(); // n → [문장]
const warns = new Map();
const push = (map, n, s) => {
  if (!map.has(n)) map.set(n, []);
  map.get(n).push(s);
};
const short = (s, k = 60) => (s.length > k ? s.slice(0, k) + '…' : s);

// ───────── (a) 사전 ─────────
const srcs = new Map();
for (const n of nums) {
  const src = readJson(join(SRC_DIR, `${pad3(n)}.json`));
  if (!src) {
    push(problems, n, `뽑은 파일이 없음 — 먼저: node scripts/modern100/i18n_extract.mjs ${n}`);
    continue;
  }
  srcs.set(n, src);
  const md = mergedModel(dict, n);
  const P = (s) => push(problems, n, s);
  // 목록 글
  const tx = md.text;
  if (!tx || !tx.title) P('text.title 이 없음(제목이 없으면 이 번호는 번역되지 않은 것으로 보임)');
  else {
    for (const k of ['title', 'where', 'principle', 'easy', 'aka', 'why']) {
      if (!src.text[k]) continue;
      if (!tx[k]) P(`text.${k} 없음`);
      else if (hasHangul(tx[k])) P(`text.${k} 에 한글이 남음: ${short(tx[k])}`);
    }
    if ((src.text.parts ?? []).length !== (tx.parts ?? []).length) P(`text.parts 개수 ${(tx.parts ?? []).length} ≠ 원문 ${(src.text.parts ?? []).length}`);
    if ((src.text.ask ?? []).length !== (tx.ask ?? []).length) P(`text.ask 개수 ${(tx.ask ?? []).length} ≠ 원문 ${(src.text.ask ?? []).length}`);
    for (const x of [...(tx.parts ?? []), ...(tx.ask ?? []).flatMap((a) => [a.q, a.a])]) if (hasHangul(x)) P(`text 에 한글이 남음: ${short(x)}`);
  }
  if (!src.check) continue; // 모델 없는 번호는 목록 글만
  const need = (kind, map, keys) => {
    for (const k of keys) {
      const v = map[k];
      if (!v) P(`${kind} 빠짐: 「${short(k)}」`);
      else if (hasHangul(v)) P(`${kind} 번역에 한글: 「${short(k)}」 → ${short(v)}`);
    }
  };
  need('stages', md.stages, src.check.stages);
  need('controls', md.controls, src.check.controls);
  need('tags', md.tags, src.check.tags);
  need('notes(수치 이름)', { ...md.phrases, ...md.notes }, src.check.labels);
  for (const { label, value } of src.check.values) {
    const r = translateNoteSim(label, value, md);
    if (r.value !== null) continue;
    const miss = segmentsOf(value).filter((s) => translateValue(s, md) === null);
    P(`수치 값이 옮겨지지 않음: 「${short(value, 80)}」 — 빠진 조각: ${miss.map((s) => `「${short(s)}」`).join(', ') || '(조각은 모두 있으나 합치면 한글이 남음 — 더 긴 조각이 짧은 조각을 깨뜨리는지 보세요)'}`);
  }
  // 쓰지 않는 열쇠(모델이 바뀌어 원문이 달라졌을 수 있음)
  const m = dict.models?.[String(n)] ?? {};
  const used = {
    stages: new Set(src.check.stages),
    controls: new Set(src.check.controls),
    tags: new Set(src.check.tags),
    notes: new Set(src.check.labels)
  };
  for (const k of ['stages', 'controls', 'tags', 'notes']) for (const key of Object.keys(m[k] ?? {})) if (!used[k].has(key)) push(warns, n, `${k} 에 원문에 없는 열쇠: 「${short(key)}」(모델 글이 바뀌었나요?)`);
}

// ───────── (b) 앱 ─────────
async function scanPage(page) {
  return page.evaluate(() => {
    const HAN = /[ᄀ-ᇿ㄰-㆏가-힣]/;
    // 요즘 기계 화면(#mode-root, #mode-name)만 본다. 그 밖(홈 단추·알림·문서 제목 등 앱 껍데기)은 따로 알린다
    const scan = (roots) => {
      const hits = [];
      for (const root of roots) {
        if (!root) continue;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const p = node.parentElement;
          if (!p || ['OPTION', 'SCRIPT', 'STYLE', 'NOSCRIPT'].includes(p.tagName)) continue;
          const s = node.textContent.trim();
          if (s && HAN.test(s)) hits.push(`글(${p.className || p.tagName}): ${s}`);
        }
        const els = [root, ...root.querySelectorAll('[title],[aria-label],[placeholder],[aria-valuetext],[alt]')];
        for (const e of els) {
          if (e.tagName === 'OPTION') continue;
          for (const a of ['title', 'aria-label', 'placeholder', 'aria-valuetext', 'alt']) {
            const v = e.getAttribute(a);
            if (v && HAN.test(v)) hits.push(`${a}(${e.className || e.tagName}): ${v}`);
          }
        }
      }
      return hits;
    };
    const hits = scan([document.querySelector('#mode-root'), document.querySelector('#mode-name')]);
    const t = typeof window.__md100 === 'function' ? window.__md100() : null;
    for (const x of t?.tags ?? []) if (x.visible && HAN.test(x.text)) hits.push(`3D 이름표: ${x.text}`);
    const shell = scan([document.querySelector('#mode-home-btn'), document.querySelector('#toast')]);
    if (HAN.test(document.title)) shell.push(`문서 제목: ${document.title}`);
    return { hits, shell };
  });
}

let browser = null;
/** 요즘 기계 화면 밖(앱 껍데기)의 한글 — 번역 작업자 몫이 아니므로 실패로 치지 않고 알린다 */
const shellHits = new Set();
if (!noApp) {
  browser = await chromium.launch(LAUNCH);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript((lg) => {
    try {
      const k = 'mech3d-settings-v1';
      const s = JSON.parse(localStorage.getItem(k) || '{}');
      s.mmLang = lg;
      localStorage.setItem(k, JSON.stringify(s));
    } catch {
      /* 무시 */
    }
  }, lang);
  const page = await ctx.newPage();
  if (shotsDir) mkdirSync(shotsDir, { recursive: true });
  for (const n of nums) {
    const src = srcs.get(n);
    if (!src) continue;
    const found = new Map(); // 글 → 처음 본 곳
    const note = async (where) => {
      // 다른 작업자가 모델 파일을 고치면 개발 서버가 화면을 새로 고칠 수 있다 — 한 번 기다렸다 다시 본다
      let r;
      try {
        r = await scanPage(page);
      } catch {
        await page.waitForTimeout(3000);
        try {
          await page.waitForSelector(src.hasModel ? '.md-stage' : '.md-tab', { timeout: 60000 });
          r = await scanPage(page);
          push(warns, n, `앱이 도중에 새로 고쳐짐(${where}) — 그 뒤 화면은 처음 단계부터 다시 보였을 수 있음`);
        } catch {
          push(warns, n, `앱 화면을 읽지 못함(${where})`);
          return;
        }
      }
      for (const h of r.hits) if (!found.has(h)) found.set(h, where);
      for (const h of r.shell) shellHits.add(h);
    };
    await page.goto('about:blank');
    await page.goto(`${base}#/md/${n}`, { waitUntil: 'load' });
    try {
      await page.waitForSelector(src.hasModel ? '.md-stage' : '.md-tab', { timeout: 60000 });
    } catch {
      push(problems, n, '앱: 화면이 60초 안에 뜨지 않음');
      continue;
    }
    await page.waitForTimeout(1200);
    // 설명 칸 4개
    const tabs = await page.$$eval('.md-tab', (bs) => bs.map((b) => b.dataset.tab));
    for (const id of tabs) {
      await page.click(`.md-tab[data-tab="${id}"]`);
      await page.waitForTimeout(150);
      await note(`설명 칸 ${id}`);
    }
    if (src.hasModel) {
      const stageN = await page.$$eval('.md-stage', (bs) => bs.length);
      for (let i = 0; i < stageN; i++) {
        await page.click(`.md-stage[data-stage="${i}"]`);
        for (let k = 0; k < 3; k++) {
          await page.waitForTimeout(700);
          await note(`단계 ${i}`);
        }
        if (shotsDir) await page.screenshot({ path: join(shotsDir, `${lang}_${pad3(n)}_s${i}.png`) });
        const ctlShown = await page.$('.md-controls:not([hidden]) .md-range');
        if (!ctlShown) continue;
        const ranges = await page.$$eval('.md-controls .md-range', (xs) => xs.map((x) => ({ id: x.id, min: x.min, max: x.max })));
        const setVal = (id, v) =>
          page.evaluate(
            ([id, v]) => {
              const x = document.getElementById(id);
              if (!x) return;
              x.value = v;
              x.dispatchEvent(new Event('input', { bubbles: true }));
            },
            [id, v]
          );
        for (const r of ranges) {
          for (const v of [r.min, r.max]) {
            await setVal(r.id, v);
            for (let k = 0; k < 3; k++) {
              await page.waitForTimeout(600);
              await note(`단계 ${i} 조작 ${r.id}=${v}`);
            }
          }
        }
        const presets = await page.$$eval('.md-preset', (bs) => bs.length);
        for (let p = 0; p < presets; p++) {
          await page.click(`.md-preset >> nth=${p}`);
          for (let k = 0; k < 3; k++) {
            await page.waitForTimeout(600);
            await note(`단계 ${i} 빠른 선택 ${p + 1}`);
          }
        }
        const auto = await page.$('.md-auto');
        if (auto) {
          await auto.click();
          await page.waitForTimeout(400);
          await note(`단계 ${i} 자동으로`);
        }
      }
    }
    for (const [h, where] of found) push(problems, n, `앱 화면에 한글(${where}) — ${short(h, 100)}`);
  }
  await browser.close();
}

// ───────── 보고 ─────────
let bad = 0;
for (const n of nums) {
  const ps = problems.get(n) ?? [];
  const ws = warns.get(n) ?? [];
  if (ps.length) bad++;
  console.log(`${ps.length ? '✗' : '✓'} ${lang} ${n}번 ${srcs.get(n)?.title ?? ''}${ps.length ? ` — 문제 ${ps.length}` : ''}${ws.length ? ` · 알림 ${ws.length}` : ''}`);
  for (const s of ps) console.log(`   - ${s}`);
  for (const s of ws) console.log(`   · ${s}`);
}
if (shellHits.size) console.log(`· 앱 껍데기(요즘 기계 화면 밖, 실패로 치지 않음): ${[...shellHits].map((s) => short(s, 50)).join(' / ')}`);
console.log(bad ? `실패: ${bad} / ${nums.length} 번호` : `통과: ${nums.length} 번호${noApp ? '(사전만, 앱은 보지 않음)' : ''}`);
process.exit(bad ? 1 : 0);
