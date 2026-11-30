// 478 증기 트랩(2, 레이의 특허) 전용 키트 — 상태 식, 뒤 반쪽 회전체(관·구·출구관), 자른 면 판, 구(출구 구멍 포함), 흐름 화살표
// 설계표 docs/mm507-sheets/478.md 「키트 추가」 절. 관 온도 T(t) 하나만 시간표, 나머지는 모두 t 의 닫힌 식.
import * as THREE from 'three';
import { extrude, lathe, merge, shapeFrom, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const mod = (a: number, m: number): number => ((a % m) + m) % m;
const g = (s: number): number => s - Math.sin(2 * Math.PI * s) / (2 * Math.PI);

export const K478 = {
  /** 관 축 높이 · 자른 면 가운데 z */
  AY: 1.86,
  AZ: 0.248,
  PERIOD: 12,
  /** 구 중심 x */
  XS: 0.19,
  /** 구 바깥·안쪽 반지름 */
  RO: 0.48,
  RI: 0.38,
  /** 관 끝 x(e 0) · 플런저 왼쪽 면 x */
  PIPE_END: 0.244,
  PLUNGER_X0: 0.304
} as const;

export interface State478 {
  tc: number;
  T: number;
  e: number;
  u: number;
  gap: number;
  delta: number;
  w: number;
}

/** 관 온도 T(t) 0 ~ 1 */
export function temp478(t: number): number {
  const tc = mod(t, K478.PERIOD);
  if (tc < 2) return 0;
  if (tc < 5) return g((tc - 2) / 3);
  if (tc < 8) return 1;
  if (tc < 11) return 1 - g((tc - 8) / 3);
  return 0;
}

/** 관 속 물 채움 w(t) */
export function fill478(t: number): number {
  const tc = mod(t, K478.PERIOD);
  if (tc < 1) return 1;
  if (tc < 2.5) return 1 - 0.9 * g((tc - 1) / 1.5);
  if (tc < 5) return 0.1;
  if (tc < 9) return 0.1 + 0.9 * g((tc - 5) / 4);
  return 1;
}

export function state478(t: number): State478 {
  const tc = mod(t, K478.PERIOD);
  const T = temp478(t);
  const e = 0.09 * T;
  const u = Math.max(0, e - 0.06);
  const gap = Math.max(0, 0.06 - e);
  const a = 0.183 - u;
  const delta = Math.atan2(0.33, a) - Math.acos(0.183 / Math.hypot(a, 0.33));
  return { tc, T, e, u, gap, delta, w: fill478(t) };
}

// ─────────── 점(물·새는 증기·관 속 증기) ───────────

export const NWATER478 = 32;
export const NSTEAM478 = 12;

/** 물길 꺾은선(세계 xy) — 관 속 → 틈 → 구 아래 → 출구관 → 통 물 */
export function path478(e: number, gap: number): V2[] {
  const xg = K478.PIPE_END + e + gap / 2;
  const xo = K478.XS + e;
  return [
    [-1.9, 1.835],
    [xg, 1.835],
    [xg, 1.72],
    [xo, 1.5],
    [xo, 0.44]
  ];
}

export interface Dot478 {
  x: number;
  y: number;
}

/** 물길을 호장으로 걷는 점 32 — 위치는 t 만의 함수. s[j] = 점 j 의 호장 위치, sg = 관 속 첫 토막 길이 */
export function walk478(t: number, st: State478): { dots: Dot478[]; sg: number; s: number[] } {
  const p = path478(st.e, st.gap);
  const seg: number[] = [];
  let L = 0;
  for (let i = 1; i < p.length; i++) {
    const d = Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]);
    seg.push(d);
    L += d;
  }
  const dots: Dot478[] = [];
  const ss: number[] = [];
  for (let j = 0; j < NWATER478; j++) {
    const s0 = mod((L * j) / NWATER478 + 0.7 * t, L);
    ss.push(s0);
    let s = s0;
    let k = 0;
    while (k < seg.length - 1 && s > seg[k]!) {
      s -= seg[k]!;
      k++;
    }
    const f = seg[k]! > 0 ? Math.min(1, s / seg[k]!) : 0;
    dots.push({ x: p[k]![0] + (p[k + 1]![0] - p[k]![0]) * f, y: p[k]![1] + (p[k + 1]![1] - p[k]![1]) * f });
  }
  return { dots, sg: seg[0]!, s: ss };
}

