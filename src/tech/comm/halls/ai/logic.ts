// 인공지능 관의 모든 셈 — 화면과 떼어 여기 한 파일에 둔다(three.js 를 부르지 않는다). 숫자는 모두 체험용.
// 바탕: docs/tech-text/comm/ai.md 의 셈표. 맨 아래 dry() 가 모든 갈래를 한 번에 셈하고,
// scripts/tech-comm-ai-verify.mjs 의 dry 명령이 글 초안의 기대표와 하나씩 대조한다.

/** 너비 · 높이(cm) */
export type WH = readonly [number, number];
export type Kind = 'cup' | 'plate';
export const KIND_NAME: Record<Kind, string> = { cup: '컵', plate: '접시' };

export interface Thing {
  name: string;
  at: WH;
  kind: Kind;
}
const T = (name: string, kind: Kind, w: number, h: number): Thing => ({ name, kind, at: [w, h] });

/** 새 물건 여섯(ai-rules · ai-learn · ai-teach 가 함께 쓴다) */
export const NEWS: readonly Thing[] = [T('긴 컵', 'cup', 8, 16), T('가운데 컵', 'cup', 8, 10), T('낮은 컵', 'cup', 9, 7), T('넓은 접시', 'plate', 25, 3), T('오목한 접시', 'plate', 16, 5), T('작은 접시', 'plate', 13, 2)];
export const VASE: WH = [12, 20];
export const SPOON: WH = [4, 2];

// ───────── ai-rules: 만약 ~이면 컵, 아니면 접시 ─────────

export const RULES: readonly ((p: WH) => boolean)[] = [([w, h]) => h > w, ([, h]) => h >= 6, ([w]) => w <= 10];
export const byRule = (r: number, p: WH): Kind => (RULES[r]!(p) ? 'cup' : 'plate');

// ───────── 가운데 점으로 가르기(ai-learn · ai-teach) ─────────

/** 본보기 카드 열두 장: 앞 여섯이 컵(긴 컵 셋 · 낮은 컵 셋), 뒤 여섯이 접시(넓은 접시 셋 · 작은 접시 셋) */
export const CARDS: readonly Thing[] = [
  T('긴 컵 1', 'cup', 7, 15),
  T('긴 컵 2', 'cup', 8, 14),
  T('긴 컵 3', 'cup', 7, 13),
  T('낮은 컵 1', 'cup', 8, 7),
  T('낮은 컵 2', 'cup', 9, 6),
  T('낮은 컵 3', 'cup', 7, 6),
  T('넓은 접시 1', 'plate', 24, 3),
  T('넓은 접시 2', 'plate', 22, 2),
  T('넓은 접시 3', 'plate', 26, 4),
  T('작은 접시 1', 'plate', 12, 2),
  T('작은 접시 2', 'plate', 13, 3),
  T('작은 접시 3', 'plate', 11, 2)
];
/** 묶음 ㉮(긴 컵 셋 + 작은 접시 셋) · ㉯(낮은 컵 셋 + 넓은 접시 셋) · ㉰(고루 섞음) */
export const SET_A: readonly number[] = [0, 1, 2, 9, 10, 11];
export const SET_B: readonly number[] = [3, 4, 5, 6, 7, 8];
export const SET_C: readonly number[] = [0, 3, 4, 6, 9, 10];

/** 배운 것: 컵 세 장과 접시 세 장의 너비 합 · 높이 합(평균 대신 합을 써서 정수로 견준다) */
export interface Model {
  cup: WH;
  plate: WH;
}
export function learn(pick: readonly number[]): Model {
  const sum = (k: Kind): WH => {
    const l = pick.map((i) => CARDS[i]!).filter((c) => c.kind === k);
    return [l.reduce((s, c) => s + c.at[0], 0), l.reduce((s, c) => s + c.at[1], 0)];
  };
  return { cup: sum('cup'), plate: sum('plate') };
}
const far = (s: WH, p: WH): number => (3 * p[0] - s[0]) ** 2 + (3 * p[1] - s[1]) ** 2;
export const answer = (m: Model, p: WH): Kind => (far(m.cup, p) < far(m.plate, p) ? 'cup' : 'plate');
/** 가운데 점까지의 거리(보여 주는 값) */
export const dist = (m: Model, k: Kind, p: WH): number => Math.sqrt(far(m[k], p)) / 3;
export const centre = (m: Model, k: Kind): [number, number] => [m[k][0] / 3, m[k][1] / 3];
/** 새 물건 여섯 가운데 틀린 것의 번호 */
export const wrongOf = (m: Model): number[] => NEWS.flatMap((q, i) => (answer(m, q.at) === q.kind ? [] : [i]));

