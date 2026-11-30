// 411 자동 기록 수준기 전용 키트 — 상수 · 땅(코사인 언덕) · 닫힌 식 운동(state411) · 땅 덩어리 · 기록 드럼 · 자취 관 · 수레 틀
// 설계표 docs/mm507-sheets/411.md 의 치수·식 그대로(411.md 「키트 추가」 절)
import * as THREE from 'three';
import { brass, castIron, darkSteel, paint, steel, wood } from '../../models/materials';
import { creased, lathe, merge, mesh, tubeProfile } from '../../models/parts/geom';

export const K411 = {
  RW: 0.2,
  BASE: 2 * Math.PI * 0.2,
  AXLE_X: Math.PI * 0.2,
  Y0: 0.3,
  HILL: 0.2,
  DRUM: { y: 0.22, r: 0.14, half: 0.3 },
  PIVOT_Y: 0.68,
  H_PEN: 0.6,
  GEAR: { small: 11, big: 33, m: 0.01, bevel: 14 },
  Z_CART: 0.08,
  PERIOD: 16,
  STAND_TOP: 0.18,
  R_TRACE: 0.143,
  TRACE_DT: 0.02,
  TRACE_END: 8
} as const;
const K = K411;

// ── 땅 ──
export function ground411(x: number): number {
  if (x <= -0.5) return K.Y0;
  if (x >= 0.5) return K.Y0 + K.HILL;
  return K.Y0 + (K.HILL / 2) * (1 - Math.cos(Math.PI * (x + 0.5)));
}
export function groundSlope411(x: number): number {
  if (x <= -0.5 || x >= 0.5) return 0;
  return (K.HILL / 2) * Math.PI * Math.sin(Math.PI * (x + 0.5));
}
/** 땅 위 닿는 점 x_c 에서 법선으로 0.20 오른 바퀴 중심 */
export function wheelCenter411(xc: number): [number, number] {
  const s = groundSlope411(xc);
  const n = Math.hypot(s, 1);
  return [xc + (K.RW * -s) / n, ground411(xc) + K.RW / n];
}

// 땅 둘레 길이 표(−2 부터, 0.002 간격 사다리꼴 적분) + 선형 보간
const S_N = 2000;
const S_STEP = 4 / S_N;
const S_TAB = ((): Float64Array => {
  const tab = new Float64Array(S_N + 1);
  let prev = Math.hypot(1, groundSlope411(-2));
  for (let i = 1; i <= S_N; i++) {
    const cur = Math.hypot(1, groundSlope411(-2 + i * S_STEP));
    tab[i] = tab[i - 1]! + ((prev + cur) / 2) * S_STEP;
    prev = cur;
  }
  return tab;
})();
export function groundLength411(x: number): number {
  const u = (Math.min(2, Math.max(-2, x)) + 2) / S_STEP;
  const i = Math.min(S_N - 1, Math.floor(u));
  return S_TAB[i]! + (S_TAB[i + 1]! - S_TAB[i]!) * (u - i);
}

/** 뒤 바퀴 닿는 점 x_R 에서 앞 바퀴 닿는 점 x_F (바퀴 중심 사이 거리 = 밑변, 이분법 60 번) */
function frontX(xR: number): number {
  const R = wheelCenter411(xR);
  let lo = xR + 0.9;
  let hi = xR + 1.6;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    const c = wheelCenter411(m);
    if (Math.hypot(c[0] - R[0], c[1] - R[1]) < K.BASE) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}
const X_R0 = -1.8;
const S_R0 = groundLength411(X_R0);
const S_F0 = groundLength411(frontX(X_R0));

export interface State411 {
  xR: number;
  xF: number;
  R: [number, number];
  F: [number, number];
  /** 수레 기울기(앞이 높으면 +) */
  alpha: number;
  /** 수레 원점(두 바퀴 축 가운데) */
  O: [number, number];
  sR: number;
  /** 바퀴 각(수레 기준) */
  psiR: number;
  psiF: number;
  /** 드럼 각 */
  delta: number;
  /** 연필 쏠림 x′ */
  pencilX: number;
  /** 0 ≤ t mod 16 < 8 — 자취를 쌓는 구간 */
  recording: boolean;
  /** t mod 16 */
  tc: number;
}

