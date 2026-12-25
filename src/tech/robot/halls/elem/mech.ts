// 기계 도우미 — 톱니(인벌류트)·맞물림 각도, 납작 벨트(열린/엇걸린), 체인과 스프로킷, 풀리, 나사산, 코일 스프링.
// 약속: 도는 것의 축은 z(앞 = +z, 보는 사람 쪽), +각도 = 앞에서 볼 때 반시계 방향. 톱니의 이 0 의 가운데는 각도 0 이다.
// 함께 움직이는 덩어리는 꼭짓점 색(paint)으로 칠해 재질 하나(c.M.vc)로 합친다 — 덩어리 하나 = 그리기 호출 하나.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V2 = [number, number];
export const TAU = Math.PI * 2;

/** 모형 색 */
export const COL = {
  brass: 0xd8aa52,
  bronze: 0xb07a3e,
  steel: 0xb4bcc4,
  dark: 0x4c535b,
  red: 0xd8583c,
  blue: 0x4a86c8,
  green: 0x4fa860,
  cream: 0xf0e4c8,
  wood: 0xb98650,
  black: 0x2c2f33,
  leather: 0x8a5a34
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

/** 두 점을 잇는 둥근 막대 */
export function rodG(a: [number, number, number], b: [number, number, number], r: number, seg = 10): THREE.BufferGeometry {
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
  const pts = [
    [ri, -t / 2],
    [ro, -t / 2],
    [ro, t / 2],
    [ri, t / 2],
    [ri, -t / 2]
  ];
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.LatheGeometry([new THREE.Vector2(pts[i]![0]!, pts[i]![1]!), new THREE.Vector2(pts[i + 1]![0]!, pts[i + 1]![1]!)], seg);
    g.rotateX(Math.PI / 2);
    out.push(g.toNonIndexed());
    g.dispose();
  }
  return join(out).translate(0, 0, z);
}

// ───────── 톱니 ─────────

const PRESS = (20 * Math.PI) / 180;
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
    const a0 = c + beta(rf);
    const a1 = c + TAU / N - beta(rf);
    pts.push(P(rf, (a0 + a1) / 2));
  }
  return pts;
}

export interface GearOpts {
  hole?: number;
  color?: number;
  /** 살 창(둥근 구멍) 수 — 큰 기어의 살 사이를 비운다. 0 이면 통판 */
  windows?: number;
  hub?: number;
  /** 도는 것이 보이게 앞면에 붙이는 점 색(없으면 안 붙임) */
  mark?: number;
  /** 허브가 앞뒤로 나온 길이 */
  hubOut?: number;
}

/** 톱니바퀴 하나(색칠한 기하, 두께 가운데가 z=0). 피치 반지름 = N·mod/2 */
export function gearG(N: number, mod: number, t: number, o: GearOpts = {}): THREE.BufferGeometry {
  const r = (N * mod) / 2;
  const rf = r - 1.25 * mod;
  const color = o.color ?? COL.brass;
  const s = new THREE.Shape(gearOutline(N, mod));
  const hub = o.hub ?? Math.max(0.018, r * 0.18);
  const win = o.windows ?? (N >= 36 ? 6 : N >= 20 ? 5 : 0);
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
  const body = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 14 });
  body.translate(0, 0, -t / 2);
  const out = [paint(body, color), paint(cylZ(hub, t + (o.hubOut ?? 0.02) * 2, 0, 0, 0, 20), COL.dark)];
  if (o.mark !== undefined) out.push(paint(cylZ(Math.max(0.006, mod * 0.45), 0.006, rf - mod * 0.45, 0, t / 2 + 0.002, 12), o.mark));
  return join(out);
}

/** c1 의 기어(이 n1, 각도 th1)에 맞물린 c2 의 기어(이 n2)의 각도 — 이가 골에 들어가게 */
export function meshAngle(c1: V2, n1: number, th1: number, c2: V2, n2: number): number {
  const phi = Math.atan2(c2[1] - c1[1], c2[0] - c1[0]);
  const p1 = ((phi - th1) * n1) / TAU;
  return phi + Math.PI - (TAU / n2) * (0.5 - p1);
}

