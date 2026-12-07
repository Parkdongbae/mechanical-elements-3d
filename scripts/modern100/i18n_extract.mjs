// 「요즘 기계 150」 번역할 한글 뽑기 — 번호마다 shots/md/i18n/src/NNN.json 을 만든다.
//   node scripts/modern100/i18n_extract.mjs 2 3 4        (2,3,4 · 11-20 도 된다)
//   옵션: --auto 60 (단계마다 자동 움직임을 몇 초 돌려 볼지) --base http://localhost:5273/
// 들어가는 것:
//   catalog.json 의 글(title·where·principle·easy·parts·aka·why·ask)
//   모델(있을 때만, preview.html 에서 실제로 돌려서): 단계 label·hint, 조작 label·unit·빠른 선택 label,
//   모든 단계의 이름표 글, notes() 의 label·value(단계 × 시각 × 조작 양 끝·0·가운데·처음 값·빠른 선택)
//   value 는 숫자를 # 로 바꾼 「틀」로 묶고, 틀을 숫자와 「 · 」에서 끊은 한글 조각을 phrases 열쇠로 낸다.
// 결과 파일의 skeleton 이 번역 조각 파일(src/modern100/i18n/parts/<lang>/NNN.json)의 모양 그대로다
// — 값이 한국어로 채워져 있으니 번역으로 바꿔 쓰면 된다.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE, LANGS, LAUNCH, PARTS_DIR, ROOT, SRC_DIR, hasHangul, hasModelFile, pad3, parseNums, readJson, segmentsOf, templateOf } from './i18n_common.mjs';

