// 032 전지 시계의 초침 모터 — 1초마다 코일에 짧은 전류를 방향을 번갈아 흘린다. 쇠 틀 안쪽의 홈 때문에 자석 바퀴는 극에서 비스듬한 자리에 쉬고,
// 그래서 전류가 흐르면 늘 같은 쪽(시계 방향)으로 반 바퀴 돌고, 끊기면 홈이 나머지를 돌려 처음과 반대 자리에서 쉰다. 기어가 180°를 초침의 6°로 줄인다.
// 설계표 docs/modern100-sheets/032.md · 식은 kit/k032.ts. 모든 움직임은 시각 t 만의 닫힌 식(주기 60초, 2단계는 6배 느리게).
// 좌표: 오른쪽 +x, 위 +y, 보는 사람 쪽 +z. 각은 +x 가 0°, 시계 반대가 +. θ = 자석의 N극 각(늘 줄어든다 = 시계 방향).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, meshAngle, setMM, spurGear, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, pathFrom, shapeFrom, tint, tubeProfile } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k032';
import { boxGeo, cylGeo, cylMesh, named } from '../kit/k001b';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const D = K.DEG;
const ORANGE = 0xf08c1e;
const GREEN = 0x2fae5a;
const YELLOW = 0xf2b619;
const RED = 0xd8362f;
const BLUE = 0x2f7fd8;
const N_RED = 0xd8362f;
const S_BLUE = 0x2f7fd8;
const POLE_OFF = 0x8e99a3;

const noShadow = <T extends THREE.Mesh>(m: T): T => {
  m.castShadow = false;
  return m;
};

/** z 축 관(구멍 있는 원통): 반지름 rIn ~ rOut, z0 ~ z1 */
function zTube(rIn: number, rOut: number, z0: number, z1: number, segs = 48): THREE.BufferGeometry {
  const gg = lathe(tubeProfile(rIn, rOut, z0, z1, 0), segs);
  gg.rotateX(Math.PI / 2);
  return gg;
}

/** 화살표 한 개(로컬 +x 로 0 에서 시작): 막대는 scale.x 로, 원뿔은 위치·크기로 길이에 맞춘다. 깊이 검사를 끄고 나중에 그린다 */
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
  coneL0: number;
}
function makeArrow(mat: THREE.Material, name: string, rod = 0.018, coneR = 0.05, coneL = 0.1): Arrow {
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
  return { grp, shaft, head, coneL0: coneL };
}
/** 시작점 (x, y, z)에서 ax 축 방향(dir > 0 이면 +, 아니면 −)으로 길이 len */
function putArrow(a: Arrow, x: number, y: number, z: number, ax: 'x' | 'y', dir: number, len: number): void {
  a.grp.position.set(x, y, z);
  a.grp.rotation.set(0, 0, 0);
  if (ax === 'x') a.grp.rotation.y = dir > 0 ? 0 : Math.PI;
  else a.grp.rotation.z = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  const cl = Math.min(a.coneL0, 0.55 * len);
  const sl = len - cl;
  a.shaft.scale.x = Math.max(0.001, sl);
  a.head.position.x = sl;
  a.head.scale.setScalar(cl / a.coneL0);
}

