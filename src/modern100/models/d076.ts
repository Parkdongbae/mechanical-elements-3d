// 076 어긋난 축 이음(올덤 이음) — 가운데 원판 앞뒤의 홈은 서로 직각이고, 두 축의 돌기는 각자 자기 홈을 따라서만 미끄러진다.
// 세 원판은 늘 같은 각 θ 로 돌고, 가운데 원판의 중심은 두 축 중심 사이가 지름인 작은 원을 축이 한 바퀴 도는 동안 두 번 돈다.
// 설계표 docs/modern100-sheets/076.md · 식은 kit/k076.ts. 모든 움직임은 시각 t 와 조작 값만의 닫힌 식(T = 8 초).
// 좌표: drive 로컬, +z 가 입력 쪽(앞), 축은 z 방향. inputSpin·discSpin·outputSpin 은 같은 부모(drive)의 자식이라 회전이 겹쳐 더해지지 않는다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { paint, plastic, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, merge, mesh, pathFrom, shapeFrom, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k076';
import { DEG, boxGeo, cylGeo, named } from '../kit/k001b';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const CUT = 0xf2c79b;
const R = K.R;

/** 둥근 판(바깥 r1, 구멍 r0) z0 ~ z1 */
function plateZ(r0: number, r1: number, z0: number, z1: number, segs = 96): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, 0, K.TAU, false);
  if (r0 > 0) s.holes.push(circlePath(0, 0, r0));
  const g = extrude(s, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 모양 shapes 를 z0 ~ z1 로 압출 */
function slab(shapes: THREE.Shape | THREE.Shape[], z0: number, z1: number, segs = 96): THREE.BufferGeometry {
  const g = extrude(shapes, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

const rectPts = (x0: number, x1: number, y0: number, y1: number): V2[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1]
];

/** 원판 한 층: 홈(폭 ±GW)을 뺀 두 조각. axis 'x' 는 가로 홈(|y| ≤ GW), 'y' 는 세로 홈(|x| ≤ GW). win 이면 창 둘을 더 뚫는다 */
function layerShapes(groove: 'x' | 'y' | null, win: boolean): THREE.Shape[] {
  const a0 = Math.asin(K.GW / R);
  const addWin = (sh: THREE.Shape, sgn: number): void => {
    if (win) sh.holes.push(pathFrom(rectPts(-K.GW, K.GW, sgn > 0 ? 0.26 : -0.74, sgn > 0 ? 0.74 : -0.26)));
  };
  const out: THREE.Shape[] = [];
  if (groove === 'x') {
    const up = new THREE.Shape();
    up.absarc(0, 0, R, a0, Math.PI - a0, false);
    up.closePath();
    addWin(up, 1);
    const dn = new THREE.Shape();
    dn.absarc(0, 0, R, Math.PI + a0, K.TAU - a0, false);
    dn.closePath();
    addWin(dn, -1);
    out.push(up, dn);
  } else if (groove === 'y') {
    // 세로 홈(|x| ≤ GW)의 오른쪽·왼쪽 조각: 현이 x = ±GW 에 오도록 각 ±(90° − a0)
    const b0 = Math.PI / 2 - a0;
    const rt = new THREE.Shape();
    rt.absarc(0, 0, R, -b0, b0, false);
    rt.closePath();
    const lf = new THREE.Shape();
    lf.absarc(0, 0, R, Math.PI - b0, Math.PI + b0, false);
    lf.closePath();
    out.push(rt, lf);
  } else {
    const s = new THREE.Shape();
    s.absarc(0, 0, R, 0, K.TAU, false);
    if (win) {
      s.holes.push(pathFrom(rectPts(-K.GW, K.GW, 0.26, 0.74)));
      s.holes.push(pathFrom(rectPts(-K.GW, K.GW, -0.74, -0.26)));
    }
    out.push(s);
  }
  return out;
}

/** 가운데 미끄럼 원판: 앞층(가로 홈) · 가운데층(온 원) · 뒤층(세로 홈)을 합친 것. win 이면 앞·가운데층에 창 */
function discGeo(win: boolean): THREE.BufferGeometry {
  return merge([slab(layerShapes('x', win), 0.05, 0.2), slab(layerShapes(null, win), -0.05, 0.05), slab(layerShapes('y', false), -0.2, -0.05)]);
}

/**
 * 바깥 둘레에 붙는 흰 표시: 각 a(로컬)와 그 반대쪽 a + 180°(옆에서 볼 때 한쪽이 늘 보이도록 둘을 단다),
 * 둘레 폭 0.12, r 0.900~0.908, 축 방향 z0 ~ z1
 */
function markGeo(a: number, z0: number, z1: number): THREE.BufferGeometry {
  const w = 0.06 / R;
  return merge([slab(annularSector(R, 0.908, a - w, a + w), z0, z1, 6), slab(annularSector(R, 0.908, a + Math.PI - w, a + Math.PI + w), z0, z1, 6)]);
}

/** 구멍이 난 네모 받침: x ±0.22, y y0 ~ y1, z z0 ~ z1, 축 구멍 r 0.132 */
function bearingGeo(y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const s = shapeFrom(rectPts(-0.22, 0.22, y0, y1));
  s.holes.push(circlePath(0, 0, 0.132));
  return slab(s, z0, z1, 48);
}

/** 구멍 없는 네모 테(창 둘레): 바깥 x ±(GW+0.02) · y y0 ~ y1 */
function frameGeo(y0: number, y1: number): THREE.BufferGeometry {
  const w = 0.02;
  const s = shapeFrom(rectPts(-K.GW - w, K.GW + w, y0 - w, y1 + w));
  s.holes.push(pathFrom(rectPts(-K.GW, K.GW, y0, y1)));
  return slab(s, 0.2, 0.204, 4);
}

export default function buildD076(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.5, 3.2));

  // ───────────── 재질 ─────────────
  const P = (c: number, o: { roughness?: number; metalness?: number } = {}): THREE.MeshStandardMaterial => plastic(c, { grain: false, ...o });
  const matInHub = P(0x2f7fd8);
  const matInBoss = P(0x245f9f);
  const matInTongue = P(0x174f91);
  const matSteel = steel({ grain: false });
  const matDisc = P(0xeac04b, { roughness: 0.5 });
  const matOutHub = P(0xe0907c);
  const matOutTongue = P(0xf08c1e);
  const matWheel = P(0x2fae5a);
  const matWhite = paint(0xf4f6f8, { roughness: 0.4, metalness: 0 });
  const matMotor = P(0x4a5761, { roughness: 0.5 });
  const matBear = P(0x637d8e);
  const matShim = P(0x7bbf6a);
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });

  // 단계별로 켜고 끄는 것
  const byStage: { o: THREE.Object3D; st: number[] }[] = [];
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string, st: number[]): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    byStage.push({ o: m, st });
    return m;
  };
  const noShade = (m: THREE.Mesh): THREE.Mesh => {
    m.castShadow = false;
    return m;
  };

  // ───────────── 뼈대 ─────────────
  const drive = named(new THREE.Group(), 'drive');
  drive.position.y = K.DRIVE_Y;
  g.add(drive);
  const inPack = named(new THREE.Group(), 'inPack'); // 입력 쪽 받침(z 로 떼어 놓음)
  const outPack = named(new THREE.Group(), 'outPack'); // 출력 쪽 받침·높이 맞춤판
  const outBearG = named(new THREE.Group(), 'outBearG'); // y 가 −d
  outPack.add(outBearG);
  const inputSpin = named(new THREE.Group(), 'inputSpin');
  const discSpin = named(new THREE.Group(), 'discSpin');
  const outputSpin = named(new THREE.Group(), 'outputSpin');
  drive.add(inPack, outPack, inputSpin, discSpin, outputSpin);

  // 고정: 모터(0단계), 입력 쪽 받침, 출력 쪽 받침, 높이를 맞추는 판
  add(drive, cylGeo('z', 0.42, 1.25, 1.85, 0, 0, 64), matMotor, 'motor', [0]);
  {
    const pts: V2[] = [[-0.25, -1.27], [0.25, -1.27]];
    for (let i = 0; i <= 16; i++) {
      const x = 0.25 - (0.5 * i) / 16;
      pts.push([x, -Math.sqrt(0.42 * 0.42 - x * x)]);
    }
    add(drive, slab(shapeFrom(pts), 1.35, 1.75, 4), matMotor, 'motorBase', [0]);
  }
  add(inPack, bearingGeo(-1.27, 0.24, 0.8, 1.0), matBear, 'inputBearing', [0, 1]);
  add(outBearG, bearingGeo(-0.97, 0.24, -1.0, -0.8), matBear, 'outputBearing', [0, 1, 2]);
  const shimGeo = boxGeo(-0.32, 0.32, 0, 0.3, -1.06, -0.74);
  const shim = add(outPack, shimGeo, matShim, 'heightShim', [0, 1, 2]);
  shim.position.y = -1.27;

  // ───────────── 입력축 ─────────────
  add(inputSpin, plateZ(K.HUB_R0, R, 0.21, 0.37), matInHub, 'inputHub', [0]);
  add(inputSpin, plateZ(K.HUB_R0, 0.2, 0.37, 0.5, 48), matInBoss, 'inputBoss0', [0]);
  add(inputSpin, plateZ(K.HUB_R0, 0.2, 0.21, 0.5, 48), matInBoss, 'inputBoss1', [1]);
  add(inputSpin, cylGeo('z', K.HUB_R0, 0.21, 1.25, 0, 0, 40), matSteel, 'inputShaft', [0, 1]);
  const shaftCut = named(new THREE.Group(), 'inputShaftCut');
  inputSpin.add(shaftCut);
  byStage.push({ o: shaftCut, st: [2] });
  shaftCut.add(named(mesh(cylGeo('z', K.HUB_R0, 0.21, 0.446, 0, 0, 40), matSteel), 'inputShaftCutBody'));
  shaftCut.add(noShade(named(mesh(cylGeo('z', K.HUB_R0, 0.446, 0.45, 0, 0, 40), matCut), 'inputShaftCutFace')));
  add(inputSpin, boxGeo(-K.TL, K.TL, -K.TW, K.TW, 0.06, 0.21), matInTongue, 'inputTongue', [0, 1, 2]);
  noShade(add(inputSpin, markGeo(135 * DEG, 0.23, 0.35), matWhite, 'inputMark', [0]));

  // ───────────── 가운데 미끄럼 원판 ─────────────
  add(discSpin, discGeo(false), matDisc, 'slidingDisc', [0]);
  add(discSpin, discGeo(true), matDisc, 'slidingDiscCut', [1, 2]);
  noShade(add(discSpin, merge([frameGeo(0.26, 0.74), frameGeo(-0.74, -0.26)]), matCut, 'windowEdges', [1, 2]));
  noShade(add(discSpin, markGeo(135 * DEG, -0.04, 0.04), matWhite, 'discMark', [0, 1, 2]));

  // ───────────── 출력축 ─────────────
  add(outputSpin, plateZ(K.HUB_R0, R, -0.37, -0.21), matOutHub, 'outputHub', [0, 1, 2]);
  add(outputSpin, plateZ(K.HUB_R0, 0.2, -0.5, -0.37, 48), matOutHub, 'outputHead', [0, 1, 2]);
  add(outputSpin, boxGeo(-K.TW, K.TW, -K.TL, K.TL, -0.21, -0.06), matOutTongue, 'outputTongue', [0, 1, 2]);
  add(outputSpin, cylGeo('z', K.HUB_R0, -1.45, -0.21, 0, 0, 40), matSteel, 'outputShaft', [0, 2]);
  add(outputSpin, cylGeo('z', K.HUB_R0, -1.05, -0.21, 0, 0, 40), matSteel, 'outputShaftShort', [1]);
  noShade(add(outputSpin, markGeo(135 * DEG, -0.35, -0.23), matWhite, 'outputMark', [0, 1, 2]));
  add(outputSpin, plateZ(K.HUB_R0, 0.5, -1.45, -1.3, 64), matWheel, 'outputWheel', [0]);
  {
    // 출력 바퀴의 흰 선: 앞면의 반지름 방향 + 옆에서도 돌아가는 것이 보이도록 둘레를 가로지르는 띠
    const line = boxGeo(0.2, 0.48, -0.025, 0.025, -1.3, -1.296);
    const rim = slab(annularSector(0.5, 0.504, -0.025 / 0.5, 0.025 / 0.5), -1.45, -1.3, 4);
    noShade(add(outputSpin, merge([line, rim]), matWhite, 'outputWheelLine', [0]));
  }

  // ───────────── 2단계의 중심 점과 선 ─────────────
  const flowish = (o: THREE.Object3D, order: number): void => {
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh !== true) return;
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = order;
      c.userData.noAO = true;
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.depthTest = false;
      mat.depthWrite = false;
    });
    setMM(o, { kind: 'flow' });
  };
  const basic = (c: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, toneMapped: false });
  const markZ = 0.5;
  const moveG = named(new THREE.Group(), 'moveMarks');
  drive.add(moveG);
  byStage.push({ o: moveG, st: [2] });
  const mkDot = (color: number, name: string, order: number): THREE.Group => {
    const grp = named(new THREE.Group(), name);
    grp.add(new THREE.Mesh(new THREE.CircleGeometry(0.024, 32), basic(color)));
    const rim = new THREE.Mesh(new THREE.RingGeometry(0.024, 0.03, 32), basic(0xffffff));
    grp.add(rim);
    flowish(grp, order);
    rim.renderOrder = order; // 같은 차례에서 점 위에 겹치지 않는 바깥 테
    grp.position.z = markZ;
    moveG.add(grp);
    return grp;
  };
  const mkLine = (color: number, name: string): THREE.Mesh => {
    const m = named(new THREE.Mesh(new THREE.PlaneGeometry(1, 0.016), basic(color)), name);
    flowish(m, 8);
    m.position.z = markZ;
    moveG.add(m);
    return m;
  };
  const slideA = mkLine(0x1666d1, 'slideA');
  const slideB = mkLine(0xd92d20, 'slideB');
  // 원 테(흰 고리): 매번 d 가 바뀔 때 미리 만든 버퍼를 고쳐 쓴다
  const RING_N = 96;
  const ringPos = new Float32Array((RING_N + 1) * 2 * 3);
  const ringAttr = new THREE.BufferAttribute(ringPos, 3);
  const centerPath = (() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', ringAttr);
    const idx: number[] = [];
    for (let i = 0; i < RING_N; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 2);
    geo.setIndex(idx);
    const m = named(new THREE.Mesh(geo, basic(0xffffff)), 'centerPath');
    m.frustumCulled = false;
    flowish(m, 8);
    m.position.z = markZ;
    moveG.add(m);
    return m;
  })();
  let ringD = -1;
  const writeRing = (d: number): void => {
    const r = d / 2;
    for (let i = 0; i <= RING_N; i++) {
      const a = (K.TAU * i) / RING_N;
      const c = Math.cos(a);
      const s = Math.sin(a);
      ringPos[i * 6] = (r - 0.004) * c;
      ringPos[i * 6 + 1] = (r - 0.004) * s;
      ringPos[i * 6 + 2] = 0;
      ringPos[i * 6 + 3] = (r + 0.004) * c;
      ringPos[i * 6 + 4] = (r + 0.004) * s;
      ringPos[i * 6 + 5] = 0;
    }
    ringAttr.needsUpdate = true;
    centerPath.geometry.computeBoundingSphere();
    ringD = d;
  };
  const dotA = mkDot(0x1666d1, 'centerA', 9);
  const dotB = mkDot(0xd92d20, 'centerB', 10);
  const dotC = mkDot(0x202a32, 'centerC', 11);

  // ───────────── 이름표의 점(보이지 않는 작은 삼각형) ─────────────
  const probeGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3));
  const probeMat = new THREE.MeshBasicMaterial({ visible: false });
  const probeGroups: THREE.Group[] = [];
  const probes: THREE.Mesh[][] = [[], [], []];
  for (let s = 0; s < 3; s++) {
    const pg = named(new THREE.Group(), `probes${s}`);
    drive.add(pg);
    probeGroups.push(pg);
    for (let k = 0; k < K.PROBE_COUNT[s]!; k++) {
      const m = named(new THREE.Mesh(probeGeo, probeMat), `probe_${s}_${k}`);
      m.castShadow = false;
      m.receiveShadow = false;
      pg.add(m);
      probes[s]!.push(m);
    }
  }
  const pTmp: K.P3 = [0, 0, 0];

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: number;
    text: string;
    pos: [number, number, number];
    probe: number;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '모터', pos: [-1.55, 2.12, 0], probe: 0 },
    { stage: 0, text: '입력축 원판', pos: [-0.86, 2.48, 0.2], probe: 1 },
    { stage: 0, text: '가운데 미끄럼 원판', pos: [0.05, 2.72, 0], probe: 2 },
    { stage: 0, text: '출력축 원판', pos: [0.92, 2.42, 0.2], probe: 3 },
    { stage: 0, text: '출력 바퀴', pos: [1.62, 2.02, 0], probe: 4 },
    { stage: 0, text: '높이를 맞추는 판', pos: [0.95, 0.2, 0.95], probe: 5 },
    { stage: 1, text: '입력축', pos: [-1.22, 2.3, 0.8], probe: 0 },
    { stage: 1, text: '입력축의 돌기', pos: [-0.72, 0.42, 0.9], probe: 1 },
    { stage: 1, text: '앞면의 홈', pos: [-0.42, 2.72, 0.2], probe: 2 },
    { stage: 1, text: '뒷면의 홈(자른 창)', pos: [0.62, 2.66, 0.2], probe: 3 },
    { stage: 1, text: '가운데 미끄럼 원판', pos: [0.42, 0.14, 0.8], probe: 4 },
    { stage: 1, text: '출력축의 돌기', pos: [1.42, 0.5, 0.2], probe: 5 },
    { stage: 1, text: '출력축 원판', pos: [1.6, 2.34, -0.4], probe: 6 },
    { stage: 2, text: '입력축 중심', pos: [-1.02, 1.98, 0.5], probe: 0 },
    { stage: 2, text: '출력축 중심', pos: [-1.04, 0.72, 0.5], probe: 1 },
    { stage: 2, text: '원판 중심', pos: [1.04, 1.32, 0.5], probe: 2 },
    { stage: 2, text: '입력축의 돌기', pos: [0.98, 2.12, 0.4], probe: 3 },
    { stage: 2, text: '출력축의 돌기', pos: [0.98, 0.5, 0.4], probe: 4 },
    { stage: 2, text: '가운데 미끄럼 원판', pos: [-0.92, 2.36, 0.3], probe: 5 }
  ];
  const TAGSCALE = [0.72, 0.7, 0.5];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const tagWraps: THREE.Group[] = [];
  for (const dflt of TAGS) {
    const w = named(new THREE.Group(), `tagWrap_${dflt.stage}_${dflt.text}`);
    w.add(leaderTo(tag(dflt.text, v3(0, 0, 0)), `probe_${dflt.stage}_${dflt.probe}`));
    w.position.set(...dflt.pos);
    w.scale.set(TAGSCALE[dflt.stage]!, TAGSCALE[dflt.stage]!, 1);
    tagRoot.add(w);
    tagWraps.push(w);
  }

  // ───────────── 상태와 한 장면 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  const CTL0 = 4;
  let ctlV = CTL0;
  let dNow = K.D_AUTO;
  let thNow = 0;
  // 조작 값(mm)이 바뀔 때 실제 시계 0.5초 동안 smoothstep 으로 잇는다(바뀌는 순간 부품이 건너뛰지 않게). 첫 움직임 전에는 바로 쓴다.
  const nowS = (): number => performance.now() / 1000;
  let vFrom = CTL0;
  let vTo = CTL0;
  let vT0 = -10;
  let started = false;
  let raf = 0;
  const vNow = (): number => {
    const u = Math.min(1, Math.max(0, (nowS() - vT0) / 0.5));
    return vFrom + (vTo - vFrom) * u * u * (3 - 2 * u);
  };

  const apply = (): void => {
    const th = K.thetaOf(tm);
    const vShow = vNow();
    const d = K.dFor(stage, vShow);
    thNow = th;
    dNow = d;
    const zi = stage === 1 ? K.SPLIT : 0;
    const zo = stage === 1 ? -K.SPLIT : 0;
    drive.rotation.y = K.DRIVE_ROT[stage]!;
    inPack.position.z = zi;
    outPack.position.z = zo;
    outBearG.position.y = -d;
    shim.scale.y = Math.max(1e-3, (0.3 - d) / 0.3);
    inputSpin.position.set(0, 0, zi);
    inputSpin.rotation.z = th;
    discSpin.position.set(K.cxOf(th, d), K.cyOf(th, d), 0);
    discSpin.rotation.z = th;
    outputSpin.position.set(0, -d, zo);
    outputSpin.rotation.z = th;

    // 이름표의 점(모든 단계 것을 갱신해 두면 어느 단계로 건너뛰어도 같다)
    for (let s = 0; s < 3; s++) {
      const list = probes[s]!;
      for (let k = 0; k < list.length; k++) {
        K.probe(s, k, th, d, pTmp);
        list[k]!.position.set(pTmp[0], pTmp[1], pTmp[2]);
      }
    }

    // 2단계: 세 중심, 미끄러진 거리의 두 선, 중심이 그리는 작은 원
    if (stage === 2) {
      const cx = K.cxOf(th, d);
      const cy = K.cyOf(th, d);
      const s = K.sOf(th, d);
      const q = K.qOf(th, d);
      dotA.position.set(0, 0, markZ);
      dotB.position.set(0, -d, markZ);
      dotC.position.set(cx, cy, markZ);
      dotA.scale.setScalar(K.dotRadius(0, d) / 0.024);
      dotB.scale.setScalar(K.dotRadius(1, d) / 0.024);
      dotC.scale.setScalar(K.dotRadius(2, d) / 0.024);
      slideA.visible = Math.abs(s) >= 0.015;
      slideA.position.set(cx / 2, cy / 2, markZ);
      slideA.rotation.z = th + (s < 0 ? Math.PI : 0);
      slideA.scale.x = Math.max(1e-4, Math.abs(s));
      slideB.visible = Math.abs(q) >= 0.015;
      slideB.position.set(cx / 2, (-d + cy) / 2, markZ);
      slideB.rotation.z = th + Math.PI / 2 + (q < 0 ? Math.PI : 0);
      slideB.scale.x = Math.max(1e-4, Math.abs(q));
      centerPath.visible = d >= 0.01;
      centerPath.position.set(0, -d / 2, markZ);
      if (Math.abs(d - ringD) > 1e-12) writeRing(d);
    }
  };

  const rampTo = (x: number): void => {
    if (!started) {
      vFrom = x;
      vTo = x;
      vT0 = -10;
      return;
    }
    vFrom = vNow();
    vTo = x;
    vT0 = nowS();
    if (raf === 0 && typeof requestAnimationFrame === 'function') {
      // 정지 중에도 이어지도록 이음이 끝날 때까지 장면을 다시 그린다
      const step = (): void => {
        raf = 0;
        apply();
        if (nowS() - vT0 < 0.55) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }
  };

  const setStageVis = (): void => {
    for (const b of byStage) b.o.visible = b.st.includes(stage);
    for (let s = 0; s < 3; s++) probeGroups[s]!.visible = s === stage;
    for (let i = 0; i < TAGS.length; i++) tagWraps[i]!.visible = TAGS[i]!.stage === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    setStageVis();
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
  });
  writeRing(K.D_AUTO);
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const a = Math.round(K.mod(tm, K.T) * 45);
    if (stage < 2) {
      out.push({ label: '두 축이 돈 각', value: `${a}°` });
      out.push({ label: '가운데 원판이 돈 각', value: `${a}°` });
      out.push({ label: '가운데 원판의 중심이 작은 원을 돈 각', value: manual && ctlV === 0 ? '움직이지 않아요' : `${2 * a}°` });
      if (manual) out.push({ label: '어긋난 거리(모형)', value: `${ctlV}mm` });
    } else {
      out.push({ label: '어긋난 거리(모형)', value: `${ctlV}mm` });
      out.push({ label: '입력축과 출력축이 돈 각', value: `${a}° / ${a}°` });
      out.push({ label: '원판 중심이 그리는 원의 지름', value: `${ctlV}mm` });
      out.push({ label: '입력 쪽 돌기가 미끄러진 거리', value: `${(Math.abs(K.sOf(thNow, dNow)) * K.MM_PER_UNIT).toFixed(1)}mm` });
      out.push({ label: '출력 쪽 돌기가 미끄러진 거리', value: `${(Math.abs(K.qOf(thNow, dNow)) * K.MM_PER_UNIT).toFixed(1)}mm` });
    }
    const principle = [
      '돌기는 홈의 옆면을 밀어 가운데 원판을 돌려요. 원판도 다른 홈의 옆면으로 출력 쪽 돌기를 밀어요. 그래서 세 원판은 늘 같은 각만큼 돌아요.',
      '한 홈은 한 방향의 미끄러짐만 받아 줘요. 직각인 홈이 하나 더 있어서 나란히 어긋난 어느 방향이라도 받아 줄 수 있어요.',
      ctlV === 0
        ? '지금은 두 축의 중심이 같아요. 세 원판은 같은 각으로 돌지만, 가운데 원판의 중심은 움직이지 않아요. 파란 선과 빨간 선의 길이도 0이에요.'
        : '파란 선과 빨간 선은 두 돌기가 원판에서 미끄러진 거리예요. 두 홈이 직각이라 두 선도 늘 직각이에요. 그래서 원판의 중심은 두 축 중심 사이가 지름인 원을 따라가요. 축이 한 바퀴 돌 때 작은 원은 두 번 돌아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '어긋남을 크게 과장하고 아주 느리게 돌렸어요. 홈과 돌기의 자리, 재질과 어긋날 수 있는 한계는 제품마다 달라요. 실제 기계는 두 축을 되도록 잘 맞춘 다음 남은 작은 어긋남만 받아 주게 해요.' });
    out.push({ label: '메모', value: '돌기가 미끄러지면 마찰이 생기고 면이 닳아요. 빨리 돌면 휘도는 원판 때문에 떨림이 생길 수 있어요. 기울어진 축은 조금밖에 받아 주지 못해요. 많이 기울어진 축은 507의 50번 「유니버설 조인트 (1)」 같은 다른 이음을 써요.' });
    const stageMemo = [
      '출력축 받침 밑의 판은 두 축의 높이를 일부러 다르게 하려고 넣었어요.',
      '세 부품을 축 방향으로 떼고 입력 쪽 둥근 판을 뺐어요. 실제 가운데 원판은 두 돌기 사이에 끼어 있어요. 뒤쪽 홈이 보이게 작은 창을 냈어요.',
      '입력 쪽 둥근 판을 빼고 원판에 창 두 개를 냈어요. 창 속의 주황색은 뒷면 홈에 끼운 돌기예요. 색 선은 미끄러진 거리이며 힘이 아니에요.'
    ];
    out.push({ label: '메모', value: stageMemo[stage]! });
    return out;
  };

  const views = [
    { pos: [0.15, 2.45, 4.45] as [number, number, number], target: [0, 1.28, 0] as [number, number, number] },
    { pos: [0, 2.35, 5.15] as [number, number, number], target: [-0.02, 1.36, 0.1] as [number, number, number] },
    { pos: [0, 1.55, 3.4] as [number, number, number], target: [0, 1.36, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '이어진 두 축', hint: '흰 표시 세 개는 늘 나란해요. 가운데 노란 원판만 돌면서 조금씩 오르내려요.', view: views[0]! },
      { id: 'inside', label: '떼어 보기', hint: '파란 돌기는 앞면 홈에, 주황 돌기는 뒷면 홈에 끼워져요. 두 홈의 방향을 비교해 보세요.', view: views[1]! },
      { id: 'move', label: '중심의 움직임', hint: '어긋난 거리를 0으로 해 보세요. 검은 점이 작은 원을 도는 움직임이 사라지고, 두 축은 그대로 돌아요.', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'offset', label: '어긋남 거리(두 축의 중심 사이)', min: 0, max: 5, step: 1, value: CTL0, unit: 'mm' }],
    presets: [
      { label: '0 mm', values: { offset: 0 } },
      { label: '2 mm', values: { offset: 2 } },
      { label: '5 mm', values: { offset: 5 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'offset') return;
      ctlV = Math.max(0, Math.min(5, Math.round(value)));
      manual = true;
      rampTo(ctlV);
      apply();
    },
    resetControls(): void {
      ctlV = CTL0;
      manual = false;
      rampTo(CTL0);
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
      probeGeo.dispose();
      probeMat.dispose();
    }
  };
}
