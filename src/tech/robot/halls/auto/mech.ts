// 기계 도우미 — 색칠한 기하(paint·join), 막대·원기둥·고리, 인벌류트 톱니와 맞물림 각도(기계요소의 관 ../elem/mech.ts 에서 옮겨 온 것), 직각 톱니(bevelG), 손잡이.
// 약속: 도는 것의 축은 z(앞 = +z, 보는 사람 쪽), +각도 = 앞에서 볼 때 반시계 방향. 톱니의 이 0 의 가운데는 각도 0 이다.
// 함께 움직이는 덩어리는 꼭짓점 색(paint)으로 칠해 재질 하나(c.M.vc)로 합친다 — 덩어리 하나 = 그리기 호출 하나. 캠은 cam.ts.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V2 = [number, number];
export type V3 = [number, number, number];
export const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;

/** 모형 색 */
export const COL = {
  brass: 0xd8aa52,
  bronze: 0x9a7040,
  steel: 0xb4bcc4,
  dark: 0x4c535b,
  red: 0xd8583c,
  blue: 0x4a86c8,
  green: 0x4fa860,
  cream: 0xf0e4c8,
  wood: 0xb98650,
  woodDark: 0x7a5230,
  black: 0x2c2f33,
  teal: 0x2f9a8a,
  rose: 0xb8506a,
  stone: 0xb6b0a4,
  skin: 0xe8c39e,
  gold: 0xf2c230
};

// ───────── 기하 ─────────

/** 색을 칠한 기하(자리·법선·uv·색만 남긴다, 색인 없음). 넘긴 기하는 버린다 */
export function paint(geo: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const n = geo.index ? geo.toNonIndexed() : geo;
  if (n !== geo) geo.dispose();
  for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') n.deleteAttribute(k);
  const cnt = n.attributes.position!.count;
  if (!n.attributes.uv) n.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
  const c = new THREE.Color(color);
  const a = new Float32Array(cnt * 3);
  for (let i = 0; i < cnt; i++) a.set([c.r, c.g, c.b], i * 3);
  n.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return n;
}

export function join(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts, false) ?? new THREE.BufferGeometry();
  for (const p of parts) p.dispose();
  return g;
}

export const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
/** 축 = z 원기둥 */
export const cylZ = (r: number, len: number, x = 0, y = 0, z = 0, seg = 28): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2).translate(x, y, z);
/** 축 = x 원기둥 */
export const cylX = (r: number, len: number, x = 0, y = 0, z = 0, seg = 28): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2).translate(x, y, z);
/** 축 = y 원기둥 */
export const cylY = (r: number, len: number, x = 0, y = 0, z = 0, seg = 28): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, len, seg).translate(x, y, z);
export const ball = (r: number, x = 0, y = 0, z = 0, seg = 20): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)).translate(x, y, z);
/** 축 = y 돌림 꼴(반지름·높이 점들) */
export const lathe = (pts: V2[], seg = 32): THREE.BufferGeometry => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg);

/** 두 점을 잇는 둥근 막대 */
export function rodG(a: V3, b: V3, r: number, seg = 10): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return g;
}

/** 두꺼운 고리(축 z): 안쪽 ri, 바깥 ro, 두께 t */
export function ringG(ri: number, ro: number, t: number, z = 0, seg = 48): THREE.BufferGeometry {
  const pts: V2[] = [
    [ri, -t / 2],
    [ro, -t / 2],
    [ro, t / 2],
    [ri, t / 2],
    [ri, -t / 2]
  ];
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const g = lathe([pts[i]!, pts[i + 1]!], seg);
    g.rotateX(Math.PI / 2);
    out.push(g.toNonIndexed());
    g.dispose();
  }
  return join(out).translate(0, 0, z);
}

