// 506 두 끝이 모두 도는 기어열 — 허브 없는 원뿔 기어 + 하얀 이, 시간 t 만의 각 (설계표 docs/mm507-sheets/506.md)
import * as THREE from 'three';
import { paint } from '../../models/materials';
import { circlePts, loft, lathe, mesh, tubeProfile } from '../../models/parts/geom';
import { bevelToothOutline } from './gear5';
import { setMM } from './mm';

export interface Bevel506Spec {
  teeth: number;
  module: number;
  /** 피치 원뿔 반각(rad) */
  delta: number;
  face: number;
  blank: number;
  bore: number;
  color: number;
  bodyName: string;
  markName: string;
}

const SHAPE = { tip: 0.15, root: 0.29, add: 0.8, ded: 1.0 };

/** 로컬 원점 = 큰 쪽 피치원 중심, +z = 꼭짓점 쪽, 이 0 의 가운데 = +X. 몸 + 뒷판 + 하얀 이 하나 */
export function bevel506(s: Bevel506Spec): THREE.Group {
  const R = (s.teeth * s.module) / 2;
  const A = R / Math.tan(s.delta);
  const zT = s.face * Math.cos(s.delta);
  const k = 1 - zT / A;
  const ra = R + (s.module * SHAPE.add) / Math.cos(s.delta);
  const rf = R - (s.module * SHAPE.ded) / Math.cos(s.delta);
  const g = new THREE.Group();
  const mat = paint(s.color);

  const body = mesh(
    loft(bevelToothOutline(s.teeth, s.module, s.delta, SHAPE), [circlePts(s.bore, 32)], [
      { z: 0, s: 1, hs: 1 },
      { z: zT, s: k, hs: 1 }
    ]),
    mat
  );
  body.name = s.bodyName;
  g.add(body);

  // 뒷판: 구멍 뚫린 원판(관) z −blank ~ 0.002
  const plateGeo = lathe(tubeProfile(s.bore, 0.97 * rf, -s.blank, 0.002), 48);
  plateGeo.rotateX(Math.PI / 2);
  g.add(mesh(plateGeo, mat));

  const white = paint(0xffffff);
  // 이 0 의 하얀 상자
  const p0 = new THREE.Vector3(ra, 0, 0);
  const p1 = new THREE.Vector3(ra * k, 0, zT);
  const dir = p1.clone().sub(p0);
  const len = dir.length();
  dir.normalize();
  const box = mesh(new THREE.BoxGeometry(0.004, 0.21 * Math.PI * s.module, 0.94 * len), white);
  box.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  const n = new THREE.Vector3(1, 0, 0).applyQuaternion(box.quaternion); // 모선에 수직, 바깥쪽
  box.position.copy(p0.clone().add(p1).multiplyScalar(0.5)).addScaledVector(n, -0.001);
  box.name = s.markName;
  g.add(box);

  // 뒷판의 하얀 띠
  const bw = s.teeth <= 20 && s.module < 0.012 ? 0.01 : 0.02;
  const x0 = 0.55 * rf;
  const x1 = 0.9 * rf;
  const band = mesh(new THREE.BoxGeometry(x1 - x0, bw, 0.006), white);
  band.position.set((x0 + x1) / 2, 0, -s.blank + 0.001);
  g.add(band);

  // 앞면(꼭짓점 쪽)에도 굵은 하얀 띠 — 정면에서 회전수를 셀 수 있게
  const f0 = 0.62 * rf * k;
  const f1 = 0.94 * rf * k;
  const front = mesh(new THREE.BoxGeometry(f1 - f0, bw * 1.2, 0.006), white);
  front.position.set((f0 + f1) / 2, 0, zT);
  g.add(front);

  g.userData.bevel = { teeth: s.teeth, module: s.module, delta: s.delta, R, A, zT };
  setMM(g, { kind: 'gear', fn: 'coneBevelGear', teeth: s.teeth, module: s.module, internal: false, rp: R, ra, rf, width: zT, axis: 'z', delta: s.delta, apex: [0, 0, A] });
  return g;
}

export interface State506 {
  theta: number;
  bc: number;
  fg: number;
  arm: number;
  de: number;
}

export function state506(t: number): State506 {
  const theta = 1.6 * t;
  return { theta, bc: -0.65 * theta, fg: 0.9 * theta, arm: 0.125 * theta, de: -0.96875 * theta };
}
