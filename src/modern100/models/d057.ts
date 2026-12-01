// 057 사이클로이드 감속기 — 비껴난 바퀴가 물결 원판을 고정 핀 열 개 안에서 휘돌리면, 물결이 아홉 개라 입력 한 바퀴에 원판은 물결 하나(40°)만큼 반대로 돌고, 여섯 출력 핀이 그 느린 회전만 전한다.
// 설계표 docs/modern100-sheets/057.md · 윤곽과 식은 kit/k057.ts(three 없음). 12 초 되풀이(입력 세 바퀴, 원판·출력은 −120°).
// 좌표: drive 로컬 z 가 축(+z 가 입력 쪽). 앞(입력 쪽)에서 보아 +x 가 0°, 시계 반대 방향이 +. α = 입력축 각, β = −α/9.
// 크기: 핀 고리 바깥 지름 7 cm 로 보면 1 단위 ≈ 2.5 cm(설명하려고 확대한 모형, 실제 제품의 치수가 아니다).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { annularSector, circlePts, extrude, lathe, merge, mesh, pathFrom, shapeFrom, tint, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k057';

const DEG = K.DEG;
const E = K.E;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const GREEN = 0x2fae5a;
const YELLOW = 0xf2b619;
const RED = 0xe03a2e;
const CUT = 0xf2c79b;

// ───────────── 화살표·선 ─────────────
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
  coneL0: number;
}
const flagOverlay = (o: THREE.Object3D): void => {
  o.traverse((m) => {
    m.layers.set(1);
    m.userData.noAO = true;
    const me = m as THREE.Mesh;
    if (me.isMesh === true) {
      me.castShadow = false;
      me.receiveShadow = false;
      me.renderOrder = 8;
    }
  });
};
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
  grp.add(shaft, head);
  flagOverlay(grp);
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
/** 길이 0.09, 방향 +x 로 놓인 노란 선(끝에 작은 공, 화살촉 없음) */
function makeLine(mat: THREE.Material, name: string): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const rg = new THREE.CylinderGeometry(0.01, 0.01, E, 10);
  rg.rotateZ(-Math.PI / 2);
  rg.translate(E / 2, 0, 0);
  grp.add(mesh(rg, mat));
  for (const x of [0, E]) {
    const b = mesh(new THREE.SphereGeometry(0.018, 14, 10), mat);
    b.position.x = x;
    grp.add(b);
  }
  flagOverlay(grp);
  setMM(grp, { kind: 'flow' });
  return grp;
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

