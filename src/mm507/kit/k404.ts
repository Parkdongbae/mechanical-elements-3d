// 404 휘는 막대 원호 그리개 전용 키트 — 상수·R(H)·활 막대 모양·닫힌 식 운동(state404)·나사 묶음·자취 띠
// 설계표 docs/mm507-sheets/404.md 의 식·치수 그대로
import * as THREE from 'three';
import { darkSteel, paint, steel } from '../../models/materials';
import { extrude, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';

export const K404 = {
  A: 0.98,
  RR: 0.03,
  YRC: 2.0,
  DM: 0.08,
  DE: 0.04,
  SE: 1.12,
  H0: 0.12,
  H1: 0.3,
  PITCH: 0.04,
  RHO: 0.018,
  R1: 1.590152,
  C1: [0, 0.709848] as [number, number],
  PHI_P: 33.903,
  DOTS: [
    [-0.6796, 2.1673],
    [0, 2.318],
    [0.6796, 2.1673]
  ] as [number, number][],
  PERIOD: 14,
  ARCH_Z0: -0.255,
  ARCH_Z1: -0.165,
  TRACE_Z: -0.2558,
  TRACE_W: 0.012
} as const;
const K = K404;
const DEG = Math.PI / 180;

const ss = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** 롤러 둘에 바깥에서 접하는 바깥 가장자리 반지름 R(H) */
export function archRadius404(H: number): number {
  return (K.A * K.A + H * H - K.RR * K.RR) / (2 * (H + K.RR));
}

/** 활 막대 옆모습(xy) — 바깥 41·안쪽 41 점 다각형 */
export function archShape404(H: number): THREE.Shape {
  const R = archRadius404(H);
  const cy = K.YRC + H - R;
  const outer: V2[] = [];
  const inner: V2[] = [];
  const N = 40;
  for (let i = 0; i <= N; i++) {
    const s = -K.SE + (2 * K.SE * i) / N;
    const phi = s / R;
    const d = K.DM - ((K.DM - K.DE) * Math.abs(s)) / K.SE;
    const sn = Math.sin(phi);
    const cs = Math.cos(phi);
    outer.push([R * sn, cy + R * cs]);
    inner.push([(R - d) * sn, cy + (R - d) * cs]);
  }
  return shapeFrom([...outer, ...inner.reverse()]);
}

/** 활 막대 입체(z −0.255 ~ −0.165) */
export function archGeo404(H: number): THREE.BufferGeometry {
  const geo = extrude(archShape404(H), K.ARCH_Z1 - K.ARCH_Z0, 0, 1);
  geo.translate(0, 0, (K.ARCH_Z0 + K.ARCH_Z1) / 2);
  return geo;
}

export interface State404 {
  H: number;
  R: number;
  C: [number, number];
  yTop: number;
  phiR: number;
  screwAngle: number;
  /** 연필이 가장자리 위에 있을 때의 각(도) */
  phiP: number;
  /** 연필 들림 0(종이) ~ 0.30 */
  lift: number;
  /** 연필 중심 xy (들린 채 끝점 → 시작점 직선 구간 포함) */
  px: number;
  py: number;
  /** 그어진 자취의 끝 각(도) — traceVisible 이 아니면 쓰지 않는다 */
  phiDrawn: number;
  traceOpacity: number;
  traceVisible: boolean;
  /** 나사 풀림·조임 중 */
  turning: boolean;
}

const penPos = (phiDeg: number): [number, number] => {
  const r = K.R1 + K.RHO;
  const a = phiDeg * DEG;
  return [K.C1[0] + r * Math.sin(a), K.C1[1] + r * Math.cos(a)];
};

export function state404(t: number): State404 {
  const P = K.PERIOD;
  const u = ((t % P) + P) % P;
  const dH = K.H1 - K.H0;
  let H: number = K.H0;
  let lift = 0.3;
  let phiP = -K.PHI_P;
  let phiDrawn = -K.PHI_P;
  let traceOpacity = 0;
  let traceVisible = false;
  let px = penPos(-K.PHI_P)[0];
  let py = penPos(-K.PHI_P)[1];
  if (u < 1) {
    // 쉼
  } else if (u < 6) H = K.H0 + dH * ss((u - 1) / 5);
  else if (u < 6.5) {
    H = K.H1;
    lift = 0.3 * (1 - ss((u - 6) / 0.5));
  } else if (u < 10.5) {
    H = K.H1;
    lift = 0;
    phiP = -K.PHI_P + 2 * K.PHI_P * ss((u - 6.5) / 4);
    phiDrawn = phiP;
    traceOpacity = 1;
    traceVisible = phiDrawn > -K.PHI_P + 1e-4;
    [px, py] = penPos(phiP);
  } else if (u < 11) {
    H = K.H1;
    lift = 0.3 * ss((u - 10.5) / 0.5);
    phiP = K.PHI_P;
    phiDrawn = K.PHI_P;
    traceOpacity = 1;
    traceVisible = true;
    [px, py] = penPos(K.PHI_P);
  } else if (u < 13) {
    const s = ss((u - 11) / 2);
    H = K.H1 - dH * s;
    phiP = K.PHI_P;
    phiDrawn = K.PHI_P;
    traceOpacity = u < 12.5 ? 1 - (u - 11) / 1.5 : 0;
    traceVisible = traceOpacity > 0.001;
    const e = penPos(K.PHI_P);
    const b = penPos(-K.PHI_P);
    px = e[0] + (b[0] - e[0]) * s;
    py = e[1] + (b[1] - e[1]) * s;
    phiP = K.PHI_P - 2 * K.PHI_P * s;
  }
  if (u >= 1 && u < 6.5) {
    [px, py] = penPos(-K.PHI_P);
  }
  if (u >= 13) {
    [px, py] = penPos(-K.PHI_P);
    phiP = -K.PHI_P;
  }
  const R = archRadius404(H);
  const yTop = K.YRC + H;
  return {
    H,
    R,
    C: [0, yTop - R],
    yTop,
    phiR: Math.asin(K.A / (R + K.RR)),
    screwAngle: (2 * Math.PI * (H - K.H0)) / K.PITCH,
    phiP,
    lift,
    px,
    py,
    phiDrawn,
    traceOpacity,
    traceVisible,
    turning: (u >= 1 && u < 6) || (u >= 11 && u < 13)
  };
}

/** 나사 묶음 — 원점 = 나사 위 끝, 로컬 y 아래로. 나사 막대(screwRod)·나비 손잡이(wingNut) */
export function screw404(): THREE.Group {
  const g = new THREE.Group();
  const rodGeos: THREE.BufferGeometry[] = [];
  const rod = new THREE.CylinderGeometry(0.02, 0.02, 0.54, 24);
  rod.translate(0, -0.26, 0); // y +0.01 ~ −0.53 (위 끝은 받침 칼라 속으로 0.01)
  rodGeos.push(rod);
  for (let i = 0; i < 13; i++) {
    const ring = new THREE.TorusGeometry(0.02, 0.004, 8, 28);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, -0.03 - 0.04 * i, 0);
    rodGeos.push(ring);
  }
  const rodMesh = mesh(merge(rodGeos), steel());
  rodMesh.name = 'screwRod';
  g.add(rodMesh);
  // 돌아가는 것이 보이도록 막대 옆에 세로 홈 표시
  const mark = mesh(new THREE.BoxGeometry(0.004, 0.5, 0.004), darkSteel());
  mark.position.set(0.019, -0.27, 0);
  mark.name = 'screwMark';
  g.add(mark);

  const nutGeos: THREE.BufferGeometry[] = [];
  const core = new THREE.CylinderGeometry(0.025, 0.025, 0.09, 24);
  core.translate(0, -0.565, 0); // −0.52 ~ −0.61
  nutGeos.push(core);
  for (const sx of [-1, 1]) {
    const w = new THREE.CylinderGeometry(0.035, 0.035, 0.03, 28);
    w.rotateX(Math.PI / 2);
    w.translate(sx * 0.035, -0.57, 0);
    nutGeos.push(w);
  }
  const nut = mesh(merge(nutGeos), darkSteel());
  nut.name = 'wingNut';
  g.add(nut);
  return g;
}

/** 자취 띠(납작, 위 면만) — 중심선 반지름 R1 + 0.018, 각 −PHI_P → phiDrawn(도), 0.5° 걸음 */
export function arcTrace404(phiDrawn: number): THREE.BufferGeometry {
  const r = K.R1 + K.RHO;
  const w = K.TRACE_W / 2;
  const span = Math.max(0, phiDrawn + K.PHI_P);
  const n = Math.max(1, Math.ceil(span / 0.5));
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (-K.PHI_P + (span * i) / n) * DEG;
    const sn = Math.sin(a);
    const cs = Math.cos(a);
    pos.push(K.C1[0] + (r - w) * sn, K.C1[1] + (r - w) * cs, K.TRACE_Z);
    pos.push(K.C1[0] + (r + w) * sn, K.C1[1] + (r + w) * cs, K.TRACE_Z);
    if (i > 0) {
      const b = 2 * (i - 1);
      idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nor: number[] = [];
  for (let i = 0; i < pos.length / 3; i++) nor.push(0, 0, 1);
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}

export const traceMaterial404 = (): THREE.MeshPhysicalMaterial => {
  const m = paint(0xd8362f);
  m.transparent = true;
  m.side = THREE.DoubleSide;
  m.depthWrite = false;
  return m;
};