/** 굽은 화살표(시계 방향): 중심 원점, 반지름 r, a0 → a1 (a1 < a0, 도). 끝에 접선 방향 원뿔 */
function curvedArrow(mat: THREE.Material, r: number, a0: number, a1: number, name: string): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const arcGeo = extrude(annularSector(r - 0.02, r + 0.02, a1 * D, a0 * D), 0.014, 0.004, 24);
  const ae = a1 * D;
  const tx = Math.sin(ae);
  const ty = -Math.cos(ae);
  const head = new THREE.ConeGeometry(0.06, 0.15, 16);
  head.rotateX(Math.PI / 2);
  head.rotateY(Math.PI / 2);
  head.rotateZ(Math.atan2(ty, tx));
  head.translate(Math.cos(ae) * r, Math.sin(ae) * r, 0);
  for (const gg of [arcGeo, head]) {
    const m = mesh(gg, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
    grp.add(m);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 보이지 않는 작은 삼각형 — 이름표 지시선이 늘 보이는 면의 이 자리에 닿게 한다(빈 객체·반투명은 대상이 되지 않는다) */
function tipMesh(name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  return m;
}

/** 바늘(길이 len, 뒤로 back, 폭 w, z0~z1): 로컬 +y 가 바늘 끝. 축 구멍 holeR, 구멍 둘레 원판 discR */
function handGeo(len: number, back: number, w: number, z0: number, z1: number, holeR: number, discR: number): THREE.BufferGeometry {
  const hw = w / 2;
  const ye = Math.sqrt(discR * discR - hw * hw);
  const phi = Math.atan2(ye, hw);
  const s = new THREE.Shape();
  s.moveTo(hw, ye);
  s.lineTo(hw, len);
  s.lineTo(-hw, len);
  s.lineTo(-hw, ye);
  if (back > 0) {
    s.absarc(0, 0, discR, Math.PI - phi, Math.PI + phi, false);
    s.lineTo(-hw, -back);
    s.lineTo(hw, -back);
    s.lineTo(hw, -ye);
    s.absarc(0, 0, discR, -phi, phi, false);
  } else {
    s.absarc(0, 0, discR, Math.PI - phi, 2 * Math.PI + phi, false);
  }
  s.closePath();
  s.holes.push(circlePath(0, 0, holeR));
  const gg = extrude(s, z1 - z0, 0, 24);
  gg.translate(0, 0, (z0 + z1) / 2);
  return gg;
}

/** 눈금 60개: 시계 방향 6° 간격, 12시가 시작. 5칸마다 긴 눈금 */
function tickGeo(rMinor0: number, rMajor0: number, r1: number, wMinor: number, wMajor: number, z0: number, z1: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 60; i++) {
    const major = i % 5 === 0;
    const r0 = major ? rMajor0 : rMinor0;
    const b = new THREE.BoxGeometry(r1 - r0, major ? wMajor : wMinor, z1 - z0);
    b.translate((r0 + r1) / 2, 0, (z0 + z1) / 2);
    b.rotateZ((90 - 6 * i) * D);
    parts.push(b);
  }
  return merge(parts);
}

/** 꺾은 전선(원기둥 이음 + 꺾이는 곳의 공) */
function wireGeo(pts: [number, number, number][], r: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const up = v3(0, 1, 0);
  for (let k = 0; k < pts.length; k++) {
    const a = v3(...pts[k]!);
    const j = new THREE.SphereGeometry(r, 8, 6);
    j.translate(a.x, a.y, a.z);
    parts.push(j);
    if (k + 1 >= pts.length) continue;
    const b = v3(...pts[k + 1]!);
    const dir = b.clone().sub(a);
    const len = dir.length();
    const c = new THREE.CylinderGeometry(r, r, len, 8, 1, false);
    c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()));
    c.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    parts.push(c);
  }
  return merge(parts);
}

/** 기어 하나: 이와 살의 색만 바꾸고 허브와 노란 표시는 남긴다. 축 구멍은 축의 반지름에 맞춘 얇은 부싱으로 채운다. 중심 z */
function makeGear(teeth: number, width: number, spokes: number, color: number, axleR: number, zc: number, name: string, bushBack = 0): THREE.Group {
  const grp = spurGear(teeth, K.MODULE, { width, spokes });
  const body = paint(color, { roughness: 0.45 });
  const parts = spokes > 0 ? [grp.children[0] as THREE.Mesh, grp.children[2] as THREE.Mesh] : [grp.children[0] as THREE.Mesh];
  for (const m of parts) {
    (m.material as THREE.Material).dispose();
    m.material = body;
  }
  (parts[0] as THREE.Mesh).name = name + 'Body';
  const rp = (teeth * K.MODULE) / 2;
  const bore = Math.max(0.024, rp * 0.14);
  const half = spokes > 0 ? width / 2 + 0.018 : width / 2;
  const bush = named(noShadow(mesh(zTube(axleR, bore, -half - bushBack, half, 32), paint(0xf4f1e6, { roughness: 0.5 }))), name + 'Bushing');
  grp.add(bush);
  grp.name = name;
  grp.position.z = zc;
  return grp;
}

interface Motor {
  grp: THREE.Group;
  stator: THREE.Mesh;
  coil: THREE.Mesh;
  rotor: THREE.Group;
  magnet: THREE.Mesh;
  poleL: THREE.Mesh;
  poleR: THREE.Mesh;
  restMark: THREE.Mesh;
  cur: Arrow[];
  field: Arrow[];
  torque: THREE.Group | null;
}