const argv = process.argv.slice(2);
const opt = (name, def) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : def;
};
const AUTO = Number(opt('--auto', '60'));
const base = opt('--base', BASE);
const nums = parseNums(argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--'))));
if (nums.length === 0) {
  console.error('쓰는 법: node scripts/modern100/i18n_extract.mjs 2 3 4 [--auto 60]');
  process.exit(2);
}

const catalog = readJson(join(ROOT, 'public', 'modern100', 'catalog.json'), []);
mkdirSync(SRC_DIR, { recursive: true });

// 공용 사전(parts/<lang>/common.json)에 이미 있는 열쇠는 뼈대에서 뺀다(번역 작업자가 다시 옮기지 않게)
const commonKeys = { tags: new Set(), notes: new Set(), phrases: new Set() };
for (const lg of LANGS) {
  const c = readJson(join(PARTS_DIR, lg, 'common.json'), {});
  for (const k of Object.keys(commonKeys)) for (const key of Object.keys(c[k] ?? {})) commonKeys[k].add(key);
}

/** 브라우저 안에서 돈다 — window.__mm(preview.ts)으로 모델을 직접 다룬다 */
async function probe(autoSec) {
  const mm = window.__mm;
  const m = mm.model;
  const HAN = /[ᄀ-ᇿ㄰-㆏가-힣]/;
  const NUMR = /[-+−]?\d+(?:[.,]\d+)*/g;
  const tags = new Set();
  const labels = new Map(); // label → 처음 본 곳
  const tpl = new Map(); // 틀 → { ex: [보기 값], n, label, at }
  const grabTags = () => {
    for (const t of mm.tags()) if (t.text) tags.add(t.text);
  };
  const grab = (at) => {
    let list = [];
    try {
      list = m.notes ? m.notes() : [];
    } catch (e) {
      list = [];
    }
    for (const nt of list) {
      if (!labels.has(nt.label)) labels.set(nt.label, at);
      const v = String(nt.value).replace(/약 (?=\d)/g, '≈');
      if (!HAN.test(v)) continue;
      const k = v.replace(NUMR, '#');
      const hit = tpl.get(k);
      if (hit) {
        hit.n++;
        if (hit.ex.length < 2 && !hit.ex.includes(v)) hit.ex.push(v);
      } else tpl.set(k, { ex: [v], n: 1, label: nt.label, at });
    }
  };
  let T = 0;
  const run = (sec, dt, at) => {
    const steps = Math.round(sec / dt);
    for (let k = 0; k < steps; k++) {
      T += dt;
      mm.seek(T);
      grab(at);
      if (k % 10 === 0) grabTags();
    }
  };
  const controls = (m.controls ?? []).map((c) => ({ id: c.id, label: c.label, unit: c.unit ?? '', min: c.min, max: c.max, step: c.step, value: c.value }));
  const presets = (m.presets ?? []).map((p) => ({ label: p.label, values: p.values }));
  // 조작 경우: 막대마다 양 끝·처음 값·0(범위 안이면)·가운데, 막대 둘이면 모든 짝, 그리고 빠른 선택
  const snap = (c, v) => Math.min(c.max, Math.max(c.min, Math.round((v - c.min) / c.step) * c.step + c.min));
  const valsOf = (c) => [...new Set([c.min, c.max, c.value, c.min < 0 && c.max > 0 ? 0 : c.min, snap(c, (c.min + c.max) / 2)].map((v) => Number(v.toFixed(6))))];
  let combos = [{}];
  for (const c of controls) {
    const next = [];
    for (const base of combos) for (const v of valsOf(c)) next.push({ ...base, [c.id]: v });
    combos = next;
  }
  if (controls.length === 0) combos = [];
  const scenarios = [...combos.map((values) => ({ name: JSON.stringify(values), values })), ...presets.map((p) => ({ name: `빠른 선택 ${p.label}`, values: p.values }))];
  const stageCount = m.stages.length;
  for (let i = 0; i < stageCount; i++) {
    mm.stage(i);
    grabTags();
    m.resetControls?.();
    grab(`단계 ${i} 자동`);
    run(autoSec, 0.2, `단계 ${i} 자동`);
    const ctlHere = controls.length > 0 && (m.controlStage === undefined || m.controlStage === i);
    if (ctlHere) {
      for (const sc of scenarios) {
        for (const [id, v] of Object.entries(sc.values)) m.setControl?.(id, v);
        grab(`단계 ${i} 조작 ${sc.name}`);
        run(6, 0.25, `단계 ${i} 조작 ${sc.name}`);
        grabTags();
      }
      m.resetControls?.();
      run(2, 0.25, `단계 ${i} 자동으로 돌아옴`);
    }
  }
  return {
    stages: m.stages.map((s) => ({ label: s.label, hint: s.hint })),
    controls,
    presets,
    controlStage: m.controlStage ?? null,
    tags: [...tags],
    labels: [...labels.entries()].map(([label, at]) => ({ label, at })),
    templates: [...tpl.entries()].map(([t, x]) => ({ t, label: x.label, ex: x.ex, n: x.n, at: x.at })),
    simulated: T,
    errors: mm.errors.slice(0, 20)
  };
}

const browser = await chromium.launch(LAUNCH);
const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
let failed = 0;
for (const n of nums) {
  const e = catalog.find((x) => x.n === n);
  if (!e) {
    console.error(`${n}번: catalog.json 에 없음`);
    failed++;
    continue;
  }
  const text = { title: e.title, where: e.where ?? '', principle: e.principle ?? '', easy: e.easy ?? '', parts: e.parts ?? [], aka: e.aka ?? '', why: e.why ?? '', ask: (e.ask ?? []).map((x) => ({ q: x.q, a: x.a })) };
  for (const k of ['where', 'principle', 'easy', 'aka', 'why']) if (!text[k]) delete text[k];
  const out = { n, title: e.title, hasModel: hasModelFile(n), extractedAt: new Date().toISOString(), text };
  const skeleton = { n, text, stages: {}, controls: {}, tags: {}, notes: {}, phrases: {} };
  const context = { phraseExamples: {}, labelsAt: {}, templates: [] };
  if (out.hasModel) {
    const t0 = Date.now();
    await page.goto(`${base}preview.html?md=${n}&stage=0&t=0.001&ui=0`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__mmReady === true, null, { timeout: 60000 });
    const ok = await page.evaluate(() => !!(window.__mm && window.__mm.model && window.__mm.model.stages));
    if (!ok) {
      console.error(`${n}번: 모델을 불러오지 못함 — 목록 글만 뽑음`);
      out.hasModel = false;
      out.modelError = await page.evaluate(() => (window.__mm ? window.__mm.errors.slice(0, 5) : ['__mm 없음']));
    } else {
      const r = await page.evaluate(probe, AUTO);
      const add = (map, k) => {
        if (typeof k === 'string' && hasHangul(k)) map[k] = k;
      };
      for (const s of r.stages) {
        add(skeleton.stages, s.label);
        add(skeleton.stages, s.hint);
      }
      for (const c of r.controls) {
        add(skeleton.controls, c.label);
        add(skeleton.controls, c.unit);
      }
      for (const p of r.presets) add(skeleton.controls, p.label);
      for (const t of r.tags.sort()) if (!commonKeys.tags.has(t)) add(skeleton.tags, t);
      for (const l of r.labels) {
        if (!commonKeys.notes.has(l.label)) add(skeleton.notes, l.label);
        if (hasHangul(l.label)) context.labelsAt[l.label] = l.at;
      }
      for (const t of r.templates) {
        // 숫자가 한 번도 바뀌지 않은 값(보기 값이 하나뿐)은 숫자째 통째로 한 열쇠로 — 고정 숫자에서 문장을 끊지 않는다
        const fixed = t.ex.length === 1 && (t.n >= 3 || !/\d/.test(t.ex[0]));
        const segs = fixed ? [t.ex[0].trim()] : segmentsOf(t.ex[0]);
        for (const s of segs) {
          if (!(s in skeleton.phrases) && !commonKeys.phrases.has(s)) {
            skeleton.phrases[s] = s;
            // 조각이 값 전체와 다를 때만 보기 값을 적는다(숫자가 붙는 자리를 알 수 있게)
            if (t.ex[0] !== s) context.phraseExamples[s] = t.ex;
          }
        }
      }
      context.templates = r.templates.map((t) => ({ label: t.label, template: t.t, examples: t.ex, seen: t.n }));
      out.model = { stages: r.stages, controls: r.controls, presets: r.presets, controlStage: r.controlStage, simulatedSec: Math.round(r.simulated), ms: Date.now() - t0 };
      // 검사가 쓰는 원본(값은 틀마다 보기 하나씩)
      out.check = {
        stages: r.stages.flatMap((s) => [s.label, s.hint]).filter(hasHangul),
        controls: [...r.controls.flatMap((c) => [c.label, c.unit]), ...r.presets.map((p) => p.label)].filter(hasHangul),
        tags: r.tags.filter(hasHangul),
        labels: r.labels.map((l) => l.label).filter(hasHangul),
        values: r.templates.map((t) => ({ label: t.label, value: t.ex[0] }))
      };
      if (r.errors.length) out.modelErrors = r.errors;
    }
  }
  out.skeleton = skeleton;
  out.context = context;
  // 번역할 글자 수(빈칸 빼고) — 사전 열쇠와 값이 같으므로 값만 센다
  const strs = [...Object.values(text).flatMap((v) => (Array.isArray(v) ? v.flatMap((x) => (typeof x === 'string' ? [x] : [x.q, x.a])) : [v]))];
  for (const k of ['stages', 'controls', 'tags', 'notes', 'phrases']) strs.push(...Object.keys(skeleton[k]));
  const chars = strs.join('').replace(/\s/g, '').length;
  out.koChars = chars;
  const file = join(SRC_DIR, `${pad3(n)}.json`);
  writeFileSync(file, JSON.stringify(out, null, 2) + '\n');
  const s = skeleton;
  console.log(
    `${n}번 ${e.title}: ${out.hasModel ? '모델' : '목록만'} · 단계 ${Object.keys(s.stages).length} · 조작 ${Object.keys(s.controls).length} · 이름표 ${Object.keys(s.tags).length} · 수치 이름 ${Object.keys(s.notes).length} · 조각 ${Object.keys(s.phrases).length} · 틀 ${context.templates.length} · 한글 약 ${chars}자 → ${file}`
  );
}
await browser.close();
process.exit(failed ? 1 : 0);
