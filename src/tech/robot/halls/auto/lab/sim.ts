// ★ 오토마타 작업대의 셈 — 캠 넷(체험용 크기), 기어 잇기, 4절 링크, 과제마다 되는지 안 되는지와 까닭. 화면(scene.ts)도 이 셈만 쓴다.
// 약속: 손잡이 각도는 앞에서 볼 때 반시계가 +. 캠의 굴림대는 위(90°)에 있고, 캠이 시계 방향으로 돌면 굴림대는 테의 각도가 커지는 쪽으로 만난다.

import { Cam, discR, eggR, heartR, snailR } from '../cam';

/** 캠 칸 숫자 1 의 크기(m) */
export const U = 0.003;
export const RHO = 0.012;
/** 고르는 캠: 원판 · 달걀꼴 · 하트 · 달팽이 (가장 짧은/긴 거리: 10/30 · 20/35 · 20/40 · 20/40) */
export const makeCams = (): Cam[] => [new Cam(discR(20 * U, 10 * U), RHO), new Cam(eggR(20 * U, 15 * U), RHO), new Cam(heartR(20 * U, 20 * U), RHO), new Cam(snailR(20 * U, 20 * U), RHO, true)];

/** 링크 길이(칸): 고정 · 연결 · 종동절, 고르는 주동절 */
export const GROUND = 10;
export const COUPLER = 9;
export const ROCKER = 7;
export const BARS = [3, 5, 9];

export interface Setup {
  task: number;
  cam: number;
  /** 0 바로 · 1 기어 24 → 12 · 2 베벨 기어 */
  gear: number;
  /** 0 안내 구멍에 끼움 · 1 얹기만 */
  guide: number;
  /** 0 시계 방향 · 1 시계 반대 방향 */
  dir: number;
  bar: number;
}
export type Why = '' | 'wobble' | 'snail' | 'gearDir' | 'small' | 'noDrop' | 'twice' | 'once' | 'rough' | 'noSpin' | 'barStuck' | 'barSmall';

/** 쉬움에서 빛나는 칸 */
export const HINT: Partial<Setup>[] = [{ cam: 3, gear: 0, guide: 0, dir: 0 }, { cam: 0, gear: 1, guide: 0 }, { cam: 0, gear: 2, guide: 0 }, { bar: 1 }];

/** 캠축이 도는 방향(−1 시계, +1 반시계)과 손잡이 한 바퀴에 도는 바퀴 수 */
export const camTurn = (s: Setup): number => (s.dir ? 1 : -1) * (s.gear === 1 ? -2 : 1);
/** 달팽이 캠이 계단에 걸리는가 */
export const jams = (s: Setup): boolean => s.task < 3 && s.cam === 3 && camTurn(s) > 0;

export function solve(s: Setup): { ok: boolean; why: Why } {
  const no = (why: Why): { ok: boolean; why: Why } => ({ ok: false, why });
  const ok = { ok: true, why: '' as Why };
  if (s.task === 3) {
    if (!turns(BARS[s.bar]!)) return no('barStuck');
    return swing(BARS[s.bar]!).deg > 80 ? ok : no('barSmall');
  }
  if (s.guide) return no('wobble');
  if (jams(s)) return no(s.gear === 1 ? 'gearDir' : 'snail');
  if (s.task === 0) {
    if (s.gear === 1) return no('twice');
    if (s.cam === 1) return no('small');
    return s.cam === 3 ? ok : no('noDrop');
  }
  if (s.task === 1) {
    if (s.gear !== 1) return no('once');
    if (s.cam === 3) return no('rough');
    return s.cam === 1 ? no('small') : ok;
  }
  if (s.gear !== 2) return no('noSpin');
  return s.cam === 1 ? no('small') : ok;
}

// ───────── 4절 링크: 주동절 축 A(0,0), 종동절 축 D(0, GROUND) — 고정 링크가 곧게 서 있다 ─────────

export interface Pose4 {
  B: [number, number];
  C: [number, number];
  /** 종동절 각도(D 에서 C 쪽) */
  psi: number;
}
/** 주동절 각도 th(위 = 90°)일 때의 자리. 이을 수 없으면 null */
export function four(c: number, th: number): Pose4 | null {
  const B: [number, number] = [c * Math.cos(th), c * Math.sin(th)];
  const [dx, dy] = [-B[0], GROUND - B[1]];
  const d = Math.hypot(dx, dy);
  if (d > COUPLER + ROCKER || d < Math.abs(COUPLER - ROCKER)) return null;
  const a = (COUPLER * COUPLER - ROCKER * ROCKER + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, COUPLER * COUPLER - a * a));
  // 언제나 오른쪽으로 꺾인 쪽
  const C: [number, number] = [B[0] + (a * dx + h * dy) / d, B[1] + (a * dy - h * dx) / d];
  return { B, C, psi: Math.atan2(C[1] - GROUND, C[0]) };
}
/** 주동절이 한 바퀴 돌 수 있는가 */
export function turns(c: number): boolean {
  for (let i = 0; i < 360; i++) if (!four(c, (i / 180) * Math.PI)) return false;
  return true;
}
/** 종동절이 흔들리는 폭(도)과 가운데 각도(rad) */
export function swing(c: number): { deg: number; mid: number } {
  let lo = 9;
  let hi = -9;
  for (let i = 0; i < 720; i++) {
    const p = four(c, (i / 360) * Math.PI);
    if (!p) continue;
    lo = Math.min(lo, p.psi);
    hi = Math.max(hi, p.psi);
  }
  return { deg: ((hi - lo) * 180) / Math.PI, mid: (lo + hi) / 2 };
}