export default function buildD032(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matStator = paint(0xaab4bc, { roughness: 0.5 });
  const matCoil = paint(0xc87545, { roughness: 0.6, metalness: 0 });
  const matGroove = paint(0x5a3418, { roughness: 0.7, metalness: 0 });
  const matBobbin = paint(0xf4f1e6, { roughness: 0.6, metalness: 0 });
  const matMag = paint(0xffffff, { roughness: 0.45 });
  matMag.vertexColors = true;
  const matWhite = paint(0xffffff, { roughness: 0.5, metalness: 0 });
  const matRest = paint(GREEN, { roughness: 0.6, metalness: 0 });
  const matDark = paint(0x33414c, { roughness: 0.6, metalness: 0 });
  const matPost = paint(0x7e8a94, { roughness: 0.5 });
  const aMat = (c: number): THREE.MeshStandardMaterial => {
    const m = glow(c, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    return m;
  };
  const arrYellow = aMat(YELLOW);
  const arrGreen = aMat(GREEN);
  const arrOrange = aMat(ORANGE);

  const lookG = named(new THREE.Group(), 'look');
  const insideG = named(new THREE.Group(), 'inside');
  const stepG = named(new THREE.Group(), 'step');
  const labelRoot = named(new THREE.Group(), 'tags');
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(lookG, insideG, stepG, labelRoot, noLeader);

  // ═════════════ 모터(로컬 좌표 원점 = 자석 축, 그룹 scale = k) ═════════════
  function buildMotor(pre: string, k: number, axleR: number, arrowK: number): Motor {
    const grp = named(new THREE.Group(), pre + 'Motor');
    grp.scale.setScalar(k);

    // 쇠 틀: 한 장을 z ±0.15 로 압출(바깥선 · 창 구멍 · 자석 구멍)
    const sh = shapeFrom(K.statorOutline());
    sh.holes.push(pathFrom(K.windowHole()), pathFrom(K.holePoints()));
    const stator = named(mesh(extrude(sh, 0.3, 0, 24), matStator), pre + 'Stator');
    grp.add(stator);

    // 코일(아래 막대를 감은 네모 통)과 앞면의 세로 홈 줄
    const C = K.COIL;
    const coilBoxes = [
      boxGeo(-C.x, C.x, C.yOut0, C.yIn0, -C.zOut, C.zOut),
      boxGeo(-C.x, C.x, C.yIn1, C.yOut1, -C.zOut, C.zOut),
      boxGeo(-C.x, C.x, C.yIn0, C.yIn1, C.zIn, C.zOut),
      boxGeo(-C.x, C.x, C.yIn0, C.yIn1, -C.zOut, -C.zIn)
    ];
    const coil = named(mesh(merge(coilBoxes), matCoil), pre + 'Coil');
    grp.add(coil);
    const B = K.BOBBIN;
    const bob: THREE.BufferGeometry[] = [];
    for (const sx of [-1, 1]) {
      const xa = sx > 0 ? B.x0 : -B.x1;
      const xb = sx > 0 ? B.x1 : -B.x0;
      bob.push(
        boxGeo(xa, xb, B.y0, C.yIn0, -B.z, B.z),
        boxGeo(xa, xb, C.yIn1, B.y1, -B.z, B.z),
        boxGeo(xa, xb, C.yIn0, C.yIn1, C.zIn, B.z),
        boxGeo(xa, xb, C.yIn0, C.yIn1, -B.z, -C.zIn)
      );
    }
    grp.add(named(mesh(merge(bob), matBobbin), pre + 'BobbinEnds'));
    const grooves = K.GROOVE_X.map((x) => boxGeo(x - 0.006, x + 0.006, C.yOut0 + 0.03, C.yOut1 - 0.03, C.zOut, C.zOut + 0.002));
    const gm = named(noShadow(mesh(merge(grooves), matGroove)), pre + 'CoilGrooves');
    gm.receiveShadow = false;
    setMM(gm, { kind: 'flow' });
    grp.add(gm);

    // 극 표시: 전류가 흐를 때 N 은 빨강, S 는 파랑, 쉴 때는 회색
    const poleGeo = (a0: number, a1: number): THREE.BufferGeometry => {
      const gg = extrude(annularSector(0.7, 0.82, a0 * D, a1 * D), 0.006, 0, 32);
      gg.translate(0, 0, 0.153);
      return gg;
    };
    const poleR = named(noShadow(mesh(poleGeo(-50, 50), paint(POLE_OFF, { roughness: 0.5 }))), pre + 'PoleR');
    const poleL = named(noShadow(mesh(poleGeo(130, 230), paint(POLE_OFF, { roughness: 0.5 }))), pre + 'PoleL');
    grp.add(poleR, poleL);
    // 표시 막대: 반지름 0.84~0.98, 폭 0.04
    const bar = (deg: number): THREE.BufferGeometry => {
      const b = boxGeo(0.84, 0.98, -0.02, 0.02, 0.15, 0.158);
      b.rotateZ(deg * D);
      return b;
    };
    const restMark = named(noShadow(mesh(bar(135), matRest)), pre + 'RestMark');
    const restMark2 = named(noShadow(mesh(bar(-45), matRest)), pre + 'RestMark2');
    const centerMarks = named(noShadow(mesh(merge([bar(0), bar(180)]), matWhite)), pre + 'PoleCenterMarks');
    grp.add(restMark, restMark2, centerMarks);

    // 자석 바퀴: 반지름 0.05~0.50, z ±0.15 의 반 고리 둘(+x 쪽 N 빨강, −x 쪽 S 파랑)
    const rotor = named(new THREE.Group(), pre + 'Rotor');
    const half = (a0: number, a1: number, c: number): THREE.BufferGeometry => tint(extrude(annularSector(K.ROTOR_R0, K.ROTOR_R1, a0, a1), 0.3, 0, 32), c);
    const magnet = named(mesh(merge([half(-Math.PI / 2, Math.PI / 2, N_RED), half(Math.PI / 2, (3 * Math.PI) / 2, S_BLUE)]), matMag), pre + 'RotorMagnet');
    rotor.add(magnet);
    rotor.add(named(noShadow(mesh(boxGeo(0.36, 0.49, -0.015, 0.015, 0.15, 0.16), matWhite)), pre + 'RotorNeedle'));
    if (axleR / k < K.ROTOR_R0 - 1e-6) rotor.add(named(noShadow(mesh(zTube(axleR / k, K.ROTOR_R0, -0.15, 0.15, 24), matWhite)), pre + 'RotorBushing'));
    grp.add(rotor);

    // 화살표(모터 안 로컬 크기). 전류는 코일 앞면, 자기장·돌리는 힘은 2단계에만
    const cur: Arrow[] = [];
    for (const sx of [-1, 1]) {
      const a = makeArrow(arrYellow, `${pre}CurrentArrow${sx}`, 0.018 * arrowK, 0.05 * arrowK, 0.1 * arrowK);
      grp.add(a.grp);
      cur.push(a);
    }
    const field: Arrow[] = [];
    let torque: THREE.Group | null = null;
    if (pre === 's2') {
      for (const y of [0.36, -0.36]) {
        const a = makeArrow(arrGreen, `s2FieldArrow${y}`, 0.012, 0.04, 0.1);
        grp.add(a.grp);
        field.push(a);
      }
      torque = curvedArrow(arrOrange, 0.66, -52, -128, 's2TorqueArrow');
      torque.position.z = 0.2;
      grp.add(torque);
    }
    return { grp, stator, coil, rotor, magnet, poleL, poleR, restMark, cur, field, torque };
  }

  // ═════════════ 0단계: 벽시계 ═════════════
  const clockG = named(new THREE.Group(), 'clock');
  clockG.position.set(0, 1.7, 0);
  lookG.add(clockG);
  const dial = named(mesh(cylGeo('z', 1.3, -0.3, -0.16, 0, 0, 96), paint(0xf7f3e8, { roughness: 0.7, metalness: 0 })), 'dial');
  const rim = named(mesh(zTube(1.28, 1.42, -0.3, -0.02, 96), paint(0x4f6678, { roughness: 0.45 })), 'rim');
  clockG.add(dial, rim);
  clockG.add(named(noShadow(mesh(tickGeo(1.14, 1.06, 1.24, 0.016, 0.035, -0.16, -0.154), matDark)), 'dialTicks'));
  const hourHand = named(mesh(handGeo(0.62, 0, 0.07, -0.13, -0.1, 0.036, 0.055), matDark), 'hourHand');
  hourHand.rotation.z = (145 - 90) * D;
  const minuteHand = named(mesh(handGeo(0.95, 0, 0.05, -0.09, -0.07, 0.036, 0.055), matDark), 'minuteHand');
  minuteHand.rotation.z = (30 - 90) * D;
  const secHand0 = named(mesh(handGeo(1.18, 0.25, 0.025, -0.06, -0.045, 0.036, 0.055), paint(RED, { roughness: 0.45 })), 'secHand0');
  clockG.add(hourHand, minuteHand, secHand0);
  clockG.add(named(mesh(cylGeo('z', 0.035, -0.16, -0.03, 0, 0, 24), steel()), 'clockAxle'));
  clockG.add(named(mesh(cylGeo('z', 0.06, -0.042, -0.02, 0, 0, 32), paint(0x4f6678, { roughness: 0.4 })), 'clockCap'));
  const dialTip = tipMesh('dialTip', -0.601, -0.601, -0.159);
  const capTip = tipMesh('capTip', 0, 0, -0.0195);
  // 분침 위 한 점(분침의 한가운데 선에서 0.017 비껴, 초침이 분침과 겹치는 1초에도 가려지지 않게)
  const minTip = tipMesh('minuteTip', 0.85 * Math.cos(30 * D) - 0.017 * Math.sin(30 * D), 0.85 * Math.sin(30 * D) + 0.017 * Math.cos(30 * D), -0.0695);
  clockG.add(dialTip, capTip, minTip);

  // ═════════════ 1단계: 속 보기(모터를 0단계의 약 7배로 키운 모형) ═════════════
  const m1 = buildMotor('s1', 0.42, 0.018, 1.7);
  m1.grp.position.set(K.R[0], K.R[1], -0.1);
  insideG.add(m1.grp);
  for (const sx of [-1, 1]) insideG.add(cylMesh('z', 0.05, -0.3, -0.163, K.R[0] + sx * 0.567, K.R[1] - 0.45, matPost, `s1Post${sx}`, 20));
  // 축 셋(뒤판에서 시작)
  insideG.add(cylMesh('z', 0.018, -0.3, 0.17, K.R[0], K.R[1], steel(), 'axleR', 16));
  insideG.add(cylMesh('z', 0.018, -0.3, 0.33, K.I[0], K.I[1], steel(), 'axleI', 16));
  insideG.add(cylMesh('z', 0.022, -0.3, 0.5, K.S[0], K.S[1], steel(), 'axleS', 16));
  // 기어: 흰(자석 축) → 주황(가운데, 한 덩어리) → 초록(초침)
  const g1 = makeGear(K.Z1, 0.1, 0, 0xeef2f4, 0.018, 0.11, 'g1');
  g1.position.set(K.R[0], K.R[1], 0.11);
  const g23 = named(new THREE.Group(), 'g23');
  g23.position.set(K.I[0], K.I[1], 0);
  const g2 = makeGear(K.Z2, 0.1, 4, ORANGE, 0.018, 0.11, 'g2');
  const g3 = makeGear(K.Z3, 0.12, 0, ORANGE, 0.018, 0.26, 'g3', 0.022);
  g23.add(g2, g3);
  const g4 = makeGear(K.Z4, 0.1, 4, GREEN, 0.022, 0.26, 'g4');
  g4.position.set(K.S[0], K.S[1], 0.26);
  insideG.add(g1, g23, g4);
  // 초침과 눈금 고리
  const secHand1 = named(mesh(handGeo(1.22, 0.28, 0.03, 0.44, 0.465, 0.023, 0.06), paint(RED, { roughness: 0.45 })), 'secHand1');
  secHand1.position.set(K.S[0], K.S[1], 0);
  insideG.add(secHand1);
  const tickRing = named(mesh(zTube(1.16, 1.34, 0.36, 0.4, 96), paint(0xf7f3e8, { roughness: 0.7, metalness: 0 })), 'tickRing');
  tickRing.position.set(K.S[0], K.S[1], 0);
  const ringTicks = named(noShadow(mesh(tickGeo(1.22, 1.22, 1.32, 0.016, 0.03, 0.4, 0.404), matDark)), 'ringTicks');
  ringTicks.position.set(K.S[0], K.S[1], 0);
  insideG.add(tickRing, ringTicks);
  for (const a of [20, 90, 320]) insideG.add(cylMesh('z', 0.04, -0.3, 0.36, K.S[0] + 1.25 * Math.cos(a * D), K.S[1] + 1.25 * Math.sin(a * D), matPost, `ringPost${a}`, 16));
  // 회로 판 + 칩 + 수정 통
  insideG.add(named(mesh(boxGeo(-1.95, -1.05, 1.85, 2.3, -0.3, -0.24), paint(0x2f8f6b, { roughness: 0.6, metalness: 0 })), 'circuitBoard'));
  insideG.add(cylMesh('z', 0.13, -0.24, -0.19, -1.65, 2.07, paint(0x1b1f24, { roughness: 0.5 }), 'chip', 32));
  insideG.add(cylMesh('x', 0.06, -1.41, -1.13, 2.08, -0.18, paint(0xc9d1d6, { roughness: 0.3, metalness: 0.8 }), 'crystal', 24));
  // 전지(왼쪽 파랑 0.75, 오른쪽 주황 0.25) · 받침 · 꼭지 · 금속판 · 전선
  const battery = named(new THREE.Group(), 'battery');
  battery.add(cylMesh('x', 0.15, -1.95, -1.2, 2.75, -0.13, paint(BLUE, { roughness: 0.45 }), 'batteryBlue', 40));
  battery.add(cylMesh('x', 0.15, -1.2, -0.95, 2.75, -0.13, paint(ORANGE, { roughness: 0.45 }), 'batteryOrange', 40));
  battery.add(cylMesh('x', 0.05, -0.95, -0.91, 2.75, -0.13, steel(), 'batteryPlus', 20));
  battery.add(cylMesh('x', 0.13, -1.96, -1.95, 2.75, -0.13, steel(), 'batteryPlateL', 32));
  battery.add(cylMesh('x', 0.13, -0.95, -0.94, 2.75, -0.13, steel(), 'batteryPlateR', 32));
  insideG.add(battery);
  insideG.add(named(mesh(boxGeo(-1.9, -1.0, 2.5, 2.6, -0.3, -0.13), matPost), 'batteryCradle'));
  insideG.add(named(noShadow(mesh(wireGeo([[-0.91, 2.75, -0.13], [-0.86, 2.75, -0.13], [-0.86, 2.2, -0.13], [-1.1, 2.2, -0.13], [-1.1, 2.2, -0.24]], 0.012), paint(RED, { roughness: 0.5 }))), 'wirePlus'));
  insideG.add(named(noShadow(mesh(wireGeo([[-1.96, 2.75, -0.13], [-2.02, 2.75, -0.13], [-2.02, 2.15, -0.13], [-1.9, 2.15, -0.13], [-1.9, 2.15, -0.24]], 0.012), matDark)), 'wireMinus'));
  // 코일 전선 둘(뒤판 쪽 z −0.27, 끝은 코일 왼쪽 테두리에 닿는다)
  insideG.add(named(noShadow(mesh(wireGeo([[-1.9, 1.85, -0.27], [-1.95, 1.7, -0.27], [-1.95, 0.42, -0.27], [-1.56, 0.42, -0.27]], 0.012), paint(RED, { roughness: 0.5 }))), 'coilWireRed'));
  insideG.add(named(noShadow(mesh(wireGeo([[-1.82, 1.85, -0.27], [-1.91, 1.7, -0.27], [-1.91, 0.48, -0.27], [-1.56, 0.48, -0.27]], 0.012), matDark)), 'coilWireBlack'));
  // 지시선이 닿는 자리(늘 보이는 면 위의 보이지 않는 작은 삼각형)
  const polar = (cx: number, cy: number, r: number, deg: number): [number, number] => [cx + r * Math.cos(deg * D), cy + r * Math.sin(deg * D)];
  // (흰 바늘이 쉬는 자리 135°에 서므로 그 자리를 비켜 112° 에 둔다)
  const tipRotor1 = tipMesh('rotorTip1', 0.46 * Math.cos(112 * D), 0.46 * Math.sin(112 * D), 0.151);
  const tipStator1 = tipMesh('statorTip1', 1.35, -1.2, 0.151);
  const tipCoil1 = tipMesh('coilTip1', 0.72, -1.62, 0.363);
  m1.grp.add(tipRotor1, tipStator1, tipCoil1);
  const [g1x, g1y] = polar(K.R[0], K.R[1], 0.085, 100);
  const tipG1 = tipMesh('g1Tip', g1x, g1y, 0.161);
  // 가운데 기어의 이: 초침이 쓸고 가는 곳(S 에서 1.22 이내)과 눈금 고리(1.16~1.34)를 모두 비킨 왼쪽 위 테두리(S 에서 약 1.41)
  const [g2x, g2y] = polar(K.I[0], K.I[1], 0.6, 145);
  const tipG2 = tipMesh('g2Tip', g2x, g2y, 0.161);
  // 초침 기어: 초침이 멈추는 각(6° 의 배수)에서 3° 비킨 자리
  const [g4x, g4y] = polar(K.S[0], K.S[1], 0.7, 57);
  const tipG4 = tipMesh('g4Tip', g4x, g4y, 0.311);
  const tipSec1 = tipMesh('secTip1', K.S[0], K.S[1], 0.5005);
  // 눈금 고리 앞면: 눈금 사이(시계 방향 135° = 22.5 번째 칸)
  const [rgx, rgy] = polar(K.S[0], K.S[1], 1.25, -45);
  const tipRing = tipMesh('ringTip', rgx, rgy, 0.4005);
  insideG.add(tipG1, tipG2, tipG4, tipSec1, tipRing);

  // ═════════════ 2단계: 크게 키운 모터(6배 느리게) ═════════════
  const m2 = buildMotor('s2', 1, 0.05, 1);
  m2.grp.position.set(0, 2.25, 0.3);
  stepG.add(m2.grp);
  stepG.add(cylMesh('z', 0.05, -0.3, 0.5, 0, 2.25, steel(), 'axle2', 24));
  for (const sx of [-1, 1]) stepG.add(named(mesh(boxGeo(sx > 0 ? 1.25 : -1.45, sx > 0 ? 1.45 : -1.25, 0.18, 0.59, 0.15, 0.45), matPost), `s2Post${sx}`));
  const tipNeck = tipMesh('neckTip', 0, 0.62, 0.151);
  const tipNotch = tipMesh('notchTip', 0.69 * Math.cos(45 * D), 0.69 * Math.sin(45 * D), 0.151);
  const tipRotor2 = tipMesh('rotorTip2', 0.43 * Math.cos(-30 * D), 0.43 * Math.sin(-30 * D), 0.151);
  const tipCoil2 = tipMesh('coilTip2', 0.72, -1.62, 0.363);
  const tipRest2 = tipMesh('restTip', 0.91 * Math.cos(135 * D), 0.91 * Math.sin(135 * D), 0.1585);
  m2.grp.add(tipNeck, tipNotch, tipRotor2, tipCoil2, tipRest2);

  // ═════════════ 이름표 ═════════════
  interface Lab {
    lg: THREE.Group;
    st: number;
    vis?: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, pos: [number, number, number], k: number, target: THREE.Object3D | null, vis?: () => boolean): THREE.Group => {
    const lg = named(new THREE.Group(), `label${st}_${text}`);
    lg.scale.setScalar(k);
    lg.position.set(...pos);
    lg.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? noLeader : target));
    labelRoot.add(lg);
    labs.push({ lg, st, vis });
    return lg;
  };
  const cur = K.newState();
  const live = (): boolean => cur.i !== 0;
  const coilOn = (): boolean => K.coilPhase(cur.u);
  const notchOn = (): boolean => K.notchPhase(cur.u);
  // 0단계
  addLab(0, '시침', [-1.2, 2.88, 0], 0.85, hourHand);
  addLab(0, '분침', [1.2, 2.88, 0], 0.85, minTip);
  addLab(0, '초침', [1.52, 0.75, 0], 0.85, capTip);
  addLab(0, '시계판', [-1.5, 0.62, 0], 0.85, dialTip);
  // 1단계
  addLab(1, '전지', [-1.45, 3.02, 0], 0.8, battery);
  addLab(1, '시간을 재는 회로', [-1.45, 2.43, 0], 0.75, insideG.getObjectByName('circuitBoard')!);
  // (휴대전화에서 이름표가 1.6배로 커져도 겹치지 않게 두 이름표를 위아래로 어긋나게 둔다)
  addLab(1, '자석 바퀴', [-1.84, 1.8, 0.2], 0.75, tipRotor1);
  addLab(1, '자석 축 기어', [-1.28, 1.58, 0.2], 0.75, tipG1);
  addLab(1, '쇠 틀', [-0.4, 0.62, 0.2], 0.8, tipStator1);
  addLab(1, '코일', [-0.5, 0.36, 0.3], 0.8, tipCoil1);
  addLab(1, '전류 방향', [-1.19, 0.1, 0.3], 0.75, null, live);
  addLab(1, '가운데 기어', [-0.62, 2.3, 0.4], 0.75, tipG2);
  addLab(1, '초침 기어', [1.55, 2.95, 0.5], 0.8, tipG4);
  addLab(1, '초침', [1.98, 1.1, 0.5], 0.8, tipSec1);
  addLab(1, '눈금 고리', [1.75, 0.45, 0.5], 0.8, tipRing);
  // 2단계
  const lN = addLab(2, 'N극', [-1.12, 2.25, 0.5], 0.75, null, live);
  const lS = addLab(2, 'S극', [1.12, 2.25, 0.5], 0.75, null, live);
  const lMagN = addLab(2, 'N', [0, 2.25, 0.5], 0.6, null);
  const lMagS = addLab(2, 'S', [0, 2.25, 0.5], 0.6, null);
  addLab(2, '쉬는 자리', [-1.2, 3.16, 0.5], 0.75, tipRest2);
  addLab(2, '자기장', [-0.35, 3.16, 0.5], 0.75, null, live);
  addLab(2, '가는 목', [0.35, 3.16, 0.5], 0.75, tipNeck);
  addLab(2, '안쪽 홈', [1.05, 3.16, 0.5], 0.75, tipNotch);
  addLab(2, '쇠 틀', [-1.85, 1.3, 0.5], 0.8, m2.stator);
  addLab(2, '자석 바퀴', [1.82, 1.3, 0.5], 0.75, tipRotor2);
  addLab(2, '코일', [1.3, 0.35, 0.6], 0.8, tipCoil2);
  addLab(2, '전류 방향', [-1.3, 0.35, 0.6], 0.8, null, live);
  addLab(2, '코일이 돌리는 힘', [0, 1.3, 0.5], 0.75, null, coilOn);
  addLab(2, '쉬는 자리로 돌리는 힘', [0, 1.3, 0.5], 0.75, null, notchOn);

  // ───────────── 장면 ─────────────
  let tm = 0;
  let stage = 0;
  const poleColors = (m: Motor): void => {
    const i = cur.i;
    const left = i > 0 ? N_RED : i < 0 ? S_BLUE : POLE_OFF;
    const right = i > 0 ? S_BLUE : i < 0 ? N_RED : POLE_OFF;
    (m.poleL.material as THREE.MeshPhysicalMaterial).color.setHex(left);
    (m.poleR.material as THREE.MeshPhysicalMaterial).color.setHex(right);
  };
  const currentArrows = (m: Motor): void => {
    const on = cur.i !== 0;
    const dir = cur.i > 0 ? 1 : -1;
    for (let j = 0; j < 2; j++) {
      const a = m.cur[j]!;
      a.grp.visible = on;
      if (on) putArrow(a, j === 0 ? -0.45 : 0.45, -1.5 - dir * 0.25, 0.39, 'y', dir, 0.5);
    }
  };
  const apply = (): void => {
    K.state(tm, stage === 2, cur);
    const thRad = cur.theta * D;
    if (stage === 0) {
      secHand0.rotation.z = cur.sec * D;
    } else if (stage === 1) {
      m1.rotor.rotation.z = thRad;
      const a2 = meshAngle(K.R, K.Z1, thRad, K.I, K.Z2);
      const a4 = meshAngle(K.I, K.Z3, a2, K.S, K.Z4);
      g1.rotation.z = thRad;
      g23.rotation.z = a2;
      g4.rotation.z = a4;
      secHand1.rotation.z = cur.sec * D;
      poleColors(m1);
      currentArrows(m1);
    } else {
      m2.rotor.rotation.z = thRad;
      poleColors(m2);
      currentArrows(m2);
      const on = cur.i !== 0;
      const dx = cur.i > 0 ? 1 : -1;
      for (let j = 0; j < 2; j++) {
        const a = m2.field[j]!;
        a.grp.visible = on;
        if (on) putArrow(a, -dx * 0.52, j === 0 ? 0.36 : -0.36, 0.2, 'x', dx, 1.04);
      }
      if (m2.torque) m2.torque.visible = K.coilPhase(cur.u) || K.notchPhase(cur.u);
      // N극·S극(쇠 틀) 이름표는 전류의 방향에 따라 자리를 바꾼다
      lN.position.x = cur.i >= 0 ? -1.12 : 1.12;
      lS.position.x = cur.i >= 0 ? 1.12 : -1.12;
      // N·S(자석) 이름표는 자석과 함께 돈다
      lMagN.position.set(0.27 * Math.cos(thRad), 2.25 + 0.27 * Math.sin(thRad), 0.5);
      lMagS.position.set(-0.27 * Math.cos(thRad), 2.25 - 0.27 * Math.sin(thRad), 0.5);
    }
    for (const l of labs) l.lg.visible = l.st === stage && (l.vis ? l.vis() : true);
  };

  const setStage = (n: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(n)));
    lookG.visible = stage === 0;
    insideG.visible = stage === 1;
    stepG.visible = stage === 2;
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
    out.push({ label: '한 번에 자석 바퀴가 도는 각', value: '180°(반 바퀴)' });
    out.push({ label: '한 번에 초침이 가는 각', value: '6°(한 칸)' });
    if (stage === 1) out.push({ label: '기어가 줄이는 비', value: '(50 ÷ 10) × (60 ÷ 10) = 30' });
    if (stage >= 1) out.push({ label: '코일의 전류(앞쪽 면)', value: K.currentText(cur.i) });
    if (stage === 2) {
      out.push({ label: '지금 하는 일', value: K.doing(cur.u) });
      out.push({ label: '극의 가운데에서 벗어난 쉬는 자리', value: '45°' });
    }
    const principle = [
      '1초마다 모터가 반 바퀴만 돌고 멈춰요. 그래서 초침도 톡톡 끊어져 움직여요.',
      '기어 두 쌍이 5배와 6배로 줄여요. 자석이 180° 돌면 초침은 180 ÷ 30 = 6° 가요. 서로 반대로 도는 맞물림이 두 번이라 자석과 초침은 같은 쪽으로 돌아요.',
      '자석의 극은 틈이 넓은 홈을 피해서 극의 가운데에서 45° 벗어난 곳에 쉬어요. 거기서 전류가 흐르면 늘 시계 방향으로 돌리는 힘이 생겨요. 다음에는 자석이 뒤집혀 있으므로 전류의 방향도 바꿔야 같은 쪽으로 돌아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '실제로는 전류가 1초에 약 0.03초만 흐르고, 나머지 동안은 전지를 아끼려고 끊겨 있어요. 잘 보이게 흐르는 시간을 크게 늘렸어요. 길이는 제품마다 달라요.' });
    if (stage === 0) out.push({ label: '메모', value: '시침과 분침의 아주 느린 움직임은 생략했어요.' });
    else if (stage === 1) out.push({ label: '메모', value: '속 기계는 「겉모습」 단계보다 약 7배로 크게 그렸어요. 시침·분침 기어와 앞뒤 판은 생략했어요. 잇수와 배치는 제품마다 달라요.' });
    else out.push({ label: '메모', value: '모터를 「겉모습」 단계보다 약 17배로 키우고 6배 느리게 보여 줘요. 홈과 틈을 크게 그렸어요. 쉬는 각은 모터마다 다르고, 멈출 때의 작은 흔들림과 가는 목을 지나는 자기장은 생략했어요.' });
    return out;
  };

  const views = [
    { pos: [0.3, 1.85, 4.45] as [number, number, number], target: [0, 1.68, -0.1] as [number, number, number] },
    { pos: [0.3, 1.95, 5.5] as [number, number, number], target: [-0.05, 1.63, 0] as [number, number, number] },
    { pos: [0.25, 2.0, 4.85] as [number, number, number], target: [0, 1.74, 0.2] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '초침은 1초에 한 번씩 한 칸(6°)을 가고, 다음 1초까지 멈춰 있어요.', view: views[0]! },
      { id: 'inside', label: '속 보기', hint: '자석 바퀴가 반 바퀴 돌 때마다 흰색·주황·초록 기어를 거쳐 초침이 한 칸 가요.', view: views[1]! },
      { id: 'step', label: '반 바퀴의 비밀', hint: '자석은 초록 표시에서 비스듬히 쉬어요. 전류가 흐르면 늘 시계 방향으로 돌고, 끊기면 홈 때문에 나머지를 더 돌아요.', view: views[2]! }
    ],
    setStage,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      labelRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
