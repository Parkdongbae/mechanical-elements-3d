// 칩 한 층 만들기 — 단면 계산(모형). 웨이퍼 단면을 세로 칸 N 개로 나누고, 칸마다 층(막·감광액·불순물·새 막)의 상태를 둔다.
// 여덟 걸음은 늘 「실제로 하는 일」을 그대로 한다(순서가 틀려도). 틀린 순서는 reasonFor 가 글의 일곱 까닭 가운데 하나로 고른다.
// 모든 길이는 장면 단위(m)이고 실제 치수가 아니다(아주 크게 키운 모형).

export type StepId = 'film' | 'coat' | 'expose' | 'develop' | 'etch' | 'strip' | 'implant' | 'restack';
export const ORDER: readonly StepId[] = ['film', 'coat', 'expose', 'develop', 'etch', 'strip', 'implant', 'restack'];

/** 틀렸을 때의 까닭(글의 일곱 가지) + 그 밖의 순서 틀림 */
export type FailId = 'exposeNoResist' | 'developNoExpose' | 'etchNoDevelop' | 'etchNoFilm' | 'restackResist' | 'implantNoEtch' | 'misalign' | 'order';

/** 단면 폭(m)과 칸 수 */
export const SEC_W = 12;
export const N = 96;
export const CW = SEC_W / N;
/** 층 두께(m, 모형) */
export const SUB_H = 2.4;
export const FILM_H = 0.42;
export const RESIST_H = 0.5;
export const FILM2_H = 0.3;
export const DOPE_H = 0.55;
export const WELL_H = 1.15;
/** 무늬(구멍) 가운데와 폭 — 웨이퍼 위에 찍히는 크기 */
export const HOLES = [-4.2, -1.4, 1.4, 4.2];
export const HOLE_W = 1.0;
/** 아래층 무늬(앞 층에서 만든 넓은 자리) 폭 */
export const WELL_W = 1.26;
/** 렌즈가 줄이는 비(모형 — 화면에 숫자로 쓰지 않는다) */
export const REDUCE = 0.5;
/** 맞춤 허용(찍힌 무늬가 어긋나도 되는 거리, m 모형) */
export const ALIGN_TOL = 0.09;

export const colX = (i: number): number => -SEC_W / 2 + (i + 0.5) * CW;

export class SecState {
  film = new Float32Array(N);
  resist = new Float32Array(N);
  exposed = new Float32Array(N);
  doped = new Float32Array(N);
  film2 = new Float32Array(N);
  /** 새 막이 남은 감광액 위에서 들뜬 정도 */
  lift = new Float32Array(N);
  /** 위층에 박힌 불순물(가림막이 막아 낸 것) */
  ion = new Float32Array(N);
  /** 앞 층 무늬(넓은 자리) */
  well = new Uint8Array(N);
  done: StepId[] = [];
  /** 노광 때 찍힌 무늬의 어긋남(m) */
  shift = 0;
  clone(): SecState {
    const s = new SecState();
    s.film.set(this.film);
    s.resist.set(this.resist);
    s.exposed.set(this.exposed);
    s.doped.set(this.doped);
    s.film2.set(this.film2);
    s.lift.set(this.lift);
    s.ion.set(this.ion);
    s.well.set(this.well);
    s.done = [...this.done];
    s.shift = this.shift;
    return s;
  }
  has(st: StepId): boolean {
    return this.done.includes(st);
  }
  anyResist(): boolean {
    return this.resist.some((v) => v > 0.5);
  }
  anyFilm(): boolean {
    return this.film.some((v) => v > 0.5);
  }
}

export function freshState(): SecState {
  const s = new SecState();
  for (let i = 0; i < N; i++) {
    const x = colX(i);
    s.well[i] = HOLES.some((h) => Math.abs(x - h) < WELL_W / 2) ? 1 : 0;
  }
  return s;
}

/** 찍힌 무늬(구멍) 안인가 — shift 는 웨이퍼 위 어긋남 */
export function inHole(x: number, shift: number): boolean {
  return HOLES.some((h) => Math.abs(x - (h + shift)) < HOLE_W / 2);
}

/** 한 걸음이 실제로 하는 일(순서와 상관없이) */
export function apply(s0: SecState, st: StepId, shift = 0): SecState {
  const s = s0.clone();
  for (let i = 0; i < N; i++) {
    const x = colX(i);
    const top = s.resist[i]! > 0.5 ? 'resist' : s.film2[i]! > 0.5 ? 'film2' : s.film[i]! > 0.5 ? 'film' : 'sub';
    switch (st) {
      case 'film':
        if (s.resist[i]! > 0.5) s.lift[i] = 1;
        s.film[i] = 1;
        break;
      case 'coat':
        s.resist[i] = 1;
        break;
      case 'expose':
        if (s.resist[i]! > 0.5 && inHole(x, shift)) s.exposed[i] = 1;
        break;
      case 'develop':
        if (s.resist[i]! > 0.5 && s.exposed[i]! > 0.5) s.resist[i] = 0;
        break;
      case 'etch':
        if (top === 'film') s.film[i] = 0;
        break;
      case 'strip':
        s.resist[i] = 0;
        s.exposed[i] = 0;
        break;
      case 'implant':
        if (top === 'sub') s.doped[i] = 1;
        else s.ion[i] = 1;
        break;
      case 'restack':
        if (s.resist[i]! > 0.5) s.lift[i] = 1;
        s.film2[i] = 1;
        break;
    }
  }
  if (st === 'expose') s.shift = shift;
  s.done.push(st);
  return s;
}

/** 다음에 놓아야 할 걸음 대신 picked 를 골랐을 때의 까닭(맞으면 null) */
export function reasonFor(s: SecState, picked: StepId): FailId | null {
  const want = ORDER[s.done.length];
  if (picked === want) return null;
  switch (picked) {
    case 'expose':
      if (!s.has('coat')) return 'exposeNoResist';
      break;
    case 'develop':
      if (!s.has('expose')) return 'developNoExpose';
      break;
    case 'etch':
      if (!s.has('film')) return 'etchNoFilm';
      if (s.has('coat') && !s.has('develop')) return 'etchNoDevelop';
      break;
    case 'implant':
      if (!s.has('etch')) return 'implantNoEtch';
      break;
    case 'restack':
      if (s.has('coat') && !s.has('strip')) return 'restackResist';
      break;
    default:
      break;
  }
  return 'order';
}

/** 아래층 무늬와 새 불순물 자리가 맞는 정도: 칸마다 0 = 맞음, 1 = 아래층 밖으로 나감 */
export function mismatchCols(s: SecState): number[] {
  const out: number[] = [];
  for (let i = 0; i < N; i++) if (s.doped[i]! > 0.5 && !s.well[i]) out.push(i);
  return out;
}

/** 시범·「쉬움」에서 쓰는 순서 섞기(보통) */
export function shuffled(seed: number): StepId[] {
  const a = [...ORDER];
  let r = seed >>> 0 || 7;
  for (let i = a.length - 1; i > 0; i--) {
    r = (r * 1664525 + 1013904223) >>> 0;
    const j = r % (i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  // 섞었는데 맞는 순서와 같은 자리가 너무 많으면 한 칸 돌린다
  if (a.filter((v, i) => v === ORDER[i]).length > 2) a.push(a.shift()!);
  return a;
}
