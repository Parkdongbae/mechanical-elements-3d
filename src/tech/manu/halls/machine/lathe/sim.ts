// ★ 선반으로 깎기 — 계산(화면·3D 와 떨어진 숫자 판정). 숫자의 근거는 data.ts 의 LATHE 주석(M2-053~066, R-01).
//   회전수 N = 1000 × v ÷ (3.14 × D)  (M2-054) · 절삭 속도 v = 3.14 × D × N ÷ 1000
//   알맞은 절삭 속도(한 가지 조건의 예, M2-057): 알루미늄 약 90 m/분, 연강 약 30~43 m/분
//   칼을 깊이 d 만큼 넣으면 지름은 2d 줄어든다(M2-061)
//   한 번 깎는 데 걸리는 시간 = 깎는 길이 ÷ (이송 × 회전수)  (M2-060 에서 셈)
// 체험용으로 정한 것(R-01): 회전수 단 넷, 깊이 눈금 0.1 mm/칸, 한 번에 2 mm 넘게 깊이 넣으면 멈춤, 이송 셋(0.3·0.1·0.8 mm),
//   목표 25.0 mm ± 0.1 mm, 거친 깎기 뒤 칼이 조금 밀려 남는 0.06 mm.

/** 회전수 단(회전/분) */
export const STEPS = [250, 500, 1000, 2000];
/** 재료별 알맞은 절삭 속도 띠(m/분) */
export const VC: [number, number][] = [
  [90, 90],
  [30, 43]
];
export const D0 = 30;
export const TARGET = 25.0;
export const TOL = 0.1;
/** 거친 깎기가 끝났다고 보는 지름(이하) */
export const ROUGH_OK = 26.6;
/** 칼이 조금 밀려 남는 양(체험용) */
export const SPRING = 0.06;
/** 한 번에 넣어도 되는 깊이(체험용 문턱) */
export const MAX_DEPTH = 2.0;
/** 이송(mm/회전): 거친 0.3 · 마무리 0.1 · 아주 크게 0.8 */
export const FEEDS = [0.3, 0.1, 0.8];
/** 깎는 길이 mm(시간 셈) */
export const CUT_MM = 60;

export const rpmFor = (v: number, d: number): number => (1000 * v) / (3.14 * d);
export const vcFor = (n: number, d: number): number => (3.14 * d * n) / 1000;

/** 알맞은 회전수 띠에 가장 가까운 단(번째) */
export function bestStep(mat: number, d = D0): number {
  const [a, b] = VC[mat]!;
  const lo = rpmFor(a, d);
  const hi = rpmFor(b, d);
  let best = 0;
  let bd = Infinity;
  STEPS.forEach((n, i) => {
    const dist = n < lo ? lo - n : n > hi ? n - hi : 0;
    if (dist < bd - 1e-9) {
      bd = dist;
      best = i;
    }
  });
  return best;
}

/** 한 번 깎는 실제 시간(초) */
export const passSeconds = (feed: number, n: number): number => ((CUT_MM / (feed * n)) * 60);

export type Check = 0 | 1 | 2 | 3 | 4 | 5;

/** 깎기 판정 결과 */
export type CutResult =
  | { kind: 'off' | 'zero' | 'deep' | 'bigFeed' }
  | { kind: 'cut'; before: number; after: number; rough: boolean };

export class LatheSim {
  /** 점검 여섯 칸 */
  checks = [false, false, false, false, false, false];
  material = 0;
  step = -1;
  /** 정한 회전수가 맞았는지 */
  speedOk = false;
  /** 지름: 이름 값(칼이 밀리지 않았다면) · 실제 값 */
  dNom = D0;
  cut = false;
  /** 깊이 칸(0.1 mm) · 이송 번째 */
  ticks = 0;
  feed = 0;
  /** 마지막으로 잰 지름(재고 나서 깎으면 지워짐) */
  measured: number | null = null;
  /** 마무리 단계에서 깎은 수 */
  finishCuts = 0;
  /** 겉이 거침(마무리에 큰 이송) */
  roughSurface = false;

  get d(): number {
    return this.dNom + (this.cut ? SPRING : 0);
  }
  get depth(): number {
    return this.ticks / 10;
  }
  get rpm(): number {
    return this.step >= 0 ? STEPS[this.step]! : 0;
  }
  /** 첫 빠진 점검 칸(없으면 −1) */
  missing(): number {
    return this.checks.findIndex((v) => !v);
  }
  /** 깎기 한 번(켜짐 여부는 바깥에서) */
  tryCut(on: boolean): CutResult {
    if (!on) return { kind: 'off' };
    if (this.ticks <= 0) return { kind: 'zero' };
    if (this.depth > MAX_DEPTH + 1e-9) return { kind: 'deep' };
    if (FEEDS[this.feed]! > 0.5) return { kind: 'bigFeed' };
    const before = this.d;
    this.dNom = Math.round((this.dNom - 2 * this.depth) * 1000) / 1000;
    this.cut = true;
    this.measured = null;
    return { kind: 'cut', before, after: this.d, rough: FEEDS[this.feed]! >= 0.3 };
  }
  /** 거친 깎기 다 된 막대(2단계 이후로 바로 갈 때) */
  roughDone(): void {
    this.dNom = 26;
    this.cut = true;
    this.measured = null;
    this.finishCuts = 0;
    this.roughSurface = false;
    this.ticks = 0;
  }
  newBar(): void {
    this.dNom = D0;
    this.cut = false;
    this.measured = null;
    this.finishCuts = 0;
    this.roughSurface = false;
    this.ticks = 0;
  }
}

/** 버니어 읽기: 어미자 mm(정수)와 아들자 칸(0.02 mm) */
export function vernier(v: number): { main: number; k: number; value: number } {
  const value = Math.round(v * 50) / 50;
  const main = Math.floor(value + 1e-9);
  const k = Math.round((value - main) * 50);
  return { main, k, value };
}
