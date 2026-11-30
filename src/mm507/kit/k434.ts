// 434 푸르네이롱 터빈 키트 — 고정 안내 날개(초록)·도는 바퀴 날개(주황)의 굽은 윤곽, 물 입자 길(터빈 속·낙하·수면·물길), 관 길, 화살표.
// 설계표 docs/mm507-sheets/434.md. 바퀴 각 θ 하나만 시간표, 입자·바퀴 모두 시간 t 만의 닫힌 식.
// 터빈 평면 좌표(옛 정면 좌표 x, y−OY, z)는 세계 (x, H + z, TZ − y) 로 눕혀 놓는다(그룹을 x 축으로 −90°).
import * as THREE from 'three';
import { glow } from '../../models/materials';
import { annularSector, mesh } from '../../models/parts/geom';

export const K434 = {
  /** 바퀴 평면 높이(축 위 가운데 y)와 터빈 가운데의 z */
  H: 0.85,
  TZ: 0.15,
  OMEGA: 0.628319,
  PERIOD: 10,
  TB: 0.555556,
  KG: 80,
  RG: [0.44, 0.9] as [number, number],
  RW: [0.93, 1.4] as [number, number],
  TH: 0.035,
  AGE: 3.333333,
  C_I: [0.007778, 0.146667, 0.285556, 0.424444],
  LANES_Z: [-0.04, 0.02],
  ENDS: [0.58, 1.805, 2.745, 2.985],
  /** 물받이(둥근 수조): 안쪽·바깥 반지름, 바닥 틀 윗면(묻힘 포함), 수면 높이, 점이 떠 있는 높이 */
  R_IN: 1.65,
  R_OUT: 1.71,
  FLOOR: 0.178,
  WATER_Y: 0.45,
  SURF: 0.47,
  /** 물길(+x 쪽): 반폭, 끝 x, 끝 수면 높이 */
  CH_HALF: 0.165,
  CH_END: 2.2,
  CH_WATER_END: 0.26,
  /** 떨어지는 물의 보이기용 중력, 수면에서 흐르는 빠르기 */
  GRAV: 5,
  VS: 0.9,
  /** 물탱크 가운데 z */
  TQ: -1.765,
  /** 관 길(세계): 탱크 속 → 탱크 바닥 아래 수직 → 내리막 비탈 → 터빈 가운데 위 수직 → 축 머리 위 */
  PIPE: [
    [0, 2.35, -1.765],
    [0, 1.9, -1.765],
    [0, 1.55, 0.15],
    [0, 0.925, 0.15]
  ] as [number, number, number][],
  PIPE_SPEED: 0.9
};

const D2R = Math.PI / 180;

export interface State434 {
  theta: number;
}

/** 바퀴 각(rad, 시계 = 음수) */
export function state434(t: number): State434 {
  return { theta: -K434.OMEGA * t };
}

/** 안내 날개 i 중심선의 극각(도) */
export function guideAngle434(i: number, r: number): number {
  return 43 + 45 * i - K434.KG * (r - K434.RG[0]);
}

/** 바퀴 날개 j 중심선의 극각(도, 바퀴 로컬 θ 0) */
export function bucketAngle434(j: number, r: number): number {
  const u = r - K434.RW[0];
  return 1 + 20 * j + 12 * u + 74 * u * u;
}

