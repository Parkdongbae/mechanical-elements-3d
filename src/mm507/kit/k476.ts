// 476 증기 사이펀 펌프 전용 키트 — 벽·뒤판 점 열, 배출관 중심선, 물길, 물 띠 다각형, 상태의 닫힌 식, 흐름 화살표
// 설계표 docs/mm507-sheets/476.md 「키트 추가」 절 그대로. 증기 콕 열림 V(t) 하나만 시간표, 나머지는 모두 t 의 닫힌 식.
import * as THREE from 'three';
import { setMM } from './mm';

export type V2 = [number, number];

const DEG = Math.PI / 180;

export const K476 = {
  /** 한 주기(초) */
  T: 14,
  /** 다리 물 앞끝 길이: 물통 물 면 / 다리 끝(아치 위) */
  SL0: 0.35,
  SL1: 1.2989,
  /** 배출관 중심선 길이 */
  LC: 2.0354,
  /** 물길 전체 길이 · 물통 구간 · 다리 구간 끝 · 목 구간 끝 */
  LQ: 4.73,
  Q_TANK: 0.44,
  Q_LEG: 0.44 + 1.2989,
  Q_NECK: 0.44 + 1.2989 + 0.2977 + 0.65008 + 0.1077
} as const;

/** (가운데 점, 반지름, 시작° → 끝°) 호의 점 열 — 5° 이하 간격, 양 끝 포함 */
export function arc476(cx: number, cy: number, r: number, a0: number, a1: number): V2[] {
  const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / 5));
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (a0 + ((a1 - a0) * i) / n) * DEG;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}

const A_END = 108.486;
const A_FIL = -71.514;

/** x 부호를 바꾸고 점 차례를 뒤집는다(오른쪽 짝) */
export function mirror476(p: V2[]): V2[] {
  return p.map(([x, y]): V2 => [-x, y]).reverse();
}

export interface Walls476 {
  outerL: V2[];
  outerR: V2[];
  innerL: V2[];
  innerR: V2[];
  back: V2[];
}

/** 바깥 벽·안쪽 벽·뒤판 조각 점 열 */
export function wallShapes476(): Walls476 {
  const outerL: V2[] = [
    [-0.67, 0.4],
    [-0.67, 1.0],
    ...arc476(0, 1.0, 0.67, 180, A_END),
    ...arc476(-0.26, 1.7777, 0.15, A_FIL, 0),
    [-0.11, 1.95],
    [-0.147, 2.45],
    [-0.147, 2.65],
    [-0.205, 2.65],
    [-0.205, 2.6],
    [-0.192, 2.55],
    [-0.192, 2.45],
    [-0.155, 1.95],
    [-0.155, 1.7777],
    ...arc476(-0.26, 1.7777, 0.105, 0, A_FIL),
    ...arc476(0, 1.0, 0.715, A_END, 180),
    [-0.715, 0.4]
  ];
  const innerL: V2[] = [
    [-0.45, 0.4],
    [-0.45, 1.0],
    ...arc476(0, 1.0, 0.45, 180, 100.63),
    [-0.083, 1.3964],
    ...arc476(0, 1.0, 0.405, 101.83, 180),
    [-0.405, 0.4]
  ];
  const back: V2[] = [
    [-0.715, 0.4],
    [-0.715, 1.0],
    ...arc476(0, 1.0, 0.715, 180, A_END),
    ...arc476(-0.26, 1.7777, 0.105, A_FIL, 0),
    [-0.155, 1.95],
    [-0.192, 2.45],
    [-0.192, 2.65],
    [0.192, 2.65],
    [0.192, 2.45],
    [0.155, 1.95],
    ...arc476(0.26, 1.7777, 0.105, 180, 251.514),
    ...arc476(0, 1.0, 0.715, 71.514, 0),
    [0.715, 0.4],
    [0.405, 0.4],
    [0.405, 1.0],
    ...arc476(0, 1.0, 0.405, 0, 180),
    [-0.405, 0.4]
  ];
  return { outerL, outerR: mirror476(outerL), innerL, innerR: mirror476(innerL), back };
}

