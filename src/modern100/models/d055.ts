// 055 걸음 모터 — 반 칸 어긋난 N극·S극 톱니 컵 둘레에서 두 묶음 코일의 전류를 차례로 바꾸면, 다른 극끼리 끌려 톱니가 4분의 1칸(5°)씩 옮겨 가며 정해진 각도만큼 돈다.
// 설계표 docs/modern100-sheets/055.md · 식은 kit/k055.ts(three 없음).
// 좌표: 오른쪽 +x, 위 +y, 보는 사람 쪽 +z. 각은 앞에서 보아 +x 가 0°, 시계 반대 방향이 +.
// 모든 움직임은 시각 t 하나만의 닫힌 식(14초 되풀이). 조작은 2단계의 걸음 수(θ = 5n 으로 바로).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, merge, mesh, shapeFrom, tint, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k055';

const DEG = K.DEG;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const GREEN = 0x2fae5a;
const YELLOW = 0xf2b619;
const COIL_A = 0xf08c1e;
const COIL_B = 0x12958f;
const COL_N = 0xd8362f;
const COL_S = 0x2f7fd8;
const COL_OFF = 0xaab4bc;
const STATOR_Y = 1.72;

// ───────────── 화살표(로컬 +x 로 0 에서 시작, 깊이 검사 끔) ─────────────
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
  coneL0: number;
}
function makeArrow(mat: THREE.Material, name: string, rod: number, coneR: number, coneL: number): Arrow {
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
/** 시작점 (x, y, z), 방향 (dx, dy)(단위), 길이 len. 화살촉은 길이의 절반을 넘지 않는다 */
function putArrow(a: Arrow, x: number, y: number, z: number, dx: number, dy: number, len: number): void {
  a.grp.position.set(x, y, z);
  a.grp.rotation.set(0, 0, Math.atan2(dy, dx));
  const cl = Math.min(a.coneL0, 0.5 * len);
  a.shaft.scale.x = Math.max(0.001, len - cl);
  a.head.position.x = len - cl;
  a.head.scale.setScalar(cl / a.coneL0);
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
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

// ───────────── 회전자: 톱니 컵 둘과 자석 ─────────────
function cupGeo(off: number, z0: number, z1: number): THREE.BufferGeometry {
  const s = shapeFrom(K.cupOutline(off) as V2[]);
  s.holes.push(circlePath(0, 0, K.R.hole));
  const g = extrude(s, z1 - z0, 0, 48);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}
function ringGeo(r0: number, r1: number, z0: number, z1: number, segs = 48): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, 0, Math.PI * 2, false);
  s.holes.push(circlePath(0, 0, r0));
  const g = extrude(s, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

interface Rotor {
  group: THREE.Group;
  cupS: THREE.Mesh;
  cupN: THREE.Mesh;
  magnet: THREE.Mesh;
}
/** 회전자(축 = z): S컵 z 0~0.15, 자석 0.15~0.21(뒤 파랑·앞 빨강), N컵 0.21~0.36, N컵 앞면의 노란 점 */
function buildStepRotor(prefix: string): Rotor {
  const group = named(new THREE.Group(), `${prefix}stepRotor`);
  const cupS = named(mesh(cupGeo(0, 0, 0.15), paint(COL_S, { roughness: 0.45, metalness: 0.3 })), `${prefix}cupS`);
  const cupN = named(mesh(cupGeo(10, 0.21, 0.36), paint(COL_N, { roughness: 0.45, metalness: 0.3 })), `${prefix}cupN`);
  const magGeo = merge([tint(ringGeo(K.R.hole, K.R.magOut, 0.15, 0.18), COL_S), tint(ringGeo(K.R.hole, K.R.magOut, 0.18, 0.21), COL_N)]);
  const magMat = paint(0xffffff, { roughness: 0.45, metalness: 0.3 });
  magMat.vertexColors = true;
  const magnet = named(mesh(magGeo, magMat), `${prefix}axialMagnet`);
  const dg = new THREE.CylinderGeometry(0.035, 0.035, 0.004, 20);
  dg.rotateX(Math.PI / 2);
  dg.translate(0.46 * Math.cos(10 * DEG), 0.46 * Math.sin(10 * DEG), 0.362);
  const dot = named(mesh(dg, paint(YELLOW, { roughness: 0.5, metalness: 0 })), `${prefix}cupMark`);
  dot.castShadow = false;
  cupN.add(dot);
  group.add(cupS, magnet, cupN);
  return { group, cupS, cupN, magnet };
}

// ───────────── 전자석 극과 코일(극의 축이 +x, z 0~0.36) ─────────────
const POLE_Z = 0.36;
function poleGeo(deg: number): THREE.BufferGeometry {
  const neckPts: V2[] = [[K.R.neckIn, -0.1]];
  for (let s = 0; s <= 8; s++) {
    const y = -0.1 + (0.2 * s) / 8;
    neckPts.push([Math.sqrt(1.225 * 1.225 - y * y), y]);
  }
  neckPts.push([K.R.neckIn, 0.1]);
  const parts = [
    extrude(shapeFrom(neckPts), POLE_Z, 0, 2),
    extrude(annularSector(K.R.headIn, K.R.headOut, -14 * DEG, 14 * DEG), POLE_Z, 0, 16),
    extrude(annularSector(K.R.poleTooth0, K.R.headIn + 0.01, 6 * DEG, 14 * DEG), POLE_Z, 0, 8),
    extrude(annularSector(K.R.poleTooth0, K.R.headIn + 0.01, -14 * DEG, -6 * DEG), POLE_Z, 0, 8)
  ];
  const g = merge(parts);
  g.translate(0, 0, POLE_Z / 2);
  g.rotateZ(deg * DEG);
  return g;
}
function coilGeo(deg: number): THREE.BufferGeometry {
  const g = merge([
    boxGeo(0.99, 1.19, -0.11, 0.11, 0.37, 0.46),
    boxGeo(0.99, 1.19, -0.11, 0.11, -0.1, -0.01),
    boxGeo(0.99, 1.19, 0.11, 0.24, -0.1, 0.46),
    boxGeo(0.99, 1.19, -0.24, -0.11, -0.1, 0.46)
  ]);
  g.rotateZ(deg * DEG);
  return g;
}
function linerGeo(deg: number): THREE.BufferGeometry {
  const g = merge([boxGeo(0.99, 1.19, 0.1, 0.11, 0, POLE_Z), boxGeo(0.99, 1.19, -0.11, -0.1, 0, POLE_Z)]);
  g.rotateZ(deg * DEG);
  return g;
}
function grooveGeo(deg: number): THREE.BufferGeometry {
  const g = merge([1.04, 1.09, 1.14].map((x) => boxGeo(x - 0.007, x + 0.007, -0.23, 0.23, 0.46, 0.462)));
  g.rotateZ(deg * DEG);
  return g;
}

export default function buildD055(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.6));

  const aMat = (c: number): THREE.MeshStandardMaterial => {
    const m = glow(c, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    return m;
  };
  const arrGreen = aMat(GREEN);
  const arrYellow = aMat(YELLOW);

  const lookG = named(new THREE.Group(), 'look');
  const rotorG = named(new THREE.Group(), 'rotorView');
  const stepG = named(new THREE.Group(), 'step');
  g.add(lookG, rotorG, stepG);

  // ═════════════ 0단계: 신호 장치 → 전선 → 걸음 모터 ═════════════
  const matSteel = paint(0x8e9ba5, { roughness: 0.5, metalness: 0.4 });
  const matEnd = paint(0x4f6678);
  const matGray = paint(0x5b6b76);
  lookG.add(named(mesh(rboxGeo(-0.25, 1.35, 0.5, 2.1, -0.75, 0.05, 0.1), matSteel), 'motorBody'));
  lookG.add(named(mesh(rboxGeo(-0.25, 1.35, 0.5, 2.1, 0.05, 0.25, 0.1), matEnd), 'motorFront'));
  lookG.add(named(mesh(rboxGeo(-0.25, 1.35, 0.5, 2.1, -0.95, -0.75, 0.1), matEnd), 'motorBack'));
  lookG.add(named(mesh(boxGeo(0, 1.1, 0.18, 0.5, -0.75, 0.15), matGray), 'motorFoot'));

  const DC = { x: 0.55, y: 1.3 };
  {
    const rg = ringGeo(0.16, 0.72, 0.25, 0.27, 64);
    rg.translate(DC.x, DC.y, 0);
    lookG.add(named(mesh(rg, paint(0xf4f7f9, { roughness: 0.55, metalness: 0 })), 'stepDial'));
    const ticks: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 72; k++) {
      const tg = k % 4 === 0 ? boxGeo(0.5, 0.7, -0.006, 0.006, 0.269, 0.274) : boxGeo(0.58, 0.7, -0.006, 0.006, 0.269, 0.274);
      tg.rotateZ(5 * k * DEG);
      tg.translate(DC.x, DC.y, 0);
      ticks.push(tg);
    }
    const tm = mesh(merge(ticks), paint(0x2a3238, { roughness: 0.6, metalness: 0 }));
    tm.castShadow = false;
    lookG.add(named(tm, 'stepTicks'));
  }
  lookG.add(named(mesh(cylGeo('z', 0.1, 0.24, 0.62, DC.x, DC.y, 32), steel()), 'shaft0'));
  const pointerG = named(new THREE.Group(), 'stepPointerG');
  pointerG.position.set(DC.x, DC.y, 0.3);
  {
    const hub = ringGeo(0.1, 0.16, 0, 0.06, 32);
    const bar = boxGeo(0.15, 0.56, -0.03, 0.03, 0, 0.06);
    const pm = named(mesh(merge([hub, bar]), paint(YELLOW, { roughness: 0.5, metalness: 0 })), 'stepPointer');
    pm.castShadow = false;
    pointerG.add(pm);
    pointerG.add(makeTip('pointerTip', 0.45, 0, 0.061));
  }
  lookG.add(pointerG);

  lookG.add(named(mesh(boxGeo(-2.0, -1.1, 0.18, 1.15, -0.35, 0.25), matGray), 'driverBox'));
  const lampMat = (c: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0, roughness: 0.4, metalness: 0 });
  const matLampA = lampMat(COIL_A);
  const matLampB = lampMat(COIL_B);
  lookG.add(named(mesh(cylGeo('z', 0.09, 0.24, 0.28, -1.78, 0.8, 24), matLampA), 'lampA'));
  lookG.add(named(mesh(cylGeo('z', 0.09, 0.24, 0.28, -1.32, 0.8, 24), matLampB), 'lampB'));
  const wireY = [0.94, 0.82, 0.7, 0.58];
  wireY.forEach((y, k) =>
    lookG.add(named(mesh(cylGeo('x', 0.022, -1.105, -0.245, y, -0.1, 12), paint(k < 2 ? COIL_A : COIL_B, { roughness: 0.5, metalness: 0 })), `wire${k}`))
  );
  lookG.add(makeTip('driverTip', -1.55, 1.05, 0.251));
  lookG.add(makeTip('wireTip', -0.68, 0.58, -0.078));
  lookG.add(makeTip('motorTip', 1.1, 2.0, 0.251));
  lookG.add(makeTip('dialTip', 0.052, 1.481, 0.271));
  lookG.add(makeTip('shaft0Tip', 0.58, 1.27, 0.621));

  // ═════════════ 1단계: 떼어 본 두 톱니 컵 ═════════════
  const exG = named(new THREE.Group(), 'exploded');
  exG.position.set(0, 1.55, 0);
  exG.rotation.y = 60 * DEG;
  exG.scale.setScalar(1.25);
  rotorG.add(exG);
  const rotor1 = buildStepRotor('r1');
  rotor1.group.position.z = -0.18;
  exG.add(rotor1.group);
  exG.add(named(mesh(cylGeo('z', 0.12, -1.25, 1.25, 0, 0, 48), steel()), 'rotorShaft'));
  exG.add(
    named(
      mesh(merge([boxGeo(-0.14, 0.14, -1.096, -0.115, 1.02, 1.18), boxGeo(-0.14, 0.14, -1.096, -0.115, -1.18, -1.02)]), paint(0x4f6678)),
      'rotorPosts'
    )
  );
  const lineMat = aMat(YELLOW);
  const offsetLine = named(mesh(cylGeo('z', 0.012, -0.5, 0.5, 0, 0.65, 10), lineMat), 'offsetLine');
  offsetLine.castShadow = false;
  offsetLine.receiveShadow = false;
  offsetLine.renderOrder = 8;
  offsetLine.layers.set(1);
  offsetLine.userData.noAO = true;
  setMM(offsetLine, { kind: 'flow' });
  exG.add(offsetLine);
  // 지시선 끝(보이는 그 부품 위, 컵이 움직여도 같은 자리)
  rotor1.cupN.add(makeTip('cupNTip', 0.731 * Math.cos(170 * DEG), 0.731 * Math.sin(170 * DEG), 0.285));
  rotor1.cupS.add(makeTip('cupSTip', 0.731 * Math.cos(160 * DEG), 0.731 * Math.sin(160 * DEG), 0.075));
  exG.add(makeTip('magnetTip', 0.501 * Math.cos(180 * DEG), 0.501 * Math.sin(180 * DEG), 0.015));
  exG.add(makeTip('lineTip', 0, 0.65, 0));
  exG.add(makeTip('axisTip1', -0.11, 0.05, 0.94));

  // ═════════════ 2단계: 한 걸음씩 ═════════════
  const stG = named(new THREE.Group(), 'stator');
  stG.position.set(0, STATOR_Y, 0);
  stepG.add(stG);
  stepG.add(named(mesh(saddleGeo(0, STATOR_Y, 1.42, -0.8, 0.8, POLE_Z), paint(0x4f6678)), 'poleSaddle'));
  {
    // 뒤뚜껑: 뒤판 r 0.13~1.42, z −0.30~−0.22 + 둘레 벽 r 1.30~1.42, z −0.22~0 (닫힌 윤곽 하나)
    const prof: V2[] = [[0.13, -0.3], [1.42, -0.3], [1.42, 0], [1.3, 0], [1.3, -0.22], [0.13, -0.22], [0.13, -0.3]];
    const lg = new THREE.LatheGeometry(
      prof.map(([r, y]) => new THREE.Vector2(r, y)),
      96
    );
    lg.rotateX(Math.PI / 2);
    stG.add(named(mesh(lg, paint(0x46545f, { roughness: 0.55, metalness: 0.3 })), 'backCover'));
    stG.add(named(mesh(ringGeo(K.R.yokeIn, K.R.yokeOut, 0, POLE_Z, 96), matSteel), 'statorYoke'));
  }
  const poleMats: THREE.MeshPhysicalMaterial[] = [];
  const coilMats: THREE.MeshPhysicalMaterial[] = [];
  const linerMat = paint(0xf3ead0, { roughness: 0.8, metalness: 0 });
  const grooveMat = paint(0x4a3a2a, { roughness: 0.7, metalness: 0 });
  for (let i = 0; i < 8; i++) {
    const deg = 45 * i;
    const pm = paint(COL_OFF, { roughness: 0.5, metalness: 0.4 });
    poleMats.push(pm);
    stG.add(named(mesh(poleGeo(deg), pm), `pole${i}`));
    stG.add(named(mesh(linerGeo(deg), linerMat), `slotLiner${i}`));
    const cm = paint(i % 2 === 0 ? COIL_A : COIL_B, { roughness: 0.55, metalness: 0.2 });
    cm.emissive = new THREE.Color(i % 2 === 0 ? COIL_A : COIL_B);
    cm.emissiveIntensity = 0;
    coilMats.push(cm);
    stG.add(named(mesh(coilGeo(deg), cm), `coil${i}`));
    const gr = named(mesh(grooveGeo(deg), grooveMat), `coil${i}Grooves`);
    gr.castShadow = false;
    gr.receiveShadow = false;
    setMM(gr, { kind: 'flow' });
    stG.add(gr);
  }
  const rotor2 = buildStepRotor('r2');
  rotor2.group.add(named(mesh(cylGeo('z', 0.12, -0.3, 0.6, 0, 0, 48), steel()), 'r2shaft'));
  stG.add(rotor2.group);
  // 지시선 끝: 극 바닥 쪽 코일 앞면 · 톱니 앞면 · 늘 컵이 지나는 자리
  stG.add(makeTip('coilATip', 1.14, 0.18, 0.461));
  stG.add(makeTip('coilBTip', 0.679, 0.933, 0.461));
  stG.add(makeTip('poleToothTip', -0.798, -0.141, 0.361));
  stG.add(makeTip('rotorTip', -0.346, 0.2, 0.361));

  // 화살표: 당기는 힘(초록, 켜진 극 넷), 전류 방향(노랑, 켜진 코일 넷)
  const forceArrows: Arrow[] = [];
  const curArrows: Arrow[] = [];
  for (let k = 0; k < 4; k++) {
    const fa = makeArrow(arrGreen, `forceArrow${k}`, 0.018, 0.05, 0.09);
    const ca = makeArrow(arrYellow, `currentArrow${k}`, 0.016, 0.045, 0.1);
    forceArrows.push(fa);
    curArrows.push(ca);
    stG.add(fa.grp, ca.grp);
  }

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

  // ───────────── 장면 상태 ─────────────
  const ctl = { step: 0 };
  let tm = 0;
  let stage = 0;
  let manual = false;
  const A = K.newAuto();
  let curN = 0;
  let curTheta = 0;
  let curTau = 0;
  const dRef = { v: 0 };
  // 수동 ↔ 자동이 바뀔 때 0.45초 동안 바늘·회전자가 건너뛰지 않게 잇는다(바뀌기 전 보이던 값과의 차이가 줄어듦)
  const BLEND = 0.45;
  const wrap360 = (x: number): number => ((((x + 180) % 360) + 360) % 360) - 180;
  const nowS = (): number => performance.now() / 1000;
  let shownTheta = 0;
  let shownTau = 0;
  let blT0 = -1;
  let blTh = 0;
  let blTau = 0;
  let raf = 0;

  // 0단계
  addLab(0, '신호 장치', 0.85, 'driverTip').position.set(-1.55, 1.48, 0.1);
  addLab(0, '전선 넷', 0.85, 'wireTip').position.set(-0.68, 0.34, 0.2);
  addLab(0, '걸음 모터', 0.85, 'motorTip').position.set(1.1, 2.4, 0.1);
  addLab(0, '걸음 표시 바늘', 0.85, 'pointerTip').position.set(0.3, 2.4, 0.3);
  addLab(0, '걸음 눈금', 0.85, 'dialTip').position.set(-0.62, 1.75, 0.3);
  addLab(0, '회전축', 0.85, 'shaft0Tip', true).position.set(1.3, 0.32, 0.6);
  // 1단계(위치는 컵이 벌어진 정도 d 를 따라간다)
  const l1N = addLab(1, 'N극 톱니 컵', 0.58, 'cupNTip');
  const l1S = addLab(1, 'S극 톱니 컵', 0.58, 'cupSTip');
  const l1Mag = addLab(1, '축 방향 자석', 0.58, 'magnetTip', true, () => dRef.v > 0.3);
  l1Mag.position.set(0, 0.48, 0.5);
  const l1Line = addLab(1, '톱니 반 칸 차이', 0.58, 'lineTip', true, () => dRef.v > 0.3);
  l1Line.position.set(0, 2.72, 0.2);
  addLab(1, '회전축', 0.58, 'axisTip1', true).position.set(1.35, 0.85, 0.7);
  // 2단계
  addLab(2, '코일 A', 0.7, 'coilATip').position.set(1.72, 2.0, 0.4);
  addLab(2, '코일 B', 0.7, 'coilBTip').position.set(1.55, 2.85, 0.4);
  addLab(2, '전자석 극의 톱니', 0.62, 'poleToothTip').position.set(-1.62, 1.32, 0.4);
  addLab(2, '톱니 회전자', 0.7, 'rotorTip').position.set(-1.68, 2.62, 0.4);
  addLab(2, '빨강 = N극', 0.7, null).position.set(-1.6, 0.5, 0.4);
  addLab(2, '파랑 = S극', 0.7, null).position.set(1.6, 0.5, 0.4);
  const l2Force = addLab(2, '톱니를 당기는 힘', 0.5, null, false, () => forceShown);
  const l2Cur = addLab(2, '전류 방향', 0.5, null);
  let forceShown = false;

  // ───────────── 장면 ─────────────
  const setLamp = (m: THREE.MeshStandardMaterial, on: boolean, c: number): void => {
    m.emissiveIntensity = on ? 0.9 : 0;
    m.color.setHex(on ? c : 0x3a3f44);
  };

  const apply = (): void => {
    if (manual) {
      curN = ctl.step;
      curTheta = K.STEP_DEG * ctl.step;
      curTau = 0;
      A.nF = ctl.step;
      A.nB = 0;
      A.forward = true;
    } else {
      K.autoAt(tm, A);
      curN = A.n;
      curTheta = A.theta;
      curTau = A.tau;
    }
    if (blT0 >= 0) {
      const u = (nowS() - blT0) / BLEND;
      if (u >= 1) blT0 = -1;
      else {
        const e = 1 - u * u * (3 - 2 * u);
        curTheta += blTh * e;
        curTau += blTau * e;
      }
    }
    shownTheta = curTheta;
    shownTau = curTau;
    const n = curN;
    const grp = K.groupOn(n);
    const rotorTh = stage === 1 ? 0 : curTheta;

    if (stage === 0) {
      pointerG.rotation.z = 90 * DEG + curTheta * DEG;
      setLamp(matLampA, grp === 0, COIL_A);
      setLamp(matLampB, grp === 1, COIL_B);
    }
    if (stage === 1) {
      const d = K.openD(tm);
      dRef.v = d;
      rotor1.cupN.position.z = d;
      rotor1.cupS.position.z = -d;
      const vis = d > 0.05;
      offsetLine.visible = vis;
      if (vis) offsetLine.scale.z = 2 * d + 0.36;
      l1N.position.set(1.0825 * d + 0.5, 2.62, 0.625 * d);
      l1S.position.set(-1.0825 * d - 0.5, 2.62, -0.625 * d);
    }
    if (stage === 2) {
      rotor2.group.rotation.z = rotorTh * DEG;
      for (let i = 0; i < 8; i++) {
        const s = K.poleSigma(n, i);
        poleMats[i]!.color.setHex(s === 0 ? COL_OFF : s > 0 ? COL_S : COL_N);
        coilMats[i]!.emissiveIntensity = s === 0 ? 0 : 0.45;
      }
      forceShown = false;
      let k = 0;
      for (let i = grp; i < 8; i += 2) {
        const P = K.poleDeg(i) * DEG;
        const s = K.poleSigma(n, i);
        // 당기는 힘: 극 안쪽(r 0.46, z 0.42), τ 의 부호 쪽 접선
        const fa = forceArrows[k]!;
        const len = 0.3 * Math.abs(curTau);
        const show = len >= 0.3 * 0.15;
        fa.grp.visible = show;
        if (show) {
          const tx = -Math.sin(P) * (curTau > 0 ? 1 : -1);
          const ty = Math.cos(P) * (curTau > 0 ? 1 : -1);
          const cx = 0.46 * Math.cos(P);
          const cy = 0.46 * Math.sin(P);
          putArrow(fa, cx - (tx * len) / 2, cy - (ty * len) / 2, 0.42, tx, ty, len);
          forceShown = true;
        }
        // 전류 방향: 코일 앞면(r 1.09, z 0.50), 길이 0.36
        const [dx, dy] = K.currentDir(K.poleDeg(i), s);
        const ca = curArrows[k]!;
        const cx = 1.09 * Math.cos(P);
        const cy = 1.09 * Math.sin(P);
        putArrow(ca, cx - dx * 0.18, cy - dy * 0.18, 0.5, dx, dy, 0.36);
        k++;
      }
      const Q = K.labelPoleDeg(n) * DEG;
      l2Force.position.set(0.3 * Math.cos(Q), STATOR_Y + 0.3 * Math.sin(Q), 0.42);
      const iQ = Math.round(K.labelPoleDeg(n) / 45);
      const sQ = K.poleSigma(n, iQ);
      const QA = Q - 9 * DEG * sQ;
      l2Cur.position.set(1.32 * Math.cos(QA), STATOR_Y + 1.32 * Math.sin(QA), 0.5);
    }
    for (const l of labs) l.lg.visible = l.st === stage && (l.vis ? l.vis() : true);
  };

  /** 막 바뀐 모드의 목표 값과 바뀌기 전에 보이던 값의 차이를 구해 0.45초 동안 줄인다(각은 가까운 쪽으로) */
  const startBlend = (pTh: number, pTau: number): void => {
    let th: number;
    let tau: number;
    if (manual) {
      th = K.STEP_DEG * ctl.step;
      tau = 0;
    } else {
      K.autoAt(tm, A);
      th = A.theta;
      tau = A.tau;
    }
    blTh = wrap360(pTh - th);
    blTau = pTau - tau;
    blT0 = nowS();
    // 멈춰 있어도(update 가 없어도) 잇는 동안은 직접 다시 그린다
    if (raf === 0 && typeof requestAnimationFrame === 'function') {
      const kick = (): void => {
        raf = 0;
        apply();
        if (blT0 >= 0) raf = requestAnimationFrame(kick);
      };
      raf = requestAnimationFrame(kick);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    lookG.visible = stage === 0;
    rotorG.visible = stage === 1;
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
    const n = curN;
    if (stage === 1) {
      out.push({ label: '두 컵의 톱니 차이', value: '10°(반 칸)' });
      out.push({ label: '걸음 수', value: manual ? `${ctl.step}번(이 단계의 컵은 벌려 보는 그림이라 쓰지 않아요)` : '조작하면 겉모습과 한 걸음씩 단계에서 반영돼요' });
    } else {
      out.push({ label: '지금 켠 코일', value: K.groupOn(n) === 0 ? '코일 A' : '코일 B' });
      out.push({ label: '전류 방향', value: K.qOf(n) > 0 ? '처음 방향' : '반대 방향' });
      out.push({ label: '한 걸음', value: '5°(톱니 한 칸 20°의 4분의 1)' });
      out.push({ label: '보낸 신호', value: manual ? `${ctl.step}번` : `앞으로 ${A.nF}번, 반대로 ${A.nB}번` });
      out.push({ label: '지금 멈출 자리', value: `${K.STEP_DEG * n}°` });
      if (!manual) {
        const dir = A.forward ? 1 : -1;
        const diff = Math.abs(K.STEP_DEG * n - curTheta);
        const mv = blT0 >= 0 ? '조작한 자리에서 자동으로 이어지는 중' : diff <= 0.2 ? '멈출 자리에 있음' : curTau * dir > 0 ? '다음 자리로 끌려가는 중' : '지나친 만큼 되돌아오는 중';
        out.push({ label: '회전자의 움직임', value: mv });
      }
    }
    const principle = [
      '신호를 한 번 보내면 정해진 각도만큼 돌아요. 신호의 수로 얼마나 돌지, 신호의 빠르기로 얼마나 빨리 돌지 정해요.',
      '축 방향 자석 때문에 앞 컵은 N극, 뒤 컵은 S극이에요. 두 컵의 톱니가 반 칸 어긋나서, 둘레에는 N극과 S극 톱니가 번갈아 있어요.',
      '다른 극은 끌고 같은 극은 밀어요. 켜진 묶음의 톱니가 맞으면, 꺼진 묶음은 4분의 1칸 어긋나요. 이번에는 그 묶음을 켜서 한 걸음 더 돌려요. 34번처럼 자기장을 매끄럽게 돌리는 것이 아니라, 정해진 자리로 뚝뚝 옮겨요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '보통은 자리를 재지 않아요. 신호가 너무 빠르거나 짐이 무거우면 걸음을 놓칠 수 있고, 놓친 것도 몰라요. 자리를 재며 고치는 54번 서보 모터와 달라요. 자리를 재는 부품을 붙인 걸음 모터도 있어요.' });
    out.push({ label: '메모', value: '톱니 50개와 1.8° 걸음의 혼합형 모터를 톱니 18개와 5° 걸음으로 줄였어요(실제의 예는 신호 200번에 한 바퀴). 지나쳤다가 떨며 멈추는 것은 크고 느리게 그렸어요. 자석이 없는 것과 여러 걸음을 더 잘게 나누는 것도 있어요.' });
    if (stage === 1) out.push({ label: '메모', value: '컵은 보기 위해 벌린 것이에요. 실제로는 자석과 함께 축에 붙어 있어요. 크기는 “한 걸음씩”보다 1.25배 크게 그렸어요.' });
    if (stage === 2) out.push({ label: '메모', value: '극마다 톱니 둘만 그리고 힘은 화살표 하나로 모았어요. 앞뚜껑을 떼었어요. 값을 바꾸면 다 멈춘 자리를 바로 보여 줘요.' });
    return out;
  };

  const views = [
    { pos: [0.6, 2.1, 4.5] as [number, number, number], target: [-0.32, 1.22, 0] as [number, number, number] },
    { pos: [0.8, 2.2, 4.1] as [number, number, number], target: [0, 1.5, 0] as [number, number, number] },
    { pos: [0.15, 1.95, 4.75] as [number, number, number], target: [0, 1.7, 0.1] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '등이 바뀔 때마다 바늘이 눈금 한 칸(5°)씩 움직여요. 신호의 차례를 거꾸로 하면 반대로 돌아요.', view: views[0]! },
      { id: 'rotor', label: '두 톱니 컵', hint: '빨간 N극 컵과 파란 S극 컵을 떼어 봐요. 노란 선은 톱니에서 시작해 뒤 컵의 홈에 닿아요.', view: views[1]! },
      { id: 'step', label: '한 걸음씩', hint: '켜진 극의 파랑은 빨간 톱니와, 빨강은 파란 톱니와 맞아요. 꺼진 묶음은 4분의 1칸 어긋나 있어요.', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'step', label: '걸음 수(보낸 신호)', min: 0, max: K.MAX_STEP, step: 1, value: 0, unit: '걸음' }],
    presets: [
      { label: '처음', values: { step: 0 } },
      { label: '한 걸음', values: { step: 1 } },
      { label: '톱니 한 칸', values: { step: 4 } },
      { label: '반 바퀴', values: { step: 36 } },
      { label: '한 바퀴', values: { step: 72 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'step') return;
      const was = manual;
      const pTh = shownTheta;
      const pTau = shownTau;
      manual = true;
      ctl.step = Math.max(0, Math.min(K.MAX_STEP, Math.round(value)));
      if (!was) startBlend(pTh, pTau);
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      const pTh = shownTheta;
      const pTau = shownTau;
      manual = false;
      ctl.step = 0;
      startBlend(pTh, pTau);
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
      if (raf !== 0 && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      raf = 0;
      labRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