// ───────────── 모양 ─────────────
/** 아래쪽 호(반지름 rr, 중심 원점)에 맞춘 받침 판: x0~x1, y yBottom~호, z z0~z1 */
function saddleGeo(rr: number, x0: number, x1: number, yBottom: number, z0: number, z1: number): THREE.BufferGeometry {
  const pts: V2[] = [[x0, yBottom], [x1, yBottom]];
  const n = Math.max(2, Math.round((x1 - x0) / 0.04));
  for (let s = n; s >= 0; s--) {
    const x = x0 + ((x1 - x0) * s) / n;
    pts.push([x, -Math.sqrt(rr * rr - x * x)]);
  }
  const g = extrude(shapeFrom(pts), z1 - z0, 0, 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}
/** 속이 빈 원판(고리) r0~r1, z0~z1. 구멍은 실제로 뚫는다 */
function annulusGeo(r0: number, r1: number, z0: number, z1: number, segs = 96): THREE.BufferGeometry {
  const s = shapeFrom(circlePts(r1, segs));
  s.holes.push(pathFrom(circlePts(r0, segs)));
  const g = extrude(s, z1 - z0, 0, 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}
const holePts = (cx: number, cy: number, r: number, n = 96): V2[] => circlePts(r, n, cx, cy);

function pinRingGeo(): THREE.BufferGeometry {
  const s = shapeFrom(circlePts(K.RING_OUT, 96));
  s.holes.push(pathFrom(K.ringInnerOutline()));
  const g = extrude(s, 0.34, 0, 2);
  g.translate(0, 0, 0.17);
  return g;
}
/** 고정 핀 열 개: 핀 하나하나를 36°j 만큼 돌려 꼭짓점이 고리의 홈과 맞게 한다 */
function ringPinsGeo(): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  for (let j = 0; j < K.NP; j++) {
    const phi = ((360 / K.NP) * j) * DEG;
    const g = cylGeo('z', K.RPIN, 0, 0.38, 0, 0, K.PIN_SEG);
    g.rotateZ(phi);
    g.translate(K.RP * Math.cos(phi), K.RP * Math.sin(phi), 0);
    gs.push(g);
  }
  return merge(gs);
}
function discGeo(): THREE.BufferGeometry {
  const s = shapeFrom(K.discOutline(1080));
  s.holes.push(pathFrom(holePts(0, 0, K.R_HUB)));
  for (let k = 0; k < 6; k++) {
    const a = K.outAngle(k) * DEG;
    s.holes.push(pathFrom(holePts(K.RO * Math.cos(a), K.RO * Math.sin(a), K.R_OUT_HOLE)));
  }
  const g = extrude(s, 0.24, 0, 2);
  g.translate(0, 0, 0.18);
  return g;
}
function eccentricGeo(): THREE.BufferGeometry {
  const s = shapeFrom(circlePts(K.R_HUB, 96));
  s.holes.push(pathFrom(holePts(-E, 0, 0.13)));
  const g = extrude(s, 0.28, 0, 2);
  g.translate(0, 0, 0.2);
  return g;
}
function outPinsGeo(): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const a = K.outAngle(k) * DEG;
    gs.push(cylGeo('z', K.R_OUT_PIN, -0.5, 0.38, K.RO * Math.cos(a), K.RO * Math.sin(a), 48));
  }
  return merge(gs);
}
/** 출력 팔: 120° 간격 세 갈래(끝 r 0.72~0.80 노랑), z −1.52~−1.40 */
function starGeo(): THREE.BufferGeometry {
  const body = extrude(shapeFrom(K.starOutline(0.72, 0.09)), 0.12, 0, 2);
  body.translate(0, 0, -1.46);
  const parts: THREE.BufferGeometry[] = [tint(body, GREEN)];
  for (let k = 0; k < 3; k++) {
    const t = boxGeo(0.72, 0.8, -0.09, 0.09, -1.52, -1.4);
    t.rotateZ((120 * k * DEG));
    parts.push(tint(t, YELLOW));
  }
  return merge(parts);
}

