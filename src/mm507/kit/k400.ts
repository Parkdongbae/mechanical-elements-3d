// 400 네 동작 이송 장치(윌슨 특허, 재봉틀) 전용 키트 — 상수 K400, 닫힌 식 자세(state400),
// 면 캠(둘레 r(α)·왼쪽 면 x_L(α) 를 각마다 이어 붙인 몸) · 갈래 막대 A · 이송 이 막대 B · 틀(안내·토막·바늘판) · 네 색 자취와 확대 자취.
// 설계표 docs/mm507-sheets/400.md 의 치수·식 그대로. 시간표는 캠 각 τ 하나뿐이고, B 의 들림은 받침 발이 캠 맨 위에 닿는 접촉 식으로 나온다.
import * as THREE from 'three';
import { brass, castIron, darkSteel, ghost, glass, paint, steel, aluminum } from '../../models/materials';
import { extrude, lathe, merge, mesh, rodProfile, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { zExt, zRod } from './k336';

const DEG = Math.PI / 180;
const TAU2 = Math.PI * 2;

export const K400 = {
  YS: 1.3,
  ZC: 0.15,
  RB: 0.3,
  HL: 0.08,
  HF: 0.12,
  XCL: 0.4,
  XCR: 0.85,
  PB0: [-1.45, 1.78] as V2,
  LPAD: 2.15,
  PAD_C: -0.1,
  PAD_R: 0.08,
  TIP: [3.23, 0.08] as V2,
  PERIOD: 3,
  /** 캠 안쪽 반지름(통 바깥 0.10 안으로 0.005 묻음) */
  R_IN: 0.095,
  /** 자취 면 */
  Z_TRAIL: 0.21,
  /** 확대 자취 중심·배율 */
  INSET_C: [0.55, 2.42] as V2,
  INSET_K: 3,
  TIP_MID: [1.7174, 1.92] as V2,
  /** 둘레 r(α) 기대값(15° 간격 일부) — 설계표 */
  R_TABLE: { 0: 0.3, 15: 0.30437, 30: 0.32697, 45: 0.359, 60: 0.37769, 75: 0.38, 180: 0.37273, 195: 0.34663, 210: 0.31564, 225: 0.301, 240: 0.3 } as Record<number, number>,
  /** 왼쪽 면 x_L(α) 기대값 */
  XL_TABLE: { 0: 0.31677, 15: 0.35577, 30: 0.38699, 45: 0.39923, 60: 0.4, 180: 0.39416, 195: 0.37019, 210: 0.33203, 225: 0.29784, 240: 0.28181, 255: 0.28, 330: 0.28023, 345: 0.28901 } as Record<number, number>
};

// ───────────── 구동 식 ─────────────

const gg = (x: number): number => x - Math.sin(TAU2 * x) / TAU2;

/** 올림 곡선 Lp(u): 0~0.20 올라감, 0.20~0.45 높이 유지, 0.45~0.65 내려감 */
export function Lp(u: number): number {
  if (u < 0.2) return gg(u / 0.2);
  if (u < 0.45) return 1;
  if (u < 0.65) return 1 - gg((u - 0.45) / 0.2);
  return 0;
}
/** 앞으로 곡선 Fp(u): 0.20~0.45 앞으로, 0.45~0.65 유지, 0.65~0.90 되돌아옴 */
export function Fp(u: number): number {
  if (u < 0.2) return 0;
  if (u < 0.45) return gg((u - 0.2) / 0.25);
  if (u < 0.65) return 1;
  if (u < 0.9) return 1 - gg((u - 0.65) / 0.25);
  return 0;
}

/** 캠 둘레 r(α) — α 도 */
export function r400(alphaDeg: number): number {
  const u = (((alphaDeg / 360) % 1) + 1) % 1;
  return K400.RB + K400.HL * Lp(u);
}
/** 캠 왼쪽 면 x_L(α) — α 도(반지름과 무관) */
export function xl400(alphaDeg: number): number {
  const u = ((((alphaDeg - 90) / 360) % 1) + 1) % 1;
  return K400.XCL - K400.HF * Fp(u);
}

export interface State400 {
  tau: number;
  rTop: number;
  dA: number;
  /** B 들림 각(라디안) */
  beta: number;
  /** 이송 이 끝 세계 (x, y) */
  tip: V2;
  /** 받침 발 원 중심 세계 (x, y) */
  pad: V2;
  phase: string;
}

const LREACH = Math.hypot(K400.LPAD, K400.PAD_C);
const PHI = Math.atan2(K400.PAD_C, K400.LPAD);

export function state400(t: number): State400 {
  const tau = (((t / K400.PERIOD) % 1) + 1) % 1;
  const rTop = K400.RB + K400.HL * Lp(tau);
  const dA = -K400.HF * Fp(tau);
  // 받침 발 원 중심 y − 반지름 = 축 y + r_top — LPAD sinβ + PAD_C cosβ = r_top − 0.40
  const beta = Math.asin((rTop - 0.4) / LREACH) - PHI;
  const px = K400.PB0[0] + dA;
  const py = K400.PB0[1];
  const cb = Math.cos(beta);
  const sb = Math.sin(beta);
  const tip: V2 = [px + K400.TIP[0] * cb - K400.TIP[1] * sb, py + K400.TIP[0] * sb + K400.TIP[1] * cb];
  const pad: V2 = [px + K400.LPAD * cb - K400.PAD_C * sb, py + K400.LPAD * sb + K400.PAD_C * cb];
  const phase = tau < 0.2 ? '올림' : tau < 0.45 ? '앞으로' : tau < 0.65 ? '내림' : tau < 0.9 ? '뒤로' : '쉼';
  return { tau, rTop, dA, beta, tip, pad, phase };
}

// ───────────── 형상 도우미 ─────────────

function bx(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 위에서 본 (x, z) 다각형을 y0~y1 로 압출 */
function yExt(ptsXZ: V2[], y0: number, y1: number): THREE.BufferGeometry {
  const g = extrude(shapeFrom(ptsXZ.map(([x, z]) => [x, -z] as V2)), y1 - y0, 0);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 옆(y-z)에서 본 다각형을 x0~x1 로 압출 */
function xExt(ptsZY: V2[], x0: number, x1: number): THREE.BufferGeometry {
  // 모양 좌표 (a=z, b=y), 압출 방향 z → x: rotateY(+π/2) 가 (a,b,d) → (d, b, −a) 이므로 a = −z
  const g = extrude(shapeFrom(ptsZY.map(([z, y]) => [-z, y] as V2)), x1 - x0, 0);
  g.rotateY(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 띠(리본) — 점열을 따라 폭 2·hw 의 납작한 면(앞이 +z). 같은 자리를 지나는 선 몇 개를 한 메시로 */
function ribbon(pts: V2[], z: number, hw: number, color: number, name: string): THREE.Mesh {
  const n = pts.length;
  const pos = new Float32Array(n * 2 * 3);
  let nx = 0;
  let ny = 1;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(n - 1, i + 1)]!;
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const l = Math.hypot(tx, ty);
    if (l > 1e-9) {
      nx = -ty / l;
      ny = tx / l;
    }
    const p = pts[i]!;
    pos.set([p[0] + hw * nx, p[1] + hw * ny, z, p[0] - hw * nx, p[1] - hw * ny, z], i * 6);
  }
  const idx: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const l0 = 2 * i;
    const r0 = 2 * i + 1;
    const l1 = 2 * i + 2;
    const r1 = 2 * i + 3;
    idx.push(r0, r1, l0, r1, l1, l0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const nor = new Float32Array(n * 2 * 3);
  for (let i = 0; i < n * 2; i++) nor[i * 3 + 2] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2 * 2), 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mat = paint(color, { roughness: 0.6, metalness: 0 });
  mat.side = THREE.DoubleSide;
  const m = named(mesh(geo, mat), name);
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  return m;
}

// ───────────── 캠 C ─────────────

/** 면 캠 몸 — 각 α(1° 간격)마다 단면 x ∈ [x_L(α), 0.85] × 반지름 ∈ [R_IN, r(α)] 를 이어 붙인다(바깥 둘레면·왼쪽 면·오른쪽 평면) */
function camGeo400(): THREE.BufferGeometry {
  const N = 360;
  const { XCR, R_IN } = K400;
  const pos: number[] = [];
  const idx: number[] = [];
  const P = (x: number, r: number, a: number): number[] => [x, r * Math.cos(a * DEG), r * Math.sin(a * DEG)];
  const add = (pts: number[][]): number => {
    const base = pos.length / 3;
    for (const p of pts) pos.push(p[0]!, p[1]!, p[2]!);
    return base;
  };
  // 바깥 둘레면: 각 i 마다 (왼쪽 x_L, 오른쪽 0.85) 두 점
  {
    const pts: number[][] = [];
    for (let i = 0; i <= N; i++) {
      const a = i % N;
      const r = r400(a);
      pts.push(P(xl400(a), r, i), P(XCR, r, i));
    }
    const b0 = add(pts);
    for (let i = 0; i < N; i++) {
      const a = b0 + 2 * i;
      // 정점: a=(i,L) a+1=(i,R) a+2=(i+1,L) a+3=(i+1,R) — 법선 e_α × e_x (바깥)
      idx.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
    }
  }
  // 왼쪽 면: 각 i 마다 (안쪽 R_IN, 바깥 r) — 법선 −x
  {
    const pts: number[][] = [];
    for (let i = 0; i <= N; i++) {
      const a = i % N;
      pts.push(P(xl400(a), R_IN, i), P(xl400(a), r400(a), i));
    }
    const b0 = add(pts);
    for (let i = 0; i < N; i++) {
      const a = b0 + 2 * i;
      idx.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
    }
  }
  // 오른쪽 평면 x = 0.85 — 법선 +x
  {
    const pts: number[][] = [];
    for (let i = 0; i <= N; i++) {
      const a = i % N;
      pts.push(P(XCR, R_IN, i), P(XCR, r400(a), i));
    }
    const b0 = add(pts);
    for (let i = 0; i < N; i++) {
      const a = b0 + 2 * i;
      idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** 캠 묶음(원점 = 축 (0, 1.30, 0.15), 돎: rotation.x). 캠 몸 'camC'(brass)·통 'camHub'(darkSteel)·노란 표시·축 'camShaft'(steel) */
export function camC400(): { group: THREE.Group; cam: THREE.Mesh; shaft: THREE.Mesh } {
  const group = named(new THREE.Group(), 'camGroup');
  const cam = named(mesh(camGeo400(), brass()), 'camC');
  const outline: V2[] = [];
  for (let a = 0; a < 360; a++) outline.push([r400(a) * Math.cos(a * DEG), r400(a) * Math.sin(a * DEG)]);
  cam.userData.outline = outline;
  group.add(cam);
  // 통: 안 0.056, 밖 0.10, x 0.20~0.90
  const hubG = lathe(tubeProfile(0.056, 0.1, 0.2, 0.9, 0.004), 40);
  hubG.rotateZ(-Math.PI / 2);
  group.add(named(mesh(hubG, darkSteel()), 'camHub'));
  // 노란 표시: 오른쪽 면(0.85) 반지름 0.25, α 90°(= 묶음 +z) — 0.002 묻음
  const mark = named(mesh(bx(0.848, 0.856, -0.04, 0.04, 0.235, 0.265), paint(0xf2b619)), 'camMark');
  group.add(mark);
  // 축
  const sg = lathe(rodProfile(0.055, -0.35, 1.25, 0.004, 0.004), 32);
  sg.rotateZ(-Math.PI / 2);
  const shaft = named(mesh(sg, steel()), 'camShaft');
  group.add(shaft);
  group.position.set(0, K400.YS, K400.ZC);
  return { group, cam, shaft };
}

// ───────────── 막대 A (갈래) ─────────────

/** A 묶음(원점 세계 0, 이동: position.x = ΔA): 'barA'(파랑, 앞 볼이 B 를 가려 반투명)·'bPin'·'pushFinger' */
export function barA400(): THREE.Group {
  const g = named(new THREE.Group(), 'armA');
  const blue = 0x4f8fc0;
  // 갈래 몸: 위에서 본 U 자(뒤 볼·머리·앞 볼) 를 y 1.70~1.86 로 압출 + 다리(머리 아래, 0.002 안쪽으로 줄여 같은 자리 면을 피함)
  const U: V2[] = [
    [-1.85, 0.05],
    [1.05, 0.05],
    [1.05, 0.09],
    [-1.6, 0.09],
    [-1.6, 0.21],
    [1.05, 0.21],
    [1.05, 0.25],
    [-1.85, 0.25]
  ];
  const body = merge([yExt(U, 1.7, 1.86), bx(-1.8, -1.72, 1.42, 1.72, 0.052, 0.248)]);
  const mat = paint(blue);
  mat.transparent = true;
  mat.opacity = 0.6;
  const barA = named(mesh(body, mat), 'barA');
  barA.renderOrder = 2;
  g.add(barA);
  // B 핀
  g.add(named(mesh(zRod(0.025, 0.03, 0.27, 0.004, 0.004, 24).translate(K400.PB0[0], K400.PB0[1], 0), steel()), 'bPin'));
  // 밀 손가락: 다리 잇기 + 세로 막대(옆 L 자 압출) + 칼날(앞 0.33~0.43)
  const L: V2[] = [
    [0.35, 1.27],
    [0.43, 1.27],
    [0.43, 1.8],
    [0.24, 1.8],
    [0.24, 1.72],
    [0.35, 1.72]
  ];
  const blade: V2[] = [
    [0.23, 1.27],
    [0.37, 1.27],
    [0.4, 1.3],
    [0.37, 1.33],
    [0.23, 1.33]
  ];
  // 칼날은 막대 앞 면(0.35~0.43) 은 막대와 한 몸, 막대 뒤로 나온 0.33~0.35 는 따로
  const fin = merge([xExt(L, 0.17, 0.23), zExt(shapeFrom(blade), 0.33, 0.43)]);
  g.add(named(mesh(fin, paint(blue)), 'pushFinger'));
  return g;
}

// ───────────── 막대 B (이송 이) ─────────────

/** B 묶음(원점 = B 핀, 회전: rotation.z = β; 로컬 l(오른쪽)·h(위)): 'barB'(steel 몸·코·받침 발)와 'feedDog'(빨강 이 다섯) */
export function barB400(): { group: THREE.Group; dog: THREE.Mesh } {
  const g = named(new THREE.Group(), 'armB');
  const steelMat = steel();
  // 몸+코(옆 단면 z 0.11~0.19)
  const bodyShape: V2[] = [
    [-0.07, -0.04],
    [3.2, -0.04],
    [3.3, -0.02],
    [3.3, 0.04],
    [-0.07, 0.04]
  ];
  const bodyG = zExt(shapeFrom(bodyShape), 0.11, 0.19);
  // 받침 발: 사각 + 아래 둥근 바닥(반지름 0.08, 중심 (2.15, −0.10)) — 위는 몸에 0.005 묻힘. 닿는 쪽 편차를 줄이려고 z 폭을 좁힘(0.138~0.162)
  const cx = K400.LPAD;
  const cy = K400.PAD_C;
  const R = K400.PAD_R;
  const hx = 0.06;
  const hy = Math.sqrt(R * R - hx * hx);
  const foot: V2[] = [[cx - hx, -0.035], [cx - hx, cy - hy]];
  const a0 = Math.atan2(-hy, -hx);
  const a1 = Math.atan2(-hy, hx);
  // 아래쪽 호: a0(왼쪽 아래, 약 −138°) → −90° → a1(오른쪽 아래, 약 −42°)
  const steps = 16;
  for (let i = 1; i < steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    foot.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]);
  }
  foot.push([cx + hx, cy - hy], [cx + hx, -0.035]);
  const footG = zExt(shapeFrom(foot), 0.138, 0.162);
  const body = named(mesh(merge([bodyG, footG]), steelMat), 'barB');
  g.add(body);
  // 이송 이 다섯(곧은 왼쪽 면 + 비탈), 밑은 몸 안으로 0.005 묻음
  // 위 점열: (3.30,0.04) → (3.23,0.08) → (3.23,0.04) → (3.16,0.08) → … → (2.95,0.08) → (2.95,0.04) — 끝점들을 정리
  const tpts: V2[] = [[2.95, 0.035], [3.3, 0.035], [3.3, 0.04]];
  for (let k = 4; k >= 0; k--) {
    const l = 2.95 + 0.07 * k;
    tpts.push([l, 0.08]);
    if (k > 0) tpts.push([l, 0.04]);
  }
  // 마지막 점 (2.95, 0.08) 에서 (2.95, 0.035) 로 닫힘(곧은 왼쪽 면)
  const dogMat = paint(0xd03020);
  const dog = named(mesh(zExt(shapeFrom(tpts), 0.12, 0.18), dogMat), 'feedDog');
  g.add(dog);
  return { group: g, dog };
}

// ───────────── 틀: 안내·토막·바늘판 ─────────────

export function frame400(): { guides: THREE.Group; block: THREE.Mesh; plate: THREE.Group } {
  const BZ = -0.31; // 뒤판 앞면(−0.30) 안으로 0.01 묻음
  const guides = named(new THREE.Group(), 'barGuides');
  const gm = castIron();
  const geos: THREE.BufferGeometry[] = [];
  for (const cx of [-1.1, 0.0]) {
    geos.push(bx(cx - 0.08, cx + 0.08, 1.862, 1.9, BZ, 0.1), bx(cx - 0.08, cx + 0.08, 1.66, 1.698, BZ, 0.1));
  }
  guides.add(mesh(merge(geos), gm));
  const block = named(mesh(bx(-1.4, -1.3, 1.42, 1.58, BZ, 0.21), castIron()), 'springBlock');
  // 바늘판: 유리 판(가운데 홈 z 0.10~0.20) + 눈에 띄는 나사 둘(지시선 끝)
  const plate = named(new THREE.Group(), 'throatPlate');
  const slab: V2[] = [
    [1.4, -0.302],
    [1.98, -0.302],
    [1.98, 0.37],
    [1.4, 0.37],
    [1.4, 0.2],
    [1.92, 0.2],
    [1.92, 0.1],
    [1.4, 0.1]
  ];
  const glassM = named(mesh(yExt(slab, 1.87, 1.9), glass(0xcfe8ff, 0.35)), 'throatGlass');
  glassM.castShadow = false;
  plate.add(glassM);
  for (const sx of [1.55, 1.78]) {
    const sg = lathe(rodProfile(0.022, 1.898, 1.908, 0, 0.003), 20);
    sg.translate(sx, 0, 0.285);
    plate.add(mesh(sg, aluminum()));
  }
  return { guides, block, plate };
}

// ───────────── 자취 ─────────────

function insetPt(tip: V2): V2 {
  const { INSET_C, INSET_K, TIP_MID } = K400;
  return [INSET_C[0] + INSET_K * (tip[0] - TIP_MID[0]), INSET_C[1] + INSET_K * (tip[1] - TIP_MID[1])];
}

const TRAIL_COLORS = [0xd03020, 0x3a9a3a, 0x3060c0, 0xe08020];
/** 600 점 구간: 올림 0~120, 앞으로 120~270, 내림 270~390, 뒤로 390~600(쉼 포함) */
const TRAIL_SPANS: [number, number][] = [
  [0, 120],
  [120, 270],
  [270, 390],
  [390, 600]
];

export function trail400(): {
  trail: THREE.Group;
  inset: THREE.Group;
  ball: THREE.Mesh;
  insetBall: THREE.Mesh;
  setTip(tip: V2): void;
} {
  const pts: V2[] = [];
  for (let i = 0; i <= 600; i++) pts.push(state400((i * K400.PERIOD) / 600).tip);
  const trail = named(new THREE.Group(), 'tipTrail');
  const inset = named(new THREE.Group(), 'trailInset');
  // 확대 자취 판(반투명) 0.50 × 0.50, 뒤판 앞면(−0.30) 안으로 0.002 묻음
  const panel = named(mesh(bx(0.3, 0.8, 2.17, 2.67, -0.302, -0.29), ghost(0xffffff, 0.35)), 'insetPanel');
  panel.castShadow = false;
  inset.add(panel);
  TRAIL_SPANS.forEach(([a, b], k) => {
    const seg = pts.slice(a, b + 1);
    trail.add(ribbon(seg, K400.Z_TRAIL, 0.005, TRAIL_COLORS[k]!, `tipTrail${k}`));
    inset.add(ribbon(seg.map(insetPt), -0.288, 0.0075, TRAIL_COLORS[k]!, `insetTrail${k}`));
  });
  // 확대 자취 각 변 옆 작은 화살표(안쪽으로 0.05) — 올림 위, 앞으로 왼쪽, 내림 아래, 뒤로 오른쪽
  const ic = K400.INSET_C;
  const arrows: [number, number, number, number, number][] = [
    [ic[0] + 0.13, ic[1], 0, 1, 0],
    [ic[0], ic[1] + 0.13, -1, 0, 1],
    [ic[0] - 0.13, ic[1], 0, -1, 2],
    [ic[0], ic[1] - 0.13, 1, 0, 3]
  ];
  for (const [cx, cy, dx, dy, k] of arrows) {
    const L = 0.07;
    const W = 0.05;
    const px = -dy;
    const py = dx;
    const shape = shapeFrom([
      [cx + (dx * L) / 2, cy + (dy * L) / 2],
      [cx - (dx * L) / 2 + (px * W) / 2, cy - (dy * L) / 2 + (py * W) / 2],
      [cx - (dx * L) / 2 - (px * W) / 2, cy - (dy * L) / 2 - (py * W) / 2]
    ]);
    const ag = new THREE.ShapeGeometry(shape);
    ag.translate(0, 0, -0.288);
    const am = paint(TRAIL_COLORS[k]!, { roughness: 0.6, metalness: 0 });
    am.side = THREE.DoubleSide;
    const m = named(mesh(ag, am), `insetArrow${k}`);
    m.castShadow = false;
    inset.add(m);
  }
  // 움직이는 구
  const ball = named(mesh(new THREE.SphereGeometry(0.012, 16, 12), paint(0xffffff)), 'tipBall');
  ball.castShadow = false;
  const insetBall = named(mesh(new THREE.SphereGeometry(0.025, 20, 14), paint(0xffffff)), 'insetBall');
  insetBall.castShadow = false;
  inset.add(insetBall);
  const setTip = (tip: V2): void => {
    ball.position.set(tip[0], tip[1], K400.Z_TRAIL);
    const q = insetPt(tip);
    insetBall.position.set(q[0], q[1], -0.28);
  };
  setTip(pts[0]!);
  return { trail, inset, ball, insetBall, setTip };
}
