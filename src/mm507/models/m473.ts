// 473 통 공기 펌프 — 물이 담긴 큰 통에 작은 통을 엎어 지레 줄로 오르내린다.
// 올라갈 때 안이 희박해져 아래 밸브로 갱도 가스가 들어오고, 내려갈 때 위 밸브로 나간다. 안팎 물 높이 차이가 압력 차이.
// 지레 각 α(t) 하나만 시간표(kit/k473.ts state473), 나머지는 모두 그 닫힌 식. 설계표 docs/mm507-sheets/473.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Rope, displayStand, leaderTo, markAnchor, setMM, tag } from '../kit';
import { K473, halfLathe473, state473 } from '../kit/k473';
import { brass, castIron, copper, darkSteel, ghost, glass, glow, paint, rubber, steel, wood } from '../../models/materials';
import { circlePath, lathe, merge, mesh, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { zExt, zRod } from '../kit/k336';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const frac = (x: number): number => x - Math.floor(x);
const ZC = K473.ZC;

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 흐림 없는 아주 옅은 유리·물 — 광택막을 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.side = THREE.FrontSide;
  m.clearcoat = 0;
  m.roughness = 0.6;
  m.envMapIntensity = 0.25;
  return m;
}

/** 유리·물 뒤 부품과 점을 나중에 그려 색이 묻히지 않게(깊이 비교는 그대로) */
function crispInWater(root: THREE.Object3D, names: string[]): void {
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh !== true) return;
      (m.material as THREE.Material).transparent = true;
      m.renderOrder = 3;
    });
  });
}

/** 덮개: 원판(y 축 원기둥, 두께 0.012) + 경첩 판 */
function flapGeo(r: number, cx: number): THREE.BufferGeometry {
  const disc = new THREE.CylinderGeometry(r, r, 0.012, 40);
  disc.translate(cx, -0.002, 0);
  return merge([disc, boxGeo(0, 0.03, -0.006, 0.006, -0.03, 0.03)]);
}

/** 단위 높이 관(y 0 ~ 1) — scale.y 로 높이를 맞춘다 */
function unitTube(rIn: number, rOut: number): THREE.BufferGeometry {
  return lathe(tubeProfile(rIn, rOut, 0, 1), 48);
}

