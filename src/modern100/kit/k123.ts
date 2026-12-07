// 123 접히는 옆거울 — 식(three 없음). 설계표 docs/modern100-sheets/123.md
// 각은 모두 라디안(DEG 로 도 ↔ 라디안). 좌표는 세계 좌표(+x 오른쪽, +z 앞쪽), 거울 머리의 각 α 는 rotation.y(+ = 뒤(−z)로 접힘).
// α = α_m(모터가 정한 각) + λ(물림 기어가 받침에 대해 돈 각, 미끄러짐). 작은 기어의 틀(머리)에 대한 회전 = 2.4·(α − λ).
export const DEG = Math.PI / 180;
export const T = 16;

/** 세운 축 자리(세계) */
export const P: [number, number, number] = [-1.25, 1.3, 0];
/** 모터가 접는 각 */
export const AM_MAX = 65 * DEG;
/** 작은 기어 10 개, 물림 기어 24 개 → 틀에 대한 작은 기어 회전비 */
export const RATIO = 24 / 10;
/** 웜 한 줄: 웜 바퀴 한 바퀴에 웜 20 바퀴 */
export const WORM_TURNS = 20;
/** 두 기어의 중심 거리(m = 1/60: 물림 기어 피치 반지름 .20 + 작은 기어 .08333) */
export const CENTER = 0.28333;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const S = (x: number): number => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};
/** S 의 거꾸로(0~1 → 0~1), 이분법 */
export function invS(y: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (S(m) < y) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}
export const mod = (a: number, n: number): number => ((a % n) + n) % n;

// ───────────── 기둥 ─────────────
export const POLE_X = 0.07;
export const POLE_R = 0.1;
/** 기둥 중심이 받침 축에서 +x 로 떨어진 거리 */
export const POLE_DX = POLE_X - P[0]; // 1.32
/** 머리 앞면(로컬 z) · 뒷면 */
export const FACE_FRONT = 0.18;
export const FACE_BACK = -0.335; // 뒤쪽 거울 유리의 바깥 면
/** 머리 끝(로컬 x) */
export const HEAD_END = 1.75;
/** 기둥이 서 있는 땅(전시대) 끝에서 안쪽 한계(z) — 전시대 z −1.7 안에 기둥이 서게 */
export const POLE_Z_END = -1.45;

/** 기둥 중심의 세계 z (9~11 초). 전시대 끝 앞에서 멈춘다 */
export const poleZ = (c: number): number => Math.max(POLE_Z_END, 1.3 - 1.6 * (c - 9));

/** 기둥이 자세 λ 인 머리 앞면에 닿은 채일 때 기둥 중심 z (앞에서 밀기) */
export const poleZFront = (lam: number): number => (FACE_FRONT + POLE_R - POLE_DX * Math.sin(lam)) / Math.cos(lam);
/** 뒤에서 밀기: 기둥이 머리 뒷면에 닿은 채일 때 */
export const poleZBack = (lam: number): number => (FACE_BACK - POLE_R - POLE_DX * Math.sin(lam)) / Math.cos(lam);

// 기둥이 머리를 미는 각(앞면): 표를 한 번 만들어 둔다(시각 9~11 초, 1 ms)
const TS = 0.001;
const N = 2001;
const lamTab = new Float64Array(N);
let tipC = 11;
let touchC = 9;
{
  let touched = false;
  let run = 0;
  let frozen = false;
  for (let i = 0; i < N; i++) {
    const c = 9 + i * TS;
    const z = 1.3 - 1.6 * (c - 9);
    const r = Math.hypot(POLE_DX, z);
    const raw = Math.max(0, Math.asin((FACE_FRONT + POLE_R) / r) - Math.atan2(z, POLE_DX));
    const xLoc = POLE_DX * Math.cos(run) - z * Math.sin(run);
    if (!touched && raw > 0) {
      touched = true;
      touchC = c;
    }
    if (!frozen && xLoc > HEAD_END) {
      frozen = true;
    }
    if (!frozen) run = Math.max(run, raw);
    // 머리 끝 앞 모서리가 기둥을 파고들지 않게(설계표보다 1° 남짓 더 밀린다): 기둥 둘레에서 모서리가 떨어질 때까지 조금씩 민다
    const zc = Math.max(POLE_Z_END, z);
    const before = run;
    for (let k = 0; k < 600; k++) {
      const cx = P[0] + HEAD_END * Math.cos(run) + FACE_FRONT * Math.sin(run);
      const cz = -HEAD_END * Math.sin(run) + FACE_FRONT * Math.cos(run);
      if (Math.hypot(cx - POLE_X, cz - zc) >= POLE_R + 0.004) break;
      run += 0.0003;
    }
    if (run > before + 1e-12) tipC = c;
    lamTab[i] = run;
  }
}
/** 기둥이 머리를 미는 일이 끝나는 시각(c) — 머리 끝 모서리가 기둥을 벗어나는 때 */
export const TIP_C = tipC;
/** 부딪혀 젖혀진 최대 각(≈ 52°) */
export const LAM_MAX = lamTab[N - 1]!;
/** 기둥이 머리에 닿기 시작하는 시각 */
export const TOUCH_C = touchC;

