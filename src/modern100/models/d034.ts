// 034 전기차 모터의 도는 자기장 — 세 묶음 코일의 전류를 1/3 주기씩 늦춰 가며 바꾸면 합친 자기장은 크기가 같은 채 돌고,
// 가운데 자석 회전자가 그 자기장을 30° 뒤에서 같은 빠르기로 따라 돈다. 설계표 docs/modern100-sheets/034.md · 식과 코일·회전자는 kit/k034.ts.
// 모든 움직임은 W = ω·t (ω = 2π·f/200) 하나만의 닫힌 식. 0·2단계는 f = 50(12초에 3바퀴), 1단계만 조작 값 f 를 쓴다.
// 좌표: 오른쪽 +x, 위 +y, 보는 사람 쪽 +z. 각은 +x 가 0°, 시계 반대 방향이 +. 코일 축 A 0°·B 120°·C 240°(C 의 짝은 60°).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k034';

const DEG = K.DEG;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const GREEN = 0x2fae5a;
const ORANGE = 0xf08c1e;
const YELLOW = 0xf2b619;
const F_AUTO = 50;

// ───────────── 화살표(로컬 +x 로 0 에서 시작, 깊이 검사 끔) ─────────────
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
/** 시작점 (x, y, z), 방향각 ang(rad, z 축 둘레), 길이 len */
function putArrow(a: Arrow, x: number, y: number, z: number, ang: number, len: number): void {
  a.grp.position.set(x, y, z);
  a.grp.rotation.set(0, 0, ang);
  const cl = Math.min(a.coneL0, 0.55 * len);
  const sl = len - cl;
  a.shaft.scale.x = Math.max(0.001, sl);
  a.head.position.x = sl;
  a.head.scale.setScalar(cl / a.coneL0);
}
/** 시작점 → 끝점(xy 평면) */
function putArrowTo(a: Arrow, x0: number, y0: number, z: number, x1: number, y1: number): void {
  putArrow(a, x0, y0, z, Math.atan2(y1 - y0, x1 - x0), Math.hypot(x1 - x0, y1 - y0));
}

/** 지시선이 닿을 보이지 않는 작은 삼각형(늘 보이는 그 부품의 면 위에 둔다) */
function makeTip(name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  return m;
}

/** 아래쪽 호에 맞춘 받침 판: 세계 x0~x1, y 0.18~원 (cx, cy, 반지름 rr) 아래 호, z 0~zd */
function saddleGeo(cx: number, cy: number, rr: number, x0: number, x1: number, zd: number): THREE.BufferGeometry {
  const pts: V2[] = [[x0, 0.18], [x1, 0.18]];
  const n = Math.round((x1 - x0) / 0.04);
  for (let s = n; s >= 0; s--) {
    const x = x0 + ((x1 - x0) * s) / n;
    pts.push([x, cy - Math.sqrt(rr * rr - (x - cx) * (x - cx))]);
  }
  const g = extrude(shapeFrom(pts), zd, 0, 2);
  g.translate(0, 0, zd / 2);
  return g;
}

/** 전류 그래프의 선: phase 0~360° 를 5° 간격(73점)으로 이은 두께 0.025 의 띠(z 가운데 zc, 두께 0.003) */
function waveGeo(alphaDeg: number, zc: number): THREE.BufferGeometry {
  const pts: V2[] = [];
  for (let k = 0; k <= 72; k++) {
    const ph = k * 5;
    pts.push([0.25 + (1.7 * ph) / 360, 2.46 + 0.38 * Math.cos((ph - alphaDeg) * DEG)]);
  }
  const left: V2[] = [];
  const right: V2[] = [];
  for (let k = 0; k < pts.length; k++) {
    const a = pts[Math.max(0, k - 1)]!;
    const b = pts[Math.min(pts.length - 1, k + 1)]!;
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    left.push([pts[k]![0] - ty * 0.0125, pts[k]![1] + tx * 0.0125]);
    right.push([pts[k]![0] + ty * 0.0125, pts[k]![1] - tx * 0.0125]);
  }
  const g = extrude(shapeFrom([...left, ...right.reverse()]), 0.003, 0, 2);
  g.translate(0, 0, zc);
  return g;
}