/** 격자의 크기: 너비 0~30, 높이 0~20 */
export const GW = 30;
export const GH = 20;
/** 두 가운데 점에서 같은 거리에 있는 선을 격자 안에서 자른 두 끝(없으면 null) */
export function border(m: Model): [WH, WH] | null {
  const [ax, ay] = centre(m, 'cup');
  const [bx, by] = centre(m, 'plate');
  const [nx, ny] = [bx - ax, by - ay];
  const c = nx * ((ax + bx) / 2) + ny * ((ay + by) / 2);
  const hit: [number, number][] = [];
  const add = (x: number, y: number): void => {
    if (x < -1e-9 || x > GW + 1e-9 || y < -1e-9 || y > GH + 1e-9) return;
    if (!hit.some((q) => Math.hypot(q[0] - x, q[1] - y) < 1e-6)) hit.push([x, y]);
  };
  if (Math.abs(ny) > 1e-9) for (const x of [0, GW]) add(x, (c - nx * x) / ny);
  if (Math.abs(nx) > 1e-9) for (const y of [0, GH]) add((c - ny * y) / nx, y);
  return hit.length >= 2 ? [hit[0]!, hit[1]!] : null;
}

// ───────── ai-teach 마당 1: 손으로 정한 선 ─────────

/** 왼끝 l, 오른끝 r 인 선에서 틀린 카드 번호. 선에 딱 걸리면 틀린 것으로 센다(양쪽에 30을 곱해 정수로 견준다) */
export function lineWrong(l: number, r: number): number[] {
  return CARDS.flatMap((c, i) => {
    const d = c.at[1] * GW - (l * GW + (r - l) * c.at[0]);
    return (c.kind === 'cup' ? d > 0 : d < 0) ? [] : [i];
  });
}

// ───────── ai-bias: 눈밭의 늑대 ─────────

/** 장면 하나: 눈이 있나, 늑대인가 */
export interface Scene {
  snow: boolean;
  wolf: boolean;
}
const S = (snow: number, wolf: number): Scene => ({ snow: !!snow, wolf: !!wolf });
/** 본보기 묶음: 치우친 것 · 고루 섞은 것 */
export const BUNDLES: readonly (readonly Scene[])[] = [
  [S(1, 1), S(1, 1), S(1, 1), S(0, 0), S(0, 0), S(0, 0)],
  [S(1, 1), S(1, 1), S(0, 1), S(1, 0), S(0, 0), S(0, 0)]
];
/** 새 장면: 눈밭의 늑대 · 풀밭의 늑대 · 눈밭의 썰매개 · 풀밭의 썰매개 */
export const SCENES: readonly Scene[] = [S(1, 1), S(0, 1), S(1, 0), S(0, 0)];
export type Look = 'snow' | 'shape';
/** 본보기를 더 많이 맞게 가르는 특징. 같으면 화면을 더 넓게 차지한 배경을 먼저 고른다 */
export function lookFor(b: number): { snow: number; shape: number; pick: Look } {
  const l = BUNDLES[b]!;
  const snow = l.filter((q) => q.snow === q.wolf).length;
  const shape = l.length; // 생김새는 늘 맞게 가른다
  return { snow, shape, pick: snow >= shape ? 'snow' : 'shape' };
}
/** 묶음 b 로 배운 뒤 장면 q 를 늑대라고 답하나 */
export const saysWolf = (b: number, q: Scene): boolean => (lookFor(b).pick === 'snow' ? q.snow : q.wolf);