/** 맞물림 어긋남(이 하나 = 1, 0 이 꼭 맞음). 화면 속 각도로 검사한다 */
export function meshErr(c1: V2, n1: number, th1: number, c2: V2, n2: number, th2: number): number {
  const phi = Math.atan2(c2[1] - c1[1], c2[0] - c1[0]);
  const s = ((phi - th1) * n1) / TAU + ((phi + Math.PI - th2) * n2) / TAU - 0.5;
  return Math.abs(s - Math.round(s));
}

// ───────── 납작 벨트 ─────────

interface Node {
  p: THREE.Vector3;
  t: THREE.Vector3;
  n: THREE.Vector3;
}

export interface BeltGeo {
  geo: THREE.BufferGeometry;
  /** 벨트 가운데 줄 길이(m) */
  len: number;
}

/**
 * 납작 벨트: 넓은 면이 풀리 테를 감싸고 폭 방향은 풀리 축(z)이다. 길 차례는 풀리 1 을 반시계로 도는 쪽.
 * crossed 면 곧은 두 줄이 가운데에서 엇갈린다 — 줄마다 반 바퀴 비틀어(같은 면이 두 풀리에 닿음) 엇갈리는 곳에서는 앞뒤로 비켜 지난다.
 * uv.x = 길을 따라 간 거리(m) ÷ 벨트 길이 × repeat(정수) 라서 이음매 없이 무늬가 흐른다.
 */
