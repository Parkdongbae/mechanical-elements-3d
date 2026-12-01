// 024 손떨림 보정 — 카메라 몸통이 기울면 빛이 센서의 다른 곳에 닿는다. 보정을 켜면 렌즈를 몸통에서 보아 기운 쪽의 반대로 f·tanθ 만큼 옮겨 빛이 센서의 같은 곳에 머문다.
// 설계표 docs/modern100-sheets/024.md · 식은 kit/k024.ts. 모든 움직임은 시각 t 만의 닫힌 식이다(조작 값도 같다).
// 그룹: yaw(위치 P, rotation.y = ψ) → pitch(rotation.z = −θ) → 몸통. 로컬 −x 가 카메라 앞. 바깥 빛은 늘 세계의 +x 로 온다.
// 렌즈는 가는 줄 넷에 매달려 있고(렌즈 틀의 자석이 코일과 서로 미는 힘으로 움직인다), 줄은 양 끝이 붙은 채 기울어진다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glass, glow, paint, plastic, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, roundedRect, shapeFrom, tint } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k024';
import { boxGeo, cylGeo, named } from '../kit/k001b';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const GREEN = 0x2fae5a;
const YELLOW = 0xffc928;
const PURPLE = 0x7a4fd0;
const ORANGE = 0xf08c1e;
const BLUE = 0x2f7fd8;
const N_RED = 0xd8503f;
const S_BLUE = 0x3f7fd0;
const RAY = 0x16a9dc;

const box = (b: K.Box): THREE.BufferGeometry => boxGeo(b[0], b[1], b[2], b[3], b[4], b[5]);
const boxMesh = (b: K.Box, mat: THREE.Material, name: string): THREE.Mesh => named(mesh(box(b), mat), name);

/** yz 단면 모양(shape 의 X = −z, Y = y)을 x0~x1 로 압출한다 */
function plateX(shape: THREE.Shape, x0: number, x1: number, seg = 24): THREE.BufferGeometry {
  const g = extrude(shape, x1 - x0, 0, seg);
  g.rotateY(Math.PI / 2); // x' = 압출, z' = −X
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}
const rectPts = (hy: number, hz: number): [number, number][] => [[-hz, -hy], [hz, -hy], [hz, hy], [-hz, hy]];

/** 지시선이 닿는 자리: 눈에 보이는 부품의 면 위에 놓는 보이지 않는 작은 삼각형(부품의 자식) */
const tipGeo = (): THREE.BufferGeometry => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3));
const tipMat = new THREE.MeshBasicMaterial({ visible: false });
function tipOn(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const t = named(new THREE.Mesh(tipGeo(), tipMat), name);
  t.position.set(x, y, z);
  t.castShadow = false;
  t.receiveShadow = false;
  parent.add(t);
  return t;
}