// ───────── ai-perceptron: 여섯 칸 카드 기계 ─────────

/** 카드를 넣는 차례(칸 번호 0~5, 왼쪽 카드와 오른쪽 카드를 번갈아) */
export const TURN: readonly number[] = [0, 3, 1, 4, 2, 5];
export const isLeft = (cell: number): boolean => cell < 3;
/** 바늘 값으로 낸 답: 1 왼쪽, −1 오른쪽, 0 아직 못 가림 */
export const lamp = (v: number): number => (v >= 2 ? 1 : v <= -2 ? -1 : 0);
export const fits = (cell: number, v: number): boolean => lamp(v) === (isLeft(cell) ? 1 : -1);

// ───────── ai-layers: 세 층 신경망 ─────────

export const LETTERS = ['ㄱ', 'ㄴ', 'ㅁ'] as const;
/** 가운데 마디: 윗줄 · 아랫줄 · 왼줄 · 오른줄(칸 번호 0~8) */
export const MID: readonly (readonly number[])[] = [
  [0, 1, 2],
  [6, 7, 8],
  [0, 3, 6],
  [2, 5, 8]
];
/** 끝 판 가중치: 글자마다 [윗줄, 아랫줄, 왼줄, 오른줄], 그리고 더하는 수 */
export const WEIGHT: readonly (readonly number[])[] = [
  [1, -1, -1, 1],
  [-1, 1, 1, -1],
  [1, 1, 1, 1]
];
export const BASE = [0, 0, -1] as const;
/** 글자 본보기(켠 칸) */
export const GLYPH: readonly (readonly number[])[] = [
  [0, 1, 2, 5, 8],
  [0, 3, 6, 7, 8],
  [0, 1, 2, 3, 5, 6, 7, 8]
];
export const cellsOf = (on: readonly number[]): boolean[] => Array.from({ length: 9 }, (_, i) => on.includes(i));
export function net(on: readonly boolean[]): { mid: number[]; score: number[]; best: number } {
  const mid = MID.map((l) => (l.every((i) => on[i]) ? 1 : 0));
  const score = WEIGHT.map((w, k) => w.reduce((s, v, i) => s + v * mid[i]!, 0) + BASE[k]!);
  const top = Math.max(...score);
  const at = score.flatMap((v, i) => (v === top ? [i] : []));
  return { mid, score, best: at.length === 1 ? at[0]! : -1 };
}

// ───────── ai-word: 다음 낱말 ─────────

/** 배운 문장 열 개(이 관에서 지은 어느 마을의 하루) */
export const LINES: readonly string[] = [
  '아침에 하늘이 맑아요',
  '낮에 하늘이 맑아요',
  '저녁에 하늘이 맑아요',
  '저녁에 하늘이 흐려요',
  '아침에 바람이 불어요',
  '낮에 바람이 불어요',
  '저녁에 바람이 멈춰요',
  '저녁에 달이 보여요',
  '아침에 해가 보여요',
  '낮에 해가 보여요'
];
export const FIRST = ['아침에', '낮에', '저녁에'] as const;
export interface Next {
  word: string;
  n: number;
  /** 반올림한 퍼센트 */
  pct: number;
}
/** 앞 낱말 바로 뒤에 온 낱말과 횟수(많은 것부터, 같으면 배운 차례) */
export function nextOf(word: string): Next[] {
  const m = new Map<string, number>();
  for (const l of LINES) {
    const w = l.split(' ');
    for (let i = 0; i + 1 < w.length; i++) if (w[i] === word) m.set(w[i + 1]!, (m.get(w[i + 1]!) ?? 0) + 1);
  }
  const all = [...m.values()].reduce((s, v) => s + v, 0);
  return [...m].map(([w, n]) => ({ word: w, n, pct: Math.round((n / all) * 100) })).sort((a, b) => b.n - a.n);
}

// ───────── ai-picture: 잡음을 걷는 구슬판 ─────────

