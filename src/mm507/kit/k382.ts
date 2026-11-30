// 382 높이·방향 조절 거울 받침대 전용 키트 — 상수 K382, 단계표(STEPS)·자세(state382),
// 받침·기둥 회전체(pillar382), 기둥 나사(screwA382), 줄기 묶음(stemGroup382: 줄기·눈금·경첩·핀·나사 B·거울 그룹). 설계표 docs/mm507-sheets/382.md 의 치수 그대로.
import * as THREE from 'three';
import { brass, paint, steel, wood } from '../../models/materials';
import { extrude, hexPrism, lathe, merge, mesh, rodProfile, roundedRect, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;

export interface Step382 { t0: number; t1: number; v: 'sA' | 'h' | 'psi' | 'sB' | 'phi'; from: number; to: number }

export const K382 = {
  AXIS_Z: 0.42, // 기둥 축 z
  Y_HINGE: 1.935, // 경첩 가운데 높이(h 0)
  H_MAX: 0.25,
  PSI_MAX: 25 * DEG,
  PHI_MAX: 18 * DEG,
  SCREW_A_Y: 1.18,
  SCREW_A_TIP: 0.038,
  SCREW_A_OUT: 0.02,
  SCREW_B_IN: -0.067,
  SCREW_B_OUT: 0.012,
  T: 14,
  STEPS: [
    { t0: 0, t1: 0.5, v: 'sA', from: 0, to: 1 },
    { t0: 0.5, t1: 1.9, v: 'h', from: 0, to: 0.25 },
    { t0: 1.9, t1: 3.3, v: 'psi', from: 0, to: 25 * DEG },
    { t0: 3.3, t1: 3.8, v: 'sA', from: 1, to: 0 },
    { t0: 3.8, t1: 4.3, v: 'sB', from: 0, to: 1 },
    { t0: 4.3, t1: 5.7, v: 'phi', from: 0, to: 18 * DEG },
    { t0: 5.7, t1: 6.2, v: 'sB', from: 1, to: 0 },
    { t0: 7.2, t1: 7.7, v: 'sB', from: 0, to: 1 },
    { t0: 7.7, t1: 9.1, v: 'phi', from: 18 * DEG, to: 0 },
    { t0: 9.1, t1: 9.6, v: 'sB', from: 1, to: 0 },
    { t0: 9.6, t1: 10.1, v: 'sA', from: 0, to: 1 },
    { t0: 10.1, t1: 11.5, v: 'psi', from: 25 * DEG, to: 0 },
    { t0: 11.5, t1: 12.9, v: 'h', from: 0.25, to: 0 },
    { t0: 12.9, t1: 13.4, v: 'sA', from: 1, to: 0 }
  ] as Step382[]
};

export interface State382 { tc: number; sA: number; h: number; psi: number; sB: number; phi: number }

const S = (u: number): number => 3 * u * u - 2 * u * u * u;

/** t(초) → 자세. 단계표에서 한 칸에 한 변수만 S 로 바뀌고 나머지는 그대로 */
export function state382(t: number): State382 {
  const tc = ((t % K382.T) + K382.T) % K382.T;
  const st: State382 = { tc, sA: 0, h: 0, psi: 0, sB: 0, phi: 0 };
  for (const s of K382.STEPS) {
    if (tc >= s.t1) st[s.v] = s.to;
    else {
      if (tc > s.t0) st[s.v] = s.from + (s.to - s.from) * S((tc - s.t0) / (s.t1 - s.t0));
      break;
    }
  }
  return st;
}

/** 받침(짙은 나무 회전체)과 기둥(밝은 나무, 위쪽 소켓 구멍 포함). 축 (0, ·, AXIS_Z) */
export function pillar382(): { base: THREE.Mesh; pillar: THREE.Mesh } {
  const baseProfile: V2[] = [[0, 0.178], [0.38, 0.178], [0.38, 0.225], [0.34, 0.25], [0.3, 0.25], [0.3, 0.285], [0.24, 0.31], [0.22, 0.31], [0.22, 0.35], [0, 0.35]];
  const base = mesh(lathe(baseProfile, 72), wood(0x4a2e1c));
  base.name = 'base';
  base.position.z = K382.AXIS_Z;
  const pillarProfile: V2[] = [
    [0, 0.348], [0.2, 0.348], [0.2, 0.4], [0.12, 0.46], [0.09, 0.52], [0.09, 0.56], [0.14, 0.68], [0.17, 0.8], [0.16, 0.9], [0.12, 0.98], [0.085, 1.04],
    [0.085, 1.08], [0.1, 1.1], [0.1, 1.26], [0.13, 1.26], [0.13, 1.35], [0.0375, 1.35], [0.0375, 0.68], [0, 0.68]
  ];
  const pillar = mesh(lathe(pillarProfile, 72), wood(0x7a4a2a));
  pillar.name = 'pillar';
  pillar.position.z = K382.AXIS_Z;
  return { base, pillar };
}

/** 기둥 나사: 원점 = 나사 끝(+x 로 나사대·머리). 나사대 steel, 머리 brass(둘레 홈 8) */
export function screwA382(): { group: THREE.Group; shaft: THREE.Mesh; head: THREE.Mesh } {
  const g = new THREE.Group();
  const shaftGeo = lathe(rodProfile(0.016, 0, 0.095, 0.002, 0), 32);
  shaftGeo.rotateZ(-Math.PI / 2); // y → x
  const shaft = mesh(shaftGeo, steel());
  shaft.name = 'screwAShaft';
  // 머리: (y, z) 단면 — 반지름 0.04 원 둘레에 폭 0.012 홈 8 개, x 로 압출
  const pts: V2[] = [];
  const N = 128;
  const q = Math.PI / 4;
  const half = 0.012 / 0.04 / 2;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const k = a % q;
    const r = k < half || k > q - half ? 0.034 : 0.04;
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  const headGeo = extrude(shapeFrom(pts), 0.04, 0.003);
  headGeo.rotateY(Math.PI / 2); // 압출 z → x
  headGeo.translate(0.095 + 0.02, 0, 0);
  const head = mesh(headGeo, brass());
  head.name = 'screwA';
  g.add(shaft, head);
  return { group: g, shaft, head };
}

export interface StemParts382 {
  group: THREE.Group; // 위치 (0, h, AXIS_Z), rotation.y = ψ
  mirror: THREE.Group; // 위치 (0, Y_HINGE, 0), rotation.x = φ
  screwB: THREE.Group; // 원점 = (0, Y_HINGE, 0), x 를 −SCREW_B_OUT·sB 만큼 옮김
}

/** 줄기 묶음. 줄기 그룹 좌표(y 는 h 0 의 세계 y). 줄기·눈금·경첩 볼·핀·너트·나사 B·거울(틀·유리·꼭지) */
export function stemGroup382(): StemParts382 {
  const Y = K382.Y_HINGE;
  const g = new THREE.Group();
  g.name = 'stemGroup';

  const stem = mesh(lathe(rodProfile(0.035, 0.683, 1.827, 0.002, 0), 48), steel());
  stem.name = 'stem';

  const marks = mesh(merge([1.1, 1.15, 1.2, 1.25, 1.3].map((y) => lathe(rodProfile(0.0365, y - 0.003, y + 0.003), 48))), paint(0x2f6db5));
  marks.name = 'heightMarks';

  // 경첩 볼: 바닥 상자 + 위가 둥근 볼 둘(가로 구멍 0.015)
  const ear = (xc: number): THREE.BufferGeometry => {
    const s = new THREE.Shape(); // (z, y) 단면
    s.moveTo(-0.05, 1.825);
    s.lineTo(0.05, 1.825);
    s.lineTo(0.05, Y);
    s.absarc(0, Y, 0.05, 0, Math.PI, false);
    s.lineTo(-0.05, 1.825);
    const hole = new THREE.Path();
    hole.absarc(0, Y, 0.015, 0, Math.PI * 2, true);
    s.holes.push(hole);
    const geo = extrude(s, 0.035, 0);
    geo.rotateY(Math.PI / 2); // 압출 z → x (단면은 z 대칭)
    geo.translate(xc, 0, 0);
    return geo;
  };
  const bottom = new THREE.BoxGeometry(0.16, 0.04, 0.1);
  bottom.translate(0, (1.825 + 1.865) / 2, 0);
  const yoke = mesh(merge([bottom, ear(0.0475), ear(-0.0475)]), steel());
  yoke.name = 'yoke';

  // 경첩 핀(왼쪽 끝은 나사 머리 구멍 속까지) + 오른쪽 육각 너트
  const pinGeo = lathe(rodProfile(0.014, -0.095, 0.09, 0.001, 0.001), 32);
  pinGeo.rotateZ(-Math.PI / 2);
  const pin = mesh(pinGeo, steel());
  pin.name = 'hingePin';
  pin.position.set(0, Y, 0);
  const nutGeo = hexPrism(0.03 * Math.sqrt(3), 0.02, true, true, 0.0145);
  nutGeo.rotateZ(-Math.PI / 2);
  nutGeo.translate(0.0655 + 0.01, 0, 0);
  const nut = mesh(nutGeo, steel());
  nut.name = 'hingeNut';
  nut.position.set(0, Y, 0);

  // 경첩 나사 머리(손잡이): 원점 = 경첩 가운데, 조임 때 안쪽 면 x −0.067
  const screwB = new THREE.Group();
  screwB.position.set(0, Y, 0);
  const bGeo = lathe(tubeProfile(0.015, 0.045, -0.03, 0, 0.004), 48);
  bGeo.rotateZ(-Math.PI / 2); // y → x : −0.03 ~ 0
  bGeo.translate(K382.SCREW_B_IN, 0, 0);
  const parts: THREE.BufferGeometry[] = [bGeo];
  for (let i = 0; i < 6; i++) {
    const rb = new THREE.BoxGeometry(0.026, 0.01, 0.012);
    rb.translate(K382.SCREW_B_IN - 0.015, 0.0455, 0);
    rb.rotateX((i * Math.PI) / 3);
    parts.push(rb);
  }
  const screwBMesh = mesh(merge(parts), brass());
  screwBMesh.name = 'screwB';
  screwB.add(screwBMesh);

  // 거울 그룹: 원점 = 경첩 가운데, rotation.x = φ
  const mirror = new THREE.Group();
  mirror.name = 'mirrorGroup';
  mirror.position.set(0, Y, 0);
  const fShape = roundedRect(-0.68, -0.62, 0.68, 0.62, 0.16);
  fShape.holes.push(roundedRect(-0.58, -0.52, -0.06, 0.52, 0.1), roundedRect(0.06, -0.52, 0.58, 0.52, 0.1));
  const fGeo = extrude(fShape, 0.06, 0);
  fGeo.translate(0, 0, -0.19);
  const frame = mesh(fGeo, wood(0x6b3a22));
  frame.name = 'frame';
  const gGeo = extrude(roundedRect(-0.63, -0.57, 0.63, 0.57, 0.12), 0.012, 0);
  gGeo.translate(0, 0, -0.228);
  const glassM = mesh(gGeo, paint(0xcfe0e8, { metalness: 0.85, roughness: 0.12 }));
  glassM.name = 'glass';
  // 꼭지: 단면 x축 = −z — 틀 쪽 직사각(z −0.17 ~ 0) + 핀 둘레 반원(반지름 0.05), 구멍 0.015, x 폭 0.056
  const ls = new THREE.Shape();
  ls.moveTo(0.17, -0.05);
  ls.lineTo(0, -0.05);
  ls.absarc(0, 0, 0.05, -Math.PI / 2, -Math.PI * 1.5, true);
  ls.lineTo(0.17, 0.05);
  ls.lineTo(0.17, -0.05);
  const lh = new THREE.Path();
  lh.absarc(0, 0, 0.015, 0, Math.PI * 2, true);
  ls.holes.push(lh);
  const lGeo = extrude(ls, 0.056, 0);
  lGeo.rotateY(Math.PI / 2); // 단면 x → −z, 압출 z → x
  const lug = mesh(lGeo, brass());
  lug.name = 'lug';
  mirror.add(frame, glassM, lug);

  g.add(stem, marks, yoke, pin, nut, screwB, mirror);
  return { group: g, mirror, screwB };
}
