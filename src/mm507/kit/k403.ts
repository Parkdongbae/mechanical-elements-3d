// 403 사이클로그래프 전용 키트 — 상수·닫힌 식 운동(state403)·자 판(네 모서리)·연필·자취 띠
// 설계표 docs/mm507-sheets/403.md 의 식·치수 그대로. 입력은 연필 자리 각 θ 하나(꼭대기 90°).
// 꼭짓점 각 일정(원주각) → 연필 중심 Q 는 두 핀을 지나는 원 위를 정확히 움직인다.
import * as THREE from 'three';
import { paint, wood } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';

const DEG = Math.PI / 180;

// 현 c=1.60 · 화살 h=0.44 → 반지름·중심(설계표 해석 절 그대로)
const CHORD = 1.6;
const HEIGHT = 0.44;
const RADIUS = ((CHORD * CHORD) / 4 + HEIGHT * HEIGHT) / (2 * HEIGHT);
const CHORD_Y = 1.95;
const O_Y = CHORD_Y - (RADIUS - HEIGHT); // 1.442727 — 현 아래 중심
// 반각 61.189° 의 sin·cos(Q→핀 단위벡터 성분, γ=0 방향)
const HB = Math.hypot(CHORD / 2, HEIGHT); // Q→핀 거리 0.913022 = 비스듬한 선 길이
const SB = CHORD / 2 / HB; // 0.876216
const CB = HEIGHT / HB; // 0.481919

/** 자 1 로컬 모서리: s·e1 + q·n1 (e1=(−SB,−CB) Q→P1, n1=(−CB,SB) 바깥) */
const corner = (s: number, q: number): [number, number] => [-s * SB - q * CB, -s * CB + q * SB];

const RULE_S0 = -0.25;
const RULE_S1 = 1.75;
const RULE_W = 0.1; // 안쪽 가장자리(ρ)부터의 폭
const RHO = 0.018; // 핀·연필 반지름(같게 두어 연필 중심이 정확한 원을 그림)

/** 자 1 네 모서리 */
const RULE1_CORNERS: [number, number][] = [
  corner(RULE_S0, RHO),
  corner(RULE_S1, RHO),
  corner(RULE_S1, RHO + RULE_W),
  corner(RULE_S0, RHO + RULE_W)
];
/** 자 2 = 자 1 거울 */
const RULE2_CORNERS: [number, number][] = RULE1_CORNERS.map(([x, y]): [number, number] => [-x, y]);

export const K403 = {
  /** 현 길이 */
  C: CHORD,
  /** 화살(높이) */
  H: HEIGHT,
  /** 원 반지름 (c²/4+h²)/2h = 0.947273 */
  R: RADIUS,
  /** 원 중심(현 아래 0.507273) */
  O: [0, O_Y] as [number, number],
  /** 원 맨 아래 점(꼭짓점 각 이등분선이 늘 지나는 점) */
  MP: [0, O_Y - RADIUS] as [number, number],
  P1: [-CHORD / 2, CHORD_Y] as [number, number],
  P2: [CHORD / 2, CHORD_Y] as [number, number],
  /** 핀·연필 반지름(같게 두어 연필 중심이 정확한 원을 그림) */
  RHO: RHO,
  /** 자 1 네 모서리(로컬 xy, 시계방향) */
  RULE1: RULE1_CORNERS,
  /** 자 2 = 자 1 거울 */
  RULE2: RULE2_CORNERS,
  /** 버팀 자 상자 로컬 [x0, y0, x1, y1] */
  BRACE: [-1.1404, -0.5346, 1.1404, -0.4546] as [number, number, number, number],
  /** 나사 머리 자리(로컬, 버팀 자와 두 자 가운데 줄의 만남) */
  SCREW: [1.040419, -0.494624] as [number, number],
  PERIOD: 12,
  /** 구동: θ 140° → 40° 왕복 */
  TH_HI: 140,
  TH_LO: 40,
  SWING: 100,
  SB: SB,
  CB: CB,
  /** 종이 윗면 · 밑그림·자취 윗면(층) */
  PAPER_TOP: -0.257,
  LINE_TOP: -0.2565,
  /** 자취 띠 폭 */
  TRACE_W: 0.012,
};

const ss = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

export interface State403 {
  /** 연필 자리 각(°, 꼭대기 90°) */
  theta: number;
  /** 연필 중심(세계 xy) */
  Q: [number, number];
  /** 장치 기울기(°, z 축 둘레) */
  gamma: number;
  /** 자취가 그려진 끝 각(°) */
  thetaLo: number;
  traceOpacity: number;
  drawing: boolean;
}

/** t(초) → 자세. 주기 12 s: 1~7 오른쪽으로 밀며 그림, 8~11 되돌아옴, 11~12 자취가 옅어짐 */
export function state403(t: number): State403 {
  const u = ((t % K403.PERIOD) + K403.PERIOD) % K403.PERIOD;
  let theta = K403.TH_HI;
  if (u >= 1 && u < 7) theta = K403.TH_HI - K403.SWING * ss((u - 1) / 6);
  else if (u >= 7 && u < 8) theta = K403.TH_LO;
  else if (u >= 8 && u < 11) theta = K403.TH_LO + K403.SWING * ss((u - 8) / 3);
  const th = theta * DEG;
  const Q: [number, number] = [K403.R * Math.cos(th), K403.O[1] + K403.R * Math.sin(th)];
  // γ = atan2(b.x, −b.y), b = (M′−Q)/|M′−Q| — 정규화해도 각은 같다
  const gamma = (Math.atan2(K403.MP[0] - Q[0], -(K403.MP[1] - Q[1])) * 180) / Math.PI;
  const thetaLo = u <= 7 ? theta : K403.TH_LO;
  const traceOpacity = u < 11 ? 1 : Math.max(0, 12 - u);
  return { theta, Q, gamma, thetaLo, traceOpacity, drawing: u >= 1 && u < 7 };
}