export default function buildD034(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  const flat = <T extends THREE.Mesh>(m: T): T => {
    m.castShadow = false;
    m.receiveShadow = false;
    setMM(m, { kind: 'flow' });
    return m;
  };
  const aMat = (c: number): THREE.MeshStandardMaterial => {
    const m = glow(c, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    return m;
  };
  const arrGreen = aMat(GREEN);
  const arrOrange = aMat(ORANGE);
  const arrYellow = aMat(YELLOW);
  const arrPhase = K.PHASE_COLORS.map((c) => aMat(c));

  const lookG = named(new THREE.Group(), 'look');
  const insideG = named(new THREE.Group(), 'inside');
  const sumG = named(new THREE.Group(), 'sum');
  g.add(lookG, insideG, sumG);

  // ═════════════ 0단계: 전지 → 전류 바꿈 장치 → 모터 ═════════════
  const matBattery = paint(0x2f7fd8);
  const matInv = paint(0x5b6b76);
  const matHouse = paint(0x8fa3b0, { roughness: 0.5, metalness: 0.4 });
  const matWhite = paint(0xf4f7f9, { roughness: 0.5, metalness: 0 });
  lookG.add(named(mesh(boxGeo(-2.05, -1.25, 0.18, 1.1, -0.25, 0.45), matBattery), 'battery'));
  const bars: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) bars.push(boxGeo(-1.93 + 0.16 * k, -1.83 + 0.16 * k, 0.4, 0.88, 0.45, 0.456));
  lookG.add(named(mesh(merge(bars), matWhite), 'batteryCells'));
  lookG.add(named(mesh(boxGeo(-0.95, -0.45, 0.72, 1.45, -0.2, 0.35), matInv), 'inverter'));
  lookG.add(named(mesh(boxGeo(-0.85, -0.55, 0.18, 0.72, -0.1, 0.25), paint(0x4a5964)), 'inverterStand'));
  const fins: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 5; k++) fins.push(boxGeo(-0.88, -0.52, 0.815 + 0.13 * k, 0.865 + 0.13 * k, 0.35, 0.375));
  lookG.add(named(mesh(merge(fins), paint(0x7f909b)), 'inverterFins'));

  const wire = (x0: number, x1: number, y: number, color: number, name: string): THREE.Mesh =>
    named(mesh(cylGeo('x', 0.025, x0, x1, y, 0.1, 16), paint(color, { roughness: 0.5, metalness: 0 })), name);
  lookG.add(wire(-1.25, -0.95, 0.98, 0xd8362f, 'dcWireRed'), wire(-1.25, -0.95, 0.82, 0x1b1d21, 'dcWireBlack'));
  const AC_Y = [1.4, 1.25, 1.1];
  const acEnd = (y: number): number => 1.05 - Math.sqrt(0.81 - (y - 1.35) * (y - 1.35));
  ['acWireA', 'acWireB', 'acWireC'].forEach((nm, p) => lookG.add(wire(-0.45, acEnd(AC_Y[p]!), AC_Y[p]!, K.PHASE_COLORS[p]!, nm)));

  lookG.add(named(mesh(cylGeo('z', 0.9, -0.28, 0.35, 1.05, 1.35, 96), matHouse), 'motorHousing'));
  {
    const cov = new THREE.Shape();
    cov.absarc(0, 0, 0.83, 0, Math.PI * 2, false);
    cov.holes.push(circlePath(0, 0, 0.13));
    const cg = extrude(cov, 0.05, 0, 96);
    cg.translate(1.05, 1.35, 0.375);
    lookG.add(named(mesh(cg, paint(0x9db0bc, { roughness: 0.5, metalness: 0.4 })), 'motorCover'));
    // 옆면의 식힘 줄(선이 닿는 왼쪽 ±25° 와 받침에 묻히는 아래쪽 ±30° 는 비움)
    const ribs: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 24; k++) {
      const a = k * 15;
      if (Math.abs(a - 180) <= 25 || Math.abs(a - 270) <= 30) continue;
      const rg = boxGeo(0.898, 0.915, -0.02, 0.02, -0.24, 0.31);
      rg.rotateZ(a * DEG);
      rg.translate(1.05, 1.35, 0);
      ribs.push(rg);
    }
    lookG.add(named(mesh(merge(ribs), matHouse), 'motorRibs'));
    // 받침: x 0.50~1.60, 윗면은 r 0.90 호에 닿는다
    lookG.add(named(mesh(saddleGeo(1.05, 1.35, 0.9, 0.5, 1.6, 0.56), paint(0x4f6678)), 'motorFoot'));
  }
  const shaft0G = named(new THREE.Group(), 'shaft0Group');
  shaft0G.position.set(1.05, 1.35, 0);
  shaft0G.add(named(mesh(cylGeo('z', 0.12, -0.28, 0.75, 0, 0, 48), steel()), 'shaft0'));
  shaft0G.add(named(mesh(boxGeo(-0.25, 0.25, -0.035, 0.035, 0.75, 0.79), paint(0xf2b619, { roughness: 0.5, metalness: 0 })), 'shaftMark'));
  lookG.add(shaft0G);
  // 지시선 끝: 회전축 옆면(앞으로 나온 부분, 위쪽)에 늘 있는 점
  lookG.add(makeTip('shaft0Tip', 1.05 + 0.12 * Math.cos(50 * DEG), 1.35 + 0.12 * Math.sin(50 * DEG), 0.58));
  // 모터 통 이름표의 지시선 끝: 통의 앞 가장자리 고리(반지름 0.83~0.90, z 0.35)의 위쪽 오른쪽 — 옆면은 비스듬해서 거의 안 보인다
  lookG.add(makeTip('housingTip', 1.05 + 0.865 * Math.cos(57.5 * DEG), 1.35 + 0.865 * Math.sin(57.5 * DEG), 0.35));

  // 전류의 점(노랑, 흐름): 전지 → 장치(빨강 선), 장치 → 전지(검정 선), 세 가닥은 제자리에서 오감
  const DOT_N = 3 + 3 + 9;
  const dotMat = glow(YELLOW, 0.9);
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 12, 8), dotMat, DOT_N);
  dots.userData.noAO = true;
  dots.castShadow = false;
  dots.frustumCulled = false;
  setMM(dots, { kind: 'flow' });
  lookG.add(dots);
  const dm = new THREE.Object3D();
  const putDot = (idx: number, x: number, y: number, z: number, s: number): void => {
    dm.position.set(x, y, z);
    dm.scale.setScalar(Math.max(1e-4, s));
    dm.updateMatrix();
    dots.setMatrixAt(idx, dm.matrix);
  };
  const AC_X = [-0.31, -0.15, 0.01];
  const dotsAt = (W: number, t: number): void => {
    const u = (((0.12 * t) % 0.12) + 0.12) % 0.12;
    const fade = (s: number): number => Math.max(0, Math.min(1, Math.min(s, 0.3 - s) / 0.03));
    for (let k = 0; k < 3; k++) {
      const s = u + 0.12 * k;
      const f = s <= 0.3 ? fade(s) : 0;
      putDot(k, -1.25 + s, 0.98, 0.13, f);
      putDot(3 + k, -0.95 - s, 0.82, 0.13, f);
    }
    for (let p = 0; p < 3; p++) {
      for (let k = 0; k < 3; k++) putDot(6 + p * 3 + k, AC_X[k]! + 0.055 * Math.sin(W - K.AXIS_DEG[p]! * DEG), AC_Y[p]!, 0.13, 1);
    }
    dots.instanceMatrix.needsUpdate = true;
  };

  // ═════════════ 1단계: 앞을 튼 모터 ═════════════
  const M = { x: 0, y: 1.75 };
  const stator1 = K.buildStator('s1');
  stator1.group.position.set(M.x, M.y, 0);
  insideG.add(stator1.group);
  const rotor1 = K.buildRotor('s1');
  rotor1.group.position.set(M.x, M.y, 0);
  insideG.add(rotor1.group);
  insideG.add(named(mesh(saddleGeo(0, M.y, 1.42, -0.8, 0.8, 0.5), paint(0x4f6678)), 's1Saddle'));
  // 자석 회전자 이름표의 지시선 끝: 회전자 앞면(z 0.50)의 한 점(늘 회전자 위)
  insideG.add(makeTip('s1RotorTip', 0.3 * Math.cos(-27.6 * DEG), M.y + 0.3 * Math.sin(-27.6 * DEG), 0.5));

  const curArrows: Arrow[] = [];
  for (let k = 0; k < 6; k++) {
    const a = makeArrow(arrYellow, `currentArrow${k}`, 0.016, 0.045, 0.1);
    curArrows.push(a);
    insideG.add(a.grp);
  }
  const fieldArrow1 = makeArrow(arrGreen, 'fieldArrow1', 0.025, 0.07, 0.14);
  insideG.add(fieldArrow1.grp);
  // 뒤따르는 각(주황): θr → W 의 굽은 띠(30° 로 만든 뒤 그룹을 θr 로 돌린다), 화살촉은 시계 반대 방향
  const lagG = named(new THREE.Group(), 'lagAngle');
  {
    const rA = 0.31;
    const dA = 0.09 / rA;
    const bandEnd = 30 * DEG - dA;
    const bg = extrude(annularSector(rA - 0.016, rA + 0.016, 0, bandEnd), 0.02, 0, 16);
    const band = mesh(bg, arrOrange);
    const hg = new THREE.ConeGeometry(0.045, 0.09, 16);
    const head = mesh(hg, arrOrange);
    const ang = bandEnd;
    head.position.set(rA * Math.cos(ang) - 0.045 * Math.sin(ang), rA * Math.sin(ang) + 0.045 * Math.cos(ang), 0);
    head.rotation.z = ang; // +y 가 접선(시계 반대 방향)을 향한다
    for (const m of [band, head]) {
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = 8;
    }
    lagG.add(band, head);
    lagG.traverse((o) => {
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(lagG, { kind: 'arrow' });
    lagG.position.set(M.x, M.y, 0.6);
    insideG.add(lagG);
  }

  // ═════════════ 2단계: 회전자를 뺀 모터, 전류 그래프, 벡터 합 ═════════════
  const M2 = { x: -1.1, y: 1.75 };
  const K2 = 0.65;
  const stator2 = K.buildStator('s2');
  stator2.group.position.set(M2.x, M2.y, 0);
  stator2.group.scale.setScalar(K2);
  sumG.add(stator2.group);
  sumG.add(named(mesh(saddleGeo(M2.x, M2.y, 1.42 * K2, -1.62, -0.58, 0.325), paint(0x4f6678)), 's2Saddle'));
  const fieldArrow2 = makeArrow(arrGreen, 'fieldArrow2', 0.02, 0.06, 0.12);
  sumG.add(fieldArrow2.grp);

  const matBoard = paint(0xf4f7f9, { roughness: 0.6, metalness: 0 });
  sumG.add(named(mesh(boxGeo(0.1, 2.1, 1.92, 3.0, -0.3, -0.2), matBoard), 'waveBoard'));
  sumG.add(named(mesh(boxGeo(0.1, 2.1, 0.3, 1.65, -0.3, -0.2), matBoard), 'sumBoard'));
  const matAxis = paint(0x5b6b76, { roughness: 0.6, metalness: 0 });
  sumG.add(
    flat(
      named(
        mesh(merge([boxGeo(0.25, 1.95, 2.454, 2.466, -0.2, -0.197), boxGeo(0.244, 0.256, 2.04, 2.88, -0.2, -0.197)]), matAxis),
        'waveAxes'
      )
    )
  );
  const waveLines: THREE.Mesh[] = [];
  for (let p = 0; p < 3; p++) {
    const m = flat(named(mesh(waveGeo(K.AXIS_DEG[p]!, -0.1955), paint(K.PHASE_COLORS[p]!, { roughness: 0.6, metalness: 0 })), `waveLine${'ABC'[p]}`));
    waveLines.push(m);
    sumG.add(m);
  }
  const cursor = flat(named(mesh(boxGeo(-0.009, 0.009, 2.04, 2.88, -0.194, -0.191), paint(0x1b1d21, { roughness: 0.6, metalness: 0 })), 'cursor'));
  sumG.add(cursor);
  const waveDots: THREE.Mesh[] = [];
  for (let p = 0; p < 3; p++) {
    const dg = new THREE.CylinderGeometry(0.04, 0.04, 0.004, 24);
    dg.rotateX(Math.PI / 2);
    const m = flat(named(mesh(dg, paint(K.PHASE_COLORS[p]!, { roughness: 0.5, metalness: 0 })), `waveDot${'ABC'[p]}`));
    m.position.z = -0.189;
    waveDots.push(m);
    sumG.add(m);
  }
  const O = { x: 1.1, y: 0.97 };
  const ring = flat(named(mesh(new THREE.TorusGeometry(0.54, 0.006, 6, 72), paint(0xb8c2ca, { roughness: 0.6, metalness: 0 })), 'sumCircle'));
  ring.position.set(O.x, O.y, -0.194);
  sumG.add(ring);
  const vecArrows: Arrow[] = [0, 1, 2].map((p) => {
    const a = makeArrow(arrPhase[p]!, `vecArrow${'ABC'[p]}`, 0.016, 0.045, 0.08);
    sumG.add(a.grp);
    return a;
  });
  const vecSum = makeArrow(arrGreen, 'vecArrowSum', 0.016, 0.045, 0.08);
  sumG.add(vecSum.grp);

  // ═════════════ 이름표 ═════════════
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const labRoot = named(new THREE.Group(), 'tags');
  g.add(labRoot);
  interface Lab {
    lg: THREE.Group;
    st: number;
    vis?: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: string | null, still = false, vis?: () => boolean): THREE.Group => {
    const lg = named(new THREE.Group(), `label${st}_${text}`);
    lg.scale.setScalar(k);
    const sp = tag(text, v3(0, 0, 0));
    if (still) sp.userData.leaderStill = true;
    lg.add(leaderTo(sp, target === null ? noLeader : target));
    labRoot.add(lg);
    labs.push({ lg, st, vis });
    return lg;
  };
  // 0단계
  addLab(0, '전지', 0.9, 'battery').position.set(-1.7, 1.62, 0);
  addLab(0, '전류 바꿈 장치', 0.9, 'inverter').position.set(-0.72, 1.85, 0);
  addLab(0, '한 방향 전류', 0.8, 'dcWireBlack').position.set(-1.1, 0.02, 0.3);
  addLab(0, '번갈아 바뀌는 전류', 0.8, 'acWireA').position.set(0.05, 2.3, 0.1);
  addLab(0, '모터 통', 0.9, 'housingTip').position.set(1.75, 2.45, 0);
  addLab(0, '회전축', 0.9, 'shaft0Tip', true).position.set(1.6, 0.35, 0.9);
  // 1단계
  const showCur = (k: number): boolean => Math.abs(curI(k)) >= 0.05;
  addLab(1, '코일 A', 0.85, 's1coilA0').position.set(1.68, 2.15, 0.6);
  addLab(1, '코일 B', 0.85, 's1coilB0').position.set(-1.5, 2.75, 0.6);
  addLab(1, '코일 C', 0.85, 's1coilC1').position.set(1.5, 2.75, 0.6);
  addLab(1, '쇠 틀', 0.85, 's1statorYoke').position.set(-1.68, 2.15, 0.6);
  addLab(1, '자석 회전자', 0.75, 's1RotorTip', true).position.set(1.72, 0.85, 0.6);
  const l1Field = addLab(1, '도는 자기장(초록)', 0.6, null);
  const l1Lag = addLab(1, '뒤따르는 각(주황)', 0.6, null);
  const l1Cur = addLab(1, '전류 방향(노랑)', 0.6, null, false, () => showCur(0));
  const l1N = addLab(1, 'N극', 0.6, null);
  const l1S = addLab(1, 'S극', 0.6, null);
  // 2단계
  addLab(2, '코일 A', 0.65, 's2coilA0').position.set(-0.24, 2.45, 0.3);
  addLab(2, '코일 B', 0.8, 's2coilB0').position.set(-1.75, 2.85, 0.3);
  addLab(2, '코일 C', 0.8, 's2coilC1').position.set(-0.62, 2.95, 0.3);
  const l2Field = addLab(2, '합친 자기장(초록)', 0.6, null);
  addLab(2, '세 코일의 전류', 0.75, null).position.set(1.1, 3.13, -0.1);
  addLab(2, '세 자기장을 더하기', 0.75, null).position.set(1.1, 1.78, -0.1);

  // ───────────── 장면 ─────────────
  const ctl = { f: F_AUTO };
  let tm = 0;
  let stage = 0;
  let manual = false;
  const curW = (): number => K.omega(stage === 1 ? ctl.f : F_AUTO) * tm;
  let curNow: [number, number, number] = [1, -0.5, -0.5];
  function curI(k: number): number {
    return curNow[K.PHASE_OF_TOOTH[k]!]!;
  }

  const apply = (): void => {
    const W = curW();
    const th = K.rotorAngle(W);
    const cur = K.currents(W);
    curNow = cur;
    const [iA, iB, iC] = cur;
    shaft0G.visible = true;
    shaft0G.rotation.z = K.rotorAngle(K.omega(F_AUTO) * tm);

    if (stage === 0) {
      dotsAt(K.omega(F_AUTO) * tm, tm);
    }
    if (stage === 1) {
      K.setStatorCurrents(stator1, iA, iB, iC);
      rotor1.group.rotation.z = th;
      for (let k = 0; k < 6; k++) {
        const p = K.PHASE_OF_TOOTH[k]!;
        const i = cur[p]!;
        const a = curArrows[k]!;
        const show = Math.abs(i) >= 0.05;
        a.grp.visible = show;
        if (!show) continue;
        const [dx, dy] = K.frontCurrentDir(p);
        const s = i > 0 ? 1 : -1;
        const L = 0.5 * Math.abs(i);
        const cx = M.x + K.R.coilMid * Math.cos(K.TOOTH_DEG[k]! * DEG);
        const cy = M.y + K.R.coilMid * Math.sin(K.TOOTH_DEG[k]! * DEG);
        putArrow(a, cx - (s * dx * L) / 2, cy - (s * dy * L) / 2, 0.66, Math.atan2(s * dy, s * dx), L);
      }
      putArrow(fieldArrow1, M.x - 0.48 * Math.cos(W), M.y - 0.48 * Math.sin(W), 0.58, W, 0.96);
      lagG.rotation.z = th;
      const cw = Math.cos(W);
      const sw = Math.sin(W);
      l1Field.position.set(M.x + 0.95 * cw, M.y + 0.95 * sw, 0.6);
      l1Lag.position.set(M.x + 0.95 * Math.cos(W - 62 * DEG), M.y + 0.95 * Math.sin(W - 62 * DEG), 0.6);
      // N·S 이름표는 자석과 함께 돈다. 뒤따르는 각의 띠(θr ~ W)와 겹치지 않게 N 쪽 반 고리의 가운데에서 45° 뒤쪽에 둔다
      const nx = 0.4 * Math.cos(th - 45 * DEG);
      const ny = 0.4 * Math.sin(th - 45 * DEG);
      l1N.position.set(M.x + nx, M.y + ny, 0.6);
      l1S.position.set(M.x - nx, M.y - ny, 0.6);
      l1Cur.position.set(-1.55, 0.78, 0.66);
    }
    if (stage === 2) {
      K.setStatorCurrents(stator2, iA, iB, iC);
      putArrow(fieldArrow2, M2.x - 0.3 * Math.cos(W), M2.y - 0.3 * Math.sin(W), 0.42, W, 0.6);
      l2Field.position.set(M2.x + 0.62 * Math.cos(W), M2.y + 0.62 * Math.sin(W), 0.5);
      const Wm = ((W % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      cursor.position.x = 0.25 + (1.7 * Wm) / (2 * Math.PI);
      for (let p = 0; p < 3; p++) waveDots[p]!.position.set(cursor.position.x, 2.46 + 0.38 * cur[p]!, -0.189);
      // 벡터를 O 에서 차례로 이어 그린다(음수 전류는 축의 반대 방향)
      let px = O.x;
      let py = O.y;
      for (let p = 0; p < 3; p++) {
        const i = cur[p]!;
        const a = vecArrows[p]!;
        const ax = Math.cos(K.AXIS_DEG[p]! * DEG);
        const ay = Math.sin(K.AXIS_DEG[p]! * DEG);
        const nx = px + 0.36 * i * ax;
        const ny = py + 0.36 * i * ay;
        a.grp.visible = Math.abs(i) >= 0.05;
        if (a.grp.visible) putArrowTo(a, px, py, -0.187, nx, ny);
        px = nx;
        py = ny;
      }
      putArrowTo(vecSum, O.x, O.y, -0.187, px, py);
    }
    for (const l of labs) l.lg.visible = l.st === stage && (l.vis ? l.vis() : true);
  };

  const setStage = (n: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(n)));
    if (stage !== 1) {
      manual = false;
      ctl.f = F_AUTO;
    }
    lookG.visible = stage === 0;
    insideG.visible = stage === 1;
    sumG.visible = stage === 2;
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
  const r = Math.round;
  const pct = (x: number): string => {
    const v = r(100 * x);
    return v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0';
  };
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const f = stage === 1 ? ctl.f : F_AUTO;
    out.push({ label: '전류가 되풀이되는 빠르기', value: `1초에 ${f}번` });
    out.push({ label: '자석이 도는 빠르기(2극 모형)', value: `1초에 ${f}바퀴` });
    if (stage === 1) {
      out.push({ label: '1분으로 바꾸면', value: `${60 * f}바퀴` });
      out.push({ label: '자석이 자기장을 뒤따르는 각', value: '30°' });
      out.push({ label: '돌리는 힘', value: '같은 전류로 낼 수 있는 최대의 50%' });
    }
    if (stage === 2) {
      out.push({ label: '지금 코일의 전류(A / B / C)', value: `${pct(curNow[0])} / ${pct(curNow[1])} / ${pct(curNow[2])}%` });
      out.push({ label: '합친 자기장의 크기', value: '한 코일 묶음의 최대 크기의 150%(늘 같음)' });
    }
    const principle = [
      '세 가닥에는 방향과 크기가 서로 다른 때에 바뀌는 전류가 흘러요. 코일이 만든 자기장이 돌아, 속의 자석과 회전축도 돌아요.',
      '자기장의 앞선 방향을 따라 자석에는 시계 반대 방향의 돌리는 힘이 생겨요. 일정하게 돌 때는 이 힘과 바퀴 쪽의 저항이 맞서며, 자석은 자기장과 같은 빠르기로 돌아요.',
      '세 전류의 크기는 1/3 주기씩 늦게 바뀌어요. 음수인 전류는 코일 축의 반대 방향으로 자기장을 만들어요. 세 자기장을 더하면 크기는 언제나 같고 방향만 돌아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '200배 느리게 보여 줘요. 실제 모터는 자석의 극과 코일이 더 많은 것이 많아요. 극이 많으면 전류가 한 번 되풀이될 때 자석은 한 바퀴보다 적게 돌아요.' });
    if (stage === 0) out.push({ label: '메모', value: '전지와 전류 바꿈 장치를 모터보다 작게 그렸어요. 냉각 통로와 구슬 받침은 생략했어요.' });
    if (stage === 1) {
      out.push({ label: '메모', value: '모터는 0단계보다 약 1.7배로 크게 그렸어요. 앞 뚜껑을 떼고 코일을 이 여섯 개에 나눠 감은 모형이에요. 뒤따르는 30°는 보기예요.' });
      out.push({ label: '메모', value: '실제 전기차는 자석의 자리를 알아내 전류의 때를 맞춰요. 그러지 않고 전류만 갑자기 빨리 바꾸면 자석이 따라가지 못할 수 있어요. 자석이 없는 전기차 모터도 있어요.' });
    }
    if (stage === 2) out.push({ label: '메모', value: '자석은 잠시 빼고 자기장만 보여 줘요. 자기장의 휘어진 모양은 생략하고 가운데의 방향만 그렸어요. 전류 그래프의 검은 선은 오른쪽 끝에 닿으면 왼쪽에서 다시 시작해요.' });
    return out;
  };

  const views = [
    { pos: [1.15, 2.35, 5.05] as [number, number, number], target: [0.03, 1.36, 0.05] as [number, number, number] },
    { pos: [0.4, 2.0, 5.0] as [number, number, number], target: [0, 1.8, 0.25] as [number, number, number] },
    { pos: [0.15, 2.1, 5.2] as [number, number, number], target: [0, 1.85, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '전류 바꿈 장치가 전지의 한 방향 전류를 세 가닥의 바뀌는 전류로 만들어요.', view: views[0]! },
      { id: 'inside', label: '도는 자기장', hint: '초록 자기장이 앞서 돌고, 빨강·파랑 자석이 조금 뒤에서 따라가요. 전류를 더 빨리 바꿔 보세요.', view: views[1]! },
      { id: 'sum', label: '세 자기장 더하기', hint: '세 화살표를 이어 보세요. 길이와 방향이 바뀌어도, 합친 초록 화살표는 늘 같은 길이로 돌아요.', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'freq', label: '전류가 되풀이되는 빠르기', min: 20, max: 100, step: 10, value: F_AUTO, unit: '번/초' }],
    presets: [
      { label: '느리게', values: { freq: 20 } },
      { label: '보통', values: { freq: 50 } },
      { label: '빠르게', values: { freq: 100 } }
    ],
    controlStage: 1,
    setControl(id: string, value: number): void {
      if (id !== 'freq') return;
      manual = true;
      ctl.f = Math.max(20, Math.min(100, value));
      apply();
    },
    resetControls(): void {
      manual = false;
      ctl.f = F_AUTO;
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
      labRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