/** t(초) → 자세. 뒤 바퀴 닿는 점 x_R(t) 하나만 시간표, 나머지는 기하 */
export function state411(t: number): State411 {
  const xR = -0.65 - 1.15 * Math.cos((Math.PI * t) / 8);
  const R = wheelCenter411(xR);
  const xF = frontX(xR);
  const F = wheelCenter411(xF);
  const alpha = Math.atan2(F[1] - R[1], F[0] - R[0]);
  const O: [number, number] = [(R[0] + F[0]) / 2, (R[1] + F[1]) / 2];
  const sR = groundLength411(xR);
  const sF = groundLength411(xF);
  const psiR = -(sR - S_R0) / K.RW + Math.atan(groundSlope411(xR)) - alpha;
  const psiF = -(sF - S_F0) / K.RW + Math.atan(groundSlope411(xF)) - alpha;
  const tc = ((t % K.PERIOD) + K.PERIOD) % K.PERIOD;
  return { xR, xF, R, F, alpha, O, sR, psiR, psiF, delta: psiR / 3, pencilX: -K.H_PEN * Math.tan(alpha), recording: tc < K.TRACE_END, tc };
}

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
};

/** 축이 x 인 회전체(프로파일 y 를 +x 로) */
function xLathe(profile: [number, number][], segs = 36): THREE.BufferGeometry {
  const g = lathe(profile, segs);
  g.rotateZ(-Math.PI / 2);
  return g;
}
/** 축이 x 인 원기둥(CylinderGeometry), x0 ~ x1 */
function xCyl(r: number, x0: number, x1: number, segs = 48): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, segs, 1, false);
  g.rotateZ(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

// ── 땅 덩어리(고정) ──
/** 윤곽을 따라 x −2 ~ 2 의 닫힌 다각형을 z 로 압출한 geometry (bottom = 아래 y) */
function groundSolid(zA: number, zB: number, yBottom: number, lift: number, drop: number, xs: number): THREE.BufferGeometry {
  const pts: [number, number][] = [];
  const n = Math.round((2 * xs) / 0.02);
  const top: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const x = -xs + (i * 2 * xs) / n;
    top.push([x, ground411(x) + lift]);
  }
  if (drop === 0) {
    pts.push([-xs, yBottom], [xs, yBottom]);
    for (let i = top.length - 1; i >= 0; i--) pts.push(top[i]!);
  } else {
    for (let i = 0; i < top.length; i++) pts.push(top[i]!);
    for (let i = top.length - 1; i >= 0; i--) pts.push([top[i]![0], ground411(top[i]![0]) - drop]);
  }
  const shape = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: zB - zA, bevelEnabled: false, curveSegments: 1 });
  geo.translate(0, 0, zA);
  return creased(geo, 36);
}

/** 언덕 꼴 땅(받침 위, name ground) + 바퀴 길 둘(짙은 줄) */
export function ground411Mesh(): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(groundSolid(-0.298, 0.48, K.STAND_TOP - 0.004, 0, 0, 2), paint(0xb89a6a, { roughness: 0.8, metalness: 0 }));
  body.name = 'ground';
  g.add(body);
  const trackMat = paint(0x8a6a45, { roughness: 0.85, metalness: 0 });
  for (const [z0, z1, nm] of [
    [0.36, 0.43, 'trackFront'],
    [-0.29, -0.22, 'trackRear']
  ] as [number, number, string][]) {
    const tr = mesh(groundSolid(z0, z1, 0, 0.002, 0.002, 1.99), trackMat);
    tr.name = nm;
    tr.castShadow = false;
    g.add(tr);
  }
  return g;
}