// ── 배출관 C 중심선 D(s) ──
const SEG_LEN = [0.3, 0.25 * (Math.PI / 2), 0.75, 0.25 * (Math.PI / 2), 0.2] as const;
const SEG_END: number[] = [];
{
  let acc = 0;
  for (const l of SEG_LEN) {
    acc += l;
    SEG_END.push(acc);
  }
}

export interface PathC476 {
  p: V2;
  /** 진행 방향(단위) */
  t: V2;
  /** 왼쪽 법선 (−t_y, t_x) */
  n: V2;
}

/** 배출관 중심선 위 길이 s 의 점·방향·법선 */
export function pathC476(sIn: number): PathC476 {
  const s = Math.max(0, Math.min(K476.LC, sIn));
  let k = 0;
  while (k < 4 && s > SEG_END[k]!) k++;
  const s0 = k === 0 ? 0 : SEG_END[k - 1]!;
  const u = s - s0;
  let p: V2;
  let t: V2;
  if (k === 0) {
    p = [0, 2.45 + u];
    t = [0, 1];
  } else if (k === 1) {
    const a = u / 0.25; // 0 → π/2
    p = [-0.25 + 0.25 * Math.cos(a), 2.75 + 0.25 * Math.sin(a)];
    t = [-Math.sin(a), Math.cos(a)];
  } else if (k === 2) {
    p = [-0.25 - u, 3.0];
    t = [-1, 0];
  } else if (k === 3) {
    const a = Math.PI / 2 + u / 0.25;
    p = [-1.0 + 0.25 * Math.cos(a), 2.75 + 0.25 * Math.sin(a)];
    t = [-Math.sin(a), Math.cos(a)];
  } else {
    p = [-1.25, 2.75 - u];
    t = [0, -1];
  }
  return { p, t, n: [-t[1], t[0]] };
}

/** s 표본 열 — [sa, sb] 를 간격 0.03 이하로, 마디 끝을 반드시 포함 */
function samplesC(sa: number, sb: number): number[] {
  const cuts = [sa, ...SEG_END.filter((e) => e > sa + 1e-9 && e < sb - 1e-9), sb];
  const out: number[] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const a = cuts[i]!;
    const b = cuts[i + 1]!;
    const n = Math.max(1, Math.ceil((b - a) / 0.03));
    for (let j = 0; j < n; j++) out.push(a + ((b - a) * j) / n);
  }
  out.push(sb);
  return out;
}

/** 배출관 중심선 s ∈ [sa, sb] 의 법선 쪽 o0 ~ o1 띠 다각형(한쪽을 따라갔다가 다른 쪽으로 돌아와 닫음) */
export function stripC476(sa: number, sb: number, o0: number, o1: number): V2[] {
  const ss = samplesC(sa, sb);
  const fwd: V2[] = [];
  const bwd: V2[] = [];
  for (const s of ss) {
    const { p, n } = pathC476(s);
    fwd.push([p[0] + n[0] * o1, p[1] + n[1] * o1]);
    bwd.push([p[0] + n[0] * o0, p[1] + n[1] * o0]);
  }
  return [...fwd, ...bwd.reverse()];
}

// ── 물길 Q(σ) ──
interface Seg {
  len: number;
  at: (u: number) => V2;
}
const lineSeg = (a: V2, b: V2): Seg => {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { len, at: (u) => [a[0] + ((b[0] - a[0]) * u) / len, a[1] + ((b[1] - a[1]) * u) / len] };
};
function legSegs(sign: 1 | -1): Seg[] {
  const f = (x: number, y: number): V2 => [sign * x, y];
  const arcLen = 0.56 * ((180 - A_END) * DEG);
  return [
    lineSeg(f(-0.9, 0.3), f(-0.56, 0.3)),
    lineSeg(f(-0.56, 0.3), f(-0.56, 1.0)),
    {
      len: arcLen,
      at: (u) => {
        const a = (180 - (u / 0.56) / DEG) * DEG;
        return [sign * 0.56 * Math.cos(a), 1.0 + 0.56 * Math.sin(a)];
      }
    },
    lineSeg(f(-0.1776, 1.5311), f(-0.05, 1.8)),
    lineSeg(f(-0.05, 1.8), f(-0.04, 2.45)),
    lineSeg(f(-0.04, 2.45), [0, 2.55])
  ];
}
const SEGS_L = legSegs(1);
const SEGS_R = legSegs(-1);
// (−0.56, 1.0) 호의 끝 (−0.1776, 1.5311) 은 호 식이 만든 값과 같다. 호와 다음 직선 사이 틈은 1e-4 이하라 무시한다