/** 두 핀 구멍이 있는 납작 막대(링크): 핀 자리 (0,0) → (len,0), 두께 t(z 가운데 0) */
export function linkG(len: number, w: number, t: number, hole = 0.012): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, w / 2, Math.PI / 2, Math.PI * 1.5, false);
  s.absarc(len, 0, w / 2, -Math.PI / 2, Math.PI / 2, false);
  s.closePath();
  for (const x of [0, len]) {
    const h = new THREE.Path();
    h.absarc(x, 0, hole, 0, TAU, true);
    s.holes.push(h);
  }
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -t / 2);
}

/** 손잡이: 축(원점) → 팔 r → 앞으로 뻗은 나무 손잡이. 팔은 z = 0 에 있다 */
export function handleG(r: number, k = 1): THREE.BufferGeometry {
  return join([
    paint(cylZ(0.026 * k, 0.03 * k, 0, 0, 0, 20), COL.dark),
    paint(box(r, 0.022 * k, 0.014 * k, r / 2, 0, 0), COL.steel),
    paint(cylZ(0.008 * k, 0.09 * k, r, 0, 0.045 * k, 12), COL.steel),
    paint(cylZ(0.018 * k, 0.07 * k, r, 0, 0.058 * k, 18), COL.red)
  ]);
}

// ───────── 톱니 ─────────

const PRESS = 20 * RAD;
const BACKLASH = 0.05;
const invo = (a: number): number => Math.tan(a) - a;

function gearOutline(N: number, mod: number): THREE.Vector2[] {
  const r = (mod * N) / 2;
  const rb = r * Math.cos(PRESS);
  const ra = r + mod * 0.95;
  const rf = r - 1.25 * mod;
  const psi = (Math.PI / (2 * N)) * (1 - BACKLASH);
  const beta = (rho: number): number => psi + invo(PRESS) - invo(Math.acos(Math.min(1, rb / Math.max(rho, rb))));
  const r0 = Math.max(rb, rf);
  const flank: number[] = rf < rb ? [rf] : [];
  for (let k = 0; k <= 5; k++) flank.push(r0 + ((ra - r0) * k) / 5);
  const P = (rho: number, a: number): THREE.Vector2 => new THREE.Vector2(rho * Math.cos(a), rho * Math.sin(a));
  const pts: THREE.Vector2[] = [];
  for (let t = 0; t < N; t++) {
    const c = (t / N) * TAU;
    for (const rho of flank) pts.push(P(rho, c - beta(rho)));
    for (let k = flank.length - 1; k >= 0; k--) pts.push(P(flank[k]!, c + beta(flank[k]!)));
    pts.push(P(rf, c + Math.PI / N));
  }
  return pts;
}

/** 톱니바퀴 하나(색칠한 기하, 두께 가운데가 z=0). 피치 반지름 = N·mod/2. windows = 살 사이 구멍 수 */
export function gearG(N: number, mod: number, t: number, o: { color?: number; windows?: number; hub?: number; mark?: number } = {}): THREE.BufferGeometry {
  const r = (N * mod) / 2;
  const rf = r - 1.25 * mod;
  const s = new THREE.Shape(gearOutline(N, mod));
  const hub = o.hub ?? Math.max(0.018, r * 0.18);
  const win = o.windows ?? (N >= 20 ? 5 : 0);
  const rimIn = rf - mod * 1.1;
  if (win && rimIn - hub > 0.035) {
    const rc = (rimIn + hub) / 2;
    const wr = Math.min((rimIn - hub) / 2 - 0.004, rc * Math.sin(Math.PI / win) * 0.78);
    for (let i = 0; i < win; i++) {
      const a = ((i + 0.5) / win) * TAU;
      const h = new THREE.Path();
      h.absarc(rc * Math.cos(a), rc * Math.sin(a), wr, 0, TAU, true);
      s.holes.push(h);
    }
  }
  const body = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -t / 2);
  const out = [paint(body, o.color ?? COL.brass), paint(cylZ(hub, t + 0.03, 0, 0, 0, 20), COL.dark)];
  if (o.mark !== undefined) out.push(paint(cylZ(Math.max(0.006, mod * 0.45), 0.006, rf - mod * 0.45, 0, t / 2 + 0.002, 12), o.mark));
  return join(out);
}

