// 080 승강기의 균형추 — 줄 한쪽에 탈것, 반대쪽에 균형추. 홈 바퀴가 돌면 둘이 같은 거리를 반대로 간다.
// 설계표 docs/modern100-sheets/080.md · 식은 kit/k080.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 15 초).
// 좌표는 세계 좌표 그대로(앞 = +z). 탈것 그룹 y = +h, 균형추 그룹 y = −h, 두 바퀴는 z 축으로 −h/반지름 만큼 돈다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, pathFrom, shapeFrom, tubeProfile, annularSector } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k080';

const { DEG } = K;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const CUT = 0xf2c79b;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const RED = 0xe03a2e;
const GREEN = 0x2fae5a;
const NAVY = 0x23408e;

const named = <T extends THREE.Object3D>(o: T, n: string): T => {
  o.name = n;
  return o;
};
function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
/** z 축 방향 원기둥 */
function cylZ(r: number, z0: number, z1: number, cx: number, cy: number, segs = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  g.rotateX(Math.PI / 2);
  g.translate(cx, cy, (z0 + z1) / 2);
  return g;
}
function cylY(r: number, y0: number, y1: number, cx: number, cz: number, segs = 20): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, segs);
  g.translate(cx, (y0 + y1) / 2, cz);
  return g;
}
const markLayer = (o: THREE.Object3D): void => {
  o.traverse((c) => {
    c.layers.set(1);
    c.userData.noAO = true;
  });
};

