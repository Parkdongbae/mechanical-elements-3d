// 「요즘 기계 150」 번역 도구가 함께 쓰는 것 — 경로, 한글 찾기, 수치 글 틀 나누기, 앱과 같은 번역 흉내.
// 앱 코드(src/modern100/lang.ts translateNotes · src/mm507/lang.ts translateValue)와 같은 규칙을 지켜야 한다.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const LANGS = ['en', 'zh', 'ja', 'hi', 'ar'];
export const SRC_DIR = join(ROOT, 'shots', 'md', 'i18n', 'src');
export const I18N_DIR = join(ROOT, 'src', 'modern100', 'i18n');
export const PARTS_DIR = join(I18N_DIR, 'parts');
export const BASE = 'http://localhost:5273/';

export const pad3 = (n) => String(n).padStart(3, '0');

/** 한글 자모·음절(한자·가나는 아님) — mm507/lang.ts 의 HANGUL 과 같다 */
export const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힣]/;
export const hasHangul = (s) => typeof s === 'string' && HANGUL.test(s);

/** 숫자 덩어리(부호·소수점·천 단위 쉼표 포함) */
export const NUM = /[-+−]?\d+(?:[.,]\d+)*/g;

/** 앱이 값에 하는 것과 같은 손질: 숫자 앞 「약 」 → ≈ */
export const normValue = (v) => String(v).replace(/약 (?=\d)/g, '≈');

/** 숫자를 # 으로 바꾼 틀 — 같은 틀이면 같은 번역 조각으로 옮겨진다 */
export const templateOf = (v) => normValue(v).replace(NUM, '#');

/** 틀에서 번역할 한글 조각들(숫자와 「 · 」에서 끊고, 앞뒤 빈칸·쉼표·쌍점을 뗀다) */
export function segmentsOf(v) {
  const out = [];
  for (const piece of normValue(v).split(NUM)) {
    for (const raw of piece.split(' · ')) {
      const s = raw.replace(/^[\s,;:·]+|[\s,;:·]+$/g, '');
      if (hasHangul(s)) out.push(s);
    }
  }
  return out;
}

export function readJson(p, fallback = null) {
  if (!existsSync(p)) return fallback;
  try {
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch (e) {
    throw new Error(`${p}: JSON 을 읽지 못함 — ${e.message}`);
  }
}

/** 번호 목록 인자: "2 3 4", "2,3,4", "11-20" 을 모두 받는다 */
export function parseNums(args) {
  const out = [];
  for (const a of args) {
    for (const part of String(a).split(',')) {
      const m = /^(\d+)(?:-(\d+))?$/.exec(part.trim());
      if (!m) continue;
      const a0 = Number(m[1]);
      const b0 = m[2] ? Number(m[2]) : a0;
      for (let n = a0; n <= b0; n++) if (n >= 1 && n <= 150 && !out.includes(n)) out.push(n);
    }
  }
  return out;
}

export const hasModelFile = (n) => existsSync(join(ROOT, 'src', 'modern100', 'models', `d${pad3(n)}.ts`));

/** 언어 사전의 한 번호 몫 — lang.ts modelDict 와 같은 차례(번호별이 공용을 덮음, 한 글자 조각은 뺌) */
export function mergedModel(dict, n) {
  const c = dict?.common ?? {};
  const m = dict?.models?.[String(n)] ?? {};
  const phrases = { ...(c.phrases ?? {}), ...(m.phrases ?? {}) };
  // 한 글자 조각은 아무 데서나 바꾸면 글이 깨지므로 숫자 바로 뒤의 단위('1.7배'·'0개')로만 쓴다
  const units = {};
  for (const k of Object.keys(phrases)) {
    if (!phrases[k]) delete phrases[k];
    else if (k.trim().length < 2) {
      if (/^[가-힣]$/.test(k.trim())) units[k.trim()] = phrases[k];
      delete phrases[k];
    }
  }
  return {
    units,
    text: m.text ?? null,
    tags: { ...(c.tags ?? {}), ...(m.tags ?? {}) },
    notes: { ...(c.notes ?? {}), ...(m.notes ?? {}) },
    phrases,
    phraseKeys: Object.keys(phrases).sort((a, b) => b.length - a.length),
    stages: m.stages ?? {},
    controls: m.controls ?? {}
  };
}

/** mm507 translateValue 와 같은 일 — 옮기지 못하면 null */
export function translateValue(value, md) {
  if (!hasHangul(value)) return value;
  let v = value;
  for (const k of md.phraseKeys) if (v.includes(k)) v = v.split(k).join(` ${md.phrases[k] ?? k} `);
  if (md.units?.[v.trim()]) v = md.units[v.trim()];
  for (const [u, t] of Object.entries(md.units ?? {})) v = v.replace(new RegExp(`(\\d)${u}(?![가-힣])`, 'g'), `$1 ${t} `).replace(new RegExp(`(?<![가-힣])${u}(?= \\d)`, 'g'), t);
  if (hasHangul(v)) return null;
  return v
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.:;)%·])/g, '$1')
    .replace(/\(\s+/g, '(')
    .trim();
}

/** 수치 한 줄 — 앱(translateNotes)이 보여 줄 글. 값을 옮기지 못하면 value 에 null */
export function translateNoteSim(label, value, md) {
  const l = md.notes[label] ?? md.phrases[label] ?? label;
  const v = translateValue(normValue(value), md);
  return { label: l, value: v === null ? null : v.replace(/(\d) +(?=[°℃])/g, '$1').replace(/≈ +(?=\d)/g, '≈') };
}

/** 브라우저 실행 옵션(규칙 문서와 같다) */
export const LAUNCH = { channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] };