export function beltG(c1: V2, r1: number, c2: V2, r2: number, w: number, th: number, crossed: boolean, repeat: number): BeltGeo {
  const d = Math.hypot(c2[0] - c1[0], c2[1] - c1[1]);
  const phi = Math.atan2(c2[1] - c1[1], c2[0] - c1[0]);
  const R1 = r1 + th / 2 + 0.0012;
  const R2 = r2 + th / 2 + 0.0012;
  const g = Math.acos((crossed ? R1 + R2 : R1 - R2) / d);
  const nodes: Node[] = [];
  const Z = new THREE.Vector3(0, 0, 1);
  const arc = (c: V2, R: number, a0: number, a1: number): void => {
    const steps = Math.max(8, Math.ceil(Math.abs(a1 - a0) / 0.12));
    const dir = Math.sign(a1 - a0);
    for (let k = 0; k <= steps; k++) {
      const a = a0 + ((a1 - a0) * k) / steps;
      const n = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
      nodes.push({ p: new THREE.Vector3(c[0], c[1], 0).addScaledVector(n, R), n, t: new THREE.Vector3(-n.y * dir, n.x * dir, 0) });
    }
  };
  /** 엇걸린 곧은 줄: 앞 마디 끝에서 다음 풀리 시작까지, 반 바퀴 비틀기 */
  const twist = (to: THREE.Vector3, side: number): void => {
    const a = nodes[nodes.length - 1]!;
    const steps = 40;
    // 두 줄이 엇갈리는 자리(두 풀리 반지름 비로 나뉨)를 비틀기의 가운데로
    const mid = side > 0 ? R1 / (R1 + R2) : R2 / (R1 + R2);
    for (let k = 1; k < steps; k++) {
      const u = k / steps;
      const q = u < mid ? (u / mid) * 0.5 : 0.5 + ((u - mid) / (1 - mid)) * 0.5;
      // 가운데 부분은 납작하게 누운 채로 지난다
      const s = q < 0.5 ? THREE.MathUtils.smoothstep(q, 0.04, 0.34) * 0.5 : 0.5 + THREE.MathUtils.smoothstep(q, 0.66, 0.96) * 0.5;
      const ang = Math.PI * s;
      const n = a.n.clone().multiplyScalar(Math.cos(ang)).addScaledVector(Z, Math.sin(ang) * side);
      const p = a.p.clone().lerp(to, u).addScaledVector(Z, Math.sin(ang) * side * th * 0.75);
      nodes.push({ p, n, t: a.t.clone() });
    }
  };
  if (crossed) {
    arc(c1, R1, phi + g, phi - g + TAU);
    const b0 = phi + Math.PI - g;
    twist(new THREE.Vector3(c2[0] + R2 * Math.cos(b0), c2[1] + R2 * Math.sin(b0), 0), 1);
    arc(c2, R2, b0, phi - Math.PI + g);
    const e0 = phi + g;
    twist(new THREE.Vector3(c1[0] + R1 * Math.cos(e0), c1[1] + R1 * Math.sin(e0), 0), -1);
  } else {
    arc(c1, R1, phi + g, phi - g + TAU);
    arc(c2, R2, phi - g, phi + g);
  }
  nodes.push({ p: nodes[0]!.p.clone(), n: nodes[0]!.n.clone(), t: nodes[0]!.t.clone() });
  const L = [0];
  for (let i = 1; i < nodes.length; i++) L.push(L[i - 1]! + nodes[i]!.p.distanceTo(nodes[i - 1]!.p));
  const len = L[L.length - 1]!;
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  // 네 면: 바깥(+n) · 안(−n) · 두 옆(±b). 모서리마다 (n 쪽, b 쪽)
  const faces: [V2, V2, 'n' | 'b', number][] = [
    [[1, -1], [1, 1], 'n', 1],
    [[-1, 1], [-1, -1], 'n', -1],
    [[1, 1], [-1, 1], 'b', 1],
    [[-1, -1], [1, -1], 'b', -1]
  ];
  for (const [A, B, kind, sg] of faces) {
    const base = pos.length / 3;
    nodes.forEach((nd, i) => {
      const b = new THREE.Vector3().crossVectors(nd.t, nd.n).normalize();
      for (const [e, v] of [
        [A, 0],
        [B, 1]
      ] as [V2, number][]) {
        const q = nd.p.clone().addScaledVector(nd.n, (e[0] * th) / 2).addScaledVector(b, (e[1] * w) / 2);
        pos.push(q.x, q.y, q.z);
        const f = kind === 'n' ? nd.n : b;
        nor.push(f.x * sg, f.y * sg, f.z * sg);
        uv.push((L[i]! / len) * repeat, kind === 'n' ? v : 0.02);
      }
    });
    for (let i = 0; i + 1 < nodes.length; i++) {
      const a = base + i * 2;
      // 감는 차례가 법선 쪽을 앞면으로 본다(거꾸로면 양면 재질이 법선을 뒤집어 벨트가 까맣게 보인다)
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return { geo, len };
}

/** 벨트 하나: 무늬가 겉 빠르기로 흐른다. setTravel(풀리 1 이 반시계로 감아 보낸 길이 m) */
export class Belt {
  readonly mesh: THREE.Mesh;
  readonly len: number;
  private tex: THREE.CanvasTexture;
  private repeat: number;
  constructor(c1: V2, r1: number, c2: V2, r2: number, w: number, th: number, crossed: boolean, z = 0, color = '#7a4a28') {
    const d = Math.hypot(c2[0] - c1[0], c2[1] - c1[1]);
    this.repeat = Math.max(8, Math.round((2 * d + Math.PI * (r1 + r2)) / 0.1));
    const b = beltG(c1, r1, c2, r2, w, th, crossed, this.repeat);
    this.len = b.len;
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 64;
    const g = cv.getContext('2d')!;
    g.fillStyle = color;
    g.fillRect(0, 0, 128, 64);
    g.fillStyle = 'rgba(255,226,170,.85)';
    g.fillRect(50, 8, 22, 48);
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(0, 0, 128, 4);
    g.fillRect(0, 60, 128, 4);
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.wrapS = THREE.RepeatWrapping;
    this.tex.anisotropy = 4;
    this.mesh = new THREE.Mesh(b.geo, new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.75, side: THREE.DoubleSide }));
    this.mesh.position.z = z;
    this.mesh.castShadow = true;
  }
  setTravel(s: number): void {
    const o = (-s / this.len) * this.repeat;
    this.tex.offset.x = o - Math.floor(o);
  }
  /** 지금 무늬가 나타내는 이동 길이(m, 한 무늬 안의 나머지) — 검사용 */
  shown(): { offset: number; period: number } {
    return { offset: this.tex.offset.x, period: this.len / this.repeat };
  }
}