export type Zone476 = 'tank' | 'leg' | 'neck' | 'pipe';
export interface Route476 {
  x: number;
  y: number;
  zone: Zone476;
  /** 다리 구간이면 다리 중심선 길이, 배출관이면 배출관 중심선 길이 */
  s: number;
}

/** 물길 위 호장 σ(0 ≤ σ < 4.730)의 점 — side 'L' 왼쪽 길, 'R' 오른쪽 길(배출관은 같은 길) */
export function route476(sigma: number, side: 'L' | 'R'): Route476 {
  const sg = Math.max(0, Math.min(K476.LQ - 1e-9, sigma));
  const segs = side === 'L' ? SEGS_L : SEGS_R;
  let acc = 0;
  for (let i = 0; i < segs.length; i++) {
    const sgm = segs[i]!;
    if (sg < acc + sgm.len) {
      const [x, y] = sgm.at(sg - acc);
      const zone: Zone476 = sg < K476.Q_TANK ? 'tank' : sg < K476.Q_LEG ? 'leg' : 'neck';
      return { x, y, zone, s: sg - K476.Q_TANK };
    }
    acc += sgm.len;
  }
  const s = Math.min(K476.LC, sg - acc + 0.1);
  const { p } = pathC476(s);
  return { x: p[0], y: p[1], zone: 'pipe', s };
}

// ── 상태 ──
const ease = (s: number): number => s - Math.sin(2 * Math.PI * s) / (2 * Math.PI);

export interface State476 {
  tc: number;
  V: number;
  /** 손잡이 각(rad) */
  handle: number;
  sL: number;
  /** 목 물 윗면, 없으면 null */
  yn: number | null;
  /** 배출관 물 구간, 없으면 null */
  sa: number | null;
  sb: number | null;
}

export function state476(t: number): State476 {
  const tc = ((t % K476.T) + K476.T) % K476.T;
  let V = 0;
  if (tc < 0.5) V = 0;
  else if (tc < 1.0) V = ease((tc - 0.5) / 0.5);
  else if (tc < 10.5) V = 1;
  else if (tc < 11.0) V = 1 - ease((tc - 10.5) / 0.5);
  const D = K476.SL1 - K476.SL0;
  let sL: number = K476.SL0;
  if (tc < 1.5) sL = K476.SL0;
  else if (tc < 4.0) sL = K476.SL0 + D * ease((tc - 1.5) / 2.5);
  else if (tc < 11.6) sL = K476.SL1;
  else if (tc < 13.0) sL = K476.SL1 - D * ease((tc - 11.6) / 1.4);
  let yn: number | null = null;
  if (tc >= 4.0 && tc < 4.6) yn = 1.43 + (1.02 * (tc - 4.0)) / 0.6;
  else if (tc >= 4.6 && tc < 11.0) yn = 2.45;
  else if (tc >= 11.0 && tc < 11.6) yn = 2.45 - (1.02 * (tc - 11.0)) / 0.6;
  let sa: number | null = null;
  let sb: number | null = null;
  const L = K476.LC;
  if (tc >= 4.6 && tc < 5.4) {
    sa = 0;
    sb = (L * (tc - 4.6)) / 0.8;
  } else if (tc >= 5.4 && tc < 11.0) {
    sa = 0;
    sb = L;
  } else if (tc >= 11.0 && tc < 11.6) {
    sa = (L * (tc - 11.0)) / 0.6;
    sb = L;
  }
  return { tc, V, handle: -(Math.PI / 2) * (1 - V), sL, yn, sa, sb };
}

// ── 물 띠 다각형 ──

