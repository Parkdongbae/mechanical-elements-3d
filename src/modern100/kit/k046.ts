// 046 철길 갈림 장치 — 좌표·시각 식(three 를 쓰지 않는다. 검산 스크립트가 그대로 불러 쓴다).
// 설계표 docs/modern100-sheets/046.md. 앞은 +x, 오른쪽은 +z, 위는 +y. track 그룹 좌표.
// 곧은 길의 중심선 z = 0. 굽은 길은 x = XT 에서 갈라져 중심 (XT, R), 반지름 R 의 원을 따라 +z 로 벌어진다.

export const R = 5.5; // 굽은 길 중심선 반지름
export const XT = -1.45; // 갈림점 x
export const G = 0.25; // 궤도 절반(안쪽 면까지)
export const HW = 0.035; // 레일 머리 너비
export const XH = -0.25; // 뾰족 레일 머리의 뒤 끝(돌림 중심 x)
export const BETA = 0.0915; // 뾰족 레일이 도는 각(rad)
export const HLZ = -0.1195; // 왼쪽 뾰족 레일의 돌림 중심 z
export const HRZ = 0.2458; // 오른쪽 뾰족 레일의 돌림 중심 z

// 설계표에서 계산해 둔 x 값(두 안쪽 면이 만나는 점, 모서리, 끝 등)
export const X_TIP = -1.235524; // 뾰족 레일의 앞 끝
export const XK = 0.791757; // closeL 끝 = wingL 시작
export const XK2 = 0.782605; // closeR 끝 = wingR 시작
export const XF = 0.895208; // 두 안쪽 면이 만나는 점
export const XN = 0.917508; // 갈림 모서리의 앞 끝
export const XS = 1.050208; // 모서리 뒤 끝 = out 시작
export const WE = XF + 0.25; // 날개 레일의 끝 1.145208
export const GUARD0 = 0.571757; // 곧은 길 안전 레일의 앞 끝
export const GUARD1 = 1.175208; // 곧은 길 안전 레일의 뒤 끝
export const GUARD_R0 = 5.284; // 갈림길 안전 레일의 안쪽 반지름
export const GUARD_R1 = 5.314; // 갈림길 안전 레일의 바깥 반지름
export const GUARD_A0 = 0.320111; // 갈림길 안전 레일의 시작 각
export const GUARD_A1 = 0.480111; // 갈림길 안전 레일의 끝 각

/** 굽은 길의 면: 중심 (XT, R) 에서 반지름 r 인 원이 x 에서 가지는 z */
export const zA = (r: number, x: number): number => R - Math.sqrt(r * r - (x - XT) * (x - XT));

export interface Pose {
  x: number;
  z: number;
  /** 위에서 본 진행 방향(rad). rotation.y 는 −a */
  a: number;
}

/** 간 거리 s 에서 바퀴 쌍의 자리. route 0 = 곧은 길, 1 = 갈림길 */
export function at(route: number, s: number, o: Pose): Pose {
  const x = -1.9 + s;
  if (route === 0 || x <= XT) {
    o.x = x;
    o.z = 0;
    o.a = 0;
    return o;
  }
  const a = (x - XT) / R;
  o.x = XT + R * Math.sin(a);
  o.z = R - R * Math.cos(a);
  o.a = a;
  return o;
}

/** 0~1 로 잘라 부드럽게 이은 S(x) = x²(3 − 2x) */
export const S = (v: number): number => {
  const x = Math.min(1, Math.max(0, v));
  return x * x * (3 - 2 * x);
};

/** 양 끝 0.15 를 부드럽게 한 0~1 오르기. v 는 0~1 로 잘린다 */
export function E(v: number): number {
  const x = Math.min(1, Math.max(0, v));
  const c = 0.15;
  const n = 1 / (1 - c);
  if (x < c) return (n * x * x) / (2 * c);
  if (x > 1 - c) return 1 - (n * (1 - x) * (1 - x)) / (2 * c);
  return n * (x - c / 2);
}

export const PERIOD = 15; // 되풀이 주기(초)
export const S_MAX = 3.72; // 바퀴 쌍이 가는 거리
export const LOCK_MIN = 0.999; // k 가 이 이상이면 잠긴 것으로 본다

export interface State {
  p: number; // 주기 안의 시각
  h: number; // 바퀴 쌍의 길(0 곧은, 1 갈림)
  u: number; // 반주기 안의 시각
  s: number; // 바퀴 쌍의 간 거리
  q: number; // 전환(0 곧은 길, 1 갈림길)
  k: number; // 잠김(1 잠김, 0 풀림)
}
export const newState = (): State => ({ p: 0, h: 0, u: 0, s: 0, q: 0, k: 1 });

/** 시각만의 닫힌 식: 지나감 → 돌아옴 → 풀기 → 옮기기 → 잠그기 */
export function timeAt(t: number, o: State): State {
  const p = ((t % PERIOD) + PERIOD) % PERIOD;
  const h = p < 7.5 ? 0 : 1;
  const u = p - 7.5 * h;
  const s = u < 3.1 ? S_MAX * E((u - 0.2) / 2.8) : S_MAX * (1 - E((u - 3.2) / 2.8));
  const m = S((u - 6.35) / 0.65);
  o.p = p;
  o.h = h;
  o.u = u;
  o.s = s;
  o.q = h === 0 ? m : 1 - m;
  o.k = u < 6.1 ? 1 : u < 6.35 ? 1 - S((u - 6.1) / 0.25) : u < 7 ? 0 : S((u - 7) / 0.25);
  return o;
}

export interface RodPose {
  phi: number;
  /** tieRod 그룹의 자리 */
  x: number;
  z: number;
}

/** 이음 막대의 자리. 두 핀의 거리는 q 와 관계없이 같다 */
export function rodPose(q: number, o: RodPose): RodPose {
  const phi = BETA * (1 - q);
  o.phi = phi;
  o.x = XH - Math.cos(phi) - 0.1068 * Math.sin(phi);
  o.z = HLZ + Math.sin(phi) - 0.1068 * Math.cos(phi);
  return o;
}

/** 잠금 쐐기의 왼쪽 끝 x. k = 1 이면 잠긴 자리 */
export const lockX = (k: number): number => -1.195 - 0.047 * k;

/** 날개 레일 끝의 깎임: we 의 앞 0.10 에서 0 → 0.02 */
export const wingE = (x: number): number => {
  if (x <= WE - 0.1) return 0;
  return 0.02 * Math.min(1, (x - (WE - 0.1)) / 0.1);
};

/** 안전 레일 양 끝의 벌어짐: 끝에서 0.10 안쪽은 0, 끝에서 0.02 (길이 단위) */
export const guardW = (d: number): number => 0.02 * Math.max(0, (0.1 - d) / 0.1);