function lamPush(c: number): number {
  const f = clamp((c - 9) / TS, 0, N - 1);
  const i = Math.floor(f);
  const j = Math.min(N - 1, i + 1);
  return lamTab[i]! + (lamTab[j]! - lamTab[i]!) * (f - i);
}

export interface Pose {
  /** 모터가 정한 각 */
  am: number;
  /** 물림 기어가 받침에 대해 돈 각 */
  lam: number;
}

/** 자동 시간표(T = 16 초) */
export function autoAt(t: number): Pose {
  const c = mod(t, T);
  let am = 0;
  if (c >= 1 && c < 4) am = AM_MAX * S((c - 1) / 3);
  else if (c >= 4 && c < 5) am = AM_MAX;
  else if (c >= 5 && c < 8) am = AM_MAX * (1 - S((c - 5) / 3));
  let lam = 0;
  if (c >= 9 && c < 11) lam = lamPush(c);
  else if (c >= 11 && c < 11.5) lam = LAM_MAX;
  else if (c >= 11.5 && c < 13.5) lam = LAM_MAX * (1 - S((c - 11.5) / 2));
  return { am, lam };
}

/** 자동 시간표에서 기둥이 보이는가(9 ~ 11 초) · 머리에 닿아 미는 중인가 */
export const poleVisibleAuto = (t: number): boolean => {
  const c = mod(t, T);
  return c >= 9 && c < 11;
};
export const pushingAuto = (t: number): boolean => {
  const c = mod(t, T);
  return c >= TOUCH_C && c < TIP_C;
};
/** 손으로 되돌리는 중(11.5 ~ 13.5 초) */
export const handAuto = (t: number): boolean => {
  const c = mod(t, T);
  return c >= 11.5 && c < 13.5;
};

// ───────────── 기어 각 ─────────────
/** 작은 기어의 머리(틀)에 대한 회전 */
export const pinionAngle = (alpha: number, lam: number): number => RATIO * (alpha - lam);
/** 웜의 자기 축 회전(라디안) */
export const wormAngle = (alpha: number, lam: number): number => WORM_TURNS * pinionAngle(alpha, lam);

// ───────────── V 홈 ─────────────
export const NOTCH_HALF = 15 * DEG;
export const NOTCH_DEPTH = 0.05;
/** 홈 셋의 첫 가운데 각(설계표는 0°). 작은 기어 쪽(+x)에서 60° 돌려, 앞쪽 카메라에서 한 홈이 마주 보이고 들린 V 이가 작은 기어 아래로 가지 않게 한다 */
export const NOTCH_PHI0 = 60 * DEG;
/** 홈과 V 이가 놓인 고리의 반지름(설계표 .09~.17 → .12~.205: 기어 가장자리 가까이 두어 들릴 때 보이게. 작은 기어와는 높이가 어긋나 닿지 않는다) */
export const NOTCH_R0 = 0.12;
export const NOTCH_R1 = 0.205;
/** 가장 가까운 홈 가운데까지의 각 거리(−60° ~ 60°) — 홈 판과 V 이가 서로 돈 각 lam 을 넣는다 */
export const nearestNotch = (lam: number): number => mod(lam + 60 * DEG, 120 * DEG) - 60 * DEG;
/** 홈 판(또는 기어 아랫면)의 높이(0 이하): φ 는 +x 에서 rotation.y 와 같은 쪽 */
export const notchH = (phi: number): number => {
  const d = Math.abs(nearestNotch(phi - NOTCH_PHI0));
  return d < NOTCH_HALF ? -NOTCH_DEPTH * (1 - d / NOTCH_HALF) : 0;
};
/** 물림 기어의 들림 */
export const liftOf = (lam: number): number => NOTCH_DEPTH * Math.min(1, Math.abs(nearestNotch(lam)) / NOTCH_HALF) + 0.003;