/** 납작 벨트용 풀리(테 가운데 z=0): 살 있는 바퀴 + 얇은 턱 */
export function pulleyG(r: number, w: number, color: number, o: { hub?: number; flange?: number; mark?: number } = {}): THREE.BufferGeometry {
  const hub = o.hub ?? Math.max(0.018, r * 0.2);
  const fl = o.flange ?? 0;
  const parts = [paint(ringG(r * 0.8, r, w), color), paint(cylZ(hub, w * 1.3, 0, 0, 0, 20), COL.dark)];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const L = r * 0.86 - hub * 0.6;
    parts.push(paint(box(L, r * 0.14, w * 0.5, hub * 0.6 + L / 2, 0, 0).rotateZ(a), i === 0 ? (o.mark ?? color) : color));
  }
  if (fl > 0) for (const s of [-1, 1]) parts.push(paint(ringG(r * 0.8, r + fl, w * 0.12, s * w * 0.56), color));
  return join(parts);
}

/** 홈 파인 줄 도르래(줄 가운데 반지름 r) */
export function sheaveG(r: number, rope: number, color: number, mark: number): THREE.BufferGeometry {
  const ro = r + rope * 1.1;
  const ri = r - rope;
  const w = rope * 3.6;
  const prof = [
    [r * 0.62, -w / 2],
    [ro, -w / 2],
    [ro, -w / 2 + rope * 0.5],
    [ri, -rope * 0.8],
    [ri, rope * 0.8],
    [ro, w / 2 - rope * 0.5],
    [ro, w / 2],
    [r * 0.62, w / 2],
    [r * 0.62, -w / 2]
  ].map(([a, b]) => new THREE.Vector2(a!, b!));
  const parts = [paint(new THREE.LatheGeometry(prof, 36).rotateX(Math.PI / 2), color), paint(cylZ(r * 0.24, w * 1.1, 0, 0, 0, 18), COL.dark)];
  for (let i = 0; i < 3; i++) parts.push(paint(box(r * 0.5, r * 0.18, w * 0.5, r * 0.42, 0, 0).rotateZ((i / 3) * TAU), i === 0 ? mark : color));
  return join(parts);
}

// ───────── 체인과 스프로킷 ─────────

/** 스프로킷 피치 반지름 */
export const sprocketR = (N: number, p: number): number => p / (2 * Math.sin(Math.PI / N));

