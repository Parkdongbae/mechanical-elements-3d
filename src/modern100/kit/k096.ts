// 096 오르골 — 식(three 없음). 설계표 docs/modern100-sheets/096.md 「시각·태엽·원통의 식」「핀과 빗살의 접촉」.
// 모든 움직임은 시각 t 만의 닫힌 식(T = 15 초). 원통의 돈 양 φ 는 t 의 2차 조각식이고 역함수는 제곱근이다.
// 각의 방향: 세계 +x 축 둘레 각 θ 는 (y, z) = (r cos θ, r sin θ) — three 의 rotation.x 와 같다.

export const T = 15;
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const mod = (x: number, m: number): number => x - m * Math.floor(x / m);
export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
/** S(x) = x²(3 − 2x), 0~1 로 자름 */
export const smooth = (x: number): number => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};

// ───────────── 시간·태엽·원통 ─────────────
/** 15초에 정확히 한 바퀴(평균) */
export const WM = TAU / T;
/** 가장 느릴 때(주기의 처음·끝)와 가장 빠를 때(손잡이를 다 감은 3초 지점)의 원통 각속도 */
export const WL = (8 * WM) / 9;
export const WH = (10 * WM) / 9;
export const DW = WH - WL;
/** 태엽 감김 E = ω²/b, b = 2s, s = (ωH − ωL)/12 */
export const BB = DW / 6;
export const E0 = (WL * WL) / BB;
const P_WIND = 3;
const PHI3 = 1.5 * (WL + WH);

export function omegaOf(t: number): number {
  const p = mod(t, T);
  return p < P_WIND ? WL + (DW * p) / 3 : WH - (DW * (p - P_WIND)) / 12;
}

/** 원통이 돈 양(rad, 증가) */
export function phiOf(t: number): number {
  const lap = Math.floor(t / T);
  const p = t - lap * T;
  if (p < P_WIND) return lap * TAU + WL * p + (DW * p * p) / 6;
  const q = p - P_WIND;
  return lap * TAU + PHI3 + WH * q - (DW * q * q) / 24;
}

/** φ 에서 시각을 얻는다(이전 바퀴·다음 바퀴 포함) */
export function tOfPhi(ph: number): number {
  const lap = Math.floor(ph / TAU);
  const r = ph - lap * TAU;
  if (r < PHI3) {
    const k = DW / 6;
    const p = (-WL + Math.sqrt(WL * WL + 4 * k * r)) / (2 * k);
    return lap * T + p;
  }
  const k = DW / 24;
  const q = (WH - Math.sqrt(Math.max(0, WH * WH - 4 * k * (r - PHI3)))) / (2 * k);
  return lap * T + P_WIND + q;
}

/** 태엽에 남은 감김(rad) */
export function windE(t: number): number {
  const w = omegaOf(t);
  return (w * w) / BB;
}

/** 손잡이(와 태엽의 안쪽 끝)가 +x 방향으로 돈 각. 처음 3초에 정확히 한 바퀴, 나머지 12초는 멈춤. 적분하지 않는다 */
export function handleOf(t: number): number {
  return windE(t) - E0 + phiOf(t);
}

/** 조작(날개넓이 A %): 태엽의 힘을 평균값으로 같다고 보고 ω = ωm√(100/A), φ = ωt */
export function omegaManual(a: number): number {
  return WM * Math.sqrt(100 / a);
}

// ───────────── 핀과 빗살 ─────────────
export const UT = 0.468;
export const RH = 0.466;
export const RP = 0.014;
export const AR = Math.acos((UT - RP) / RH);
/** 핀을 놓는 순간의 들림 */
export const W0 = RH * Math.sin(AR);
export const DECAY = 2.2;

/** 살의 휨 모양 h(ξ) = (3ξ² − ξ³)/2. ξ 0 = 고정 끝, 1 = 안쪽 끝 */
export const hOf = (x: number): number => (3 * x * x - x * x * x) / 2;
export const dhOf = (x: number): number => 3 * x - 1.5 * x * x;

export const NOTES = ['도', '레', '미', '파', '솔', '라', '시', '높은 도'];
export const RATIO = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8, 2];
/** 살의 길이: 레부터는 .95√((9/8)/비율), 도는 레와 같다(추를 달아 낮춘다) */
export const LEN = RATIO.map((r, i) => (i === 0 ? 0.95 : 0.95 * Math.sqrt(9 / 8 / r)));
/** 화면의 떨림 횟수(초당) */
export const FREQ = RATIO.map((r, i) => (i === 0 ? 4.0 : 4 * r));
/** 핀의 설치각(도) */
export const PINS: number[][] = [[18], [228, 318], [48, 288], [198], [78, 258], [168], [108], [138]];
export const XT = (i: number): number => -0.2 + (i - 3.5) * 0.165;
/** 핀의 음 차례(설치 순서): 도 미 솔 시 높은 도 라 파 레 솔 미 레 쉼 */
export const SEQ = ['도', '미', '솔', '시', '높은 도', '라', '파', '레', '솔', '미', '레', '쉼'];

