// 504 퍼거슨의 역설 기어 키트 — 전위 치형 윤곽, 하얀 줄이 있는 바퀴, 고리 달린 바늘, 팔 각 φ 하나로 정하는 상태.
// 설계표 docs/mm507-sheets/504.md
import * as THREE from 'three';
import { paint } from '../../models/materials';
import { circlePath, circlePts, extrude, loft, mesh, type V2 } from '../../models/parts/geom';
import { setMM } from './mm';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const M504 = 0.026;
const PA = 20 * DEG;

const inv = (a: number): number => Math.tan(a) - a;

/** 전위 치형 윤곽(모듈 0.026, 압력각 20°) — 반시계로 도는 닫힌 점열. 이 0 의 가운데 = 로컬 각 180°/teeth */
export function outline504(teeth: number, x: number): V2[] {
  const rp = (M504 * teeth) / 2;
  const rb = rp * Math.cos(PA);
  const ra = rp + M504 * (1 + x);
  const rf = rp + M504 * (x - 1.25);
  const w = (R: number): number => {
    const base = (0.96 * (Math.PI / 2) + 2 * x * Math.tan(PA)) / teeth + inv(PA);
    return R <= rb ? base : base - inv(Math.acos(rb / R));
  };
  const radii: number[] = [];
  for (let k = 0; k <= 10; k++) radii.push(rf + ((ra - rf) * k) / 10);
  if (rf < rb && rb < ra) {
    radii.push(rb);
    radii.sort((a, b) => a - b);
  }
  const pts: V2[] = [];
  for (let i = 0; i < teeth; i++) {
    const c = Math.PI / teeth + (i * TAU) / teeth;
    for (const R of radii) pts.push([R * Math.cos(c - w(R)), R * Math.sin(c - w(R))]);
    pts.push([ra * Math.cos(c), ra * Math.sin(c)]);
    for (let k = radii.length - 1; k >= 0; k--) {
      const R = radii[k]!;
      pts.push([R * Math.cos(c + w(R)), R * Math.sin(c + w(R))]);
    }
    pts.push([rf * Math.cos(c + Math.PI / teeth), rf * Math.sin(c + Math.PI / teeth)]);
  }
  return pts;
}

/**
 * 하얀 줄이 있는 칠한 바퀴. 로컬 z 로 ±(z1 − z0)/2 에 만들고 그룹 위치의 z 를 (z0 + z1)/2 로 놓아 돌려준다.
 * 하얀 줄: 반지름 lineFrom ~ (ra − 0.008), 폭 0.008, 앞면에서 0.002 묻히고 0.004 솟음, 각 180°/teeth.
 */
export function wheel504(teeth: number, x: number, hole: number, z0: number, z1: number, color: number, lineFrom: number): THREE.Group {
  const h = (z1 - z0) / 2;
  const rp = (M504 * teeth) / 2;
  const ra = rp + M504 * (1 + x);
  const rf = rp + M504 * (x - 1.25);
  const g = new THREE.Group();
  const body = mesh(
    loft(outline504(teeth, x), [circlePts(hole, 48)], [
      { z: -h, s: 1, hs: 1 },
      { z: h, s: 1, hs: 1 }
    ]),
    paint(color)
  );
  body.name = 'wheelBody';
  g.add(body);
  const r1 = ra - 0.008;
  const lg = new THREE.BoxGeometry(r1 - lineFrom, 0.008, 0.006);
  lg.translate((lineFrom + r1) / 2, 0, h + 0.001);
  lg.rotateZ(Math.PI / teeth);
  const line = mesh(lg, paint(0xffffff));
  line.name = 'wheelLine';
  g.add(line);
  // 이뿌리 안쪽은 굵은 하얀 띠(바퀴 수를 셀 수 있게)
  const wg = new THREE.BoxGeometry(rf - 0.004 - lineFrom, 0.026, 0.005);
  wg.translate((lineFrom + rf - 0.004) / 2, 0, h + 0.0005);
  wg.rotateZ(Math.PI / teeth);
  g.add(mesh(wg, paint(0xffffff)));
  g.position.z = (z0 + z1) / 2;
  setMM(g, { kind: 'gear', fn: 'spurGear', teeth, module: M504, internal: false, rp: 0.26, ra, rf, width: z1 - z0, axis: 'z' });
  return g;
}

/** 고리 달린 바늘: 고리(안 → 바깥)와 뾰족한 손을 한 Shape 로. 로컬 +x 가 가리키는 쪽, z0 ~ z1 */
export function hand504(
  ringIn: number,
  ringOut: number,
  halfW: number,
  shoulder: number,
  tip: number,
  z0: number,
  z1: number,
  color: number
): THREE.Mesh {
  const b = Math.asin(halfW / ringOut);
  const xs = ringOut * Math.cos(b);
  const s = new THREE.Shape();
  s.moveTo(xs, -halfW);
  s.lineTo(shoulder, -halfW);
  s.lineTo(tip, 0);
  s.lineTo(shoulder, halfW);
  s.lineTo(xs, halfW);
  s.absarc(0, 0, ringOut, b, TAU - b, false);
  s.closePath();
  s.holes.push(circlePath(0, 0, ringIn));
  const geo = extrude(s, z1 - z0);
  geo.translate(0, 0, (z0 + z1) / 2);
  return mesh(geo, paint(color));
}

export interface State504 {
  /** 팔 각(rad) */
  phi: number;
  /** 팔 안에서의 각(rad) */
  B: number;
  E: number;
  F: number;
  G: number;
  notes: { turns: string; handE: string; handG: string };
}

/** 팔 각 φ = 60°·t 하나로 네 묶음의 각을 정한다(자르지 않고 쌓는다) */
export function state504(t: number): State504 {
  const phi = 60 * DEG * t;
  const pd = 60 * t;
  return {
    phi,
    B: 153 * DEG + phi,
    E: (60 / 7) * DEG - (20 / 21) * phi,
    F: -phi,
    G: -(180 / 19) * DEG - (20 / 19) * phi,
    notes: {
      turns: (phi / TAU).toFixed(2),
      handE: '팔과 같은 쪽으로 ' + (pd / 21).toFixed(1) + '°',
      handG: '반대쪽으로 ' + (pd / 19).toFixed(1) + '°'
    }
  };
}