/** 문을 지난 물의 아래 끝 y0 ~ 위 끝 y1(9.3 부터 떨어지기 시작, 1.8 에 물이 끊김). 없으면 null */
export function pour478(st: State478): { y0: number; y1: number } | null {
  const { tc } = st;
  const top = 1.84;
  const bot = 0.44;
  if (tc >= 9.3) return { y0: Math.max(bot, top - 2.8 * (tc - 9.3)), y1: top };
  if (tc < 1.8) return { y0: bot, y1: top };
  const y1 = top - 4 * (tc - 1.8);
  return y1 > bot + 0.01 ? { y0: bot, y1 } : null;
}

/** 문을 지나 구 아래 출구로 떨어지는 물줄기(xy 평면 띠, z 고정) */
export function pourGeo478(st: State478, y0: number, y1: number, z: number): THREE.BufferGeometry {
  const xg = K478.PIPE_END + st.e + st.gap / 2;
  const xo = K478.XS + st.e;
  const hg = Math.max(0.004, 0.45 * st.gap);
  // (y, 가운데 x, 반폭)
  const key: [number, number, number][] = [
    [1.84, xg, hg],
    [1.74, xg, hg],
    [1.5, xo, 0.05],
    [0.44, xo, 0.05]
  ];
  const at = (y: number): [number, number] => {
    for (let i = 1; i < key.length; i++) {
      const [ya, xa, ha] = key[i - 1]!;
      const [yb, xb, hb] = key[i]!;
      if (y >= yb - 1e-9) {
        const f = (ya - y) / (ya - yb);
        return [xa + (xb - xa) * f, ha + (hb - ha) * f];
      }
    }
    return [xo, 0.05];
  };
  const ys = [y1, ...key.map((k) => k[0]).filter((y) => y < y1 - 1e-4 && y > y0 + 1e-4), y0];
  const pos: number[] = [];
  const idx: number[] = [];
  ys.forEach((y, i) => {
    const [x, h] = at(y);
    pos.push(x - h, y, z, x + h, y, z);
    if (i > 0) idx.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  geo.setIndex(idx);
  return geo;
}

/** 관 속 증기 점 12 — 물 위에 남은 증기만 보임 */
export function steam478(t: number, st: State478): (Dot478 & { visible: boolean })[] {
  const out: (Dot478 & { visible: boolean })[] = [];
  const top = 1.808 + 0.104 * st.w;
  for (let i = 0; i < NSTEAM478; i++) {
    const x = -1.8 + 0.17 * i + 0.02 * Math.sin(3 * t + i);
    const y = 1.886 + 0.008 * Math.cos(2 * t + i);
    out.push({ x, y, visible: st.tc >= 2.0 && st.tc < 12 && y - 0.018 > top });
  }
  return out;
}

// ─────────── 기하 ───────────

/** x 축 둘레 뒤 반쪽: profile = (반지름, x) */
export function halfX478(profile: V2[]): THREE.BufferGeometry {
  const geo = lathe(profile, 72, Math.PI / 2, Math.PI);
  geo.rotateZ(-Math.PI / 2);
  geo.translate(0, K478.AY, K478.AZ);
  return geo;
}

/** y 축 둘레 뒤 반쪽: profile = (반지름, y) */
export function halfY478(profile: V2[], xc: number): THREE.BufferGeometry {
  const geo = lathe(profile, 72, Math.PI / 2, Math.PI);
  geo.translate(xc, 0, K478.AZ);
  return geo;
}

/** 다각형들을 z0 ~ z1 로 압출한 얇은 판 하나 */
export function cutPlate478(polys: V2[][], z0: number, z1: number): THREE.BufferGeometry {
  return merge(
    polys.map((p) => {
      const geo = extrude(shapeFrom(p), z1 - z0);
      geo.translate(0, 0, (z0 + z1) / 2);
      return geo;
    })
  );
}

/** 위아래: y 를 3.72 − y 로(점 차례는 뒤집음) */
export function flipY478(p: V2[]): V2[] {
  return p.map(([x, y]): V2 => [x, 2 * K478.AY - y]).reverse();
}

/** 구 가운데 x=XS 에서 반지름 R 원의 각 a(x 축에서 잰 각)에 대한 (x, 반지름) 점들. 4° 간격 */
function arc(R: number, a0: number, a1: number): V2[] {
  const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (4 * DEG)));
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([K478.XS + R * Math.cos(a), R * Math.sin(a)]);
  }
  return out;
}