export interface Contact {
  u: number;
  w: number;
}
const NS = 400;
/**
 * 핀(둥근 끝 중심 (RH cos α, RH sin α), 반지름 RP)이 닿는 살 밑면이 오르는 가장 작은 끝 들림 w.
 * 닿지 않으면 0 이하. out 에 접촉하는 u 를 담는다.
 */
export function contactW(alpha: number, L: number, out?: Contact): number {
  const hu = RH * Math.cos(alpha);
  const hv = RH * Math.sin(alpha);
  const u0 = Math.max(UT, hu - RP);
  const u1 = hu + RP;
  if (!(u1 > u0)) return -1;
  let best = -Infinity;
  let bu = u0;
  for (let k = 0; k < NS; k++) {
    const u = u0 + ((u1 - u0) * k) / (NS - 1);
    const dd = RP * RP - (u - hu) * (u - hu);
    const s = Math.sqrt(dd > 0 ? dd : 0);
    const xi = 1 - (u - UT) / L;
    const h = hOf(xi);
    const w = (hv + s) / h;
    if (w > best) {
      best = w;
      bu = u;
    }
  }
  if (out !== undefined) {
    out.u = bu;
    out.w = best;
  }
  return best;
}

export interface ToothOut {
  /** 끝 들림 */
  w: number;
  /** 핀이 닿아 들어 올리는 중 */
  contact: boolean;
  /** 닿은 핀의 각 */
  alpha: number;
  /** 접촉점 (u, v) — 닿은 때만 */
  cu: number;
  cv: number;
  /** 놓은 뒤 떨림의 크기(놓을 때 = 1). 닿는 중은 들림 비율 */
  amp: number;
  /** 마지막으로 놓은 뒤 지난 시간(초) */
  tau: number;
  /** 마지막으로 놓은 때의 φ */
  phiRel: number;
}
export const newTooth = (): ToothOut => ({ w: 0, contact: false, alpha: 0, cu: 0, cv: 0, amp: 0, tau: 0, phiRel: 0 });

const _c: Contact = { u: 0, w: 0 };
/** 한 살의 상태(핀 설치각 목록 pins[도], 길이 L, 화면의 떨림 횟수 f, 자동 시각 t) */
export function toothState(pins: readonly number[], L: number, f: number, t: number, o: ToothOut): ToothOut {
  const ph = phiOf(t);
  o.contact = false;
  o.w = 0;
  o.amp = 0;
  o.alpha = 0;
  let dMin = TAU;
  let phR = -Infinity;
  for (const a of pins) {
    const ar = a * DEG;
    const al = mod(ph - ar + Math.PI, TAU) - Math.PI;
    if (al <= AR && al > -3 * DEG) {
      const cw = contactW(al, L, _c);
      if (cw > 0) {
        o.contact = true;
        o.w = cw;
        o.alpha = al;
        o.cu = _c.u;
        o.cv = cw * hOf(1 - (_c.u - UT) / L);
      }
    }
    const d = mod(ar - ph, TAU);
    if (d < dMin) dMin = d;
    const rel = ar + AR + TAU * Math.floor((ph - ar - AR) / TAU);
    if (rel > phR) phR = rel;
  }
  o.phiRel = phR;
  o.tau = Math.max(0, t - tOfPhi(phR));
  if (o.contact) {
    o.amp = Math.min(1, o.w / W0);
    return o;
  }
  const fade = smooth((dMin - 2.5 * DEG) / (12 * DEG));
  const env = Math.exp(-DECAY * o.tau) * fade;
  o.amp = env;
  o.w = W0 * env * Math.cos(TAU * f * o.tau);
  return o;
}

/** 방금 놓은 살(번호)과 그때의 φ — 모든 살의 마지막 놓은 때 가운데 가장 늦은 것 */
export function lastReleased(t: number): number {
  const ph = phiOf(t);
  let best = 0;
  let bphi = -Infinity;
  for (let i = 0; i < PINS.length; i++) {
    for (const a of PINS[i]!) {
      const ar = a * DEG;
      const rel = ar + AR + TAU * Math.floor((ph - ar - AR) / TAU);
      if (rel > bphi) {
        bphi = rel;
        best = i;
      }
    }
  }
  return best;
}

/** 서로 맞물린 두 기어의 둘째 각(기어1 = 중심 c1, 잇수 z1, 각 th1) — spurGear 의 이 위상 기준 */
export function meshAngle(c1: readonly [number, number], z1: number, th1: number, c2: readonly [number, number], z2: number): number {
  const a = Math.atan2(c2[1] - c1[1], c2[0] - c1[0]);
  const s1 = TAU / z1;
  const s2 = TAU / z2;
  return a + Math.PI - s2 - (s2 / s1) * (th1 + s1 / 2 - a);
}

// 속도 올림(원통 1바퀴당): 작은 기어 ×2, 가운데 큰·pinion16 ×3, 벌레 기어 ×72
export const GEAR_UP = 72;