/** 스프로킷(이 0 가운데 = 각도 0, 골 = 이 사이) */
export function sprocketG(N: number, p: number, t: number, color: number, o: { hub?: number; mark?: number; windows?: number } = {}): THREE.BufferGeometry {
  const R = sprocketR(N, p);
  const rr = p * 0.3;
  const pts: THREE.Vector2[] = [];
  const P = (rho: number, a: number): THREE.Vector2 => new THREE.Vector2(rho * Math.cos(a), rho * Math.sin(a));
  for (let i = 0; i < N; i++) {
    const c = (i / N) * TAU;
    pts.push(P(R + p * 0.3, c - (p * 0.09) / R), P(R + p * 0.3, c + (p * 0.09) / R));
    const v = c + Math.PI / N;
    const cx = R * Math.cos(v);
    const cy = R * Math.sin(v);
    for (let k = 0; k <= 6; k++) {
      const a = v + Math.PI + (75 - 25 * k) * (Math.PI / 180);
      pts.push(new THREE.Vector2(cx + rr * Math.cos(a), cy + rr * Math.sin(a)));
    }
  }
  const s = new THREE.Shape(pts);
  const hub = o.hub ?? Math.max(0.015, R * 0.2);
  const rim = R - p * 0.65;
  const win = o.windows ?? (N >= 18 ? 5 : 0);
  if (win && rim - hub > 0.03) {
    const rc = (rim + hub) / 2;
    const wr = Math.min((rim - hub) / 2 - 0.003, rc * Math.sin(Math.PI / win) * 0.78);
    for (let i = 0; i < win; i++) {
      const h = new THREE.Path();
      const a = ((i + 0.5) / win) * TAU;
      h.absarc(rc * Math.cos(a), rc * Math.sin(a), wr, 0, TAU, true);
      s.holes.push(h);
    }
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 12 });
  g.translate(0, 0, -t / 2);
  const out = [paint(g, color), paint(cylZ(hub, t * 2.2, 0, 0, 0, 18), COL.dark)];
  if (o.mark !== undefined) out.push(paint(cylZ(p * 0.2, 0.005, rim - p * 0.1, 0, t / 2 + 0.002, 10), o.mark));
  return join(out);
}