const OUT_L = Math.PI - Math.asin(0.17 / K478.RO); // 바깥 호 왼쪽 끝(r 0.17)
const OUT_R = Math.asin(0.15 / K478.RO); // 바깥 호 오른쪽 끝(r 0.15)
const IN_R = Math.asin(0.085 / K478.RI); // 안쪽 호 오른쪽 끝(r 0.085)
const IN_L = Math.PI - Math.asin(0.083 / K478.RI); // 안쪽 호 왼쪽 끝(r 0.083)
const aAt = (R: number, x: number): number => Math.acos((x - K478.XS) / R);

/** 구 C 와 두 통 profile (반지름, x) */
export function sphereProfile478(): V2[] {
  const p: V2[] = [
    [0.083, -0.62],
    [0.15, -0.62],
    [0.17, -0.59],
    [0.17, -0.2589]
  ];
  for (const [x, r] of arc(K478.RO, OUT_L, OUT_R)) p.push([r, x]);
  p.push([0.15, 0.8], [0.085, 0.8], [0.085, 0.5604]);
  for (const [x, r] of arc(K478.RI, IN_R, IN_L)) p.push([r, x]);
  p.push([0.083, -0.62]);
  return p;
}

/** 구 자른 면 위쪽 다각형: (x, 1.86 + 반지름) */
export function sphereCutUpper478(): V2[] {
  return sphereProfile478().map(([r, x]): V2 => [x, K478.AY + r]);
}

/** 구 자른 면 아래쪽 두 다각형(출구관 자리 x 0.13 ~ 0.25 를 뺌) — 호의 y = 1.86 − 반지름 */
export function sphereCutLower478(): V2[][] {
  const Y = K478.AY;
  const dn = (pts: V2[]): V2[] => pts.map(([x, r]): V2 => [x, Y - r]);
  const left: V2[] = [
    [-0.62, 1.777],
    ...dn(arc(K478.RI, IN_L, aAt(K478.RI, 0.13))),
    [0.13, 1.3838],
    ...dn(arc(K478.RO, aAt(K478.RO, 0.13), OUT_L)),
    [-0.59, 1.69],
    [-0.62, 1.71]
  ];
  const right: V2[] = [
    [0.8, 1.775],
    ...dn(arc(K478.RI, IN_R, aAt(K478.RI, 0.25))),
    [0.25, 1.3838],
    ...dn(arc(K478.RO, aAt(K478.RO, 0.25), OUT_R)),
    [0.8, 1.71]
  ];
  return [left, right];
}

/** 구 C: 뒤 반쪽 회전체에서 출구 구멍 삼각형을 뺀 것 */
export function sphereC478(): THREE.BufferGeometry {
  let geo = halfX478(sphereProfile478());
  if (geo.index) geo = geo.toNonIndexed();
  const pos = geo.getAttribute('position');
  const keepTri: number[] = [];
  for (let t = 0; t < pos.count / 3; t++) {
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let k = 0; k < 3; k++) {
      cx += pos.getX(t * 3 + k);
      cy += pos.getY(t * 3 + k);
      cz += pos.getZ(t * 3 + k);
    }
    cx /= 3;
    cy /= 3;
    cz /= 3;
    const hole = (cx - K478.XS) ** 2 + (cz - K478.AZ) ** 2 < 0.09 * 0.09 && cy < 1.6;
    if (!hole) keepTri.push(t);
  }
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(geo.attributes)) {
    const a = geo.getAttribute(name) as THREE.BufferAttribute;
    const arr = new Float32Array(keepTri.length * 3 * a.itemSize);
    keepTri.forEach((t, i) => {
      for (let k = 0; k < 3; k++) for (let c = 0; c < a.itemSize; c++) arr[(i * 3 + k) * a.itemSize + c] = a.getComponent(t * 3 + k, c);
    });
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
  }
  geo.dispose();
  return out;
}

/** 흐름·힘 화살표: 관 r 0.015 + 끝 원뿔 0.04·길이 0.1 (모델에서 kind 'arrow' 를 단다) */
export function flowArrow478(points: THREE.Vector3[], color: number, r = 0.015): THREE.Group {
  const grp = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points);
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0 });
  grp.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, r, 8, false), mat));
  const end = curve.getPoint(1);
  const tan = curve.getTangent(1).normalize();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 16), mat);
  cone.position.copy(end).addScaledVector(tan, -0.02);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
  grp.add(cone);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  return grp;
}