export default function buildD080(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 2.2));

  // ───────────── 재질 ─────────────
  const P = (c: number, o: { roughness?: number; metalness?: number } = {}): THREE.MeshStandardMaterial => plastic(c, { grain: false, ...o });
  const metal = (c: number, rough = 0.4, met = 0.6): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: met });
  const matBack = P(0x8497a5);
  const matWall = P(0x8295a3);
  const matLanding = P(0xd5dce0);
  const matSlab = P(0x7f929f);
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });
  const matRail = metal(0xaab4bb, 0.4, 0.7);
  const matLDoor = P(0x6e9a8c, { roughness: 0.45 });
  const matCDoor = P(0x9ab9aa, { roughness: 0.45 });
  const matCarFloor = P(0x6f8291);
  const matCarBody = paint(0xcfe6f4, { roughness: 0.4, metalness: 0.05 });
  const matBlue = P(BLUE);
  const matCwFrame = P(0xb55c13);
  const matCwPlate = P(ORANGE, { roughness: 0.45 });
  const matDark = P(0x4a2a10);
  const matRope = metal(0xb5bec4, 0.45, 0.7);
  const matWheelA = metal(0x9fb0bc, 0.4, 0.3);
  const matWheelB = metal(0xa88ab6, 0.4, 0.3);
  const matMotor = P(0x4f6575, { roughness: 0.5, metalness: 0.4 });
  const matShaft = metal(0xc3ccd6, 0.34, 1);
  const matDrum = P(0x56636d, { roughness: 0.5, metalness: 0.5 });
  const matBox = P(0x5d6b76);
  const matShoe = P(0x2b3238, { roughness: 0.8 });
  const matRod = metal(0x8795a0, 0.4, 0.6);
  const matMark = P(0xd45d16, { roughness: 0.5 });
  const matBoard = P(0xf4f7f9, { roughness: 0.6 });
  const matPost = P(0x7f929f);

  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };
  const shade = (m: THREE.Mesh): THREE.Mesh => {
    m.castShadow = false;
    return m;
  };

  // 지시선이 닿는 보이지 않는 작은 삼각형
  const tipGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3));
  const tipMat = new THREE.MeshBasicMaterial({ visible: false });
  const makeTip = (parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh => {
    const t = named(new THREE.Mesh(tipGeo.clone(), tipMat), name);
    t.position.set(x, y, z);
    parent.add(t);
    return t;
  };

  // ───────────── 승강로·기계실 바닥(고정) ─────────────
  add(g, boxGeo(-1.1, 1.1, 0.18, 2.18, -0.72, -0.66), matBack, 'shaftBack');
  add(g, boxGeo(1.04, 1.1, 0.18, 2.1, -0.66, -0.48), matWall, 'rightWall');
  add(
    g,
    merge([
      boxGeo(-1.1, -1.045, 0.26, 1.06, -0.66, -0.28),
      boxGeo(-1.1, -1.045, 1.18, 2.1, -0.66, -0.28),
      boxGeo(-1.1, -1.045, 0.9, 1.06, -0.28, 0.28),
      boxGeo(-1.1, -1.045, 1.82, 2.1, -0.28, 0.28)
    ]),
    matWall,
    'leftWall'
  );
  {
    // 기계실 바닥: 줄이 지나는 두 구멍(x −0.53~−0.43, 0.61~0.71, z ±0.06)을 비운다
    const sh = shapeFrom([[-1.1, -0.66], [1.1, -0.66], [1.1, 0.46], [-1.1, 0.46]]);
    for (const [x0, x1] of [[-0.53, -0.43], [0.61, 0.71]] as [number, number][]) sh.holes.push(pathFrom([[x0, -0.06], [x0, 0.06], [x1, 0.06], [x1, -0.06]]));
    const sg = extrude(sh, 0.08, 0, 8);
    sg.rotateX(Math.PI / 2);
    sg.translate(0, 2.14, 0);
    add(g, sg, matSlab, 'machineSlab');
    shade(add(g, boxGeo(-1.1, 1.1, 2.1, 2.18, 0.46, 0.464), matCut, 'machineSlabCut'));
  }

  // 승강장: 바깥쪽(x < −1.10, 조작 중 1단계에서 숨김)과 안쪽
  const landingOuter = named(new THREE.Group(), 'landingOuter');
  const landingInner = named(new THREE.Group(), 'landingInner');
  g.add(landingOuter, landingInner);
  add(landingOuter, merge([boxGeo(-2.02, -1.1, 0.18, 0.26, -0.66, 0.62), boxGeo(-2.02, -1.1, 1.06, 1.18, -0.66, 0.62)]), matLanding, 'landingsOuter');
  add(landingInner, merge([boxGeo(-1.1, -1.005, 0.18, 0.26, -0.66, 0.62), boxGeo(-1.1, -1.005, 1.06, 1.18, -0.66, 0.62)]), matLanding, 'landingsInner');
  add(landingOuter, merge([boxGeo(-2.02, -1.1, 0.18, 1.18, -0.72, -0.66), boxGeo(-2.02, -1.94, 0.26, 1.06, -0.66, -0.56)]), matLanding, 'landingBack');
  shade(add(landingOuter, merge([boxGeo(-2.02, -1.1, 0.18, 0.26, 0.62, 0.624), boxGeo(-2.02, -1.1, 1.06, 1.18, 0.62, 0.624)]), matCut, 'landingCutOuter'));
  shade(add(landingInner, merge([boxGeo(-1.1, -1.005, 0.18, 0.26, 0.62, 0.624), boxGeo(-1.1, -1.005, 1.06, 1.18, 0.62, 0.624)]), matCut, 'landingCutInner'));

  // 안내 레일
  {
    const rail: THREE.BufferGeometry[] = [boxGeo(-0.495, -0.465, 0.18, 2.1, -0.52, -0.4), boxGeo(-0.54, -0.42, 0.18, 2.1, -0.54, -0.52)];
    for (const y of [0.4, 1.1, 1.9]) rail.push(boxGeo(-0.52, -0.44, y - 0.03, y + 0.03, -0.66, -0.54));
    add(g, merge(rail), matRail, 'carRail');
    const cr: THREE.BufferGeometry[] = [];
    for (const [x0, x1] of [[0.355, 0.385], [0.935, 0.965]] as [number, number][]) {
      cr.push(boxGeo(x0, x1, 0.18, 2.1, -0.025, 0.025));
      for (const y of [0.4, 1.1, 1.9]) cr.push(boxGeo(x0, x1, y - 0.03, y + 0.03, -0.66, -0.025));
    }
    add(g, merge(cr), matRail, 'counterRails');
  }

  // 승강장 문(앞뒤 두 짝, 층마다)
  interface DoorPair {
    front: THREE.Mesh;
    back: THREE.Mesh;
  }
  const mkDoors = (y0: number, name: string): DoorPair => {
    const grp = named(new THREE.Group(), name);
    g.add(grp);
    const front = add(grp, boxGeo(-1.04, -1.01, y0, y0 + 0.62, 0, 0.3), matLDoor, `${name}Front`);
    const back = add(grp, boxGeo(-1.04, -1.01, y0, y0 + 0.62, -0.3, 0), matLDoor, `${name}Back`);
    return { front, back };
  };
  const doorLow = mkDoors(0.26, 'landingDoorLow');
  const doorUp = mkDoors(1.18, 'landingDoorUp');

  // ───────────── 탈것(그룹 y = h) ─────────────
  const car = named(new THREE.Group(), 'car');
  g.add(car);
  add(car, merge([boxGeo(-0.945, 0.02, 0.2, 0.26, -0.34, 0.34), boxGeo(-0.985, -0.945, 0.2, 0.26, -0.62, 0.62)]), matCarFloor, 'carFloor');
  add(car, merge([boxGeo(-0.94, 0.02, 0.26, 0.96, -0.34, -0.31), boxGeo(-0.01, 0.02, 0.26, 0.96, -0.31, 0.34), boxGeo(-0.94, 0.02, 0.96, 1.0, -0.34, 0.34)]), matCarBody, 'carBody');
  add(car, merge([boxGeo(-0.51, -0.45, 1.0, 1.09, -0.34, 0.12), boxGeo(-0.53, -0.43, 1.09, 1.12, -0.06, 0.06)]), matBlue, 'carFrame');
  {
    const sh: THREE.BufferGeometry[] = [];
    for (const [y0, y1] of [[0.3, 0.38], [0.84, 0.92]] as [number, number][]) for (const [x0, x1] of [[-0.525, -0.495], [-0.465, -0.435]] as [number, number][]) sh.push(boxGeo(x0, x1, y0, y1, -0.48, -0.34));
    add(car, merge(sh), matBlue, 'carShoes');
  }
  const carDoorF = add(car, boxGeo(-0.98, -0.95, 0.26, 0.88, 0, 0.3), matCDoor, 'carDoorFront');
  const carDoorB = add(car, boxGeo(-0.98, -0.95, 0.26, 0.88, -0.3, 0), matCDoor, 'carDoorBack');
  makeTip(car, 'tipCarSide', 0.005, 0.62, 0.342);
  makeTip(car, 'tipCarRoof', -0.75, 0.98, 0.342);

  // ───────────── 균형추(그룹 y = −h) ─────────────
  const counter = named(new THREE.Group(), 'counterweight');
  g.add(counter);
  add(counter, merge([boxGeo(0.42, 0.45, 1.3, 1.9, -0.11, 0.11), boxGeo(0.87, 0.9, 1.3, 1.9, -0.11, 0.11), boxGeo(0.45, 0.87, 1.3, 1.34, -0.11, 0.11), boxGeo(0.45, 0.87, 1.86, 1.9, -0.11, 0.11)]), matCwFrame, 'cwFrame');
  {
    const pl: THREE.BufferGeometry[] = [];
    const ln: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 8; i++) {
      const y0 = 1.34 + 0.065 * i + 0.0015;
      pl.push(boxGeo(0.45, 0.87, y0, y0 + 0.062, -0.1, 0.1));
      if (i % 2 === 1) ln.push(boxGeo(0.47, 0.85, y0 + 0.028, y0 + 0.034, 0.1, 0.1015));
    }
    add(counter, merge(pl), matCwPlate, 'cwPlates');
    shade(add(counter, merge(ln), matDark, 'cwGrooves'));
  }
  add(counter, boxGeo(0.64, 0.68, 1.9, 1.96, -0.06, 0.06), matCwFrame, 'cwRod');
  add(counter, merge([boxGeo(0.385, 0.42, 1.36, 1.44, -0.035, 0.035), boxGeo(0.385, 0.42, 1.76, 1.84, -0.035, 0.035), boxGeo(0.9, 0.935, 1.36, 1.44, -0.035, 0.035), boxGeo(0.9, 0.935, 1.76, 1.84, -0.035, 0.035)]), matCwFrame, 'cwGuides');
  makeTip(counter, 'tipCounterFront', 0.8, 1.6, 0.112);
  makeTip(counter, 'tipCounterLow', 0.66, 1.36, 0.112);

  // ───────────── 바퀴 A(홈 바퀴)·B(줄을 벌리는 바퀴) ─────────────
  const flangeGeo = (r0: number, r1: number, zIn: number, zOut: number): THREE.BufferGeometry => {
    const a = lathe(tubeProfile(r0, r1, -zOut, -zIn, 0), 96);
    a.rotateX(Math.PI / 2);
    const b = lathe(tubeProfile(r0, r1, zIn, zOut, 0), 96);
    b.rotateX(Math.PI / 2);
    return merge([a, b]);
  };
  const wheelA = named(new THREE.Group(), 'wheelA');
  wheelA.position.set(K.AX, K.AY, 0);
  g.add(wheelA);
  {
    const sh = new THREE.Shape();
    sh.absarc(0, 0, K.RA - 0.008, 0, Math.PI * 2, false);
    for (let i = 0; i < 6; i++) sh.holes.push(circlePath(0.2 * Math.cos((i * Math.PI) / 3 + Math.PI / 6), 0.2 * Math.sin((i * Math.PI) / 3 + Math.PI / 6), 0.03));
    add(wheelA, extrude(sh, 0.12, 0, 64), matWheelA, 'wheelADisc');
    add(wheelA, flangeGeo(K.RA - 0.008, K.RA + 0.006, 0.04, 0.06), matWheelA, 'wheelAFlange');
    add(wheelA, cylZ(0.12, 0.07, 0.13, 0, 0, 40), matDrum, 'brakeDrum');
  }
  const wheelB = named(new THREE.Group(), 'wheelB');
  wheelB.position.set(K.BX, K.BY, 0);
  g.add(wheelB);
  {
    const sh = new THREE.Shape();
    sh.absarc(0, 0, K.RB - 0.008, 0, Math.PI * 2, false);
    for (let i = 0; i < 5; i++) sh.holes.push(circlePath(0.105 * Math.cos((i * 2 * Math.PI) / 5 + Math.PI / 2), 0.105 * Math.sin((i * 2 * Math.PI) / 5 + Math.PI / 2), 0.02));
    add(wheelB, extrude(sh, 0.1, 0, 48), matWheelB, 'wheelBDisc');
    add(wheelB, flangeGeo(K.RB - 0.008, K.RB + 0.006, 0.04, 0.05), matWheelB, 'wheelBFlange');
  }
  // 바퀴가 놓이는 곳(멈춘 부품)
  add(g, cylZ(0.36, -0.56, -0.1, K.AX, K.AY, 64), matMotor, 'hoistMotor');
  {
    // 받침: 윗면이 모터 통(r 0.36)에 맞게 오목한 안장(통에 0.003 만 파고든다)
    const pts: [number, number][] = [[-0.31, 2.18], [-0.05, 2.18]];
    for (let i = 0; i <= 12; i++) {
      const x = -0.05 - (0.26 * i) / 12;
      pts.push([x, K.AY - Math.sqrt(0.357 * 0.357 - (x - K.AX) * (x - K.AX))]);
    }
    const pg = extrude(shapeFrom(pts), 0.38, 0, 8);
    pg.translate(0, 0, -0.33);
    add(g, pg, matMotor, 'motorPedestal');
  }
  add(g, cylZ(0.03, -0.56, 0.18, K.AX, K.AY, 20), matShaft, 'motorShaft');
  add(g, cylZ(0.02, -0.3, 0.08, K.BX, K.BY, 20), matShaft, 'idlerShaft');
  add(g, boxGeo(0.42, 0.58, 2.18, 2.5, -0.32, -0.22), matPost, 'idlerPlate');
  // 모터 앞면의 테(홈 바퀴 뒤로 r 0.306~0.36 만 보인다) 오른쪽 아래
  makeTip(g, 'tipMotor', K.AX + 0.333 * Math.cos(-60 * DEG), K.AY + 0.333 * Math.sin(-60 * DEG), -0.098);
  makeTip(g, 'tipWheelA', -0.355, 3.04, 0.062);
  makeTip(g, 'tipWheelB', 0.63, 2.4555, 0.052);

  // ───────────── 브레이크 ─────────────
  {
    // 전자석 상자: 아래 덩어리 + 위쪽 구멍 난 판(막대가 들어감)
    const hx0 = -0.197;
    const hx1 = -0.163;
    const hz0 = 0.083;
    const hz1 = 0.117;
    add(
      g,
      merge([
        boxGeo(-0.24, -0.12, 2.18, 2.3, 0.07, 0.13),
        boxGeo(-0.24, hx0, 2.3, 2.34, 0.07, 0.13),
        boxGeo(hx1, -0.12, 2.3, 2.34, 0.07, 0.13),
        boxGeo(hx0, hx1, 2.3, 2.34, 0.07, hz0),
        boxGeo(hx0, hx1, 2.3, 2.34, hz1, 0.13)
      ]),
      matBox,
      'brakeBox'
    );
  }
  makeTip(g, 'tipBrake', -0.14, 2.275, 0.132);
  const brakeGroup = named(new THREE.Group(), 'brakeShoeGroup');
  g.add(brakeGroup);
  {
    const sg = extrude(annularSector(0.12, 0.155, 245 * DEG, 295 * DEG), 0.05, 0, 24);
    sg.translate(K.AX, K.AY, 0.1);
    add(brakeGroup, sg, matShoe, 'brakeShoe');
    add(brakeGroup, boxGeo(-0.195, -0.165, 2.34, 2.707, 0.085, 0.115), matRod, 'brakeRod');
  }

  // ───────────── 줄 ─────────────
  // 바퀴에 감긴 고정 부분(A 호 → 곧은 줄 → B 호): 처음에 한 번만 만든다
  class FixedRope extends THREE.Curve<THREE.Vector3> {
    constructor(private readonly z: number) {
      super();
    }
    getPoint(u: number, target: THREE.Vector3 = new THREE.Vector3()): THREE.Vector3 {
      const s = u * K.L_FIX;
      if (s <= K.L_A) {
        const a = Math.PI - s / K.RA;
        return target.set(K.AX + K.RA * Math.cos(a), K.AY + K.RA * Math.sin(a), this.z);
      }
      const s2 = s - K.L_A;
      if (s2 <= K.L_S) {
        const f = s2 / K.L_S;
        return target.set(K.TA[0] + (K.TB[0] - K.TA[0]) * f, K.TA[1] + (K.TB[1] - K.TA[1]) * f, this.z);
      }
      const a = K.PHI - (s2 - K.L_S) / K.RB;
      return target.set(K.BX + K.RB * Math.cos(a), K.BY + K.RB * Math.sin(a), this.z);
    }
  }
  add(g, merge(K.ROPE_Z.map((z) => new THREE.TubeGeometry(new FixedRope(z), 240, K.ROPE_R, 8, false))), matRope, 'ropeWheelPart');
  // 양 끝의 세로 줄: 길이만 바꾼다
  const ropeCarSide: THREE.Mesh[] = [];
  const ropeCwSide: THREE.Mesh[] = [];
  const unitRope = new THREE.CylinderGeometry(K.ROPE_R, K.ROPE_R, 1, 8);
  for (let i = 0; i < 3; i++) {
    const a = named(mesh(unitRope, matRope), `ropeCarSide${i}`);
    a.position.set(K.ROPE_XL, 2, K.ROPE_Z[i]!);
    g.add(a);
    ropeCarSide.push(a);
    const b = named(mesh(unitRope, matRope), `ropeCwSide${i}`);
    b.position.set(K.ROPE_XR, 2, K.ROPE_Z[i]!);
    g.add(b);
    ropeCwSide.push(b);
  }
  makeTip(g, 'tipRopeCar', K.ROPE_XL, 2.4, 0.037);
  makeTip(g, 'tipRopeMid', 0.32, 2.805, 0.037);
  // 줄에 붙은 주황 점(줄의 같은 자리에 붙어 움직인다)
  const marks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 14, 10), matMark, K.MARK_N);
  marks.name = 'ropeMarks';
  marks.castShadow = false;
  marks.receiveShadow = false;
  marks.frustumCulled = false;
  setMM(marks, { kind: 'flow' });
  marks.userData.noAO = true;
  g.add(marks);

  // ───────────── 사람(InstancedMesh) ─────────────
  const PCOL = [BLUE, ORANGE, GREEN, 0xf2c230];
  const NP = 14; // 0~3: 자동의 P1~P4, 4~13: 조작 때 탈것 안의 자리 10개
  const bodyGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.3, 14);
  bodyGeo.translate(0, 0.15, 0);
  const headGeo = new THREE.SphereGeometry(0.065, 14, 10);
  headGeo.translate(0, 0.36, 0);
  const matPeople = P(0xffffff, { roughness: 0.55 });
  const peopleBody = new THREE.InstancedMesh(bodyGeo, matPeople, NP);
  const peopleHead = new THREE.InstancedMesh(headGeo, matPeople, NP);
  peopleBody.name = 'carPeople';
  peopleHead.name = 'carPeopleHead';
  const colTmp = new THREE.Color();
  for (let i = 0; i < NP; i++) {
    colTmp.set(PCOL[i % 4]!);
    peopleBody.setColorAt(i, colTmp);
    peopleHead.setColorAt(i, colTmp);
  }
  // 사람의 자리는 세계 좌표 − (PX0, PY0, 0). 기준점은 아래층 탈것 바닥의 가운데 쪽
  const PX0 = -0.5;
  const PY0 = 0.26;
  for (const im of [peopleBody, peopleHead]) {
    im.frustumCulled = false;
    im.castShadow = false;
    im.position.set(PX0, PY0, 0);
    g.add(im);
  }

  // ───────────── 무게 판(1단계) ─────────────
  const board = named(new THREE.Group(), 'forceBoard');
  g.add(board);
  add(board, boxGeo(1.22, 2.12, 0.52, 1.98, -0.1, -0.06), matBoard, 'boardPlate');
  add(board, merge([cylY(0.025, 0.18, 0.52, 1.3, -0.08), cylY(0.025, 0.18, 0.52, 2.04, -0.08)]), matPost, 'boardPosts');
  const unitBar = new THREE.BoxGeometry(1, 0.12, 0.023);
  unitBar.translate(0.5, 0, 0);
  const mkBar = (name: string, y: number, color: number): THREE.Mesh => {
    const m = named(mesh(unitBar, P(color, { roughness: 0.5 })), name);
    m.position.set(1.28, y, -0.0465);
    m.castShadow = false;
    board.add(m);
    return m;
  };
  const carBar = mkBar('carWeightBar', 1.66, BLUE);
  const cwBar = mkBar('counterWeightBar', 1.24, ORANGE);
  const diffBar = mkBar('differenceBar', 0.82, 0x9aa3ab);
  const diffMat = diffBar.material as THREE.MeshStandardMaterial;

  // ───────────── 화살표 ─────────────
  const arrowMat = (c: number): THREE.MeshStandardMaterial => {
    const m = glow(c, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    return m;
  };
  const HL = 0.08;
  interface Straight {
    grp: THREE.Group;
    shaft: THREE.Mesh;
    head: THREE.Mesh;
  }
  /** +x 로 가는 화살표(길이 1 짜리 막대의 scale.x 로 길이를 바꾼다) */
  const makeStraight = (name: string, color: number): Straight => {
    const m = arrowMat(color);
    const grp = named(new THREE.Group(), name);
    const sg = new THREE.CylinderGeometry(0.016, 0.016, 1, 12);
    sg.rotateZ(-Math.PI / 2);
    sg.translate(0.5, 0, 0);
    const hg = new THREE.ConeGeometry(0.042, HL, 16);
    hg.rotateZ(-Math.PI / 2);
    hg.translate(HL / 2, 0, 0);
    const shaft = mesh(sg, m);
    const head = mesh(hg, m);
    shaft.castShadow = head.castShadow = false;
    shaft.renderOrder = head.renderOrder = 8;
    grp.add(shaft, head);
    markLayer(grp);
    setMM(grp, { kind: 'arrow' });
    g.add(grp);
    return { grp, shaft, head };
  };
  const setStraight = (a: Straight, len: number): void => {
    a.shaft.scale.x = Math.max(0.001, len - HL);
    a.head.position.x = Math.max(len - HL, 0);
  };
  const tensCar = makeStraight('carRopeForce', 0x1765ad);
  const tensCw = makeStraight('counterRopeForce', 0xc45b08);
  for (const [a, x, y] of [[tensCar, K.ROPE_XL, 2.54], [tensCw, K.ROPE_XR, 2.39]] as [Straight, number, number][]) {
    a.grp.position.set(x, y, 0.17);
    a.grp.rotation.z = -Math.PI / 2; // +x → 아래
  }
  interface ArcArrow {
    grp: THREE.Group;
    cw: THREE.Mesh;
    ccw: THREE.Mesh;
  }
  /** 홈 바퀴 중심 둘레의 호 화살표. 시계 방향이면 낮은 각 끝에, 반시계 방향이면 높은 각 끝에 촉을 보인다 */
  const makeArc = (name: string, color: number, R: number, loDeg: number, hiDeg: number): ArcArrow => {
    const m = arrowMat(color);
    const grp = named(new THREE.Group(), name);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = (loDeg + ((hiDeg - loDeg) * i) / 24) * DEG;
      pts.push(v3(R * Math.cos(a), R * Math.sin(a), 0));
    }
    const tube = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.016, 8, false), m);
    const head = (deg: number, cw: boolean): THREE.Mesh => {
      const a = deg * DEG;
      const tx = cw ? Math.sin(a) : -Math.sin(a);
      const ty = cw ? -Math.cos(a) : Math.cos(a);
      const h = mesh(new THREE.ConeGeometry(0.042, HL, 16), m);
      h.rotation.z = Math.atan2(ty, tx) - Math.PI / 2;
      h.position.set(R * Math.cos(a) + tx * (HL / 2), R * Math.sin(a) + ty * (HL / 2), 0);
      return h;
    };
    const cw = head(loDeg, true);
    const ccw = head(hiDeg, false);
    for (const o of [tube, cw, ccw]) {
      o.castShadow = false;
      o.renderOrder = 8;
      grp.add(o);
    }
    markLayer(grp);
    setMM(grp, { kind: 'arrow' });
    grp.position.set(K.AX, K.AY, 0.21);
    g.add(grp);
    return { grp, cw, ccw };
  };
  const torqueArrow = makeArc('motorTorqueArrow', RED, 0.39, 100, 165);
  const turnArrow = makeArc('turnArrow', NAVY, 0.39, 15, 78);

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  interface TagDef {
    st: number;
    text: string;
    pos: [number, number, number];
    scale: number;
    tip: string | null;
    follow?: 'car' | 'cw';
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '홈 바퀴', pos: [-1.05, 3.12, 0.2], scale: 0.72, tip: 'tipWheelA' },
    { st: 0, text: '쇠줄', pos: [-0.95, 2.4, 0.3], scale: 0.72, tip: 'tipRopeCar' },
    { st: 0, text: '탈것', pos: [0.2, 0.62, 0.6], scale: 0.72, tip: 'tipCarSide', follow: 'car' },
    { st: 0, text: '균형추', pos: [1.35, 1.62, 0.3], scale: 0.72, tip: 'tipCounterFront', follow: 'cw' },
    { st: 0, text: '승강장 문', pos: [-1.62, 2.02, 0.6], scale: 0.72, tip: 'tipDoorUp' },
    { st: 1, text: '탈것', pos: [-1.3, 0.8, 0.72], scale: 0.6, tip: 'tipCarRoof', follow: 'car' },
    { st: 1, text: '균형추', pos: [0.66, 1.16, 0.4], scale: 0.6, tip: 'tipCounterLow', follow: 'cw' },
    { st: 1, text: '모터', pos: [0.1, 2.68, 0.2], scale: 0.6, tip: 'tipMotor' },
    { st: 1, text: '브레이크', pos: [0.14, 2.02, 0.4], scale: 0.6, tip: 'tipBrake' },
    { st: 1, text: '모터가 돌리려는 쪽', pos: [-1.0, 3.16, 0.22], scale: 0.55, tip: null },
    { st: 1, text: '홈 바퀴가 도는 쪽', pos: [0.95, 2.9, 0.22], scale: 0.55, tip: null },
    { st: 1, text: '탈것과 사람의 무게', pos: [1.66, 1.86, 0.12], scale: 0.55, tip: null },
    { st: 1, text: '균형추의 무게', pos: [1.66, 1.44, 0.12], scale: 0.55, tip: null },
    { st: 1, text: '모터가 맡는 차이', pos: [1.66, 1.02, 0.12], scale: 0.55, tip: null },
    { st: 2, text: '홈 바퀴', pos: [-0.52, 3.2, 0.15], scale: 0.36, tip: 'tipWheelA' },
    { st: 2, text: '줄을 벌리는 바퀴', pos: [0.98, 2.62, 0.1], scale: 0.36, tip: 'tipWheelB' },
    { st: 2, text: '쇠줄', pos: [0.62, 2.92, 0.1], scale: 0.36, tip: 'tipRopeMid' },
    { st: 2, text: '브레이크', pos: [0.08, 2.32, 0.2], scale: 0.36, tip: 'tipBrake' },
    { st: 2, text: '탈것 쪽 줄의 힘', pos: [-0.68, 2.32, 0.25], scale: 0.36, tip: null },
    { st: 2, text: '균형추 쪽 줄의 힘', pos: [0.92, 2.32, 0.25], scale: 0.36, tip: null }
  ];
  // 승강장 문의 지시선 자리: 위층 앞쪽 문짝의 앞쪽 끝면(문과 함께 움직인다)
  makeTip(doorUp.front, 'tipDoorUp', -1.025, 1.7, 0.302);
  const tagWraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = named(new THREE.Group(), `tagWrap_${d.st}_${d.text}`);
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.tip === null ? noLeader : d.tip));
    w.position.set(...d.pos);
    w.scale.set(d.scale, d.scale, 1);
    tagRoot.add(w);
    tagWraps.push(w);
  }

  const tagTorque = TAGS.findIndex((d) => d.text === '모터가 돌리려는 쪽');
  const tagTurn = TAGS.findIndex((d) => d.text === '홈 바퀴가 도는 쪽');

  // ───────────── 상태와 한 장면 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  const PEOPLE0 = 2;
  let ctlPeople = PEOPLE0;
  const pose: K.PersonPose = { x: 0, y: 0, s: 0 };
  const rp = [0, 0, 0];
  const mtx = new THREE.Matrix4();
  const q0 = new THREE.Quaternion();
  const pv = new THREE.Vector3();
  const sv = new THREE.Vector3();
  const cur = { c: 0, h: 0, dir: 0, n: 2, mCar: 1040, diff: -210, mode: 0 as 0 | 1 | 2 | 3, oCar: 0 };
  // 자동↔조작·사람 수가 바뀔 때는 실제 시계로 부드럽게 잇는다(사람이 갑자기 나타나거나 막대가 건너뛰지 않게). 첫 움직임 전에는 바로 쓴다.
  const nowS = (): number => performance.now() / 1000;
  let started = false;
  let lastS = nowS();
  let raf = 0;
  let bl = 0; // 0 자동 ~ 1 조작(0.5초)
  let blT = 0;
  let effT = PEOPLE0; // 마지막으로 조작한 사람 수(자동으로 돌아가는 동안도 이 값에서 섞어 간다)
  let eff = PEOPLE0; // 조작 사람 수의 화면 값(초당 20명까지)
  const seatSc = new Array<number>(10).fill(0);
  const stepTo = (v: number, to: number, d: number): number => (to > v ? Math.min(to, v + d) : Math.max(to, v - d));
  const seatTarget = (k: number): number => (manual && k < ctlPeople ? 1 : 0);
  const animStep = (): void => {
    const now = nowS();
    const dtR = Math.min(0.1, Math.max(0, now - lastS));
    lastS = now;
    bl = stepTo(bl, blT, dtR / 0.5);
    eff = stepTo(eff, effT, 20 * dtR);
    for (let k = 0; k < 10; k++) seatSc[k] = stepTo(seatSc[k]!, seatTarget(k), dtR / 0.4);
  };
  const animSettled = (): boolean => {
    if (bl !== blT || eff !== effT) return false;
    for (let k = 0; k < 10; k++) if (seatSc[k] !== seatTarget(k)) return false;
    return true;
  };
  const snapAnim = (): void => {
    bl = blT;
    eff = effT;
    for (let k = 0; k < 10; k++) seatSc[k] = seatTarget(k);
  };

  const setPerson = (i: number, x: number, y: number, z: number, s: number): void => {
    mtx.compose(pv.set(x - PX0, y - PY0, z), q0, sv.setScalar(s <= 0.001 ? 0.0001 : s));
    peopleBody.setMatrixAt(i, mtx);
    peopleHead.setMatrixAt(i, mtx);
  };

  const apply = (): void => {
    const c = K.mod(tm, K.T);
    const h = K.hOf(tm);
    const dir = K.dirOf(tm);
    animStep();
    // 글(notes)은 정한 사람 수로, 그림(막대·화살표·사람)은 부드럽게 이어진 값(nV)으로. 자동일 때는 둘이 같다.
    const n = manual ? ctlPeople : K.nAuto(c);
    const nV = K.nAuto(c) * (1 - bl) + eff * bl;
    const mCarV = K.M_EMPTY + K.M_PERSON * nV;
    const diffV = mCarV - K.M_COUNTER;
    const modeV = K.motorMode(diffV, dir);
    cur.c = c;
    cur.h = h;
    cur.dir = dir;
    cur.n = n;
    cur.mCar = K.mCarOf(n);
    cur.diff = K.diffOf(n);
    cur.mode = K.motorMode(cur.diff, dir);

    car.position.y = h;
    counter.position.y = -h;
    wheelA.rotation.z = K.rotA(h);
    wheelB.rotation.z = K.rotB(h);
    // 양 끝의 세로 줄
    const L1 = K.leftLen(h);
    const L5 = K.rightLen(h);
    for (let i = 0; i < 3; i++) {
      ropeCarSide[i]!.scale.y = L1;
      ropeCarSide[i]!.position.y = K.CAR_TIE_Y + h + L1 / 2;
      ropeCwSide[i]!.scale.y = L5;
      ropeCwSide[i]!.position.y = K.CW_TOP_Y - h + L5 / 2;
    }
    // 줄의 주황 점
    for (let i = 0; i < K.MARK_N; i++) {
      const s = K.MARK_S[i]!;
      K.ropeAt(s, h, rp);
      mtx.compose(pv.set(rp[0]!, rp[1]!, K.markZ(s, h)), q0, sv.setScalar(1));
      marks.setMatrixAt(i, mtx);
    }
    marks.instanceMatrix.needsUpdate = true;

    // 문
    const oB = K.oBOf(c);
    const oT = K.oTOf(c);
    const oC = K.carDoorOf(h, c);
    cur.oCar = oC;
    doorLow.front.position.z = 0.3 * oB;
    doorLow.back.position.z = -0.3 * oB;
    doorUp.front.position.z = 0.3 * oT;
    doorUp.back.position.z = -0.3 * oT;
    carDoorF.position.z = 0.3 * oC;
    carDoorB.position.z = -0.3 * oC;
    // 브레이크(풀릴 때 신발과 막대가 0.015 내려간다)
    brakeGroup.position.y = -K.SHOE_TRAVEL * K.brakeOf(c);

    // 사람
    // 자동 사람은 조작으로 섞이는 만큼 작아지고(조작 중에는 숨김), 조작 사람은 탈것 안의 자리에서 커진다
    for (let i = 0; i < 4; i++) {
      K.personPose(i, c, h, pose);
      setPerson(i, pose.x, pose.y, K.PERSON_Z[i]!, pose.s * (1 - bl));
    }
    for (let k = 0; k < 10; k++) {
      const j = k % 5;
      setPerson(4 + k, -0.8 + 0.16 * j, 0.26 + h, k < 5 ? 0.12 : -0.14, seatSc[k]!);
    }
    peopleBody.instanceMatrix.needsUpdate = true;
    peopleHead.instanceMatrix.needsUpdate = true;

    // 승강장 바깥쪽은 조작 중 1단계에서만 숨긴다
    landingOuter.visible = !(manual && stage === 1);

    // 무게 판
    if (stage === 1) {
      carBar.scale.x = Math.max(0.001, mCarV * K.BAR_PER_KG);
      cwBar.scale.x = Math.max(0.001, K.M_COUNTER * K.BAR_PER_KG);
      const ad = Math.abs(diffV);
      diffBar.visible = ad >= 0.1;
      diffBar.scale.x = Math.max(0.001, ad * K.BAR_PER_KG);
      diffMat.color.set(modeV === 0 ? 0x9aa3ab : modeV === 2 ? RED : modeV === 3 ? GREEN : 0x9aa3ab);
      // 모터가 돌리려는 쪽(diff 의 부호)과 실제로 도는 쪽(dir)을 따로 보인다
      const ts = K.torqueSign(diffV);
      torqueArrow.grp.visible = dir !== 0 && ts !== 0;
      torqueArrow.cw.visible = ts > 0;
      torqueArrow.ccw.visible = ts < 0;
      turnArrow.grp.visible = dir !== 0;
      turnArrow.cw.visible = dir > 0;
      turnArrow.ccw.visible = dir < 0;
      // 화살표가 없을 때는 그 이름표도 숨긴다
      tagWraps[tagTorque]!.visible = torqueArrow.grp.visible;
      tagWraps[tagTurn]!.visible = turnArrow.grp.visible;
    }
    // 줄의 힘(2단계, 자동의 현재 사람 수)
    if (stage === 2) {
      setStraight(tensCar, mCarV * K.ARROW_PER_KG);
      setStraight(tensCw, K.M_COUNTER * K.ARROW_PER_KG);
    }

    // 움직이는 이름표
    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      if (d.follow === undefined) continue;
      tagWraps[i]!.position.y = d.pos[1] + (d.follow === 'car' ? h : -h);
    }
  };

  /** 첫 움직임 전이면 바로, 아니면 이음이 끝날 때까지 장면을 다시 그린다(정지 중에도 이어지도록) */
  const settle = (): void => {
    if (!started) {
      snapAnim();
      return;
    }
    if (raf === 0 && typeof requestAnimationFrame === 'function') {
      const step = (): void => {
        raf = 0;
        apply();
        if (!animSettled()) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    board.visible = stage === 1;
    torqueArrow.grp.visible = stage === 1;
    turnArrow.grp.visible = stage === 1;
    tensCar.grp.visible = stage === 2;
    tensCw.grp.visible = stage === 2;
    for (let k = 0; k < TAGS.length; k++) tagWraps[k]!.visible = TAGS[k]!.st === stage;
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const MODE_TEXT = ['브레이크가 잡고 있어요', '두 무게가 같아요', '무거운 쪽을 끌어올려요', '무거운 쪽이 너무 빨라지지 않게 잡아요'];
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage === 0) {
      const pct = `${Math.round((100 * cur.h) / K.H_MAX)}%`;
      out.push({
        label: '지금',
        value:
          cur.dir > 0 ? '탈것은 위로, 균형추는 아래로' : cur.dir < 0 ? '탈것은 아래로, 균형추는 위로' : cur.oCar > 0.01 ? '브레이크가 잡은 채 문이 열려 있음' : '브레이크가 잡고 있음'
      });
      out.push({ label: '탈것이 움직인 거리', value: pct });
      out.push({ label: '균형추가 반대로 움직인 거리', value: pct });
      if (manual) out.push({ label: '탄 사람(조작)', value: `${cur.n}명, ${cur.mCar} kg · 타고 내리는 장면은 뺐어요` });
    } else if (stage === 1) {
      out.push({ label: '탈것과 사람', value: `${cur.mCar} kg (사람 ${cur.n}명)` });
      out.push({ label: '균형추', value: `${K.M_COUNTER} kg` });
      out.push({ label: '무게의 차이', value: `${Math.abs(cur.diff)} kg` });
      out.push({ label: '모터가 하는 일', value: MODE_TEXT[cur.mode]! });
    } else {
      const r = K.ratioOf(cur.mCar);
      out.push({ label: '양쪽 줄의 힘의 비', value: `${r.toFixed(2)} : 1` });
      if (manual) out.push({ label: '탄 사람(조작)', value: `${cur.n}명, ${cur.mCar} kg` });
      out.push({ label: '이 모형에서 미끄러지기 시작하는 한계', value: '1.59 : 1' });
    }
    const principle = [
      '한 줄의 전체 길이는 거의 일정해요. 탈것 쪽 줄이 짧아지는 만큼 균형추 쪽 줄이 길어져요. 홈 바퀴는 감아 모으지 않고 줄을 마찰로 움직여요.',
      '균형추는 최대 짐의 일부까지 맞추므로 빈 탈것보다 무거워요. 빈 탈것이 올라갈 때는 균형추가 내려가려 하고 모터가 잡아요. 반대로 사람이 많으면 탈것을 올릴 때 모터가 힘을 주어 끌어요.',
      '줄이 홈 바퀴를 누르면 마찰이 생겨요. 감은 각이 크면 더 큰 힘의 차이를 버틸 수 있어요. 줄을 벌리는 바퀴는 두 줄의 거리를 알맞게 하지만 감은 각을 줄여요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '문에 기대지 마세요. 승강기가 멈추거나 문이 끼었을 때 억지로 열거나 빠져나오지 마세요. 비상 통화 단추를 누르고 도움을 기다리세요.' });
    const memo2 = [
      '줄식 승강기에는 너무 빨리 내려갈 때 알아채는 조속기와, 레일을 잡아 탈것을 멈추는 비상 정지 장치가 따로 있어요. 줄이 끊어졌을 때를 대비한 장치이기도 해요. 이 그림에서는 생략했어요.',
      '일정한 빠르기에서 마찰과 줄의 무게를 뺀 차이예요. 빨라지거나 느려질 때는 더 큰 힘이 필요할 수 있어요. 잡아 줄 때 모터가 발전기처럼 일할 수 있지만, 전기를 다시 쓰는 장치가 없는 승강기는 열로 바꿔요.',
      '마찰 한계는 마찰값 0.20과 감은 각 133°로 정한 모형이에요. 실제는 홈의 모양, 줄의 종류와 움직임에 따라 달라요. 파란색과 주황색 화살표의 길이는 양쪽 줄의 힘을 비교해요.'
    ];
    out.push({ label: '메모', value: memo2[stage]! });
    out.push({
      label: '메모',
      value:
        stage === 1
          ? '빈 탈것 900 kg, 최대 짐 700 kg, 균형추 1250 kg으로 정했어요. 정원 10명도 이 모형에서 정한 값이에요. 승강기마다 값이 달라요. 조작 중에는 타고 내리는 장면을 뺐어요.'
          : '기계실, 줄을 1:1로 거는 방법, 둥근 쇠줄을 골랐어요. 2:1 걸이나 벨트를 쓰는 승강기도 많아요. 앞벽과 앞쪽 레일을 빼고 부품의 거리를 바꿨어요.'
    });
    return out;
  };

  const views = [
    { pos: [0.55, 2.2, 5.25] as [number, number, number], target: [-0.28, 1.66, 0] as [number, number, number] },
    { pos: [0.62, 2.1, 5.35] as [number, number, number], target: [0.42, 1.68, 0] as [number, number, number] },
    { pos: [0.45, 2.85, 2.55] as [number, number, number], target: [0.12, 2.66, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '오르내리기', hint: '탈것이 올라가는 만큼 균형추가 내려와요. 멈추면 브레이크가 잡고 나서 문이 열려요.', view: views[0]! },
      { id: 'balance', label: '모터가 맡는 차이', hint: '사람 수를 바꿔 보세요. 빨간 화살표와 남색 화살표가 반대이면 모터가 빠르기를 잡아 줘요.', view: views[1]! },
      { id: 'traction', label: '줄과 마찰', hint: '줄의 주황 점과 바퀴가 함께 움직여요. 양쪽 줄의 힘이 달라도 마찰이 미끄러지지 않게 해요.', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'people', label: '사람 수(한 사람을 70 kg으로 정함)', min: 0, max: 10, step: 1, value: PEOPLE0, unit: '명' }],
    presets: [
      { label: '빈 탈것', values: { people: 0 } },
      { label: '같은 무게', values: { people: 5 } },
      { label: '정원', values: { people: 10 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'people') return;
      const v = Math.max(0, Math.min(10, Math.round(value)));
      if (!manual && bl === 0) eff = v;
      manual = true;
      ctlPeople = v;
      effT = v;
      blT = 1;
      settle();
      apply();
    },
    resetControls(): void {
      manual = false;
      ctlPeople = PEOPLE0;
      blT = 0;
      settle();
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      started = true;
      tm += dt * speed;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      if (raf !== 0 && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      raf = 0;
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
