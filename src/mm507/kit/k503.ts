// 503 베벨 기어 주전 기어열 — 베벨 기어 키트와 시간 t 만의 닫힌 식 (설계표 docs/mm507-sheets/503.md)
import * as THREE from 'three';
import { paint } from '../../models/materials';
import { circlePts, lathe, loft, mesh, tubeProfile, TAU, type V2 } from '../../models/parts/geom';
import { bevelToothOutline } from './gear5';
import { setMM } from './mm';

const MODULE = 0.0235;
const FACE = 0.19;

/**
 * 하얀 이 하나가 있는 칠한 베벨 기어. 로컬 z 가 축, 원점 = 큰 쪽 피치원 중심, 이가 +z, 꼭짓점 (0, 0, rp/tan delta).
 * 이 0 의 가운데 = 로컬 +X. 이 0 은 몸에서 빼고 그 자리에 하얀 이를 끼운다.
 */
export function bevel503(teeth: number, delta: number, hole: number, color: number): THREE.Group {
  const rp = (teeth * MODULE) / 2;
  const apexZ = rp / Math.tan(delta);
  const zT = FACE * Math.cos(delta);
  const k = 1 - zT / apexZ;
  const dh = 0.02115 / Math.cos(delta);
  const rf = rp - dh;
  const rt = rp + dh;
  const p = TAU / teeth;
  const g = new THREE.Group();

  const full = bevelToothOutline(teeth, MODULE, delta);
  const outline: V2[] = full.filter((_, i) => i !== 1 && i !== 2);
  const body = mesh(
    loft(outline, [circlePts(hole, 48)], [
      { z: 0, s: 1, hs: 1 },
      { z: zT, s: k, hs: 1 }
    ]),
    paint(color)
  );
  body.name = 'bevelBody';
  g.add(body);

  const pol = (r: number, a: number): V2 => [Math.cos(a) * r, Math.sin(a) * r];
  const tooth: V2[] = [pol(0.96 * rf, -0.27 * p), pol(rt, -0.13 * p), pol(rt, 0.13 * p), pol(0.96 * rf, 0.27 * p)];
  const white = mesh(
    loft(tooth, [], [
      { z: 0.001, s: 1 - 0.001 / apexZ },
      { z: zT - 0.001, s: 1 - (zT - 0.001) / apexZ }
    ]),
    paint(0xffffff)
  );
  white.name = 'whiteTooth';
  g.add(white);

  const plateGeo = lathe(tubeProfile(hole, 0.97 * rf, -0.034, 0.002, 0.004), 64);
  plateGeo.rotateX(Math.PI / 2);
  const plate = mesh(plateGeo, paint(color));
  plate.name = 'bevelPlate';
  g.add(plate);

  setMM(g, { kind: 'gear', fn: 'coneBevelGear', teeth, module: MODULE, internal: false, rp, ra: rt, rf, width: zT, axis: 'z', delta, apex: [0, 0, apexZ] });
  return g;
}

/** 속도 곡선 g(s) = s − sin(2πs)/(2π), s 는 0 ~ 1 로 자름 */
function gs(s: number): number {
  const c = Math.min(1, Math.max(0, s));
  return c - Math.sin(TAU * c) / TAU;
}

export interface State503 {
  tc: number;
  /** C 각 */
  gamma: number;
  /** D 각 */
  delta: number;
  /** 팔 각 = (γ + δ)/2 */
  phi: number;
  /** B 의 팔 안 각 = γ − δ */
  psi: number;
  /** 0: ① 같이, 1: ② D 만, 2: ③ 반대로 */
  phase: 0 | 1 | 2;
  /** 쉬는 구간이 아니라 움직이는 중 */
  moving: boolean;
  /** 그 단계에서 C·D 가 돈 바퀴 */
  cTurn: number;
  dTurn: number;
}

export function state503(t: number): State503 {
  const tc = ((t % 23) + 23) % 23;
  const s1 = tc / 5;
  const s2 = (tc - 6) / 10;
  const s3 = (tc - 17) / 5;
  const g1 = gs(s1);
  const g2 = gs(s2);
  const g3 = gs(s3);
  const gamma = TAU * g1 - TAU * g3;
  const delta = TAU * g1 + 2 * TAU * g2 + TAU * g3;
  const phase: 0 | 1 | 2 = tc < 6 ? 0 : tc < 17 ? 1 : 2;
  const moving = phase === 0 ? tc < 5 : phase === 1 ? tc < 16 : tc < 22;
  const cTurn = phase === 0 ? g1 : phase === 1 ? 0 : -g3;
  const dTurn = phase === 0 ? g1 : phase === 1 ? 2 * g2 : g3;
  return { tc, gamma, delta, phi: (gamma + delta) / 2, psi: gamma - delta, phase, moving, cTurn, dTurn };
}