/** 체인 한 벌(열린 고리). 축 거리는 마디 수가 짝수가 되게 조금 맞춘다(dist) */
export class Chain {
  readonly group = new THREE.Group();
  /** 실제 축 거리 */
  readonly dist: number;
  readonly links: number;
  readonly R1: number;
  readonly R2: number;
  private inner: THREE.InstancedMesh;
  private outer: THREE.InstancedMesh;
  private be = 0;
  private S: number[] = [];
  private L = 0;
  private s0 = 0;
  private c2: V2 = [0, 0];
  constructor(mat: THREE.Material, readonly c1: V2, readonly n1: number, want: number, readonly n2: number, readonly p: number, w: number, readonly phi = 0) {
    this.R1 = sprocketR(n1, p);
    this.R2 = sprocketR(n2, p);
    const total = (d: number): number => {
      const be = Math.acos((this.R1 - this.R2) / d);
      return (((TAU - 2 * be) * n1) / TAU) * p + ((2 * be * n2) / TAU) * p + 2 * Math.sqrt(d * d - (this.R1 - this.R2) ** 2);
    };
    this.links = 2 * Math.round(total(want) / p / 2);
    let lo = want - p * 1.5;
    let hi = want + p * 1.5;
    for (let i = 0; i < 50; i++) {
      const m = (lo + hi) / 2;
      if (total(m) < this.links * p) lo = m;
      else hi = m;
    }
    this.dist = (lo + hi) / 2;
    this.c2 = [c1[0] + Math.cos(phi) * this.dist, c1[1] + Math.sin(phi) * this.dist];
    this.be = Math.acos((this.R1 - this.R2) / this.dist);
    const arc1 = (((TAU - 2 * this.be) * n1) / TAU) * p;
    const st = Math.sqrt(this.dist ** 2 - (this.R1 - this.R2) ** 2);
    const arc2 = ((2 * this.be * n2) / TAU) * p;
    this.S = [0, arc1, arc1 + st, arc1 + st + arc2];
    this.L = this.links * p;
    // 롤러가 스프로킷 1 의 골에 앉게 하는 처음 자리
    this.s0 = p * (0.5 - ((phi + this.be) * n1) / TAU);
    const plate = (z: number, h: number): THREE.BufferGeometry => {
      const s = new THREE.Shape();
      s.absarc(-p / 2, 0, h, Math.PI / 2, Math.PI * 1.5, false);
      s.absarc(p / 2, 0, h, -Math.PI / 2, Math.PI / 2, false);
      const g = new THREE.ExtrudeGeometry(s, { depth: p * 0.09, bevelEnabled: false, curveSegments: 6 });
      return g.translate(0, 0, z - p * 0.045);
    };
    const a = w / 2 + p * 0.06;
    const b = a + p * 0.12;
    const ig = [paint(plate(a, p * 0.3), COL.steel), paint(plate(-a, p * 0.3), COL.steel)];
    for (const s of [-1, 1]) ig.push(paint(cylZ(p * 0.27, w, (s * p) / 2, 0, 0, 12), COL.brass));
    const og = [paint(plate(b, p * 0.27), COL.dark), paint(plate(-b, p * 0.27), COL.dark)];
    for (const s of [-1, 1]) og.push(paint(cylZ(p * 0.11, b * 2 + p * 0.16, (s * p) / 2, 0, 0, 8), COL.steel));
    this.inner = new THREE.InstancedMesh(join(ig), mat, this.links / 2);
    this.outer = new THREE.InstancedMesh(join(og), mat, this.links / 2);
    this.inner.frustumCulled = this.outer.frustumCulled = false;
    this.group.add(this.inner, this.outer);
    this.set(0);
  }
  get center2(): V2 {
    return this.c2;
  }
  private at(s: number): V2 {
    const u = ((s % this.L) + this.L) % this.L;
    const [, a, b, c] = this.S as [number, number, number, number];
    const { c1, c2, R1, R2, be, phi } = this;
    const pol = (o: V2, R: number, t: number): V2 => [o[0] + R * Math.cos(t), o[1] + R * Math.sin(t)];
    if (u < a) return pol(c1, R1, phi + be + ((u / this.p) * TAU) / this.n1);
    if (u < b) {
      const A = pol(c1, R1, phi - be);
      const B = pol(c2, R2, phi - be);
      const k = (u - a) / (b - a);
      return [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k];
    }
    if (u < c) return pol(c2, R2, phi - be + (((u - b) / this.p) * TAU) / this.n2);
    const A = pol(c2, R2, phi + be);
    const B = pol(c1, R1, phi + be);
    const k = (u - c) / (this.L - c);
    return [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k];
  }
  /** 스프로킷 1 의 각도 th1 에 맞춰 체인을 놓고 스프로킷 2 의 각도를 돌려준다 */
  set(th1: number): number {
    const travel = (th1 * this.n1 * this.p) / TAU;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const Z = new THREE.Vector3(0, 0, 1);
    const one = new THREE.Vector3(1, 1, 1);
    let a = this.at(this.s0 + travel);
    for (let k = 0; k < this.links; k++) {
      const b = this.at(this.s0 + travel + (k + 1) * this.p);
      q.setFromAxisAngle(Z, Math.atan2(b[1] - a[1], b[0] - a[0]));
      m.compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0), q, one);
      (k % 2 ? this.outer : this.inner).setMatrixAt(k >> 1, m);
      a = b;
    }
    this.inner.instanceMatrix.needsUpdate = true;
    this.outer.instanceMatrix.needsUpdate = true;
    return this.phi - this.be + (((this.s0 + travel - this.S[2]!) / this.p) * TAU) / this.n2 - Math.PI / this.n2;
  }
  /** 검사용: k 번째 롤러의 자리(그룹 좌표) — 화면에 놓인 행렬에서 읽는다 */
  roller(k: number): V2 {
    const m = new THREE.Matrix4();
    this.inner.getMatrixAt(k % (this.links / 2), m);
    const v = new THREE.Vector3(-this.p / 2, 0, 0).applyMatrix4(m);
    return [v.x, v.y];
  }
}

/** 검사용: 스프로킷 위에 있는 롤러가 골 가운데에서 벗어난 만큼(이 하나 = 1)의 최댓값 */
export function chainErr(ch: Chain, c: V2, n: number, R: number, th: number): number {
  let worst = 0;
  for (let k = 0; k < ch.links / 2; k++) {
    const [x, y] = ch.roller(k);
    if (Math.abs(Math.hypot(x - c[0], y - c[1]) - R) > 1e-4) continue;
    const s = ((Math.atan2(y - c[1], x - c[0]) - th) * n) / TAU - 0.5;
    worst = Math.max(worst, Math.abs(s - Math.round(s)));
  }
  return worst;
}