// ── 기록 드럼(종이 + 구획 줄 + 테 + 축) ──
export interface Drum411 {
  /** 위치 (0, 0.22, 0) 에 놓고 rotation.x = δ */
  group: THREE.Group;
}
export function drum411(): Drum411 {
  const D = K.DRUM;
  const g = new THREE.Group();
  g.name = 'drumG';
  const paper = mesh(xCyl(D.r, -D.half, D.half, 72), paint(0xf3ead2, { roughness: 0.7, metalness: 0 }));
  paper.name = 'drum';
  g.add(paper);
  // 양 끝 테(놋쇠) — 종이 끝면에서 0.002 묻음
  const rimGeo = merge([xCyl(0.155, -D.half - 0.015, -D.half + 0.002, 64), xCyl(0.155, D.half - 0.002, D.half + 0.015, 64)]);
  const rims = mesh(rimGeo, brass());
  rims.name = 'drumRims';
  g.add(rims);
  // 드럼 축(강철) — 받침 기둥 관 두 개를 지난다
  const shaft = mesh(xCyl(0.02, -0.48, 0.48, 24), steel());
  shaft.name = 'drumShaft';
  g.add(shaft);

  // 구획 줄: 길이 방향 12(30° 마다, 60°·180°·300° 셋이 파랑 — 바퀴 한 바퀴 = 한 구획) + 둘레 5
  const rc = 0.1415;
  const thin: THREE.BufferGeometry[] = [];
  const blue: THREE.BufferGeometry[] = [];
  const lineLen = 2 * D.half - 0.002;
  for (let k = 0; k < 12; k++) {
    const phi = (k * 30 * Math.PI) / 180;
    const isBlue = (k * 30 - 60 + 360) % 120 === 0;
    const geo = new THREE.BoxGeometry(lineLen, 0.002, isBlue ? 0.01 : 0.004);
    geo.translate(0, rc, 0);
    geo.rotateX(phi - Math.PI / 2);
    (isBlue ? blue : thin).push(geo);
  }
  for (const x of [-0.1, -0.05, 0.05, 0.1]) {
    const ring = new THREE.CylinderGeometry(rc, rc, 0.004, 72, 1, true);
    ring.rotateZ(-Math.PI / 2);
    ring.translate(x, 0, 0);
    thin.push(ring);
  }
  const mid = new THREE.CylinderGeometry(rc + 0.0003, rc + 0.0003, 0.008, 72, 1, true);
  mid.rotateZ(-Math.PI / 2);
  const lines = mesh(merge(thin), darkSteel());
  lines.name = 'drumLines';
  lines.castShadow = false;
  const midLine = mesh(merge([mid]), darkSteel());
  midLine.name = 'drumMid';
  midLine.castShadow = false;
  const blueLines = mesh(merge(blue), paint(0x2f6db5, { roughness: 0.6, metalness: 0 }));
  blueLines.name = 'drumBlue';
  blueLines.castShadow = false;
  g.add(lines, midLine, blueLines);
  return { group: g };
}