export const SIDE = 8;
const bits = (s: string): boolean[] => [...s.replace(/\s/g, '')].map((c) => c === '#');
/** 집 · 돛단배(위에서 아래로 여덟 줄) */
export const PICTURES: readonly boolean[][] = [
  bits(`...##...
        ..####..
        .######.
        ########
        .##..##.
        .##..##.
        .######.
        .######.`),
  bits(`...#....
        ...##...
        ...###..
        ...####.
        ...#....
        ########
        .######.
        ..####..`)
];
/** 처음에 뒤집혀 있는 구슬 32개를 제자리로 돌리는 차례(그림마다 정해 둠) */
export const ORDER: readonly number[][] = [21, 58].map((seed) => {
  let s = seed;
  const rnd = (): number => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const a = Array.from({ length: SIDE * SIDE }, (_, i) => i);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a.slice(0, 32);
});
/** 그림 k 를 step 단계(0~4)까지 걷은 구슬판 */
export function beads(k: number, step: number): boolean[] {
  const off = new Set(ORDER[k]!.slice(step * 8));
  return PICTURES[k]!.map((v, i) => (off.has(i) ? !v : v));
}
export const noiseLeft = (k: number, step: number): number => beads(k, step).filter((v, i) => v !== PICTURES[k]![i]).length;

// ───────── ai-balance: 나란한 저울 ─────────

/** 기울기: 왼쪽만 1, 오른쪽만 −1, 둘 다 있거나 둘 다 없으면 0(수평) */
export const tiltOf = (left: boolean, right: boolean): number => Number(left) - Number(right);

// ───────── 검증용 ─────────