// ───────── 나사산 ─────────

/**
 * 오른나사의 나사산(축 x, 세모 단면). 각도 a0 → a1(rad) 를 돌며 x = pitch·a/2π 만큼 나아간다.
 * rBase = 밑(막대 겉 또는 너트 구멍 벽) 반지름, rTip = 끝 반지름(수나사는 바깥, 암나사는 안쪽)
 */
export function threadG(pitch: number, rBase: number, rTip: number, a0: number, a1: number, seg = 28): THREE.BufferGeometry {
  const steps = Math.max(2, Math.ceil(((a1 - a0) / TAU) * seg));
  const pos: number[] = [];
  const hb = pitch * 0.44;
  const ht = pitch * 0.08;
  const ring = (a: number): THREE.Vector3[] => {
    const x = (pitch * a) / TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [new THREE.Vector3(x - hb, rBase * c, rBase * s), new THREE.Vector3(x - ht, rTip * c, rTip * s), new THREE.Vector3(x + ht, rTip * c, rTip * s), new THREE.Vector3(x + hb, rBase * c, rBase * s)];
  };
  const inward = rTip < rBase;
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void => {
    for (const v of inward ? [a, c, b] : [a, b, c]) pos.push(v.x, v.y, v.z);
  };
  let p = ring(a0);
  for (let i = 1; i <= steps; i++) {
    const q = ring(a0 + ((a1 - a0) * i) / steps);
    for (let k = 0; k < 3; k++) {
      tri(p[k]!, p[k + 1]!, q[k + 1]!);
      tri(p[k]!, q[k + 1]!, q[k]!);
    }
    p = q;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// ───────── 코일 스프링 ─────────

/** 위 끝이 y=0 이고 아래로 늘어나는 코일 스프링. set(길이) 로 다시 놓는다(철사 굵기·감은 수는 그대로) */
export class Coil {
  readonly mesh: THREE.Mesh;
  private pos: THREE.BufferAttribute;
  private nor: THREE.BufferAttribute;
  private readonly N: number;
  private readonly K = 7;
  constructor(mat: THREE.Material, private turns: number, private R: number, private wire: number) {
    this.N = Math.round(turns * 22);
    const cnt = (this.N + 1) * (this.K + 1);
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(cnt * 3), 3);
    this.nor = new THREE.BufferAttribute(new Float32Array(cnt * 3), 3);
    g.setAttribute('position', this.pos);
    g.setAttribute('normal', this.nor);
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
    const idx: number[] = [];
    const w = this.K + 1;
    for (let i = 0; i < this.N; i++)
      for (let k = 0; k < this.K; k++) {
        const a = i * w + k;
        idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
      }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.set(1);
  }
  set(len: number): void {
    const { N, K, R, wire } = this;
    const T = new THREE.Vector3();
    const A = new THREE.Vector3();
    const B = new THREE.Vector3();
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const a = u * this.turns * TAU;
      const c = Math.cos(a);
      const s = Math.sin(a);
      T.set(-R * s * this.turns * TAU, -len, R * c * this.turns * TAU).normalize();
      A.set(c, 0, s);
      B.crossVectors(T, A);
      for (let k = 0; k <= K; k++) {
        const b = (k / K) * TAU;
        const nx = A.x * Math.cos(b) + B.x * Math.sin(b);
        const ny = A.y * Math.cos(b) + B.y * Math.sin(b);
        const nz = A.z * Math.cos(b) + B.z * Math.sin(b);
        const j = i * (K + 1) + k;
        this.nor.setXYZ(j, nx, ny, nz);
        this.pos.setXYZ(j, R * c + wire * nx, -len * u + wire * ny, R * s + wire * nz);
      }
    }
    this.pos.needsUpdate = true;
    this.nor.needsUpdate = true;
  }
}