// ── 기록된 자취(드럼 자식) — 0 ~ 8 초 0.02 초마다 한 점, 반지름 0.143 ──
export interface Trace411 {
  mesh: THREE.Mesh;
  /** 시각 t(초)까지 쌓인 만큼만 보이게 */
  setTime(t: number): void;
}
export function trace411(): Trace411 {
  const N = Math.round(K.TRACE_END / K.TRACE_DT) + 1;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < N; i++) {
    const s = state411(i * K.TRACE_DT);
    pts.push(new THREE.Vector3(s.pencilX, -K.R_TRACE * Math.cos(s.delta), K.R_TRACE * Math.sin(s.delta)));
  }
  const RAD = 6;
  const TR = 0.004;
  const pos = new Float32Array(N * RAD * 3);
  const nor = new Float32Array(N * RAD * 3);
  const T = new THREE.Vector3(1, 0, 0);
  const n0 = new THREE.Vector3();
  const b0 = new THREE.Vector3();
  const dir = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const a = pts[Math.max(0, i - 1)]!;
    const c = pts[Math.min(N - 1, i + 1)]!;
    const tt = c.clone().sub(a);
    if (tt.lengthSq() > 1e-18) T.copy(tt.normalize());
    n0.set(0, pts[i]!.y, pts[i]!.z).normalize();
    n0.addScaledVector(T, -n0.dot(T)).normalize();
    b0.crossVectors(T, n0).normalize();
    for (let j = 0; j < RAD; j++) {
      const ang = (j / RAD) * Math.PI * 2;
      dir.copy(n0).multiplyScalar(Math.cos(ang)).addScaledVector(b0, Math.sin(ang));
      const o = (i * RAD + j) * 3;
      pos[o] = pts[i]!.x + dir.x * TR;
      pos[o + 1] = pts[i]!.y + dir.y * TR;
      pos[o + 2] = pts[i]!.z + dir.z * TR;
      nor[o] = dir.x;
      nor[o + 1] = dir.y;
      nor[o + 2] = dir.z;
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < N - 1; i++) {
    for (let j = 0; j < RAD; j++) {
      const a = i * RAD + j;
      const b = i * RAD + ((j + 1) % RAD);
      const c = (i + 1) * RAD + j;
      const d = (i + 1) * RAD + ((j + 1) % RAD);
      idx.push(a, b, d, a, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mat = paint(0xd8432f, { roughness: 0.5, metalness: 0 });
  mat.side = THREE.DoubleSide;
  const m = mesh(geo, mat);
  m.name = 'trace';
  m.frustumCulled = false;
  m.castShadow = false;
  m.visible = false;
  return {
    mesh: m,
    setTime(t: number): void {
      const tc = ((t % K.PERIOD) + K.PERIOD) % K.PERIOD;
      const n = tc >= K.TRACE_END ? N : Math.min(N, Math.floor(tc / K.TRACE_DT + 1e-9) + 1);
      geo.setDrawRange(0, Math.max(0, n - 1) * RAD * 6);
      m.visible = n > 1;
    }
  };
}

// ── 수레 틀(수레 로컬 좌표: x′ 앞쪽 +, y′ 위, z′ 앞, 원점 = 두 바퀴 축 가운데) ──
export interface Cart411Frame {
  frameF: THREE.Group;
  frameB: THREE.Group;
  /** 가로대 둘 + 드럼 받침 기둥 둘(+ 관) */
  cross: THREE.Group;
}

/** 옆 틀 하나: 아래 막대 + 축 보스 둘 + 활 막대(z′ = zc 가운데) */
function sideFrame(zc: number, name: string): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const ax = K.AXLE_X;
  const bar = mesh(box(-ax, ax, -0.025, 0.025, zc - 0.02, zc + 0.02), wood(0x9a7448));
  bar.name = name + 'Bar';
  g.add(bar);
  const bossGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const geo = lathe(tubeProfile(0.021, 0.05, -0.026, 0.026, 0.002), 40);
    geo.rotateX(Math.PI / 2);
    geo.translate(sx * ax, 0, zc);
    bossGeos.push(geo);
  }
  const bosses = mesh(merge(bossGeos), castIron());
  bosses.name = name + 'Boss';
  g.add(bosses);
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const u = (i / 24) * Math.PI;
    pts.push(new THREE.Vector3(-ax * Math.cos(u), 0.72 * Math.sin(u), zc));
  }
  const bow = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 72, 0.025, 14, false), wood(0x9a7448));
  bow.name = name + 'Bow';
  g.add(bow);
  return g;
}

export function cartFrame411(): Cart411Frame {
  const frameF = sideFrame(0.26, 'frameF');
  const frameB = sideFrame(-0.26, 'frameB');
  const cross = new THREE.Group();
  cross.name = 'frameCross';
  const crossMat = wood(0x9a7448);
  const postMat = castIron();
  for (const sx of [-1, 1]) {
    const c = mesh(box(sx * 0.43 - (sx < 0 ? 0.04 : 0), sx * 0.43 + (sx < 0 ? 0 : 0.04), -0.025, 0.025, -0.27, 0.27), crossMat);
    c.name = sx < 0 ? 'crossbarRear' : 'crossbarFront';
    cross.add(c);
    const post = mesh(box(sx * 0.43 - (sx < 0 ? 0.04 : 0), sx * 0.43 + (sx < 0 ? 0 : 0.04), 0.02, 0.24, -0.025, 0.025), postMat);
    post.name = sx < 0 ? 'postRear' : 'postFront';
    cross.add(post);
    const tubeGeo = xLathe(tubeProfile(0.021, 0.045, -0.022, 0.022, 0.002), 36);
    tubeGeo.translate(sx * 0.45, K.DRUM.y, 0);
    const tube = mesh(tubeGeo, postMat);
    tube.name = sx < 0 ? 'postTubeRear' : 'postTubeFront';
    cross.add(tube);
  }
  return { frameF, frameB, cross };
}