/** 네 모서리 판(자): XY 평면 Shape 을 z0~z1 로 압출 */
export function rulePlate403(corners: [number, number][], z0: number, z1: number, color: number): THREE.Mesh {
  const shape = new THREE.Shape();
  corners.forEach((p, i) => (i === 0 ? shape.moveTo(p[0], p[1]) : shape.lineTo(p[0], p[1])));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false });
  geo.translate(0, 0, z0);
  return mesh(geo, wood(color));
}

/** 연필: 원점 = 연필 축(세계 Q). 몸통(아래 원기둥+위 육각기둥)·지우개·심. 그룹 이름 = pencilBody(이름표 대상) */
export function pencil403(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pencilBody';
  // 아래 원기둥 r 0.018, z −0.247~−0.19(두 자 안쪽 가장자리에 접함)
  const low = new THREE.CylinderGeometry(0.018, 0.018, 0.057, 24);
  low.rotateX(Math.PI / 2);
  low.translate(0, 0, -0.2185);
  // 위 육각기둥 r 0.03, z −0.19~0.12
  const hex = new THREE.CylinderGeometry(0.03, 0.03, 0.31, 6);
  hex.rotateX(Math.PI / 2);
  hex.translate(0, 0, -0.035);
  const body = mesh(merge([low, hex]), paint(0xf2c230));
  body.name = 'pencilShaft';
  g.add(body);
  // 끝 지우개 z 0.12~0.15
  const er = new THREE.CylinderGeometry(0.026, 0.026, 0.03, 20);
  er.rotateX(Math.PI / 2);
  er.translate(0, 0, 0.135);
  const eraser = mesh(er, paint(0xe07a8a));
  eraser.name = 'pencilEraser';
  g.add(eraser);
  // 심: 원뿔 r 0.018 → 0, z −0.247 → −0.257(종이에 닿음)
  const lead = new THREE.CylinderGeometry(0.018, 0, 0.01, 16);
  lead.rotateX(Math.PI / 2);
  lead.translate(0, 0, -0.252);
  const leadM = mesh(lead, paint(0x333333));
  leadM.name = 'pencilLead';
  g.add(leadM);
  return g;
}

/** 납작 띠: 점열 pts(xy), 폭 w, z0~z1. 구간마다 8 삼각형 + 끝 마개 */
function ribbon403(pts: [number, number][], w: number, z0: number, z1: number): THREE.BufferGeometry {
  const h = w / 2;
  const n = pts.length;
  const L: [number, number][] = [];
  const R: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(n - 1, i + 1)]!;
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    const l = Math.hypot(tx, ty);
    if (l < 1e-9) {
      tx = 1;
      ty = 0;
    } else {
      tx /= l;
      ty /= l;
    }
    const nx = -ty;
    const ny = tx;
    L.push([pts[i]![0] + nx * h, pts[i]![1] + ny * h]);
    R.push([pts[i]![0] - nx * h, pts[i]![1] - ny * h]);
  }
  const pos: number[] = [];
  const tri = (a: number[], b: number[], c: number[]): void => {
    pos.push(...a, ...b, ...c);
  };
  const v3 = (p: [number, number], z: number): number[] => [p[0], p[1], z];
  for (let i = 0; i < n - 1; i++) {
    const L0 = L[i]!,
      L1 = L[i + 1]!,
      R0 = R[i]!,
      R1 = R[i + 1]!;
    tri(v3(L0, z1), v3(R0, z1), v3(L1, z1));
    tri(v3(R0, z1), v3(R1, z1), v3(L1, z1));
    tri(v3(L0, z0), v3(L1, z0), v3(R0, z0));
    tri(v3(R0, z0), v3(L1, z0), v3(R1, z0));
    tri(v3(L0, z0), v3(L0, z1), v3(L1, z0));
    tri(v3(L1, z0), v3(L0, z1), v3(L1, z1));
    tri(v3(R0, z0), v3(R1, z0), v3(R0, z1));
    tri(v3(R1, z0), v3(R1, z1), v3(R0, z1));
  }
  const sL = L[0]!,
    sR = R[0]!,
    eL = L[n - 1]!,
    eR = R[n - 1]!;
  tri(v3(sL, z0), v3(sR, z0), v3(sL, z1));
  tri(v3(sR, z0), v3(sR, z1), v3(sL, z1));
  tri(v3(eL, z0), v3(eR, z0), v3(eL, z1));
  tri(v3(eR, z0), v3(eL, z1), v3(eR, z1));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** 자취 띠: 중심선 = O + R·(cos θ′, sin θ′), θ′ = thetaLo → 140° (1° 걸음, 양 끝 정확히) */
export function arcTrace403(thetaLo: number): THREE.BufferGeometry {
  if (K403.TH_HI - thetaLo < 1e-6) return new THREE.BufferGeometry(); // 아직 안 그림
  const pts: [number, number][] = [];
  const n = Math.max(1, Math.ceil(K403.TH_HI - thetaLo - 1e-9));
  for (let i = 0; i <= n; i++) {
    const a = Math.min(K403.TH_HI, thetaLo + i) * DEG;
    pts.push([K403.R * Math.cos(a), K403.O[1] + K403.R * Math.sin(a)]);
  }
  return ribbon403(pts, K403.TRACE_W, K403.PAPER_TOP, K403.LINE_TOP);
}