/** 화살표 한 개(로컬 +x 로 0 에서 시작). 막대는 scale.x, 원뿔은 위치·크기로 길이에 맞춘다. 깊이 검사를 끄고 나중에 그린다 */
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
  coneL0: number;
}
function makeArrow(mat: THREE.Material, name: string, parent: THREE.Object3D, rod = 0.016, coneR = 0.045, coneL = 0.09): Arrow {
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.CylinderGeometry(rod, rod, 1, 10);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(coneR, coneL, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(coneL / 2, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  for (const m of [shaft, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  parent.add(grp);
  return { grp, shaft, head, coneL0: coneL };
}
const X1 = new THREE.Vector3(1, 0, 0);
const dirTmp = new THREE.Vector3();
/** 시작점 (x, y, z)에서 방향 (dx, dy, dz)(단위)로 길이 len */
function putArrow(a: Arrow, x: number, y: number, z: number, dx: number, dy: number, dz: number, len: number): void {
  a.grp.position.set(x, y, z);
  a.grp.quaternion.setFromUnitVectors(X1, dirTmp.set(dx, dy, dz));
  const cl = Math.min(a.coneL0, 0.55 * len);
  const sl = len - cl;
  a.shaft.scale.x = Math.max(0.001, sl);
  a.head.position.x = sl;
  a.head.scale.setScalar(cl / a.coneL0);
}

export default function buildD024(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 4.2));

  // ───────────── 재질 ─────────────
  const matBody = paint(0x4f6678);
  const matBench = paint(0x8a97a3, { roughness: 0.55, metalness: 0.2 });
  const matPhoto = paint(0x1d2a36, { roughness: 0.5, metalness: 0 });
  const matBoard = paint(0x2f8a52);
  const matSensorFace = paint(0x202b38);
  const matBlock = paint(0x39434d);
  const matChip = paint(0x26303c);
  const matHolder = plastic(0x39434d, { grain: false });
  const matPost = plastic(0x23262b, { grain: false });
  const matFrame = paint(0xf2c230);
  const matWire = new THREE.MeshStandardMaterial({ color: 0x9fb3c4, roughness: 0.4, metalness: 0.6 });
  const matSignal = glow(YELLOW, 0.8);
  const matMag = paint(0xffffff, { roughness: 0.45 });
  matMag.vertexColors = true;
  const coilMat = (c: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0, roughness: 0.5, metalness: 0.1 });
  const matCoilV = coilMat(ORANGE);
  const matCoilH = coilMat(BLUE);
  const aMat = (c: number): THREE.MeshStandardMaterial => {
    const m = glow(c, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    return m;
  };
  const arrPurple = aMat(PURPLE);
  const arrGreen = aMat(GREEN);
  const arrYellow = aMat(YELLOW);
  const rayMat = new THREE.MeshBasicMaterial({ color: RAY, depthTest: false, depthWrite: false, toneMapped: false });
  const spotGreen = new THREE.MeshBasicMaterial({ color: 0x2fae5a, depthTest: false, depthWrite: false, toneMapped: false });
  const spotRed = new THREE.MeshBasicMaterial({ color: 0xe03a2e, depthTest: false, depthWrite: false, toneMapped: false });
  const crossMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, depthWrite: false, toneMapped: false });

  // ───────────── 시험대 · 몸통 그룹 ─────────────
  const yaw = named(new THREE.Group(), 'yaw');
  yaw.position.set(K.PX, K.PY, 0);
  g.add(yaw);
  const pitch = named(new THREE.Group(), 'pitch');
  yaw.add(pitch);

  const turntable = named(mesh(cylGeo('y', 0.5, -1.24, -1.18, 0, 0, 48), matBench), 'turntable');
  yaw.add(turntable);
  yaw.add(
    named(mesh(merge([boxGeo(-0.08, 0.08, -1.18, -1.12, -1.16, 0.1), boxGeo(-0.08, 0.08, -1.12, 0.1, -1.16, -1.08)]), matBench), 'testArm')
  );
  pitch.add(named(mesh(cylGeo('z', 0.04, -1.08, -1.0, 0, 0, 24), steel()), 'pivotPin'));

  // ───────────── 카메라 몸통 ─────────────
  pitch.add(boxMesh(K.boxes.bottomWall, matBody, 'bottomWall'), boxMesh(K.boxes.farWall, matBody, 'farWall'), boxMesh(K.boxes.topFront, matBody, 'topFront'));
  const topRear = boxMesh(K.boxes.topRear, matBody, 'topRear');
  const sideCover = boxMesh(K.boxes.sideCover, matBody, 'sideCover');
  const rearWall = boxMesh(K.boxes.rearWall, matBody, 'rearWall');
  pitch.add(topRear, sideCover, rearWall);
  {
    const fs = shapeFrom(rectPts(0.95, 0.95));
    fs.holes.push(circlePath(0, 0, 0.45));
    pitch.add(named(mesh(plateX(fs, -2.1, -2.05, 40), matBody), 'frontWall'));
  }

  // 이미지 센서
  const sensorG = named(new THREE.Group(), 'sensor');
  pitch.add(sensorG);
  sensorG.add(boxMesh(K.boxes.sensorFront, matSensorFace, 'sensorFront'), boxMesh(K.boxes.sensorBoard, matBoard, 'sensorBoard'), boxMesh(K.boxes.sensorBlock, matBlock, 'sensorBlock'));
  // 십자선은 깊이 검사를 꺼서 그리므로 1단계에서만 보인다(닫힌 몸통을 뚫고 보이지 않게)
  const crossG = named(new THREE.Group(), 'sensorCrossG');
  sensorG.add(crossG);
  {
    // 십자선: 센서 앞면의 가운데(z 가로 줄, y 세로 줄) 길이 0.22, 폭 0.012
    const horiz = boxGeo(-0.004, 0, -0.006, 0.006, -0.11, 0.11);
    const vert = boxGeo(-0.004, 0, -0.11, 0.11, -0.006, 0.006);
    const cm = named(mesh(merge([horiz, vert]), crossMat), 'sensorCross');
    cm.castShadow = false;
    cm.receiveShadow = false;
    cm.renderOrder = 9;
    cm.userData.noAO = true;
    crossG.add(cm);
  }
  // 흔들림 센서와 제어 칩
  const gyroG = named(new THREE.Group(), 'gyro');
  pitch.add(gyroG);
  const gyroBoard = boxMesh(K.boxes.gyroBoard, matBoard, 'gyroBoard');
  const gyroChips = named(mesh(merge([box(K.boxes.gyroChip1), box(K.boxes.gyroChip2)]), matChip), 'gyroChips');
  gyroG.add(gyroBoard, gyroChips);
  // 신호 전선: 흔들림 센서 → 코일 틀 뒷면(x −1.36 에 닿게 중심 x −1.348) → 세로 코일의 아래 받침 쪽
  {
    const r = 0.012;
    const xw = -1.348;
    const a = cylGeo('x', r, xw, -0.6, -0.9, 0.4, 12);
    const b = cylGeo('z', r, 0, 0.4, xw, -0.9, 12);
    const j = new THREE.SphereGeometry(r, 12, 8);
    j.translate(xw, -0.9, 0.4);
    pitch.add(named(mesh(merge([a, b, j]), matSignal), 'signalWire'));
  }
  // 코일 틀(한 메시) · 코일 넷
  {
    const ring = shapeFrom(rectPts(0.95, 0.95));
    ring.holes.push(shapeFrom(rectPts(0.86, 0.86)));
    const tabs: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      tabs.push(boxGeo(-1.4, -1.36, s > 0 ? 0.66 : -0.86, s > 0 ? 0.86 : -0.66, -0.05, 0.05));
      tabs.push(boxGeo(-1.4, -1.36, -0.05, 0.05, s > 0 ? 0.66 : -0.86, s > 0 ? 0.86 : -0.66));
    }
    pitch.add(named(mesh(merge([plateX(ring, -1.4, -1.36), ...tabs]), matHolder), 'coilHolder'));
    const coilGeo = (hy: number, hz: number, cy: number, cz: number): THREE.BufferGeometry => {
      const s = roundedRect(-hz, -hy, hz, hy, 0.035);
      s.holes.push(roundedRect(-(hz - 0.05), -(hy - 0.05), hz - 0.05, hy - 0.05, 0.01));
      const geo = plateX(s, -1.44, -1.4);
      geo.translate(0, cy, cz);
      return geo;
    };
    pitch.add(
      named(mesh(coilGeo(0.155, 0.25, 0.57, 0), matCoilV), 'coilV_up'),
      named(mesh(coilGeo(0.155, 0.25, -0.57, 0), matCoilV), 'coilV_dn'),
      named(mesh(coilGeo(0.25, 0.155, 0, 0.57), matCoilH), 'coilH_near'),
      named(mesh(coilGeo(0.25, 0.155, 0, -0.57), matCoilH), 'coilH_far')
    );
  }
  // 줄 받침 넷
  const postDefs: { name: string; y0: number; y1: number; z: number }[] = [
    { name: 'wirePost_up_far', y0: 0.66, y1: 0.95, z: -0.7 },
    { name: 'wirePost_up_near', y0: 0.66, y1: 0.95, z: 0.7 },
    { name: 'wirePost_dn_far', y0: -0.95, y1: -0.66, z: -0.7 },
    { name: 'wirePost_dn_near', y0: -0.95, y1: -0.66, z: 0.7 }
  ];
  const posts: Record<string, THREE.Mesh> = {};
  for (const p of postDefs) {
    posts[p.name] = boxMesh([-0.9, -0.82, p.y0, p.y1, p.z - 0.04, p.z + 0.04], matPost, p.name);
    pitch.add(posts[p.name]!);
  }

  // ───────────── 렌즈 묶음(렌즈 틀 · 렌즈 · 자석 넷) ─────────────
  const lensGroup = named(new THREE.Group(), 'lensGroup');
  lensGroup.position.set(-K.F, 0, 0);
  pitch.add(lensGroup);
  {
    const fs = shapeFrom(rectPts(0.84, 0.84));
    fs.holes.push(circlePath(0, 0, 0.3));
    lensGroup.add(named(mesh(plateX(fs, -0.04, 0.04, 48), matFrame), 'lensFrame'));
    // 렌즈: 겉면 x = ±(0.015 + 0.045·(1 − (r/0.30)²)) 의 닫힌 회전체(축 x)
    const prof: [number, number][] = [];
    const NR = 12;
    for (let i = 0; i <= NR; i++) {
      const r = (0.3 * i) / NR;
      prof.push([r, -(0.015 + 0.045 * (1 - (r / 0.3) ** 2))]);
    }
    for (let i = NR; i >= 0; i--) {
      const r = (0.3 * i) / NR;
      prof.push([r, 0.015 + 0.045 * (1 - (r / 0.3) ** 2)]);
    }
    const lg = lathe(prof, 48);
    lg.rotateZ(-Math.PI / 2); // 축 y → x
    const lensMesh = named(mesh(lg, glass(0x78d2fa, 0.45)), 'lens');
    lensMesh.castShadow = false;
    lensGroup.add(lensMesh);
    // 자석: x 0.04~0.12. 둘 다 +y(세로용)·+z(가로용) 쪽 반이 N(빨강), 반대쪽 반이 S(파랑)
    const mx = (y0: number, y1: number, z0: number, z1: number, c: number): THREE.BufferGeometry => tint(boxGeo(0.04, 0.12, y0, y1, z0, z1), c);
    // 설계표는 z ±0.30 · y ±0.30 이지만 렌즈가 옮겨질 때 코일 끝이 자석 밖으로 0.02 나가므로(검산 3) 세로용 z ±0.32, 가로용 y ±0.33 으로 넓혔다
    const magV = (cy: number): THREE.BufferGeometry => merge([mx(cy, cy + 0.25, -0.32, 0.32, N_RED), mx(cy - 0.25, cy, -0.32, 0.32, S_BLUE)]);
    const magH = (cz: number): THREE.BufferGeometry => merge([mx(-0.33, 0.33, cz, cz + 0.25, N_RED), mx(-0.33, 0.33, cz - 0.25, cz, S_BLUE)]);
    lensGroup.add(
      named(mesh(magV(0.57), matMag), 'magnetV_up'),
      named(mesh(magV(-0.57), matMag), 'magnetV_dn'),
      named(mesh(magH(0.57), matMag), 'magnetH_near'),
      named(mesh(magH(-0.57), matMag), 'magnetH_far')
    );
  }
  const lensFrame = lensGroup.getObjectByName('lensFrame') as THREE.Mesh;

  // ───────────── 매다는 줄 넷(양 끝은 붙은 채 휜다) ─────────────
  const NS = K.WIRE_NS;
  const NA = K.WIRE_NA;
  interface Wire {
    mesh: THREE.Mesh;
    pos: Float32Array;
    nor: Float32Array;
    attrP: THREE.BufferAttribute;
    attrN: THREE.BufferAttribute;
    yi: number;
    zi: number;
  }
  const wires: Wire[] = [];
  const makeWire = (name: string, yi: number, zi: number): Wire => {
    const nv = (NS + 1) * NA + 2;
    const pos = new Float32Array(nv * 3);
    const nor = new Float32Array(nv * 3);
    const idx: number[] = [];
    for (let k = 0; k < NS; k++) {
      for (let a = 0; a < NA; a++) {
        const a1 = (a + 1) % NA;
        const p00 = k * NA + a;
        const p01 = k * NA + a1;
        const p10 = (k + 1) * NA + a;
        const p11 = (k + 1) * NA + a1;
        idx.push(p00, p01, p10, p01, p11, p10);
      }
    }
    const c0 = (NS + 1) * NA;
    const c1 = c0 + 1;
    for (let a = 0; a < NA; a++) {
      const a1 = (a + 1) % NA;
      idx.push(c0, a1, a); // 시작 끝(−T 쪽)
      idx.push(c1, NS * NA + a, NS * NA + a1); // 다른 끝(+T 쪽)
    }
    const geo = new THREE.BufferGeometry();
    const attrP = new THREE.BufferAttribute(pos, 3);
    const attrN = new THREE.BufferAttribute(nor, 3);
    geo.setAttribute('position', attrP);
    geo.setAttribute('normal', attrN);
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(nv * 2), 2));
    geo.setIndex(idx);
    geo.boundingSphere = new THREE.Sphere(v3(-1.2, yi, zi), 0.9);
    const m = named(new THREE.Mesh(geo, matWire), name);
    m.frustumCulled = false;
    m.castShadow = false;
    pitch.add(m);
    const w: Wire = { mesh: m, pos, nor, attrP, attrN, yi, zi };
    wires.push(w);
    return w;
  };
  const wireUpFar = makeWire('wire_up_far', 0.7, -0.7);
  const wireUpNear = makeWire('wire_up_near', 0.7, 0.7);
  const wireDnFar = makeWire('wire_dn_far', -0.7, -0.7);
  const wireDnNear = makeWire('wire_dn_near', -0.7, 0.7);
  void wireUpFar;
  void wireUpNear;
  void wireDnFar;
  const setWire = (w: Wire, ly: number, lz: number): void => {
    const dxdv = K.WIRE_X1 - K.WIRE_X0;
    const R = K.WIRE_R;
    for (let k = 0; k <= NS; k++) {
      const v = k / NS;
      const sh = K.wireShift(v);
      const sd = K.wireShiftD(v);
      const cx = K.WIRE_X0 + v * dxdv;
      const cy = w.yi + ly * sh;
      const cz = w.zi + lz * sh;
      // 접선(줄의 기울기로 다시 계산)
      let tx = dxdv;
      let ty = ly * sd;
      let tz = lz * sd;
      const tl = Math.hypot(tx, ty, tz);
      tx /= tl;
      ty /= tl;
      tz /= tl;
      // u = y 축에서 접선 성분을 뺀 것, wv = T × u
      let ux = -tx * ty;
      let uy = 1 - ty * ty;
      let uz = -tz * ty;
      const ul = Math.hypot(ux, uy, uz);
      ux /= ul;
      uy /= ul;
      uz /= ul;
      const wx = ty * uz - tz * uy;
      const wy = tz * ux - tx * uz;
      const wz = tx * uy - ty * ux;
      for (let a = 0; a < NA; a++) {
        const ph = (Math.PI * 2 * a) / NA;
        const c = Math.cos(ph);
        const s = Math.sin(ph);
        const nx = c * ux + s * wx;
        const ny = c * uy + s * wy;
        const nz = c * uz + s * wz;
        const o = (k * NA + a) * 3;
        w.pos[o] = cx + R * nx;
        w.pos[o + 1] = cy + R * ny;
        w.pos[o + 2] = cz + R * nz;
        w.nor[o] = nx;
        w.nor[o + 1] = ny;
        w.nor[o + 2] = nz;
      }
      if (k === 0 || k === NS) {
        const o = ((NS + 1) * NA + (k === 0 ? 0 : 1)) * 3;
        const sg = k === 0 ? -1 : 1;
        w.pos[o] = cx;
        w.pos[o + 1] = cy;
        w.pos[o + 2] = cz;
        w.nor[o] = sg * tx;
        w.nor[o + 1] = sg * ty;
        w.nor[o + 2] = sg * tz;
      }
    }
    w.attrP.needsUpdate = true;
    w.attrN.needsUpdate = true;
  };
  // 줄 이름표가 닿는 자리: 아래 +z 줄의 v = 0.55 위치(줄을 따라 움직인다)
  const wireTip = tipOn(wireDnNear.mesh, 'wireTip', 0, 0, 0);
  const WIRE_TIP_V = 0.55;

  // ───────────── 사진 ─────────────
  // 설계표는 y 2.06~2.98 이지만 보정을 끈 사진의 점이 판 아래로 0.07 삐져나와(검산 7) 아래로 0.11, 위로 0.02 넓혔다
  const photoPanel = boxMesh([-2.14, -0.94, 1.95, 3.0, -0.5, -0.46], matPhoto, 'photo');
  const photoPole = boxMesh([-1.58, -1.5, 0.18, 1.95, -0.5, -0.46], matBench, 'photoPole');
  g.add(photoPanel, photoPole);
  const heart = K.heartPoints();
  const NDOT = K.PHOTO_N * K.PHOTO_SAMPLES;
  const dotGeo = new THREE.CircleGeometry(0.023, 14);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0x9ce7ff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const dots = new THREE.InstancedMesh(dotGeo, dotMat, NDOT);
  dots.name = 'photoDots';
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.frustumCulled = false;
  dots.renderOrder = 6;
  dots.userData.noAO = true;
  setMM(dots, { kind: 'flow' });
  g.add(dots);

  // ───────────── 빛 · 빛점 ─────────────
  const rayGeo = new THREE.CylinderGeometry(0.009, 0.009, 1, 8);
  const makeRay = (name: string): THREE.Mesh => {
    const m = named(new THREE.Mesh(rayGeo, rayMat), name);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 7;
    m.frustumCulled = false;
    m.userData.noAO = true;
    setMM(m, { kind: 'flow' });
    g.add(m);
    return m;
  };
  const HS = [-0.24, 0, 0.24];
  const rayIn = HS.map((_h, i) => makeRay(`rayIn${i}`));
  const rayOut = HS.map((_h, i) => makeRay(`rayOut${i}`));
  const spot = named(new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), spotGreen), 'spot');
  spot.castShadow = false;
  spot.receiveShadow = false;
  spot.renderOrder = 9;
  spot.userData.noAO = true;
  setMM(spot, { kind: 'flow' });
  pitch.add(spot);

  // ───────────── 화살표 ─────────────
  const shakeArrow = makeArrow(arrPurple, 'shakeArrow', pitch);
  const forceV = makeArrow(arrGreen, 'lensForceV', pitch);
  const forceH = makeArrow(arrGreen, 'lensForceH', pitch);
  const curV = makeArrow(arrYellow, 'coilCurrentV', pitch, 0.012, 0.035, 0.07);
  const curH = makeArrow(arrYellow, 'coilCurrentH', pitch, 0.012, 0.035, 0.07);

  // ───────────── 이름표 ─────────────
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  interface Lab {
    w: THREE.Group;
    st: number;
    vis?: () => boolean;
  }
  const labs: Lab[] = [];
  const addTag = (parent: THREE.Object3D, st: number, text: string, pos: [number, number, number], k: number, target: THREE.Object3D | null, vis?: () => boolean): THREE.Group => {
    const w = named(new THREE.Group(), `tagWrap_${st}_${text}`);
    w.position.set(pos[0], pos[1], pos[2]);
    w.scale.setScalar(k);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? noLeader : target));
    parent.add(w);
    labs.push({ w, st, vis });
    return w;
  };
  /** 세계 좌표(θ = ψ = 0 때)를 몸통 로컬로 / 렌즈 묶음 로컬로 */
  const B = (x: number, y: number, z: number): [number, number, number] => [x - K.PX, y - K.PY, z];
  const Lc = (x: number, y: number, z: number): [number, number, number] => [x - K.PX + K.F, y - K.PY, z];

  // 지시선이 닿는 자리(모두 그 단계에서 눈에 보이는 부품의 면 위)
  const tipPhoto = tipOn(photoPanel, 'tipPhoto', -1.54, 2.93, -0.46);
  // 0단계 카메라는 몸통보다 조금 높을 뿐이라 윗면이 안 보인다 → 몸통의 가까운 옆면(sideCover)의 윗부분에 댄다
  const tipBodyTop = tipOn(sideCover, 'tipBodyTop', -0.3, 0.7, 1.0);
  const tipBench = tipOn(turntable, 'tipBench', 0, -1.21, 0.5);
  const tipFrame1 = tipOn(lensFrame, 'tipFrame1', 0, 0, 0.84);
  const tipFrame2 = tipOn(lensFrame, 'tipFrame2', 0.04, 0.55, -0.55);
  const coilUp = pitch.getObjectByName('coilV_up') as THREE.Mesh;
  const coilNear = pitch.getObjectByName('coilH_near') as THREE.Mesh;
  const tipCoilV1 = tipOn(coilUp, 'tipCoilV1', -1.42, 0.57, 0.25);
  const tipCoilV2 = tipOn(coilUp, 'tipCoilV2', -1.4, 0.44, 0.0);
  const tipCoilH2 = tipOn(coilNear, 'tipCoilH2', -1.4, 0.15, 0.7);
  const tipGyro = tipOn(gyroChips, 'tipGyro', -0.5, -0.83, 0.39);
  const tipSensor = tipOn(sensorG.getObjectByName('sensorBoard') as THREE.Mesh, 'tipSensor', 0.055, 0.25, 0.5);
  // 자석: 코일이 가리지 않는 자리 — 위쪽 세로 자석의 +z 쪽 끝(코일은 z ±0.25, 자석은 ±0.32). 뒤쪽에서 비스듬히 보면 코일의 끝을 지나 보인다
  const magUp = lensGroup.getObjectByName('magnetV_up') as THREE.Mesh;
  const tipMagnet = tipOn(magUp, 'tipMagnet', 0.12, 0.69, 0.31);
  const tipPost = tipOn(posts['wirePost_up_far']!, 'tipPost', -0.82, 0.8, -0.7);

  const shakeShown = (): boolean => shakeOn;
  // 0단계
  addTag(g, 0, '찍힌 사진', [-1.54, 3.13, -0.48], 0.75, tipPhoto);
  addTag(pitch, 0, '카메라 몸통', B(0.75, 2.72, 0), 0.8, tipBodyTop);
  addTag(g, 0, '손떨림 방향', [-0.95, 0.55, 1.0], 0.75, null, shakeShown);
  addTag(g, 0, '먼 곳에서 온 빛', [-1.55, 1.88, 0.1], 0.65, null);
  addTag(g, 0, '흔들기 시험대', [1.35, 0.12, 0.9], 0.65, tipBench);
  // 1단계
  addTag(g, 1, '찍힌 사진(번짐 3배)', [-1.5, 3.16, -0.48], 0.6, tipPhoto);
  addTag(lensGroup, 1, '떠 있는 렌즈', Lc(0.36, 1.4, 0.3), 0.5, tipFrame1);
  addTag(pitch, 1, '세로 코일', B(0.68, 2.22, 0.4), 0.5, tipCoilV1);
  addTag(pitch, 1, '렌즈를 매단 가는 줄', B(0.38, 0.95, 0.75), 0.45, wireTip);
  addTag(pitch, 1, '흔들림 센서', B(1.02, 0.62, 0.3), 0.5, tipGyro);
  addTag(pitch, 1, '이미지 센서', B(1.25, 2.0, 0.2), 0.5, tipSensor);
  addTag(g, 1, '손떨림 방향', [-1.15, 0.66, 0.1], 0.6, null, shakeShown);
  addTag(g, 1, '먼 곳에서 온 빛', [-1.5, 1.8, 0], 0.55, null);
  // 2단계
  addTag(lensGroup, 2, '떠 있는 렌즈', Lc(0, 1.38, 0), 0.38, tipFrame2);
  addTag(lensGroup, 2, '자석', [0.3, 0.74, 0.62], 0.38, tipMagnet);
  addTag(pitch, 2, '세로 코일', B(0.25, 2.28, 0.1), 0.38, tipCoilV2);
  addTag(pitch, 2, '가로 코일', B(0.25, 1.72, 0.85), 0.38, tipCoilH2);
  addTag(pitch, 2, '렌즈를 매단 가는 줄', B(0.6, 0.86, 0.45), 0.36, wireTip);
  addTag(pitch, 2, '줄을 붙든 받침', B(0.72, 2.28, -0.78), 0.34, tipPost);

  // ───────────── 상태 · 장면 ─────────────
  const cur = K.newOptics();
  const tmpO = K.newOptics();
  const ctl = { ois: 1 };
  let tm = 0;
  let stage = 0;
  let manual = false;
  let gNow = 1;
  let thNow = 0;
  let psNow = 0;
  let shakeOn = false;
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const tmpM = new THREE.Matrix4();
  const Y1 = new THREE.Vector3(0, 1, 0);
  const offX = new Float64Array(K.PHOTO_SAMPLES);
  const offY = new Float64Array(K.PHOTO_SAMPLES);

  /** 몸통 로컬 → g 로컬(= 세계). 빛은 세계 좌표라 yaw·pitch 행렬로 바꾼다 */
  const toWorld = (x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 => out.set(x, y, z).applyMatrix4(pitch.matrix).applyMatrix4(yaw.matrix);
  const setRay = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void => {
    dirTmp.copy(b).sub(a);
    const len = dirTmp.length();
    m.visible = len > 1e-4;
    if (!m.visible) return;
    dirTmp.multiplyScalar(1 / len);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(Y1, dirTmp);
    m.scale.set(1, len, 1);
  };
  const gAt = (t: number): number => (manual ? ctl.ois : K.gAuto(t));

  const apply = (): void => {
    const t = tm;
    thNow = K.thetaOf(t);
    psNow = K.psiOf(t);
    gNow = gAt(t);
    K.optics(thNow, psNow, gNow, cur);
    yaw.rotation.y = psNow;
    pitch.rotation.z = -thNow;
    yaw.updateMatrix();
    pitch.updateMatrix();

    // 렌즈와 줄
    lensGroup.position.set(-K.F, cur.ly, cur.lz);
    for (const w of wires) setWire(w, cur.ly, cur.lz);
    {
      const v = WIRE_TIP_V;
      const sh = K.wireShift(v);
      wireTip.position.set(K.WIRE_X0 + v * (K.WIRE_X1 - K.WIRE_X0), wireDnNear.yi + cur.ly * sh, wireDnNear.zi + cur.lz * sh + K.WIRE_R * 0.95);
    }

    // 보이기
    sideCover.visible = stage === 0;
    topRear.visible = stage <= 1;
    rearWall.visible = stage <= 1;
    sensorG.visible = stage <= 1;
    photoPanel.visible = stage <= 1;
    photoPole.visible = stage <= 1;
    dots.visible = stage <= 1;
    spot.visible = stage === 1;
    crossG.visible = stage === 1;
    for (const r of rayIn) r.visible = false;
    for (const r of rayOut) r.visible = false;

    // 빛(0·1단계)
    if (stage <= 1) {
      for (let i = 0; i < 3; i++) {
        toWorld(-K.F, cur.ly + HS[i]!, cur.lz, tmpA); // 렌즈 위의 점 A
        const ax = tmpA.x;
        const ay = tmpA.y;
        const az = tmpA.z;
        tmpA.set(-2.15, ay, az);
        tmpB.set(stage === 0 ? -0.75 : ax, ay, az);
        setRay(rayIn[i]!, tmpA, tmpB);
        if (stage === 1) {
          tmpA.set(ax, ay, az);
          toWorld(0, cur.ey, cur.ez, tmpB);
          setRay(rayOut[i]!, tmpA, tmpB);
        }
      }
    }
    // 센서의 빛점(1단계): 색은 보정 정도로만 정한다
    spot.position.set(-0.015, cur.ey, cur.ez);
    spot.material = gNow > 0.5 ? spotGreen : spotRed;

    // 사진(0·1단계): 최근 1초를 16번 나누어 각 시각의 보정값으로 센서의 상을 구한다
    if (stage <= 1) {
      for (let n = 0; n < K.PHOTO_SAMPLES; n++) {
        const tau = t - n / 15;
        K.optics(K.thetaOf(tau), K.psiOf(tau), gAt(tau), tmpO);
        offX[n] = K.BLUR * tmpO.ez;
        offY[n] = K.BLUR * tmpO.ey;
      }
      let i = 0;
      for (let j = 0; j < K.PHOTO_N; j++) {
        const hp = heart[j]!;
        for (let n = 0; n < K.PHOTO_SAMPLES; n++) {
          tmpM.makeTranslation(-1.54 + hp[0] + offX[n]!, 2.52 + hp[1] + offY[n]!, -0.448);
          dots.setMatrixAt(i++, tmpM);
        }
      }
      dots.instanceMatrix.needsUpdate = true;
    }

    // 손떨림 방향(보라): 움직이는 방향만 나타낸다(힘의 화살표가 아니다)
    const dth = K.dThetaOf(t) / K.DEG;
    shakeOn = stage <= 1 && Math.abs(dth) >= 1;
    shakeArrow.grp.visible = shakeOn;
    if (shakeOn) {
      const sg = dth > 0 ? 1 : -1;
      putArrow(shakeArrow, -2.16, -0.72, 0.4, 0, sg, 0, 0.28);
    }

    // 2단계: 렌즈가 받는 힘(초록) · 전류 방향(노랑) · 코일의 빛
    const ay = Math.abs(cur.ly);
    const az = Math.abs(cur.lz);
    const lenV = gNow >= 0.05 ? 0.32 * Math.min(1, ay / 0.084) : 0;
    const lenH = gNow >= 0.05 ? 0.32 * Math.min(1, az / 0.07) : 0;
    const showV = stage === 2 && lenV >= 0.08;
    const showH = stage === 2 && lenH >= 0.08;
    forceV.grp.visible = showV;
    forceH.grp.visible = showH;
    curV.grp.visible = showV;
    curH.grp.visible = showH;
    if (showV) {
      const sg = cur.ly > 0 ? 1 : -1; // 렌즈가 받는 힘은 렌즈가 옮겨진 쪽
      putArrow(forceV, -1.46, 0.57 + cur.ly, cur.lz, 0, sg, 0, lenV);
      const cz = -sg; // 전류의 부호는 −Ly
      putArrow(curV, -1.39, 0.7, -cz * 0.07, 0, 0, cz, 0.14);
    }
    if (showH) {
      const sg = cur.lz > 0 ? 1 : -1;
      putArrow(forceH, -1.46, cur.ly, 0.57 + cur.lz, 0, 0, sg, lenH);
      putArrow(curH, -1.39, -sg * 0.07, 0.7, 0, sg, 0, 0.14);
    }
    matCoilV.emissiveIntensity = 0.8 * Math.min(1, ay / 0.084);
    matCoilH.emissiveIntensity = 0.8 * Math.min(1, az / 0.07);

    for (const l of labs) l.w.visible = l.st === stage && (l.vis ? l.vis() : true);
  };

  const setStage = (n: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(n)));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.05) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '보정', value: gNow > 0.95 ? '켬' : gNow < 0.05 ? '끔' : '바꾸는 중' });
    const deg = thNow / K.DEG;
    out.push({ label: '카메라 앞쪽', value: deg > 0.1 ? `위로 ${deg.toFixed(1)}°` : deg < -0.1 ? `아래로 ${(-deg).toFixed(1)}°` : '거의 수평' });
    out.push({ label: '몸통에서 본 렌즈', value: cur.ly > 0.002 ? '위로 옮겨짐' : cur.ly < -0.002 ? '아래로 옮겨짐' : '위아래로 거의 가운데' });
    out.push({ label: '빛이 닿는 곳', value: Math.hypot(cur.ey, cur.ez) < 0.003 ? '센서 가운데' : '가운데에서 벗어남' });
    out.push({
      label: '원리',
      value:
        stage === 2
          ? '코일은 몸통에, 자석은 렌즈 틀에 붙어 있어요. 코일이 받는 힘과 반대쪽으로 렌즈의 자석이 힘을 받아요.'
          : '앞쪽이 위로 기울면 렌즈를 몸통에서 보아 아래로 옮겨요. 이 모형에서는 초점 거리 × tan(기울어진 각)만큼 옮겨요.'
    });
    out.push({ label: '메모', value: '카메라를 약 20배로 그리고 흔들림은 크고 느리게 보여 줘요. 사진의 번짐은 센서의 3배예요. 시험대가 손을 대신하고, 시험대 속 모터는 뺐어요.' });
    out.push({ label: '메모', value: '먼 곳을 찍는 렌즈 한 장의 그림이에요. 큰 카메라의 일부 렌즈만 옮기면 방향과 거리가 다를 수 있어요. 센서를 옮기거나 구슬로 받치는 방식도 있어요.' });
    out.push({ label: '메모', value: '보정할 수 있는 범위를 넘거나 물체가 움직이면 사진이 번질 수 있어요. 초점 맞춤 장치와 전선 일부는 뺐어요.' });
    return out;
  };

  const views = [
    { pos: [-2.35, 1.75, 5.35] as [number, number, number], target: [-0.1, 1.45, -0.1] as [number, number, number] },
    { pos: [0, 2.15, 5.75] as [number, number, number], target: [-0.12, 1.55, 0] as [number, number, number] },
    { pos: [2.65, 1.8, 1.98] as [number, number, number], target: [-0.05, 1.42, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '카메라는 계속 흔들려요. 보정이 켜졌을 때와 꺼졌을 때 하트 사진을 비교하세요.', view: views[0]! },
      { id: 'light', label: '빛이 닿는 곳', hint: '센서의 빛점을 보세요. 보정을 켜면 초록 점이 가운데에 머물고, 끄면 빨간 점이 움직여요.', view: views[1]! },
      { id: 'lens', label: '렌즈를 옮기는 힘', hint: '주황 코일은 위아래로, 파랑 코일은 양옆으로 렌즈를 옮겨요. 초록 화살표는 렌즈가 받는 힘이에요.', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'ois', label: '손떨림 보정(0 끔, 1 켬)', min: 0, max: 1, step: 1, value: 1 }],
    presets: [
      { label: '보정 켬', values: { ois: 1 } },
      { label: '보정 끔', values: { ois: 0 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'ois') return;
      manual = true;
      ctl.ois = value >= 0.5 ? 1 : 0;
      apply();
    },
    resetControls(): void {
      manual = false;
      ctl.ois = 1;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