export default function buildD057(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.8));
  const drive = named(new THREE.Group(), 'drive');
  g.add(drive);

  const aMat = (c: number): THREE.MeshStandardMaterial => {
    const m = glow(c, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    return m;
  };

  // 부품과 보이는 단계
  const vis: { o: THREE.Object3D; st: number[] }[] = [];
  const put = (parent: THREE.Object3D, o: THREE.Object3D, st: number[]): THREE.Object3D => {
    parent.add(o);
    vis.push({ o, st });
    return o;
  };
  const M = (c: number, rough = 0.5, metal = 0.3): THREE.MeshPhysicalMaterial => paint(c, { roughness: rough, metalness: metal });

  // ═════════════ 고정 쪽(1단계만) ═════════════
  put(drive, named(mesh(pinRingGeo(), M(0x8e9ba5, 0.5, 0.4)), 'pinRing'), [1]);
  put(drive, named(mesh(annulusGeo(0.98, 1.4, -0.08, 0), M(0x46545f, 0.55, 0.3)), 'pinBack'), [1]);
  put(drive, named(mesh(ringPinsGeo(), M(0xd5dde2, 0.4, 0.4)), 'ringPins'), [1]);
  put(drive, named(mesh(saddleGeo(1.4, -0.6, 0.6, -1.54, 0, 0.34), M(0x4f6678, 0.5, 0.2)), 'ringSaddle'), [1]);

  // ═════════ 입력쪽: 입력축(α 로 돎)과 편심 바퀴, 물결 원판 ═════════
  const inputRot = named(new THREE.Group(), 'inputRot');
  drive.add(inputRot);
  put(inputRot, named(mesh(cylGeo('z', 0.13, -0.5, 0.35, 0, 0, 96), steel()), 'inputShaft'), [1, 2, 3]);
  put(inputRot, named(mesh(cylGeo('z', 0.13, 0.35, 0.596, 0, 0, 96), steel()), 'inputStub'), [1, 2]);
  {
    const cut = named(mesh(cylGeo('z', 0.13, 0.596, 0.6, 0, 0, 96), M(CUT, 0.8, 0)), 'inputStubCut');
    cut.castShadow = false;
    put(inputRot, cut, [1, 2]);
  }
  const eccG = named(new THREE.Group(), 'eccentric');
  put(drive, eccG, [1, 2, 3]);
  eccG.add(named(mesh(eccentricGeo(), M(0xf08c1e, 0.45, 0.25)), 'eccentricBody'));
  {
    const dot = named(mesh(cylGeo('z', 0.035, 0.34, 0.344, 0.14, 0, 20), M(0x151a1e, 0.6, 0)), 'eccentricMark');
    dot.castShadow = false;
    eccG.add(dot);
  }
  const discG = named(new THREE.Group(), 'waveDisc');
  put(drive, discG, [1, 2, 3]);
  discG.add(named(mesh(discGeo(), M(0x2f7fd8, 0.45, 0.3)), 'waveDiscBody'));
  {
    const dots: THREE.BufferGeometry[] = [];
    for (const a of [20, 140, 260]) dots.push(cylGeo('z', 0.04, 0.3, 0.304, 0.98 * Math.cos(a * DEG), 0.98 * Math.sin(a * DEG), 24));
    const dm = named(mesh(merge(dots), paint(YELLOW, { roughness: 0.5, metalness: 0 })), 'waveDiscMarks');
    dm.castShadow = false;
    discG.add(dm);
  }

  // ═════════ 출력 쪽(β 로 돎) ═════════
  const outRot = named(new THREE.Group(), 'outputRot');
  drive.add(outRot);
  const matOut = M(GREEN, 0.45, 0.25);
  put(outRot, named(mesh(cylGeo('z', 0.86, -0.62, -0.5, 0, 0, 96), matOut), 'outputPlate'), [1, 2, 3]);
  put(outRot, named(mesh(outPinsGeo(), matOut), 'outputPins'), [1, 2, 3]);
  put(outRot, named(mesh(cylGeo('z', 0.18, -1.4, -0.62, 0, 0, 48), steel()), 'outputShaft'), [0, 1, 2, 3]);
  {
    const sm = paint(0xffffff, { roughness: 0.45, metalness: 0.25 });
    sm.vertexColors = true;
    put(outRot, named(mesh(starGeo(), sm), 'outputStar'), [0, 1, 2, 3]);
  }
  put(drive, named(mesh(boxGeo(-0.22, 0.22, -1.54, -0.18, -1.24, -1.08), M(0x4f6678, 0.5, 0.2)), 'outPost'), [1, 2, 3]);

  // ═════════ 0단계: 겉모습 ═════════
  {
    const prof: V2[] = [[0.185, -0.9], [1.44, -0.9], [1.44, 0.5], [0.135, 0.5], [0.135, 0.42], [1.405, 0.42], [1.405, -0.82], [0.185, -0.82], [0.185, -0.9]];
    const hg = lathe(prof, 96);
    hg.rotateX(Math.PI / 2);
    put(drive, named(mesh(hg, M(0x5b7f95, 0.5, 0.3)), 'lookHousing'), [0]);
  }
  put(drive, named(mesh(saddleGeo(1.44, -0.6, 0.6, -1.525, -0.7, 0.25), M(0x4f6678, 0.5, 0.2)), 'housingSaddle'), [0]);
  const flagG = named(new THREE.Group(), 'lookShaft');
  put(drive, flagG, [0]);
  flagG.add(named(mesh(cylGeo('z', 0.13, 0.4, 1.0, 0, 0, 48), steel()), 'lookShaftBar'));
  {
    const yel = paint(YELLOW, { roughness: 0.5, metalness: 0 });
    const red = paint(0xe03a2e, { roughness: 0.5, metalness: 0 });
    flagG.add(named(mesh(merge([boxGeo(0.125, 0.2, -0.05, 0.05, 0.8, 0.88), boxGeo(-0.28, -0.125, -0.05, 0.05, 0.8, 0.88)]), yel), 'lookFlag'));
    flagG.add(named(mesh(boxGeo(0.2, 0.28, -0.05, 0.05, 0.8, 0.88), red), 'lookFlagRed'));
  }
  put(drive, named(mesh(cylGeo('z', 0.5, 1.0, 1.75, 0, 0, 64), M(0x3f4a54, 0.5, 0.4)), 'inputMotor'), [0]);
  put(drive, named(mesh(saddleGeo(0.5, -0.3, 0.3, -1.525, 1.15, 1.6), M(0x4f6678, 0.5, 0.2)), 'motorStand'), [0]);
  put(outRot, named(mesh(annulusGeo(0.18, 0.6, -1.36, -0.98, 96), matOut), 'lookDrum'), [0]);
  {
    const sg: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 6; k++) {
      const c = K.outAngle(k);
      const sh = annularSector(0.6, 0.606, (c - 6) * DEG, (c + 6) * DEG);
      const eg = extrude(sh, 0.34, 0, 4);
      eg.translate(0, 0, -1.17);
      sg.push(eg);
    }
    const sm = named(mesh(merge(sg), paint(YELLOW, { roughness: 0.5, metalness: 0 })), 'lookDrumStripes');
    sm.castShadow = false;
    put(outRot, sm, [0]);
  }

  // ═════════ 화살표와 설명선 ═════════
  const arrGreen = aMat(GREEN);
  const arrRed = aMat(RED);
  const arrYellow = aMat(YELLOW);
  // 1단계: 원판이 도는 쪽(시계 방향 굽은 화살표, 고리 밖 r 1.47, 75° → 45°, z 0.38)
  {
    const R = 1.47;
    const grp = named(new THREE.Group(), 'spinArrow');
    const pts: THREE.Vector3[] = [];
    const a0 = 75;
    const a1 = 45 + (0.09 / R) / DEG;
    for (let i = 0; i <= 16; i++) {
      const a = (a0 + ((a1 - a0) * i) / 16) * DEG;
      pts.push(v3(R * Math.cos(a), R * Math.sin(a), 0.38));
    }
    const tube = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.018, 8, false), arrGreen);
    const hg = new THREE.ConeGeometry(0.05, 0.09, 16);
    hg.rotateZ(-Math.PI / 2);
    hg.translate(0.045, 0, 0);
    const head = mesh(hg, arrGreen);
    const tip = [R * Math.cos(45 * DEG), R * Math.sin(45 * DEG)];
    const dir = [Math.sin(45 * DEG), -Math.cos(45 * DEG)];
    head.position.set(tip[0]! - 0.09 * dir[0]!, tip[1]! - 0.09 * dir[1]!, 0.38);
    head.rotation.z = Math.atan2(dir[1]!, dir[0]!);
    grp.add(tube, head);
    flagOverlay(grp);
    setMM(grp, { kind: 'arrow' });
    put(drive, grp, [1]);
  }
  // 3단계: 편심량 선 일곱 개와 구멍이 핀을 미는 힘
  const lines: THREE.Group[] = [];
  for (let k = 0; k < 7; k++) lines.push(put(drive, makeLine(arrYellow, `offsetLine${k}`), [3]) as THREE.Group);
  const forceArrows: Arrow[] = [];
  for (let k = 0; k < 6; k++) {
    const fa = makeArrow(arrRed, `forceArrow${k}`, 0.018, 0.05, 0.09);
    forceArrows.push(fa);
    put(drive, fa.grp, [3]);
  }

  // ═════════ 지시선 끝(보이지 않는 작은 삼각형) ═════════
  const tipFix = (name: string, x: number, y: number, z: number): THREE.Mesh => {
    const t = makeTip(name, x, y, z);
    drive.add(t);
    return t;
  };
  tipFix('motorTip0', 0.45, 0.22, 1.4);
  tipFix('inShaftTip0', 0.125, 0.04, 0.94);
  tipFix('housingTip0', 1.25, 0.72, -0.2);
  tipFix('drumTip0', 0.5744, 0.2135, -1.28);
  tipFix('ringTip1', 1.3 * Math.cos(126 * DEG), 1.3 * Math.sin(126 * DEG), 0.341);
  tipFix('ringPinTip1', -1.12, 0, 0.381);
  const discTip1 = tipFix('discTip1', 0, 0, 0.305);
  tipFix('eccTip1', 0.18 * Math.cos(-25 * DEG), 0.18 * Math.sin(-25 * DEG), 0.345);
  const pinTip1 = tipFix('pinTip1', 0, 0, 0.381);
  const discTip2 = tipFix('discTip2', 0, 0, 0.305);
  tipFix('inTip2', 0.06, 0, 0.601);
  const pinTip2 = tipFix('pinTip2', 0, 0, -0.4);
  tipFix('plateTip2', 0.745, 0.43, -0.56);
  tipFix('outShaftTip2', 0.169, 0.062, -1.3);
  const holeTip3 = tipFix('holeTip3', 0, 0, 0.301);
  const pinTip3 = tipFix('pinTip3', 0, 0, 0.381);
  tipFix('shaftTip3', 0, 0, 0.356);
  tipFix('eccTip3', 0.18 * Math.cos(225 * DEG), 0.18 * Math.sin(225 * DEG), 0.345);

  // ═════════ 이름표 ═════════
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
  const addLab = (st: number, text: string, k: number, target: string | null, x: number, y: number, z: number, vf?: () => boolean): THREE.Group => {
    const lg = named(new THREE.Group(), `label${st}_${text}`);
    lg.scale.setScalar(k);
    lg.position.set(x, y, z);
    const sp = tag(text, v3(0, 0, 0));
    lg.add(leaderTo(sp, target === null ? noLeader : target));
    labRoot.add(lg);
    labs.push({ lg, st, vis: vf });
    return lg;
  };
  addLab(0, '작은 모터', 0.8, 'motorTip0', -1.12, 2.2, 0.2);
  addLab(0, '입력축(빠름)', 0.8, 'inShaftTip0', -0.85, 0.42, 0.75);
  addLab(0, '감속기 통', 0.8, 'housingTip0', 0.1, 2.8, 0);
  addLab(0, '출력 통(느림)', 0.8, 'drumTip0', 1.35, 2.35, 0);
  addLab(1, '핀 고리(고정)', 0.75, 'ringTip1', -1.6, 2.88, 0.4);
  addLab(1, '고정 핀', 0.75, 'ringPinTip1', -1.8, 1.25, 0.4);
  addLab(1, '물결 원판', 0.75, 'discTip1', -1.6, 0.52, 0.4);
  addLab(1, '편심 바퀴', 0.75, 'eccTip1', 1.72, 1.7, 0.6);
  addLab(1, '출력 핀', 0.75, 'pinTip1', 1.62, 0.62, 0.4);
  addLab(1, '원판이 도는 쪽', 0.75, null, 1.4, 2.97, 0.4);
  addLab(2, '물결 원판', 0.68, 'discTip2', -1.15, 2.79, 0.4);
  addLab(2, '입력축', 0.68, 'inTip2', -1.25, 1.22, 0.6);
  addLab(2, '출력 핀', 0.68, 'pinTip2', 0.45, 2.95, 0.2);
  addLab(2, '출력 원판', 0.68, 'plateTip2', 1.2, 2.67, 0);
  addLab(2, '출력축', 0.68, 'outShaftTip2', 1.5, 1.12, 0.1);
  addLab(3, '물결 원판의 구멍', 0.62, 'holeTip3', -1.34, 2.72, 0.4);
  addLab(3, '출력 핀', 0.62, 'pinTip3', 1.42, 2.72, 0.4);
  addLab(3, '편심 바퀴', 0.62, 'eccTip3', -1.45, 0.75, 0.4);
  addLab(3, '편심량', 0.62, 'shaftTip3', 1.45, 0.75, 0.4);
  let forceS0 = 0;
  const l3Force = addLab(3, '구멍이 핀을 미는 힘', 0.5, null, 0, 0, 0.45, () => forceS0 > 0.9);

  // ───────────── 장면 상태 ─────────────
  let tm = 0;
  let stage = 0;

  const apply = (): void => {
    const al = K.alphaOf(tm);
    const be = K.betaOf(tm);
    const ca = Math.cos(al);
    const sa = Math.sin(al);
    const ex = E * ca;
    const ey = E * sa;
    inputRot.rotation.z = al;
    eccG.position.set(ex, ey, 0);
    eccG.rotation.z = al;
    discG.position.set(ex, ey, 0);
    discG.rotation.z = be;
    outRot.rotation.z = be;
    flagG.rotation.z = al;

    if (stage === 1) {
      const ps = K.nearestPeakDeg(be, 215) * DEG;
      discTip1.position.set(ex + 0.98 * Math.cos(ps), ey + 0.98 * Math.sin(ps), 0.305);
      const o = K.nearestOut(be, 305).deg * DEG;
      pinTip1.position.set(K.RO * Math.cos(o), K.RO * Math.sin(o), 0.381);
    }
    if (stage === 2) {
      const ps = K.nearestPeakDeg(be, 120) * DEG;
      discTip2.position.set(ex + 0.98 * Math.cos(ps), ey + 0.98 * Math.sin(ps), 0.305);
      const o = K.nearestOut(be, 0).deg * DEG;
      pinTip2.position.set(K.RO * Math.cos(o) + K.R_OUT_PIN, K.RO * Math.sin(o), -0.4);
    }
    if (stage === 3) {
      const h = K.nearestOut(be, 125).deg * DEG;
      holeTip3.position.set(K.RO * Math.cos(h) + ex + 0.172 * Math.cos(h), K.RO * Math.sin(h) + ey + 0.172 * Math.sin(h), 0.301);
      const o = K.nearestOut(be, 55).deg * DEG;
      pinTip3.position.set(K.RO * Math.cos(o), K.RO * Math.sin(o), 0.381);
      // 편심량 선 일곱 개: 여섯은 출력 핀 중심에서 구멍 중심으로, 하나는 축 중심에서 편심 중심으로(길이 0.09, 방향 E)
      for (let k = 0; k < 6; k++) {
        const gk = be + K.outAngle(k) * DEG;
        const px = K.RO * Math.cos(gk);
        const py = K.RO * Math.sin(gk);
        lines[k]!.position.set(px, py, 0.39);
        lines[k]!.rotation.z = al;
        const s = Math.sin(gk - al);
        const fa = forceArrows[k]!;
        const show = s > 0.1;
        fa.grp.visible = show;
        if (show) {
          const len = 0.3 * s;
          const endX = px - 0.08 * ca;
          const endY = py - 0.08 * sa;
          putArrow(fa, endX - len * ca, endY - len * sa, 0.42, ca, sa, len);
        }
        if (k === 0) {
          forceS0 = s;
          l3Force.position.set(px - (0.18 + 0.3 * s) * ca, 1.72 + py - (0.18 + 0.3 * s) * sa, 0.45);
        }
      }
      lines[6]!.position.set(0, 0, 0.39);
      lines[6]!.rotation.z = al;
    }
    for (const l of labs) l.lg.visible = l.st === stage && (l.vis ? l.vis() : true);
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    if (stage === 0) {
      drive.position.set(0.15, 1.4, 0);
      drive.rotation.set(0, -90 * DEG, 0);
      drive.scale.setScalar(0.8);
    } else if (stage === 2) {
      drive.position.set(-0.15, 1.72, 0);
      drive.rotation.set(0, -62 * DEG, 0);
      drive.scale.setScalar(1);
    } else {
      drive.position.set(0, 1.72, 0);
      drive.rotation.set(0, 0, 0);
      drive.scale.setScalar(1);
    }
    for (const p of vis) p.o.visible = p.st.includes(stage);
    forceS0 = 0;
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
    const c = K.mod(tm, K.PERIOD);
    const alDeg = Math.round((((K.alphaOf(tm) * 180) / Math.PI) % 360 + 360) % 360);
    if (stage <= 1) {
      out.push({ label: '입력축이 돈 각', value: `${Math.round(90 * c)}°` });
      out.push({ label: '원판과 출력축이 돈 각(입력과 반대)', value: `${Math.round(10 * c)}°` });
      out.push({ label: '감속비', value: '1/9' });
    }
    if (stage === 1) {
      out.push({ label: '고정 핀과 물결', value: '10개와 9개' });
      out.push({ label: '입력 한 바퀴에 원판이 돈 각', value: '40°' });
    }
    if (stage >= 2) {
      out.push({ label: '출력 핀', value: '6개, 원판의 자전만 따라감' });
      out.push({ label: '구멍과 출력 핀의 반지름 차이', value: '편심량과 같음' });
    }
    if (stage === 3) out.push({ label: '지금 편심의 방향', value: `${alDeg}°` });
    const principle = [
      '빠른 입력축이 속의 원판을 휘돌려요. 원판은 조금씩 반대로 돌아 출력축을 천천히 돌려요. 손실을 빼고 생각하면 느려진 만큼 돌리는 힘이 커져요.',
      '비껴난 바퀴가 원판의 가운데를 휘돌려요. 물결 아홉 개가 고정 핀 열 개를 차례로 지나가서, 한 바퀴가 끝나면 원판은 물결 하나만큼 반대로 돌아요. 56번은 얇은 컵이 휘지만 이 원판은 휘지 않고 단단해요.',
      '휘도는 원판의 구멍에 핀을 넣었어요. 핀은 뒤의 출력 원판에 붙어 있어서, 원판의 자전만 따라가요.',
      '노란 선은 길이와 방향이 모두 같아요. 구멍 반지름이 핀보다 편심량만큼 크므로 닿는 자리는 빙 돌고, 원판의 느린 자전만 핀에 전해져요. 실제로는 핀에 롤러를 끼워 구르게 하기도 해요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '편심량과 물결을 아주 크게 그리고, 핀과 물결의 수를 줄였어요. 감속비 1/9는 이 모형의 값이에요. 핀과 롤러의 모양, 힘을 꺼내는 방법은 제품마다 달라요.' });
    if (stage >= 1) out.push({ label: '메모', value: '실제로는 180° 어긋난 원판 두 장을 써서 떨림을 줄이는 것이 많아요. 한 장만 보여 주려고 다른 원판을 뺐어요. 편심의 베어링과 핀 둘레의 롤러도 생략했어요.' });
    if (stage === 1) out.push({ label: '메모', value: '앞덮개를 뺐어요. 실제로 모든 핀이 같은 힘을 받지는 않아요.' });
    if (stage === 2) out.push({ label: '메모', value: '출력 핀이 보이도록 고정 핀 고리를 빼고 출력 원판을 뒤로 떼어 그렸어요. 실제로는 더 가까워요.' });
    if (stage === 3) out.push({ label: '메모', value: '빨간 화살표는 여섯 출력 핀 가운데 회전을 돕는 쪽으로 밀리는 핀만 단순하게 보여 줘요. 길이가 실제 힘의 정확한 크기는 아니에요.' });
    return out;
  };

  const views = [
    { pos: [0.35, 2.3, 4.25] as [number, number, number], target: [0.12, 1.42, 0] as [number, number, number] },
    { pos: [0.12, 1.95, 4.75] as [number, number, number], target: [0, 1.74, 0.1] as [number, number, number] },
    { pos: [0, 2.47, 4.3] as [number, number, number], target: [0.12, 1.62, 0] as [number, number, number] },
    { pos: [0.1, 1.85, 3.95] as [number, number, number], target: [0, 1.72, 0.2] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '입력축이 아홉 바퀴 돌 때 출력 통은 반대쪽으로 한 바퀴 돌아요. 노란 막대와 노란 줄을 비교하세요.', view: views[0]! },
      { id: 'roll', label: '핀 안에서 휘돌기', hint: '주황 바퀴를 따라 원판이 휘돌아요. 노란 점은 반대로 물결 하나만큼씩 천천히 가요.', view: views[1]! },
      { id: 'link', label: '원판과 출력 핀', hint: '파란 원판은 휘돌지만, 여섯 출력 핀은 뒤의 초록 원판에 붙어 느리게 돌아요.', view: views[2]! },
      { id: 'holes', label: '느린 회전만 전하기', hint: '노란 선 일곱 개의 길이와 방향을 비교하세요. 구멍 안의 빈 공간이 원판의 휘돎을 받아 줘요.', view: views[3]! }
    ],
    setStage,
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
