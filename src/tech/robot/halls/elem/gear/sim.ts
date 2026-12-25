// ★ 톱니바퀴 작업대의 셈 — 고른 것에서 축 자리·회전수·방향·감속비·힘·실패 까닭을 정한다(그림 없음).
// 받는 축 회전수 = 주는 축 회전수 × 주는 이 수 ÷ 받는 이 수, 감속비 = 받는 이 수 ÷ 주는 이 수(여러 쌍이면 곱함). 맞물릴 때마다 방향이 바뀐다.

export const MOD = 0.03;
/** 이 크기가 다른 기어(이 16개, 모듈이 다름) */
export const ODD = { n: 16, mod: 0.045 };
export const TEETH = [12, 24, 36, 48] as const;
export const DIAS = [2, 4, 6] as const;
export const RPM = 120;
/** 맞물림마다 남는 힘(마찰로 조금 줄어듦) — 체험용 */
const KEEP = 0.95;

export type Mid = 0 | 1 | 2 | 3;
export type Link = 0 | 1 | 2;
export interface Setup {
  /** 과제 0~3 */
  task: number;
  /** 모터 축 기어 번호(TEETH) */
  m: number;
  mid: Mid;
  /** 바퀴 축 기어 번호(TEETH, 4 = 이 크기가 다른 기어) */
  w: number;
  link: Link;
  crossed: boolean;
  dm: number;
  dw: number;
  heavy: boolean;
}

export const GOALS: { rpm: number; same: boolean | null }[] = [
  { rpm: 40, same: null },
  { rpm: 30, same: true },
  { rpm: 20, same: true },
  { rpm: 40, same: true }
];

/** 두 겹 기어의 큰 쪽 이 수(작은 쪽은 늘 12) */
export const COMP: Record<number, number> = { 2: 24, 3: 36 };
export const rOf = (n: number, mod = MOD): number => (n * mod) / 2;

export type Why = '' | 'fast' | 'odd' | 'dir' | 'dirBelt' | 'far' | 'slip' | 'beltFast' | 'still' | 'stillBelt' | 'tooFast' | 'tooSlow';

export interface Result {
  rpm: number;
  /** 모터와 같은 방향인가 */
  same: boolean;
  /** 이 수(지름)로 셈한 감속비 */
  ratio: number;
  /** 돌리는 힘(모터 = 1), 마찰로 줄기 전과 뒤 */
  force: number;
  net: number;
  why: Why;
  ok: boolean;
  /** 감속비 식 */
  expr: string;
}

export function solve(s: Setup): Result {
  const goal = GOALS[s.task]!;
  const far = s.task === 3;
  let ratio: number;
  let meshes: number;
  let same: boolean;
  let expr: string;
  const zero = (why: Why, r: number, e: string, sm = false): Result => ({ rpm: 0, same: sm, ratio: r, force: 0, net: 0, why, ok: false, expr: e });
  if (far) {
    if (s.link === 0) return zero('far', 3, '36 ÷ 12');
    if (s.link === 1) {
      const a = DIAS[s.dm]!;
      const b = DIAS[s.dw]!;
      ratio = b / a;
      expr = `${b} ÷ ${a}`;
      same = !s.crossed;
    } else {
      ratio = 3;
      expr = '36 ÷ 12';
      same = true;
    }
    meshes = 1;
    if (s.link === 1 && s.heavy) return zero('slip', ratio, expr, same);
  } else {
    const a = TEETH[s.m]!;
    const odd = s.w === 4;
    const b = odd ? ODD.n : TEETH[s.w]!;
    if (s.mid >= 2) {
      const A = COMP[s.mid]!;
      ratio = (A / a) * (b / 12);
      expr = `(${A} ÷ ${a}) × (${b} ÷ 12)`;
      meshes = 2;
    } else {
      ratio = b / a;
      expr = `${b} ÷ ${a}`;
      meshes = s.mid ? 2 : 1;
    }
    same = meshes === 2;
    if (odd) return zero('odd', ratio, expr, same);
  }
  const rpm = RPM / ratio;
  const belt = far && s.link === 1;
  let why: Why = '';
  if (rpm > RPM + 1e-6) why = belt ? 'beltFast' : 'fast';
  else if (Math.abs(rpm - RPM) < 1e-6) why = belt ? 'stillBelt' : 'still';
  else if (rpm > goal.rpm + 1e-6) why = 'tooFast';
  else if (rpm < goal.rpm - 1e-6) why = 'tooSlow';
  else if (goal.same !== null && goal.same !== same) why = belt ? 'dirBelt' : 'dir';
  return { rpm, same, ratio, force: ratio, net: ratio * KEEP ** meshes, why, ok: !why, expr };
}

/** 쉬움에서 빛나는 칸 */
export const HINT: { m: number; mid: Mid; w: number }[] = [
  { m: 0, mid: 0, w: 2 },
  { m: 0, mid: 1, w: 3 },
  { m: 0, mid: 3, w: 1 }
];
