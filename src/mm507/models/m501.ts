// 501 수은 기압계 — 공기가 짧은 관의 수은을 누르고, 긴 관 위쪽은 진공이라 수은 기둥이 그 힘만큼 올라간다.
// 오른쪽은 원문의 옛 날씨 유리: 짧은 쪽 수은 위 뜨개 → 줄 → 도르래 → 바늘, 반대쪽 끝에 균형추.
// 기압 H(t) 하나가 시간표, 나머지는 모두 H 의 닫힌 식(키트 k501 state501). 설계표 docs/mm507-sheets/501.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { markPin, setMM } from '../kit/mm';
import { K501, state501 } from '../kit/k501';
import { annularSector, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { brass, darkSteel, glass, glow, paint, steel } from '../../models/materials';

const DEG = Math.PI / 180;
const PI = Math.PI;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** z 축 원기둥(CylinderGeometry — 끝면이 둥근 판) */
function cylZ(r: number, z0: number, z1: number, cx: number, cy: number, seg = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(PI / 2);
  g.translate(cx, cy, (z0 + z1) / 2);
  return g;
}

/** 모양을 z0~z1 깊이로 압출 */
function zExt(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 아주 옅고 흐림 없는 유리 — 광택막을 꺼서 안의 수은이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/** 막힌 위 끝 — 바깥 반구와 안쪽 반구가 이어진 껍질 */
function domeProfile(rIn: number, rOut: number, yBot: number, yCenter: number): V2[] {
  const p: V2[] = [
    [rIn, yBot],
    [rOut, yBot],
    [rOut, yCenter]
  ];
  for (let k = 1; k <= 8; k++) p.push([rOut * Math.cos((k * PI) / 16), yCenter + rOut * Math.sin((k * PI) / 16)]);
  p.push([0, yCenter + rIn]);
  for (let k = 7; k >= 0; k--) p.push([rIn * Math.cos((k * PI) / 16), yCenter + rIn * Math.sin((k * PI) / 16)]);
  p.push([rIn, yBot]);
  return p;
}

/** 아래 반원 굽은 관 — 가운데 (cx, cy, cz) */
function bendGeo(R: number, r: number, cx: number, cy: number, cz: number): THREE.BufferGeometry {
  const g = new THREE.TorusGeometry(R, r, 20, 48, PI);
  g.rotateZ(PI);
  g.translate(cx, cy, cz);
  return g;
}

/** 관 둘레 고리 + 뒤 상자 */
function clipGeos(rRing: number, pts: [number, number][], cx0: number, zc: number, boxZ0: number, boxZ1: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (const [x, y] of pts) {
    const ring = new THREE.TorusGeometry(rRing, 0.007, 12, 32);
    ring.rotateX(PI / 2);
    ring.translate(x, y, zc);
    out.push(ring, boxGeo(x - 0.02, x + 0.02, y - 0.015, y + 0.015, boxZ0, boxZ1));
  }
  void cx0;
  return out;
}

export default function buildM501(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // 밝은 판 앞의 짙은 은회색 수은 — 판화처럼 수은과 위쪽 진공이 한눈에 갈린다
  const boardMat = paint(0xd8e2d2);
  const silver = (): THREE.MeshPhysicalMaterial => paint(0x343b44, { roughness: 0.22, metalness: 0.45 });
  const { XL, XS, ZL, XS2, XL2, ZR, PX, PY } = K501;

  // ── 세운 판 둘 ──
  const boardL = mesh(boxGeo(-1.62, -0.58, 0.18, 3.12, -0.25, -0.21), boardMat);
  boardL.name = 'boardL';
  const boardR = mesh(boxGeo(0.42, 1.78, 0.18, 3.12, -0.25, -0.21), boardMat);
  boardR.name = 'boardR';
  g.add(boardL, boardR);

  // ════════ 왼쪽 수은 기압계 ════════
  const glassMat = (): THREE.MeshPhysicalMaterial => clearGlass(0xcfe8ff, 0.05);
  const capMat = (): THREE.MeshPhysicalMaterial => clearGlass(0xe6f4ff, 0.68);

  const tubeLong1 = mesh(lathe(tubeProfile(0.035, 0.05, 0.52, 3.0), 40), glassMat());
  tubeLong1.name = 'tubeLong1';
  tubeLong1.position.set(XL, 0, ZL);
  const tipDome1 = mesh(lathe(domeProfile(0.035, 0.05, 2.998, 3.04), 40), capMat());
  tipDome1.name = 'tipDome1';
  tipDome1.position.set(XL, 0, ZL);
  const bend1 = mesh(bendGeo(0.19, 0.05, -1.14, 0.52, ZL), glassMat());
  bend1.name = 'bend1';
  const bulbGlass = mesh(
    lathe(
      [
        [0.035, 0.52],
        [0.05, 0.52],
        [0.05, 0.62],
        [0.085, 0.69],
        [0.085, 0.9],
        [0.07, 0.9],
        [0.07, 0.7],
        [0.035, 0.635],
        [0.035, 0.52]
      ],
      40
    ),
    glassMat()
  );
  bulbGlass.name = 'bulbGlass';
  bulbGlass.position.set(XS, 0, ZL);
  const bulbRim = mesh(lathe(tubeProfile(0.07, 0.085, 0.898, 0.92), 40), capMat());
  bulbRim.name = 'bulbRim';
  bulbRim.position.set(XS, 0, ZL);
  g.add(tubeLong1, tipDome1, bend1, bulbGlass, bulbRim);

  // 수은: 고정 두 조각
  const mercuryBend1 = mesh(bendGeo(0.19, 0.034, -1.14, 0.52, ZL), silver());
  mercuryBend1.name = 'mercuryBend1';
  const mercuryFoot = mesh(
    lathe(
      [
        [0, 0.515],
        [0.034, 0.515],
        [0.034, 0.635],
        [0.069, 0.7],
        [0, 0.7]
      ],
      32
    ),
    silver()
  );
  mercuryFoot.name = 'mercuryFoot';
  mercuryFoot.position.set(XS, 0, ZL);
  g.add(mercuryBend1, mercuryFoot);

  // 수은: 움직이는 기둥 — 길이 1 원기둥을 scale.y 로 늘이고 볼록면은 옮기기만
  const unitCyl = (r: number): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, 1, 32);
  const domeGeo = (r: number): THREE.BufferGeometry => {
    const d = new THREE.SphereGeometry(r, 32, 8, 0, PI * 2, 0, PI / 2);
    d.scale(1, 0.01 / r, 1);
    return d;
  };
  interface Column {
    group: THREE.Group;
    body: THREE.Mesh;
    dome: THREE.Mesh | null;
    y0: number;
  }
  const column = (name: string, r: number, x: number, z: number, y0: number, withDome: boolean): Column => {
    const grp = new THREE.Group();
    grp.name = name;
    grp.position.set(x, 0, z);
    const body = mesh(unitCyl(r), silver());
    body.name = `${name}Body`;
    grp.add(body);
    let dome: THREE.Mesh | null = null;
    if (withDome) {
      dome = mesh(domeGeo(r), silver());
      dome.name = `${name}Dome`;
      grp.add(dome);
    }
    g.add(grp);
    return { group: grp, body, dome, y0 };
  };
  const setColumn = (c: Column, top: number): void => {
    const flat = c.dome === null ? top : top - 0.01;
    c.body.scale.y = flat - c.y0;
    c.body.position.y = (flat + c.y0) / 2;
    if (c.dome !== null) c.dome.position.y = flat;
  };
  const mercuryBulb = column('mercuryBulb', 0.069, XS, ZL, 0.698, true);
  const mercuryLong = column('mercuryLong', 0.034, XL, ZL, 0.52, true);

  // 인치 눈금판과 눈금
  const scalePlate = mesh(boxGeo(-0.885, -0.7, 2.73, 3.01, -0.212, -0.196), paint(0xf5efdc));
  scalePlate.name = 'scalePlate';
  g.add(scalePlate);
  const tickGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k <= 12; k++) {
    const H = 28 + 0.25 * k;
    const y = 2.9 + 0.0576 * (H - 30);
    const len = Number.isInteger(H) ? 0.16 : Number.isInteger(H * 2) ? 0.1 : 0.06;
    tickGeos.push(boxGeo(-0.882, -0.882 + len, y - 0.003, y + 0.003, -0.198, -0.19));
  }
  const scaleTicks = mesh(merge(tickGeos), paint(0x161616));
  scaleTicks.name = 'scaleTicks';
  g.add(scaleTicks);

  // 붙임쇠
  const clips1 = mesh(
    merge(
      clipGeos(
        0.055,
        [
          [XL, 0.9],
          [XL, 2.3],
          [XS, 0.585]
        ],
        0,
        ZL,
        -0.212,
        -0.168
      )
    ),
    brass()
  );
  clips1.name = 'clips1';
  g.add(clips1);

  // ════════ 오른쪽 옛 날씨 유리 ════════
  const tubeLong2 = mesh(lathe(tubeProfile(0.05, 0.062, 0.52, 2.98), 40), glassMat());
  tubeLong2.name = 'tubeLong2';
  tubeLong2.position.set(XL2, 0, ZR);
  const tipDome2 = mesh(lathe(domeProfile(0.05, 0.062, 2.978, 3.02), 40), capMat());
  tipDome2.name = 'tipDome2';
  tipDome2.position.set(XL2, 0, ZR);
  const bend2 = mesh(bendGeo(0.2, 0.062, 1.255, 0.52, ZR), glassMat());
  bend2.name = 'bend2';
  const tubeShort2 = mesh(lathe(tubeProfile(0.05, 0.062, 0.52, 1.04), 40), glassMat());
  tubeShort2.name = 'tubeShort2';
  tubeShort2.position.set(XS2, 0, ZR);
  g.add(tubeLong2, tipDome2, bend2, tubeShort2);

  const mercuryBend2 = mesh(bendGeo(0.2, 0.049, 1.255, 0.52, ZR), silver());
  mercuryBend2.name = 'mercuryBend2';
  g.add(mercuryBend2);
  const mercuryLong2 = column('mercuryLong2', 0.049, XL2, ZR, 0.52, true);
  const mercuryShort2 = column('mercuryShort2', 0.049, XS2, ZR, 0.52, false);

  const clips2 = mesh(
    merge(
      clipGeos(
        0.067,
        [
          [XL2, 0.8],
          [XL2, 2.45],
          [XS2, 0.585]
        ],
        0,
        ZR,
        -0.212,
        -0.16
      )
    ),
    brass()
  );
  clips2.name = 'clips2';
  g.add(clips2);

  // 뜨개 묶음
  const floatGroup = new THREE.Group();
  floatGroup.name = 'floatGroup';
  const bodyGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.08, 32);
  bodyGeo.translate(0, 0.04, 0);
  const floatBody = mesh(bodyGeo, paint(0xe8632c));
  floatBody.name = 'floatBody';
  const eyeRingF = new THREE.TorusGeometry(0.008, 0.004, 10, 24);
  eyeRingF.translate(0, 0.088, 0);
  const floatRing = mesh(eyeRingF, steel());
  floatRing.name = 'floatRing';
  const floatEye = markPin(new THREE.Object3D(), [0, 0, 0]);
  floatEye.name = 'floatEye';
  floatEye.position.set(0, 0.097, 0);
  floatGroup.add(floatBody, floatRing, floatEye);
  g.add(floatGroup);

  // 줄 — 오른쪽 가닥 · 도르래 위 반원 · 왼쪽 가닥(z −0.10)
  const cordMat = paint(0x8a3f1c);
  const cord = new THREE.Group();
  cord.name = 'cord';
  const strandR = mesh(new THREE.CylinderGeometry(K501.CORD_R, K501.CORD_R, 1, 12), cordMat);
  strandR.name = 'cordR';
  const strandL = mesh(new THREE.CylinderGeometry(K501.CORD_R, K501.CORD_R, 1, 12), cordMat);
  strandL.name = 'cordL';
  const arcGeo = new THREE.TorusGeometry(K501.PR, K501.CORD_R, 10, 32, PI);
  const cordArc = mesh(arcGeo, cordMat);
  cordArc.name = 'cordArc';
  cordArc.position.set(PX, PY, ZR);
  cord.add(strandR, strandL, cordArc);
  g.add(cord);
  const cordEndR = markPin(new THREE.Object3D(), [0, 0, 0]);
  cordEndR.name = 'cordEndR';
  const cordEndL = markPin(new THREE.Object3D(), [0, 0, 0]);
  cordEndL.name = 'cordEndL';
  g.add(cordEndR, cordEndL);

  // 균형추
  const counterGroup = new THREE.Group();
  counterGroup.name = 'counterGroup';
  const cwGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.14, 24);
  cwGeo.translate(0, -0.09, 0);
  const counterW = mesh(cwGeo, brass());
  counterW.name = 'counterW';
  const cwRing = new THREE.TorusGeometry(0.008, 0.004, 10, 24);
  cwRing.translate(0, -0.01, 0);
  const counterRing = mesh(cwRing, steel());
  counterRing.name = 'counterRing';
  const counterEye = markPin(new THREE.Object3D(), [0, 0, 0]);
  counterEye.name = 'counterEye';
  counterGroup.add(counterW, counterRing, counterEye);
  g.add(counterGroup);

  // 축 받침 통(판에 박힘) — 고정
  const bossGeo = lathe(tubeProfile(0.0155, 0.035, -0.212, -0.13), 32);
  bossGeo.rotateX(PI / 2);
  const spindleBoss = mesh(bossGeo, darkSteel());
  spindleBoss.name = 'spindleBoss';
  spindleBoss.position.set(PX, PY, 0);
  g.add(spindleBoss);

  // 바늘 축 묶음(돎)
  const pointerGroup = new THREE.Group();
  pointerGroup.name = 'pointerGroup';
  pointerGroup.position.set(PX, PY, 0);
  setMM(pointerGroup, { axis: 'z' });
  const spindle = mesh(cylZ(0.014, -0.208, 0.11, 0, 0, 24), steel());
  spindle.name = 'spindle';
  const pGeo = lathe(
    [
      [0.012, -0.025],
      [0.068, -0.025],
      [0.068, -0.018],
      [0.047, -0.008],
      [0.047, 0.008],
      [0.068, 0.018],
      [0.068, 0.025],
      [0.012, 0.025],
      [0.012, -0.025]
    ],
    48
  );
  pGeo.rotateX(PI / 2);
  pGeo.translate(0, 0, ZR);
  const pulleyW = mesh(pGeo, paint(0x2f6fb0));
  pulleyW.name = 'pulleyW';
  const whiteDot = mesh(cylZ(0.009, -0.077, -0.071, 0, 0.033, 16), paint(0xffffff));
  whiteDot.name = 'pulleyDot';
  const pts: V2[] = [
    [-0.018, -0.12],
    [0.018, -0.12],
    [0.01, 0.36],
    [0, 0.43],
    [-0.01, 0.36]
  ];
  const pointer = mesh(zExt(shapeFrom(pts), 0.094, 0.106), paint(0xd8261c));
  pointer.name = 'pointer';
  const hub = mesh(cylZ(0.03, 0.09, 0.118, 0, 0, 32), darkSteel());
  hub.name = 'pointerHub';
  pointerGroup.add(spindle, pulleyW, whiteDot, pointer, hub);
  g.add(pointerGroup);

  // 다이얼 — 가운데 뚫린 고리(회전체), 눈금, 날씨 띠, 세움대
  const dialGeo = lathe(
    [
      [0.3, 0.06],
      [0.46, 0.06],
      [0.46, 0.08],
      [0.3, 0.08],
      [0.3, 0.06]
    ],
    64
  );
  dialGeo.rotateX(PI / 2);
  const dialFace = mesh(dialGeo, paint(0xf8f4e6));
  dialFace.name = 'dialFace';
  dialFace.position.set(PX, PY, 0);
  g.add(dialFace);
  const postGeos: THREE.BufferGeometry[] = [];
  for (const a of [90, 210, 330]) {
    postGeos.push(cylZ(0.012, -0.212, 0.064, PX + 0.38 * Math.cos(a * DEG), PY + 0.38 * Math.sin(a * DEG), 16));
  }
  const dialPosts = mesh(merge(postGeos), darkSteel());
  dialPosts.name = 'dialPosts';
  g.add(dialPosts);
  const dTicks: THREE.BufferGeometry[] = [];
  for (let k = 0; k <= 6; k++) {
    const H = 28 + 0.5 * k;
    const a = (90 - 37.503 * (H - 29.5)) * DEG;
    const bar = boxGeo(0.37, 0.45, -0.005, 0.005, 0.078, 0.083);
    bar.rotateZ(a);
    bar.translate(PX, PY, 0);
    dTicks.push(bar);
  }
  const dialTicks = mesh(merge(dTicks), paint(0x161616));
  dialTicks.name = 'dialTicks';
  g.add(dialTicks);
  const band = (name: string, color: number, a0: number, a1: number): void => {
    const b = mesh(zExt(annularSector(0.312, 0.345, a0 * DEG, a1 * DEG), 0.078, 0.082), paint(color));
    b.name = name;
    b.position.set(PX, PY, 0);
    g.add(b);
  };
  band('bandRain', 0x5a7390, 108.75, 146.25);
  band('bandFair', 0xf2b619, 33.75, 71.25);

  // ════════ 공기: 알갱이 20 · 누르는 화살표 ════════
  const airDots = new THREE.Group();
  airDots.name = 'airDots';
  setMM(airDots, { kind: 'flow' });
  const dotMat = glow(0xbfe3ff, 0.45);
  const dotMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 2 * K501.NDOT; i++) {
    const m = mesh(new THREE.SphereGeometry(1, 12, 8), dotMat);
    m.name = 'airDot';
    m.castShadow = false;
    setMM(m, { kind: 'flow' });
    airDots.add(m);
    dotMeshes.push(m);
  }
  g.add(airDots);

  const pressArrow = new THREE.Group();
  pressArrow.name = 'pressArrow';
  pressArrow.position.set(XS, 0, ZL);
  const arMat = glow(0xd8362f, 0.85);
  const arHead = new THREE.ConeGeometry(0.035, 0.08, 20);
  arHead.rotateX(PI); // 촉이 아래
  arHead.translate(0, 1.03, 0);
  const arHeadM = mesh(arHead, arMat);
  arHeadM.name = 'pressArrowHead';
  const arBody = mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 12), arMat);
  arBody.name = 'pressArrowBody';
  pressArrow.add(arHeadM, arBody);
  setMM(pressArrow, { kind: 'arrow' });
  g.add(pressArrow);

  // ── 이름표 열둘(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('수은 기둥', v3(-0.08, 1.42, 0.2)), 'mercuryLong'),
    leaderTo(tag('인치 눈금', v3(0.16, 2.8, 0.2)), 'scalePlate'),
    leaderTo(tag('위쪽 진공', v3(-1.78, 2.92, 0.2)), 'tipDome1'),
    leaderTo(tag('열린 입', v3(-1.8, 1.14, 0.2)), 'bulbRim'),
    leaderTo(tag('공기 누름', v3(-1.76, 1.58, 0.2)), 'mercuryBulb'),
    leaderTo(tag('뜨개', v3(1.95, 0.93, 0.2)), 'floatBody'),
    leaderTo(tag('줄과 도르래', v3(-0.02, 1.02, 0.3)), 'pulleyW'),
    leaderTo(tag('균형추', v3(0.04, 0.62, 0.2)), 'counterW'),
    leaderTo(tag('바늘', v3(-0.05, 2.36, 0.3)), 'pointer'),
    leaderTo(tag('비바람 쪽', v3(-0.13, 1.94, 0.3)), 'bandRain'),
    leaderTo(tag('맑은 쪽', v3(2.0, 2.24, 0.3)), 'bandFair'),
    leaderTo(tag('옛 날씨 유리', v3(1.0, 3.27, 0.1)), 'tipDome2')
  );

  // ── 자세: t 하나에서 매번 다시 계산(결정적) ──
  let H = 29.5;
  const apply = (): void => {
    const s = state501(t);
    H = s.H;
    setColumn(mercuryBulb, s.yS);
    setColumn(mercuryLong, s.yL);
    setColumn(mercuryLong2, s.yL2);
    setColumn(mercuryShort2, s.yS2);
    floatGroup.position.set(XS2, s.yF, ZR);
    const yEnd = s.yF + 0.097;
    cordEndR.position.set(XS2, yEnd, ZR);
    cordEndL.position.set(XL2 - 0.51, s.yW, ZR); // x 0.945
    counterGroup.position.set(XL2 - 0.51, s.yW, ZR);
    strandR.scale.y = PY - yEnd;
    strandR.position.set(XS2, (PY + yEnd) / 2, ZR);
    strandL.scale.y = PY - s.yW;
    strandL.position.set(XL2 - 0.51, (PY + s.yW) / 2, ZR);
    pointerGroup.rotation.z = s.theta;
    // 누르는 화살표: 몸은 y 1.068 ~ 0.99 + 길이
    const bodyH = s.arrowLen - 0.078;
    arBody.scale.y = bodyH;
    arBody.position.y = 1.068 + bodyH / 2;
    // 공기 알갱이
    dotMat.color.setHex(s.dotColor);
    dotMat.emissive.setHex(s.dotColor);
    const all = [...s.left, ...s.right];
    all.forEach((p, i) => {
      const m = dotMeshes[i]!;
      m.position.set(p[0], p[1], p[2]);
      m.scale.setScalar(s.dotR);
    });
  };
  apply();

  return {
    group: g,
    view: { pos: [0.08, 1.85, 4.85], target: [0.08, 1.74, 0] },
    notes: () => [
      { label: '기압(수은 기둥 높이)', value: H.toFixed(2) + ' 인치' },
      { label: '밀리미터로', value: (H * 25.4).toFixed(0) + ' 밀리미터' },
      { label: '헥토파스칼로', value: (H * 33.864).toFixed(0) + ' 헥토파스칼' },
      { label: '날씨', value: H >= 30 ? '맑은 쪽' : H <= 29 ? '비바람 쪽' : '바뀌는 중' },
      { label: '메모', value: '공기가 짧은 관의 수은을 누르는 힘이 긴 관의 수은 기둥을 떠받친다. 긴 관 위쪽은 진공이라 되누르는 것이 없다' },
      { label: '메모', value: '오른쪽은 책의 글에 나오는 옛 날씨 유리 — 기압이 오르면 짧은 쪽 수은과 뜨개가 내려가고, 줄이 도르래를 돌려 바늘이 맑은 쪽으로 간다. 실제로는 며칠 걸리는 변화를 빠르게 보인 것' },
      { label: '메모', value: '볼록한 쪽 수은면도 조금 움직이므로 왼쪽 눈금은 그만큼 좁게 새겼다' },
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    },
  };
}