/** c1 의 기어(이 n1, 각도 th1)에 맞물린 c2 의 기어(이 n2)의 각도 — 이가 골에 들어가게 */
export function meshAngle(c1: V2, n1: number, th1: number, c2: V2, n2: number): number {
  const phi = Math.atan2(c2[1] - c1[1], c2[0] - c1[0]);
  const p1 = ((phi - th1) * n1) / TAU;
  return phi + Math.PI - (TAU / n2) * (0.5 - p1);
}

/** 맞물림 어긋남(이 하나 = 1, 0 이 꼭 맞음) */
export function meshErr(c1: V2, n1: number, th1: number, c2: V2, n2: number, th2: number): number {
  const phi = Math.atan2(c2[1] - c1[1], c2[0] - c1[0]);
  const s = ((phi - th1) * n1) / TAU + ((phi + Math.PI - th2) * n2) / TAU - 0.5;
  return Math.abs(s - Math.round(s));
}

/**
 * 직각으로 만나는 베벨 기어 하나(45° 원뿔, 축 z). 원뿔 꼭대기(두 축이 만나는 점)가 원점에서 +z 쪽 R 만큼 앞에 있고, 피치 바깥 원은 z = 0 · 반지름 R.
 * 이 0 의 가운데 = 각도 0. face = 이의 길이(원뿔 따라), hole = 가운데 구멍 반지름.
 */
export function bevelG(N: number, R: number, face: number, hole: number, color: number, mark?: number): THREE.BufferGeometry {
  const c = Math.SQRT1_2;
  const m = (2 * R) / N;
  const add = m * 0.72;
  const ded = m * 0.95;
  // 원뿔을 따라 안으로 q 만큼 들어간 피치 점(반지름, z)과 바깥 법선
  const at = (q: number, h: number): V2 => [R - q * c + h * c, q * c + h * c];
  const [a0, a1, b1, b0]: [V2, V2, V2, V2] = [at(0, -ded), at(face, -ded * (1 - face / (R / c))), [at(face, -ded)[0], -m * 1.2 + face * c], [R - ded * c, -m * 1.6]];
  const prof: V2[] = [[hole, b1[1]], [b0[0], b0[1]], a0, a1, [hole, a1[1]], [hole, b1[1]]];
  const out: THREE.BufferGeometry[] = [paint(lathe(prof, 60).rotateX(Math.PI / 2), color)];
  // 이: 원뿔 꼭대기로 좁아지는 사다리꼴 기둥
  const tooth = (k: number): THREE.BufferGeometry => {
    const v: V3[] = [];
    for (const q of [0, face]) {
      const s = 1 - q / (R / c);
      for (const [h, w] of [[-ded, 0.62], [add, 0.28]] as V2[]) {
        const [r, z] = at(q, h * s);
        const half = ((Math.PI / N) * w * R * s) / Math.max(1e-6, r);
        for (const sg of [-1, 1]) v.push([r * Math.cos(k + sg * half), r * Math.sin(k + sg * half), z]);
      }
    }
    // v: 바깥 끝(밑−,밑+,위−,위+) · 안쪽 끝(같은 차례)
    const quads = [[2, 3, 7, 6], [0, 2, 6, 4], [3, 1, 5, 7], [1, 3, 2, 0], [4, 6, 7, 5]];
    const p: number[] = [];
    for (const [i, j, l, n] of quads as [number, number, number, number][]) for (const t of [i, j, l, i, l, n]) p.push(...v[t]!);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    return g;
  };
  for (let i = 0; i < N; i++) out.push(paint(tooth((i / N) * TAU), i === 0 && mark !== undefined ? mark : color));
  return join(out);
}