/** 굽은 날개 윤곽 점 목록(중심선 13 점 ± 반두께 법선) */
export function vaneOutline434(kind: 'guide' | 'bucket', idx: number): [number, number][] {
  const [r0, r1] = kind === 'guide' ? K434.RG : K434.RW;
  const N = 13;
  const c: [number, number][] = [];
  for (let k = 0; k < N; k++) {
    const r = r0 + ((r1 - r0) * k) / (N - 1);
    const a = (kind === 'guide' ? guideAngle434(idx, r) : bucketAngle434(idx, r)) * D2R;
    c.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  const outer: [number, number][] = [];
  const inner: [number, number][] = [];
  const h = K434.TH / 2;
  for (let k = 0; k < N; k++) {
    const p0 = c[Math.max(0, k - 1)]!;
    const p1 = c[Math.min(N - 1, k + 1)]!;
    const tx = p1[0] - p0[0];
    const ty = p1[1] - p0[1];
    const L = Math.hypot(tx, ty) || 1;
    const nx = -ty / L;
    const ny = tx / L;
    outer.push([c[k]![0] + nx * h, c[k]![1] + ny * h]);
    inner.push([c[k]![0] - nx * h, c[k]![1] - ny * h]);
  }
  return [...outer, ...inner.reverse()];
}

export function vane434(kind: 'guide' | 'bucket', idx: number): THREE.Shape {
  const pts = vaneOutline434(kind, idx);
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

/** 터빈 속 물 입자 하나(통로 i, 나이 age) — 극좌표 r, phi(도), 터빈 평면 안의 운동 */
export function dropPos434(i: number, age: number): { r: number; phi: number; visible: boolean } {
  const [e1, e2, e3, e4] = K434.ENDS as [number, number, number, number];
  const base = 65.5 + 45 * i;
  const phiE = base - K434.KG * (K434.RW[0] - K434.RG[0]);
  if (age < 0 || age >= e4) return { r: 0, phi: 0, visible: false };
  if (age < e1) return { r: 0.15 + 0.5 * age, phi: base, visible: true };
  if (age < e2) {
    const r = 0.44 + 0.4 * (age - e1);
    return { r, phi: base - K434.KG * (r - 0.44), visible: true };
  }
  if (age < e3) {
    const r = 0.93 + 0.5 * (age - e2);
    const u = r - 0.93;
    return { r, phi: phiE - 36 * (age - e2) + 12 * u + 74 * u * u, visible: true };
  }
  const r = 1.4 + 0.5 * (age - e3);
  const uE = 1.4 - 0.93;
  return { r, phi: phiE - 36 * (e3 - e2) + 12 * uE + 74 * uE * uE, visible: true };
}

/** 관 길 전체 길이 */
export function pipeLen434(): number {
  const P = K434.PIPE;
  let L = 0;
  for (let k = 1; k < P.length; k++) L += Math.hypot(P[k]![0] - P[k - 1]![0], P[k]![1] - P[k - 1]![1], P[k]![2] - P[k - 1]![2]);
  return L;
}

/** 관 속 물 입자 — 길 위 거리 s (0 ~ pipeLen434), 세계 좌표. 길은 어디서도 위로 오르지 않는다 */
export function supplyPos434(s: number): [number, number, number] {
  const P = K434.PIPE;
  let rest = s;
  for (let k = 1; k < P.length; k++) {
    const a = P[k - 1]!;
    const b = P[k]!;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (rest <= L || k === P.length - 1) {
      const u = Math.min(1, rest / L);
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    }
    rest -= L;
  }
  return [P[0]![0], P[0]![1], P[0]![2]];
}

export interface Drop434 {
  /** 떨어짐 시간, 수면 반지름, 수면 위 방향(+1: 각 증가, -1: 감소), 낙하 시작 각(도), 물길 들어가는 각(도), 낙하 수평 속도 */
  tf: number;
  rT: number;
  dir: 1 | -1;
  phiX: number;
  phiEnd: number;
  vr: number;
  /** 수면 호 길이, 물길 길이, 목숨(초), 칸 수 */
  arc: number;
  chLen: number;
  life: number;
  slots: number;
}

/** 통로 i·z 갈래 k 의 낙하·수면·물길 인자(상수 식) */
export function drop434(i: number, k: number): Drop434 {
  const e3 = K434.ENDS[2]!;
  const x = dropPos434(i, e3);
  let phiX = ((((x.phi + 180) % 360) + 360) % 360) - 180;
  if (phiX === -180) phiX = 180;
  const yExit = K434.H + K434.LANES_Z[k]!;
  const tf = Math.sqrt((2 * (yExit - K434.SURF)) / K434.GRAV);
  const dir: 1 | -1 = phiX > 0 ? -1 : 1;
  const rT = dir === -1 ? 1.53 : 1.58;
  const phiEnd = ((dir === -1 ? 1 : -1) * Math.asin(0.07 / rT)) / D2R;
  const arc = rT * Math.abs(phiX - phiEnd) * D2R;
  const chLen = K434.CH_END - 0.02 - rT * Math.cos(phiEnd * D2R);
  const life = e3 + tf + (arc + chLen) / K434.VS;
  const slots = Math.ceil(life / K434.TB);
  return { tf, rT, dir, phiX, phiEnd, vr: (rT - 1.4) / tf, arc, chLen, life, slots };
}

/** 수면·물길 위 점 중심 높이(수면 + 0.02) */
export function surfaceY434(x: number): number {
  if (x <= 1.645) return K434.SURF;
  const slope = (K434.WATER_Y - K434.CH_WATER_END) / (K434.CH_END - 1.645);
  return K434.SURF - slope * (x - 1.645);
}

/** 물 점 하나(통로 i, 갈래 k, 나이 age)의 세계 좌표. 터빈 속은 dropPos434 평면 운동 그대로 */
export function dotWorld434(i: number, k: number, age: number, d: Drop434): { p: [number, number, number]; visible: boolean } {
  const { H, TZ, LANES_Z } = K434;
  const e3 = K434.ENDS[2]!;
  if (age < 0 || age >= d.life) return { p: [0, 0, 0], visible: false };
  if (age < e3) {
    const q = dropPos434(i, age);
    const a = q.phi * D2R;
    return { p: [q.r * Math.cos(a), H + LANES_Z[k]!, TZ - q.r * Math.sin(a)], visible: true };
  }
  if (age < e3 + d.tf) {
    const tau = age - e3;
    const r = 1.4 + d.vr * tau;
    const a = d.phiX * D2R;
    return { p: [r * Math.cos(a), H + LANES_Z[k]! - 0.5 * K434.GRAV * tau * tau, TZ - r * Math.sin(a)], visible: true };
  }
  const s = K434.VS * (age - e3 - d.tf);
  if (s < d.arc) {
    const a = (d.phiX + (d.dir * s) / d.rT / D2R) * D2R;
    return { p: [d.rT * Math.cos(a), K434.SURF, TZ - d.rT * Math.sin(a)], visible: true };
  }
  const aE = d.phiEnd * D2R;
  const x = d.rT * Math.cos(aE) + (s - d.arc);
  return { p: [x, surfaceY434(x), TZ - d.rT * Math.sin(aE)], visible: true };
}

/** +x 곧은 화살표(원점 = 꼬리). 지시선 대상이 될 수 있게 레이어 0 */
export function flowArrow434(len: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(0x2f7fe0, 0.8);
  const hl = 0.14;
  const shaft = new THREE.CylinderGeometry(0.022, 0.022, len - hl, 16);
  shaft.rotateZ(-Math.PI / 2);
  shaft.translate((len - hl) / 2, 0, 0);
  const head = new THREE.ConeGeometry(0.06, hl, 20);
  head.rotateZ(-Math.PI / 2);
  head.translate(len - hl / 2, 0, 0);
  g.add(mesh(shaft, mat), mesh(head, mat));
  return g;
}

/** 호 화살표(a1 < a0 = 시계, 머리는 a1 끝). layer 1 */
export function arcArrow434(r: number, a0Deg: number, a1Deg: number): THREE.Group {
  const g = new THREE.Group();
  const mat = glow(0xd8362f, 0.85);
  const a0 = a0Deg * D2R;
  const a1 = a1Deg * D2R;
  const sec = annularSector(r - 0.015, r + 0.015, Math.min(a0, a1), Math.max(a0, a1));
  const arc = new THREE.ExtrudeGeometry(sec, { depth: 0.014, bevelEnabled: false, curveSegments: 24 });
  arc.translate(0, 0, -0.007);
  const cw = a1 < a0;
  const ex = Math.cos(a1) * r;
  const ey = Math.sin(a1) * r;
  const tx = cw ? Math.sin(a1) : -Math.sin(a1);
  const ty = cw ? -Math.cos(a1) : Math.cos(a1);
  const head = new THREE.ConeGeometry(0.05, 0.14, 16);
  head.rotateZ(-Math.PI / 2); // +x 향함
  head.rotateZ(Math.atan2(ty, tx));
  head.translate(ex, ey, 0);
  g.add(mesh(arc, mat), mesh(head, mat));
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  return g;
}