/** 모든 갈래를 셈해 표로 돌려준다(검증 스크립트의 dry 명령) */
export function dry(): Record<string, unknown> {
  const names = (l: number[]): string[] => l.map((i) => NEWS[i]!.name);
  const f1 = (v: number): string => v.toFixed(1);
  // 마당 1
  const good: string[] = [];
  let mixedDown = true;
  for (let l = 0; l <= GH; l++)
    for (let r = 0; r <= GH; r++) {
      const w = lineWrong(l, r).map((i) => CARDS[i]!.kind);
      if (!w.length) good.push(`${l},${r}`);
      if (w.includes('cup') && w.includes('plate') && l <= r) mixedDown = false;
    }
  // 마당 2: 컵 셋 × 접시 셋 = 400가지
  const trio = (from: number): number[][] => {
    const out: number[][] = [];
    for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) for (let c = b + 1; c < 6; c++) out.push([from + a, from + b, from + c]);
    return out;
  };
  const count = { all: 0, 0: 0, 1: 0, 2: 0, tie: 0 } as Record<string, number>;
  const cell: Record<string, { n: number; miss: Record<string, number> }> = {};
  for (const cu of trio(0))
    for (const pl of trio(6)) {
      const m = learn([...cu, ...pl]);
      const w = names(wrongOf(m));
      count.all!++;
      count[w.length]!++;
      if ([...NEWS.map((q) => q.at), SPOON].some((p) => far(m.cup, p) === far(m.plate, p))) count.tie!++;
      const key = `${cu.filter((i) => i < 3).length},${pl.filter((i) => i < 9).length}`;
      const c = (cell[key] ??= { n: 0, miss: {} });
      c.n++;
      if (w.length) c.miss[w.join('+')] = (c.miss[w.join('+')] ?? 0) + 1;
    }
  const table = [0, 1, 2, 3].map((a) =>
    [0, 1, 2, 3].map((b) => {
      const c = cell[`${a},${b}`]!;
      return Object.entries(c.miss).map(([k, v]) => `${k} ${v}/${c.n}`).join(' · ') || '-';
    })
  );
  const setInfo = (s: readonly number[]): unknown => {
    const m = learn(s);
    const w = wrongOf(m);
    return { cup: centre(m, 'cup').map(f1).join(), plate: centre(m, 'plate').map(f1).join(), right: 6 - w.length, wrong: w.map((i) => [NEWS[i]!.name, f1(dist(m, 'cup', NEWS[i]!.at)), f1(dist(m, 'plate', NEWS[i]!.at))]) };
  };
  const mc = learn(SET_C);
  // ai-learn: 긴 컵 셋 + 작은 접시 셋으로 배움
  const ml = learn(SET_A);
  // ai-perceptron
  const w = [0, 0, 0, 0, 0, 0];
  const rounds = [0, 1, 2].map(() => {
    let fixes = 0;
    let right = 0;
    for (const c of TURN) {
      if (fits(c, w[c]!)) right++;
      else {
        w[c]! += isLeft(c) ? 1 : -1;
        fixes++;
      }
    }
    return { fixes, w: [...w], right };
  });
  // ai-layers
  const say = (b: number): string => LETTERS[b] ?? '?';
  const lc: Record<string, number> = { ㄱ: 0, ㄴ: 0, ㅁ: 0, '?': 0 };
  for (let k = 0; k < 512; k++) lc[say(net(Array.from({ length: 9 }, (_, i) => !!(k & (1 << i)))).best)]!++;
  const row = (name: string, on: readonly number[]): unknown => {
    const n = net(cellsOf(on));
    return [name, n.score.map((v) => v + 0), say(n.best)];
  };
  const less = (k: number, cellNo: number): number[] => GLYPH[k]!.filter((i) => i !== cellNo - 1);
  const keys = Array.from({ length: 9 }, (_, i) => i).filter((i) => {
    const on = cellsOf(GLYPH[2]!);
    on[i] = !on[i];
    return net(on).best !== 2;
  });
  // ai-word
  const words = [...FIRST, '하늘이', '바람이', '해가', '달이'];
  const made = FIRST.flatMap((a) => nextOf(a).flatMap((b) => nextOf(b.word).map((c) => `${a} ${b.word} ${c.word}`)));
  return {
    rules: RULES.map((_, r) => {
      const wrong = NEWS.filter((q) => byRule(r, q.at) !== q.kind).map((q) => q.name);
      return { right: 6 - wrong.length, wrong, vase: KIND_NAME[byRule(r, VASE)] };
    }),
    learn: { old: SET_A.filter((i) => answer(ml, CARDS[i]!.at) === CARDS[i]!.kind).length, fresh: 6 - wrongOf(ml).length, wrong: names(wrongOf(ml)) },
    line: { all: (GH + 1) ** 2, good: good.length, mixedDown, samples: ([[10, 10], [4, 4], [5, 5], [0, 10], [8, 2]] as const).map(([l, r]) => [`${l},${r}`, lineWrong(l, r).map((i) => CARDS[i]!.name)]) },
    sets: { count, table, a: setInfo(SET_A), b: setInfo(SET_B), c: setInfo(SET_C), spoon: [KIND_NAME[answer(mc, SPOON)], f1(dist(mc, 'cup', SPOON)), f1(dist(mc, 'plate', SPOON))] },
    bias: { fit: [0, 1].map(lookFor), answers: [0, 1].map((b) => SCENES.map((q) => (saysWolf(b, q) ? '늑대' : '썰매개'))) },
    perceptron: rounds,
    layers: {
      table: [row('ㄱ', GLYPH[0]!), row('ㄴ', GLYPH[1]!), row('ㅁ', GLYPH[2]!), row('ㄱ-2', less(0, 2)), row('ㄱ-3', less(0, 3)), row('ㄴ-7', less(1, 7)), row('ㅁ-3', less(2, 3)), row('ㅁ-7', less(2, 7)), row('모두', [0, 1, 2, 3, 4, 5, 6, 7, 8]), row('없음', [])],
      count: lc,
      keys: keys.map((i) => i + 1)
    },
    word: { table: Object.fromEntries(words.map((q) => [q, nextOf(q).map((n) => `${n.word} ${n.n} ${n.pct}`)])), all: made.length, unseen: made.filter((s) => !LINES.includes(s)).sort() },
    picture: { left: [0, 1].map((k) => [0, 1, 2, 3, 4].map((s) => noiseLeft(k, s))), differ: beads(0, 0).some((v, i) => v !== beads(1, 0)[i]) },
    balance: [tiltOf(false, false), tiltOf(true, false), tiltOf(false, true), tiltOf(true, true)]
  };
}