export default function buildM473(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 받침목 둘 · X 홈 · 기둥 둘 · 들보 ──
  const sills = mesh(merge([boxGeo(-0.76, -0.36, 0.18, 0.435, -0.1, 0.64), boxGeo(0.36, 0.76, 0.18, 0.435, -0.1, 0.64)]), wood(0x7a5a3a));
  sills.name = 'sills';
  g.add(sills);
  const marks: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    for (const sg of [-1, 1]) {
      const b = boxGeo(-0.21, 0.21, -0.006, 0.006, 0.638, 0.643);
      b.rotateZ(sg * 32 * DEG);
      b.translate(sx * 0.56, 0.3075, 0);
      marks.push(b);
    }
  }
  const sillMarks = mesh(merge(marks), paint(0x4a3420));
  sillMarks.name = 'sillMarks';
  g.add(sillMarks);

  const posts = mesh(merge([boxGeo(-0.74, -0.6, 0.435, 2.765, 0.2, 0.34), boxGeo(0.6, 0.74, 0.435, 2.765, 0.2, 0.34)]), wood(0x9a7448));
  posts.name = 'posts';
  g.add(posts);
  const beam = mesh(boxGeo(-0.8, 0.8, 2.765, 2.985, 0.2, 0.34), wood(0x8a6a48));
  beam.name = 'beam';
  g.add(beam);

  // ── 큰 통: 뒤 반쪽 나무 · 앞 반쪽 유리 · 자른 면 · 바닥 · 쇠테 ──
  const bigProfile: V2[] = [
    [0.405, 0.435],
    [0.43, 0.435],
    [0.5, 1.5],
    [0.475, 1.5],
    [0.405, 0.475],
    [0.405, 0.435]
  ];
  const bigTub = new THREE.Group();
  bigTub.position.z = ZC;
  g.add(bigTub);
  const bigBack = mesh(halfLathe473(bigProfile, true), wood(0xb07a45));
  bigBack.name = 'bigTubBack';
  const bigFront = mesh(halfLathe473(bigProfile, false), clearGlass(0xe6d2b0, 0.05));
  bigFront.name = 'bigTubFront';
  bigFront.castShadow = false;
  const mirror = (pts: V2[], s: 1 | -1): THREE.Shape => shapeFrom(pts.map(([x, y]) => [s * x, y] as V2));
  const bigCutPts: V2[] = [
    [0.405, 0.435],
    [0.43, 0.435],
    [0.5, 1.5],
    [0.475, 1.5],
    [0.405, 0.475]
  ];
  const bigCut = mesh(merge([zExt(mirror(bigCutPts, 1), -0.004, 0.004), zExt(mirror(bigCutPts, -1), -0.004, 0.004)]), wood(0x6e4a2a));
  bigCut.name = 'bigTubCut';
  const bigFloor = mesh(lathe(tubeProfile(0.071, 0.404, 0.435, 0.475), 48), wood(0x6e4a2a));
  bigFloor.name = 'bigTubFloor';
  const hoopSpec: [number, number, number][] = [
    [0.4336, 0.47, 0.51],
    [0.452, 0.75, 0.79],
    [0.475, 1.1, 1.14],
    [0.4954, 1.41, 1.45]
  ];
  const bigHoops = mesh(merge(hoopSpec.map(([r, y0, y1]) => lathe(tubeProfile(r - 0.002, r + 0.014, y0, y1), 48))), castIron());
  bigHoops.name = 'bigHoops';
  bigTub.add(bigBack, bigFront, bigCut, bigFloor, bigHoops);

  // ── 가운데 관(= 갱도) · 바닥 테 ──
  const pipeProfile = tubeProfile(0.055, 0.07, 0.18, 1.38);
  const airPipe = new THREE.Group();
  airPipe.position.z = ZC;
  const pipeBack = mesh(halfLathe473(pipeProfile, true), copper());
  pipeBack.name = 'airPipe';
  const pipeFront = mesh(halfLathe473(pipeProfile, false), ghost(0xc87545, 0.35));
  pipeFront.name = 'airPipeFront';
  pipeFront.castShadow = false;
  const flange = mesh(lathe(tubeProfile(0.07, 0.13, 0.18, 0.21), 48), castIron());
  flange.name = 'pipeFlange';
  airPipe.add(pipeBack, pipeFront, flange);
  g.add(airPipe);

  // ── 아래 밸브: 자리 고리 · 경첩 핀 · 덮개(그룹, rotation.z = φL) ──
  const lowerSeat = mesh(lathe(tubeProfile(0.045, 0.095, 1.38, 1.41), 48), brass());
  lowerSeat.name = 'lowerSeat';
  lowerSeat.position.z = ZC;
  const lowerPin = mesh(zRod(0.008, 0.22, 0.32, 0, 0, 16), steel());
  lowerPin.name = 'lowerPin';
  lowerPin.position.set(-0.09, 1.418, 0);
  const lowerValve = new THREE.Group();
  lowerValve.name = 'lowerValve';
  lowerValve.position.set(-0.09, 1.418, ZC);
  const lowerFlap = mesh(flapGeo(0.08, 0.09), paint(0xd8432f));
  lowerFlap.name = 'lowerFlap';
  lowerValve.add(lowerFlap);
  g.add(lowerSeat, lowerPin, lowerValve);

  // ── 물: 밑물 · 안쪽 물 · 바깥 물 · 물 윗면 선 (관이 지나는 자리는 비워 둔다) ──
  const wMat = (): THREE.MeshPhysicalMaterial => clearGlass(0x0090dc, 0.64);
  const waterBase = mesh(
    lathe(
      [
        [0.072, 0.477],
        [0.403, 0.477],
        [0.4522, 1.196] // 윗면은 두지 않음(안쪽·바깥 물과 만나는 자리에 밝은 고리가 생김)
      ],
      48
    ),
    wMat()
  );
  waterBase.name = 'waterBase';
  waterBase.position.z = ZC;
  waterBase.castShadow = false;
  setMM(waterBase, { kind: 'flow' });
  const waterIn = mesh(unitTube(0.072, 0.333), wMat());
  waterIn.name = 'waterIn';
  waterIn.position.set(0, 1.195, ZC);
  waterIn.castShadow = false;
  setMM(waterIn, { kind: 'flow' });
  const waterOut = mesh(unitTube(0.376, 0.452), wMat());
  waterOut.name = 'waterOut';
  waterOut.position.set(0, 1.195, ZC);
  waterOut.castShadow = false;
  setMM(waterOut, { kind: 'flow' });
  g.add(waterBase, waterIn, waterOut);

  const levelLines = new THREE.Group();
  levelLines.name = 'levelLines';
  levelLines.position.z = ZC;
  const lineMat = glow(0xbfe9ff, 0.6);
  const ringIn = new THREE.TorusGeometry(0.328, 0.005, 8, 64);
  ringIn.rotateX(Math.PI / 2);
  const ringOut = new THREE.TorusGeometry(0.448, 0.005, 8, 64);
  ringOut.rotateX(Math.PI / 2);
  const lineIn = mesh(ringIn, lineMat);
  const lineOut = mesh(ringOut, lineMat);
  lineIn.castShadow = false;
  lineOut.castShadow = false;
  levelLines.add(lineIn, lineOut);
  g.add(levelLines);

  // ── 작은 통 묶음(로컬 y 0 = 아래 테) ──
  const smallTubGroup = new THREE.Group();
  smallTubGroup.name = 'smallTubGroup';
  smallTubGroup.position.set(0, 0.6, ZC);
  g.add(smallTubGroup);
  const smallProfile: V2[] = [
    [0.36, 0],
    [0.38, 0],
    [0.35, 1.1],
    [0.33, 1.1],
    [0.36, 0]
  ];
  const smallBack = mesh(halfLathe473(smallProfile, true), wood(0xd9a866));
  smallBack.name = 'smallTubBack';
  const smallFront = mesh(halfLathe473(smallProfile, false), clearGlass(0xf0dcb8, 0.06));
  smallFront.name = 'smallTubFront';
  smallFront.castShadow = false;
  const smallCutPts: V2[] = [
    [0.36, 0],
    [0.38, 0],
    [0.35, 1.1],
    [0.33, 1.1]
  ];
  const smallCut = mesh(merge([zExt(mirror(smallCutPts, 1), -0.004, 0.004), zExt(mirror(smallCutPts, -1), -0.004, 0.004)]), wood(0x8a5e34));
  smallCut.name = 'smallTubCut';
  const smallLid = mesh(lathe(tubeProfile(0.066, 0.329, 1.07, 1.1), 48), wood(0xc2935a));
  smallLid.name = 'smallTubLid';
  const smallHoopSpec: [number, number, number][] = [
    [0.3795, 0.02, 0.05],
    [0.366, 0.5, 0.53],
    [0.3518, 1.02, 1.05]
  ];
  const smallHoops = mesh(merge(smallHoopSpec.map(([r, y0, y1]) => lathe(tubeProfile(r - 0.002, r + 0.006, y0, y1), 48))), darkSteel());
  smallHoops.name = 'smallHoops';
  const shortPipe = mesh(lathe(tubeProfile(0.05, 0.065, 1.05, 1.2), 48), copper());
  shortPipe.name = 'shortPipe';
  const upperPin = mesh(zRod(0.008, -0.05, 0.05, 0, 0, 16), steel());
  upperPin.name = 'upperPin';
  upperPin.position.set(-0.07, 1.208, 0);
  const upperEar = mesh(boxGeo(-0.085, -0.055, 1.15, 1.208, -0.02, 0.02), copper());
  upperEar.name = 'upperPinEar';
  const upperValve = new THREE.Group();
  upperValve.name = 'upperValve';
  upperValve.position.set(-0.07, 1.208, 0);
  const upperFlap = mesh(flapGeo(0.068, 0.07), paint(0xe07b1f));
  upperFlap.name = 'upperFlap';
  upperValve.add(upperFlap);
  const eyeGeo = (): THREE.BufferGeometry => new THREE.TorusGeometry(0.03, 0.008, 10, 28);
  const eyeR = mesh(eyeGeo(), steel());
  eyeR.name = 'eyeR';
  eyeR.position.set(0.21, 1.13, 0.15);
  markAnchor(eyeR, [0, 0.03, 0]);
  const eyeL = mesh(eyeGeo(), steel());
  eyeL.name = 'eyeL';
  eyeL.position.set(-0.21, 1.13, -0.15);
  markAnchor(eyeL, [0, 0.03, 0]);
  smallTubGroup.add(smallBack, smallFront, smallCut, smallLid, smallHoops, shortPipe, upperPin, upperEar, upperValve, eyeR, eyeL);

  // ── 지레 둘 · 받침 핀 둘 ──
  const leverMat = (): THREE.Material => wood(0x5a3f28);
  const barShape = (x0: number, x1: number): THREE.Shape => {
    const s = stadiumShape(x0, 0, x1, 0, 0.032);
    s.holes.push(circlePath(0, 0, 0.031));
    return s;
  };
  const pinMesh = (name: string, x: number, z0: number, z1: number, parent: THREE.Object3D): THREE.Mesh => {
    const m = mesh(zRod(0.018, z0, z1, 0, 0, 20), steel());
    m.name = name;
    m.position.set(x, 0, 0);
    parent.add(m);
    return m;
  };
  const leverR = new THREE.Group();
  leverR.name = 'leverR';
  leverR.position.set(K473.PX, K473.PY, 0);
  const barR = mesh(zExt(barShape(-K473.ARM, K473.OUT), 0.37, 0.41), leverMat());
  barR.name = 'leverBarR';
  leverR.add(barR);
  markAnchor(pinMesh('innerPinR', -K473.ARM, 0.36, 0.5, leverR), [0, 0, 0.47]);
  markAnchor(pinMesh('outerPinR', K473.OUT, 0.36, 0.5, leverR), [0, 0, 0.47]);
  const leverL = new THREE.Group();
  leverL.name = 'leverL';
  leverL.position.set(-K473.PX, K473.PY, 0);
  const barL = mesh(zExt(barShape(-K473.OUT, K473.ARM), 0.13, 0.17), leverMat());
  barL.name = 'leverBarL';
  leverL.add(barL);
  markAnchor(pinMesh('innerPinL', K473.ARM, 0.04, 0.18, leverL), [0, 0, 0.07]);
  markAnchor(pinMesh('outerPinL', -K473.OUT, 0.04, 0.18, leverL), [0, 0, 0.07]);
  g.add(leverR, leverL);

  const pivotR = new THREE.Group();
  pivotR.name = 'pivotR';
  pivotR.add(mesh(zRod(0.03, 0.33, 0.43, 0, 0, 24), steel()), mesh(zRod(0.045, 0.415, 0.43, 0, 0, 24), steel()));
  pivotR.position.set(K473.PX, K473.PY, 0);
  const pivotL = new THREE.Group();
  pivotL.name = 'pivotL';
  pivotL.add(mesh(zRod(0.03, 0.11, 0.21, 0, 0, 24), steel()), mesh(zRod(0.045, 0.11, 0.125, 0, 0, 24), steel()));
  pivotL.position.set(-K473.PX, K473.PY, 0);
  const pivotSeatL = mesh(zRod(0.045, 0.338, 0.346, 0, 0, 24), steel());
  pivotSeatL.name = 'pivotSeatL';
  pivotSeatL.position.set(-K473.PX, K473.PY, 0);
  g.add(pivotR, pivotL, pivotSeatL);

  // ── 줄 넷 · 매듭 · 손잡이 둘 ──
  const ropeColor = 0xecd9a0;
  const mkRope = (name: string): Rope => {
    const r = new Rope(0.018);
    r.group.name = name;
    g.add(r.group);
    return r;
  };
  const ropeR = mkRope('ropeR');
  const ropeL = mkRope('ropeL');
  const handRopeR = mkRope('handRopeR');
  const handRopeL = mkRope('handRopeL');
  const knotGeo = new THREE.SphereGeometry(0.026, 14, 10);
  const knotMat = rubber({ color: ropeColor });
  const knots: THREE.Mesh[] = [];
  const knotGroup = new THREE.Group();
  knotGroup.name = 'ropeKnots';
  for (let i = 0; i < 6; i++) {
    const k = mesh(knotGeo, knotMat);
    knots.push(k);
    knotGroup.add(k);
  }
  g.add(knotGroup);

  const handleGeo = (sz: 1 | -1): THREE.BufferGeometry => {
    const cap = new THREE.CapsuleGeometry(0.022, 0.4, 6, 14);
    cap.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3(Math.cos(35 * DEG), 0, sz * Math.sin(35 * DEG))));
    return cap;
  };
  const handleR = mesh(handleGeo(1), wood(0xc98b3c));
  handleR.name = 'handleR';
  markAnchor(handleR, [0, 0, 0]);
  const handleL = mesh(handleGeo(-1), wood(0xc98b3c));
  handleL.name = 'handleL';
  markAnchor(handleL, [0, 0, 0]);
  g.add(handleR, handleL);

  // ── 가스 점 네 묶음(표시용 · 시간 t 만의 함수) ──
  const dotGeo = new THREE.SphereGeometry(0.02, 10, 8);
  const dotMat = glow(0x5fd42a, 0.6);
  const mkDots = (name: string, n: number): THREE.Mesh[] => {
    const grp = new THREE.Group();
    grp.name = name;
    const ms: THREE.Mesh[] = [];
    for (let j = 0; j < n; j++) {
      const m = mesh(dotGeo, dotMat);
      m.castShadow = false;
      ms.push(m);
      grp.add(m);
    }
    setMM(grp, { kind: 'flow' });
    g.add(grp);
    return ms;
  };
  const pipeDots = mkDots('pipeDots', 8);
  const inDots = mkDots('inDots', 6);
  const tubDots = mkDots('tubDots', 18);
  const outDots = mkDots('outDots', 10);

  // ── 통 방향 화살표(진짜 화살표) ──
  const arrowTub = new THREE.Group();
  arrowTub.name = 'arrowTub';
  {
    const am = glow(0x2f7fd8, 0.9);
    const shaft = new THREE.CylinderGeometry(0.014, 0.014, 0.17, 12);
    shaft.translate(0, -0.045, 0);
    const head = new THREE.ConeGeometry(0.04, 0.09, 16);
    head.translate(0, 0.085, 0);
    arrowTub.add(mesh(shaft, am), mesh(head, am));
    setMM(arrowTub, { kind: 'arrow' });
  }
  g.add(arrowTub);

  // ── 이름표 열하나(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('오른쪽 지레', v3(2.05, 3.15, 0.5)), 'leverBarR'),
    leaderTo(tag('왼쪽 지레', v3(-2.05, 3.15, 0.5)), 'leverBarL'),
    leaderTo(tag('매단 줄', v3(0, 3.42, 0.5)), 'ropeR'),
    leaderTo(tag('위 밸브', v3(2.25, 2.35, 0.5)), 'upperFlap'),
    leaderTo(tag('작은 통', v3(-2.25, 1.95, 0.5)), 'smallTubBack'),
    leaderTo(tag('큰 통', v3(-2.35, 1.05, 0.5)), 'bigTubBack'),
    leaderTo(tag('물', v3(2.28, 1.17, 0.5)), 'levelLines'),
    leaderTo(tag('아래 밸브', v3(2.22, 1.57, 0.5)), 'lowerFlap'),
    leaderTo(tag('공기 관', v3(-1.35, 0.45, 0.7)), 'pipeFlange'),
    leaderTo(tag('손잡이', v3(2.3, 1.98, 0.5)), 'handleR'),
    leaderTo(tag('틀 기둥', v3(1.45, 0.6, 0.5)), 'posts')
  );

  crispInWater(g, [
    'lowerValve',
    'lowerPin',
    'lowerSeat',
    'upperValve',
    'upperPin',
    'upperPinEar',
    'shortPipe',
    'airPipe',
    'pipeDots',
    'inDots',
    'tubDots',
    'outDots'
  ]);

  // ── 자세: 시간 t 만의 결정적 함수 ──
  let cur = state473(0);
  let ropesTinted = false;
  const apply = (): void => {
    const s = state473(t);
    cur = s;
    const { alpha, I, O, yr } = s;
    leverR.rotation.z = -alpha;
    leverL.rotation.z = alpha;
    smallTubGroup.position.y = yr;
    lowerValve.rotation.z = s.phiL;
    upperValve.rotation.z = s.phiU;

    // 물 높이
    waterIn.scale.y = s.yi - 1.195;
    waterOut.scale.y = s.yo - 1.195;
    lineIn.position.y = s.yi;
    lineOut.position.y = s.yo;

    // 줄 넷
    const eyeTop = yr + 1.16;
    const hy = O[1] - K473.HT;
    ropeR.setPath([v3(I[0], I[1], 0.47), v3(K473.EX, eyeTop, 0.42)]);
    ropeL.setPath([v3(-I[0], I[1], 0.07), v3(-K473.EX, eyeTop, 0.12)]);
    handRopeR.setPath([v3(O[0], O[1], 0.47), v3(O[0], hy, 0.47)]);
    handRopeL.setPath([v3(-O[0], O[1], 0.07), v3(-O[0], hy, 0.07)]);
    if (!ropesTinted) {
      for (const r of [ropeR, ropeL, handRopeR, handRopeL]) {
        for (const c of r.group.children) {
          const mm = (c as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
          if (mm && mm.color) mm.color.set(ropeColor);
        }
      }
      ropesTinted = true;
    }
    const kp: [number, number, number][] = [
      [I[0], I[1], 0.47],
      [K473.EX, eyeTop, 0.42],
      [-I[0], I[1], 0.07],
      [-K473.EX, eyeTop, 0.12],
      [O[0], O[1], 0.47],
      [-O[0], O[1], 0.07]
    ];
    kp.forEach((p, i) => knots[i]!.position.set(p[0], p[1], p[2]));
    handleR.position.set(O[0], hy, 0.47);
    handleL.position.set(-O[0], hy, 0.07);

    // 관 점: 아래 밸브가 열린 동안 위로 나아간 양 A
    pipeDots.forEach((m, j) => {
      m.position.set(0, 0.22 + frac(j / 8 + s.A / 1.16) * 1.16, ZC);
    });
    // 들어오는 점
    inDots.forEach((m, j) => {
      const on = s.phiL > 5 * DEG;
      m.visible = on;
      if (!on) return;
      const f = frac(j / 6 + t / 0.9);
      m.position.set(0.06 + 0.18 * f, 1.42 + 0.16 * f * (1 - 0.5 * f), ZC + 0.1);
    });
    // 통 속 점
    tubDots.forEach((m, j) => {
      const ph = 137.5 * DEG * j;
      const rho = 0.08 + 0.21 * frac(0.618 * j);
      const y = s.yi + 0.03 + frac(0.37 * j) * (yr + 1.04 - s.yi - 0.03);
      m.position.set(rho * Math.sin(ph), y, ZC + rho * Math.cos(ph));
      m.visible = !(y < 1.55 && rho < 0.12);
    });
    // 나가는 점
    outDots.forEach((m, j) => {
      const tau = 0.9 * frac(j / 10 + t / 0.9);
      const se = state473(t - tau);
      const on = se.phiU > 5 * DEG;
      m.visible = on;
      if (!on) return;
      m.position.set(0.05 + 0.35 * tau, se.yr + 1.24 + 0.45 * tau - 0.35 * tau * tau, ZC + 0.04);
    });

    // 화살표
    arrowTub.visible = Math.abs(s.v) >= 0.03;
    arrowTub.position.set(0.52, yr + 0.85, 0.4);
    arrowTub.rotation.z = s.v >= 0 ? 0 : Math.PI;
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 1.85, 6.6], target: [0, 1.68, 0.27] },
    notes: () => [
      { label: '작은 통', value: cur.v > 0.02 ? '올라감' : cur.v < -0.02 ? '내려감' : '방향이 바뀜' },
      {
        label: '통 안 압력',
        value: cur.dh > 0.01 ? '바깥보다 낮음(안쪽 물이 올라옴)' : cur.dh < -0.01 ? '바깥보다 높음(안쪽 물이 밀려 내려감)' : '바깥과 같음'
      },
      { label: '아래 밸브', value: cur.phiL > DEG ? '열림 — 갱도 가스가 들어옴' : '닫힘' },
      { label: '위 밸브', value: cur.phiU > DEG ? '열림 — 가스를 밖으로 내보냄' : '닫힘' },
      { label: '메모', value: '물이 두 통 사이를 막아 주므로 꼭 맞게 깎은 피스톤이 없어도 공기가 새지 않는다. 안과 밖의 물 높이 차이가 곧 압력 차이다' },
      { label: '메모', value: '크고 깊은 갱도에서 무거운 탄산 가스를 빼내는 데 쓰였다. 방향이 바뀐 직후에는 두 밸브가 모두 닫혀 있다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