/** 다리 물: 중심선 s = 0 ~ sL. side 'L' 왼쪽, 'R' 오른쪽(부호·차례 뒤집음) */
export function legWaterPoly476(sL: number, side: 'L' | 'R'): V2[] {
  const h = sL <= 0.6 ? 0 : Math.sin((sL - 0.6) / 0.56); // 앞끝 높이(아치 중심 위) / 0.56
  const phi = Math.max(0, (sL - 0.6) / 0.56);
  // 물 윗면은 수평. 갈림목에 가까워지면 목 물이 시작하는 반지름 방향 면으로 부드럽게 바뀐다
  const u = Math.min(1, Math.max(0, (0.56 * h - 0.32) / 0.2));
  const k = 1 - u * u * (3 - 2 * u);
  const endPhi = (R: number): number => phi + k * (Math.asin(Math.min(1, (0.56 * h) / R)) - phi);
  const edge = (R: number): V2[] => {
    const y1 = 0.4 + Math.min(sL, 0.6);
    const out: V2[] = [
      [-R, 0.4],
      [-R, y1]
    ];
    const pe = endPhi(R);
    const m = pe < 1e-4 ? 0 : Math.max(1, Math.ceil((pe * R) / 0.03));
    for (let i = 1; i <= m; i++) {
      const a = Math.PI - (pe * i) / m;
      out.push([R * Math.cos(a), 1 + R * Math.sin(a)]);
    }
    return out;
  };
  const inner = edge(0.451);
  const outer = edge(0.669);
  const poly: V2[] = [...inner, ...outer.reverse()];
  return side === 'L' ? poly : mirror476(poly);
}

const nNeck = (y: number): number => {
  if (y <= 1.4423) return Math.sqrt(Math.max(0, 0.2025 - (y - 1) * (y - 1)));
  if (y <= 1.45) return 0.086;
  if (y <= 1.7) return 0.086 - (0.017 * (y - 1.45)) / 0.25;
  return 0;
};
const wNeck = (y: number): number => {
  let w: number;
  if (y <= 1.6354) w = (y - 1) * 0.3343;
  else if (y <= 1.7777) w = 0.26 - Math.sqrt(Math.max(0, 0.0225 - (y - 1.7777) * (y - 1.7777)));
  else if (y <= 1.95) w = 0.11;
  else w = 0.11 + (0.037 * (y - 1.95)) / 0.5;
  return w - 0.001;
};

/** 목 물 한쪽 다각형(y 1.43 ~ yn). 너무 얇으면 null. side 'R' 은 x > 0 쪽, 'L' 은 부호 바꾼 것 */
export function neckWaterPoly476(yn: number, side: 'L' | 'R'): V2[] | null {
  if (yn - 1.43 < 0.02) return null;
  const ys: number[] = [];
  const n = Math.max(1, Math.ceil((yn - 1.43) / 0.02));
  for (let i = 0; i <= n; i++) ys.push(1.43 + ((yn - 1.43) * i) / n);
  if (yn > 1.701) ys.push(1.7, 1.701);
  else if (yn > 1.7) ys.push(1.7);
  ys.sort((a, b) => a - b);
  const up: V2[] = [];
  const down: V2[] = [];
  for (const y of ys) {
    up.push([nNeck(y), y]);
    down.push([wNeck(y), y]);
  }
  const poly: V2[] = [...up, ...down.reverse()];
  return side === 'R' ? poly : mirror476(poly);
}

/** 흐름 화살표 — 점 둘(꼬리 → 머리). 관 r 0.015 + 끝 원뿔 0.04·길이 0.1. 종류 arrow, 레이어 1 */
export function flowArrow476(points: [THREE.Vector3, THREE.Vector3], color: number, name: string): THREE.Group {
  const [a, b] = points;
  const len = a.distanceTo(b);
  const gr = new THREE.Group();
  gr.name = name;
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0 });
  const shaft = new THREE.CylinderGeometry(0.015, 0.015, len - 0.1, 12);
  shaft.translate(0, (len - 0.1) / 2, 0);
  const head = new THREE.ConeGeometry(0.04, 0.1, 16);
  head.translate(0, len - 0.05, 0);
  for (const geo of [shaft, head]) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = false;
    m.layers.set(1);
    gr.add(m);
  }
  gr.position.copy(a);
  const dir = b.clone().sub(a).normalize();
  gr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  gr.userData.noAO = true;
  setMM(gr, { kind: 'arrow' });
  return gr;
}
