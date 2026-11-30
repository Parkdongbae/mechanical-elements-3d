// 464 헤론의 분수 — 위 그릇의 물이 오른쪽 내림관으로 내려가 아래 그릇의 공기를 누르고, 눌린 공기가 왼쪽 통로로 올라가
// 가운데 사발의 물을 밀어 분수관으로 솟게 한다. 마개·꼭지 자리 κ(t) 하나만 시간표(주기 16 초), 수위·압력·점은 모두 t 만의 식.
// 설계표 docs/mm507-sheets/464.md · 키트 kit/k464.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, setMM, tag } from '../kit';
import { K464, airTop464, bowlWater464, flowArrow464, state464 } from '../kit/k464';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { brass, castIron, copper, darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';

/** 흐림 없는 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/**
 * 물속 부품·물 점을 물보다 나중에 한 번 더 그려 색이 물빛에 묻히지 않게 — 깊이 비교는 그대로.
 * 부품은 본 메시를 불투명으로 남겨 두고(그늘 계산에서 빠지면 뒤쪽 구멍·다리 그늘이 비쳐 보인다) 같은 모양의 겹쳐 그리기만 더한다. 점은 본 메시를 나중에 그린다.
 */
function crispInWater(root: THREE.Object3D, names: string[]): void {
  const found = new Set<THREE.Mesh>();
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      if ((c as THREE.Mesh).isMesh === true) found.add(c as THREE.Mesh);
    });
  });
  for (const m of found) {
    const mat = m.material as THREE.Material;
    if (/dot|pocket|bucketAir/i.test(m.name)) {
      mat.transparent = true;
      m.renderOrder = 3;
      continue;
    }
    const over = mat.clone();
    over.transparent = true;
    let twin: THREE.Mesh;
    if (m instanceof THREE.InstancedMesh) {
      const im = new THREE.InstancedMesh(m.geometry, over, m.count);
      im.instanceMatrix = m.instanceMatrix; // 본 메시와 같은 자리표
      im.frustumCulled = false;
      twin = im;
    } else twin = new THREE.Mesh(m.geometry, over);
    twin.name = `${m.name}Over`;
    twin.receiveShadow = true;
    twin.renderOrder = 3;
    setMM(twin, { kind: 'flow' }); // 겹쳐 그리기 — 검사·지시선에서 뺀다
    m.add(twin);
  }
}

const DEG = Math.PI / 180;
const ZC = 0.15;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const frac = (x: number): number => x - Math.floor(x);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** x–y 다각형을 z0~z1 로 압출 */
function zExt(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

const Z0 = -0.07;
const Z1 = 0.37;
const WZ0 = -0.066;
const WZ1 = 0.366;
const BZ0 = -0.0695; // 물빛 뒤 판
const BZ1 = -0.067;

export default function buildM464(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  let st = state464(0);
  g.add(displayStand());

  // ── 발 넷 ──
  const feet = mesh(
    merge([
      boxGeo(-1.0, -0.82, 0.18, 0.312, -0.08, 0.02),
      boxGeo(0.82, 1.0, 0.18, 0.312, -0.08, 0.02),
      boxGeo(-1.0, -0.82, 0.18, 0.312, 0.28, 0.38),
      boxGeo(0.82, 1.0, 0.18, 0.312, 0.28, 0.38)
    ]),
    castIron()
  );
  feet.name = 'feet';
  g.add(feet);

  // ── 뒤판(밝은 크림) · 앞유리 ──
  const backPanel = mesh(
    merge([boxGeo(-0.92, 0.92, 0.69, 2.15, -0.1, -0.068), boxGeo(-1.05, 1.05, 0.31, 0.69, -0.1, -0.068)]),
    paint(0xe6dcc8)
  );
  backPanel.name = 'backPanel';
  const frontGlass = mesh(
    merge([boxGeo(-0.92, 0.92, 0.69, 2.15, 0.368, 0.4), boxGeo(-1.05, 1.05, 0.31, 0.69, 0.368, 0.4)]),
    clearGlass(0xcfe8ff, 0.05)
  );
  frontGlass.name = 'frontGlass';
  frontGlass.castShadow = false;
  g.add(backPanel, frontGlass);

  // ── 아래 그릇(구리 갈색, 한 메시) ──
  const lowerVessel = mesh(
    merge([
      boxGeo(-1.05, 1.05, 0.31, 0.345, Z0, Z1),
      boxGeo(-1.05, -1.015, 0.345, 0.66, Z0, Z1),
      boxGeo(-1.05, -0.88, 0.66, 0.7, Z0, Z1),
      boxGeo(-0.65, 0.62, 0.66, 0.7, Z0, Z1),
      boxGeo(0.92, 1.05, 0.345, 0.7, Z0, Z1)
    ]),
    paint(0xa8602a)
  );
  lowerVessel.name = 'lowerVessel';
  g.add(lowerVessel);

  // ── 몸통 벽 · 공기 통로 벽 · 내림관 벽(위 끝·아래 끝은 0.002 묻어 맞닿음 면 겹침을 피함) ──
  const caseWalls = mesh(merge([boxGeo(-0.92, -0.88, 0.698, 2.132, Z0, Z1), boxGeo(0.88, 0.92, 0.343, 2.132, Z0, Z1)]), paint(0x6b4a3a));
  caseWalls.name = 'caseWalls';
  const airPanel = mesh(boxGeo(-0.65, -0.62, 0.698, 2.02, Z0, Z1), paint(0x2f9e6e));
  airPanel.name = 'airPanel';
  const downPipe = mesh(boxGeo(0.62, 0.65, 0.38, 2.132, Z0, Z1), paint(0x2f6db5));
  downPipe.name = 'downPipe';
  g.add(caseWalls, airPanel, downPipe);

  // ── 가운데 그릇(사발, 노랑) ──
  const bowlPts: V2[] = [];
  for (let i = 0; i <= 31; i++) {
    const x = -0.62 + 0.04 * i;
    bowlPts.push([x, 1.455 + 1.4698 * x * x]);
  }
  for (let i = 0; i <= 26; i++) {
    const x = 0.648 - (1.296 * i) / 26;
    bowlPts.push([x, 1.415 + 1.425 * x * x]);
  }
  const bowl = mesh(zExt(shapeFrom(bowlPts), Z0, Z1), paint(0xd8a83a));
  bowl.name = 'bowl';
  g.add(bowl);

  // ── 위 그릇(바닥은 눕힌 압출, 구멍 셋) ──
  const floorShape = shapeFrom([
    [-1.15, -0.12],
    [1.15, -0.12],
    [1.15, 0.42],
    [-1.15, 0.42]
  ]);
  floorShape.holes.push(circlePath(0, ZC, 0.11), circlePath(0.765, ZC, 0.06), circlePath(-0.38, ZC, 0.035));
  const floorGeo = extrude(floorShape, 0.03, 0, 48);
  floorGeo.rotateX(Math.PI / 2);
  floorGeo.translate(0, 2.145, 0);
  const basin = mesh(
    merge([
      floorGeo,
      boxGeo(-1.15, -1.12, 2.158, 2.52, -0.12, 0.42),
      boxGeo(1.12, 1.15, 2.158, 2.52, -0.12, 0.42),
      boxGeo(-1.12, 1.12, 2.158, 2.52, -0.12, -0.09)
    ]),
    paint(0xa8602a)
  );
  basin.name = 'basin';
  const basinGlass = mesh(boxGeo(-1.12, 1.12, 2.16, 2.52, 0.39, 0.42), clearGlass(0xcfe8ff, 0.05));
  basinGlass.name = 'basinGlass';
  basinGlass.castShadow = false;
  g.add(basin, basinGlass);

  // ── 분수관 · 분수 구멍 ──
  const jetPipe = mesh(lathe(tubeProfile(0.085, 0.11, 1.62, 2.55), 40), clearGlass(0xcfe8ff, 0.05));
  jetPipe.name = 'jetPipe';
  jetPipe.position.set(0, 0, ZC);
  jetPipe.castShadow = false;
  const nozzle = mesh(
    lathe(
      [
        [0.085, 2.55],
        [0.11, 2.55],
        [0.035, 2.68],
        [0.02, 2.68],
        [0.085, 2.55]
      ],
      40
    ),
    brass()
  );
  nozzle.name = 'nozzle';
  nozzle.position.set(0, 0, ZC);
  g.add(jetPipe, nozzle);

  // ── 오른쪽 관 마개(빨강) ──
  const plugMain = new THREE.Group();
  plugMain.name = 'plugMain';
  const pmBody = mesh(new THREE.CylinderGeometry(0.08, 0.055, 0.05, 32), paint(0xd8432f));
  pmBody.name = 'plugMainBody';
  pmBody.position.y = 0.015;
  const pmRod = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.515, 16), steel());
  pmRod.name = 'plugMainRod';
  pmRod.position.y = (0.035 + 0.55) / 2;
  const pmKnob = mesh(new THREE.SphereGeometry(0.035, 20, 14), paint(0xd8432f));
  pmKnob.name = 'plugMainKnob';
  pmKnob.position.y = 0.57;
  plugMain.add(pmBody, pmRod, pmKnob);
  g.add(plugMain);

  // ── 채움 마개(주황) ──
  const plugFill = new THREE.Group();
  plugFill.name = 'plugFill';
  const pfBody = mesh(new THREE.CylinderGeometry(0.05, 0.031, 0.05, 28), paint(0xf08c1e));
  pfBody.name = 'plugFillBody';
  pfBody.position.y = 0.015;
  const pfRod = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.465, 16), steel());
  pfRod.name = 'plugFillRod';
  pfRod.position.y = (0.035 + 0.5) / 2;
  const pfKnob = mesh(new THREE.SphereGeometry(0.03, 20, 14), paint(0xf08c1e));
  pfKnob.name = 'plugFillKnob';
  pfKnob.position.y = 0.52;
  plugFill.add(pfBody, pfRod, pfKnob);
  g.add(plugFill);

  // ── 막대 안내 둘 ──
  const ring = (rIn: number, rOut: number, x: number): THREE.BufferGeometry => {
    const r = lathe(tubeProfile(rIn, rOut, -0.022, 0.022), 32);
    r.translate(x, 2.48, ZC);
    return r;
  };
  const guides = mesh(
    merge([
      boxGeo(0.745, 0.785, 2.46, 2.5, -0.095, 0.12),
      ring(0.016, 0.035, 0.765),
      boxGeo(-0.4, -0.36, 2.46, 2.5, -0.095, 0.12),
      ring(0.014, 0.032, -0.38)
    ]),
    darkSteel()
  );
  guides.name = 'guides';
  g.add(guides);

  // ── 배수 관 · 꼭지 · 손잡이 ──
  const drainGeo = lathe(tubeProfile(0.022, 0.032, -1.34, -1.02), 32);
  drainGeo.rotateZ(-Math.PI / 2);
  drainGeo.translate(0, 0.385, ZC);
  const drainPipe = mesh(drainGeo, copper());
  drainPipe.name = 'drainPipe';
  const cockSphere = new THREE.SphereGeometry(0.05, 28, 20);
  cockSphere.translate(-1.19, 0.385, ZC);
  const cockAxle = new THREE.CylinderGeometry(0.014, 0.014, 0.085, 16);
  cockAxle.rotateX(Math.PI / 2);
  cockAxle.translate(-1.19, 0.385, (0.15 + 0.235) / 2);
  const drainCock = mesh(merge([cockSphere, cockAxle]), brass());
  drainCock.name = 'drainCock';
  const cockHandle = new THREE.Group();
  cockHandle.name = 'cockHandle';
  cockHandle.position.set(-1.19, 0.385, 0.232);
  const handleBar = mesh(boxGeo(-0.07, 0.07, -0.013, 0.013, 0, 0.02), paint(0xd8432f));
  handleBar.name = 'cockHandleBar';
  cockHandle.add(handleBar);
  g.add(drainPipe, drainCock, cockHandle);

  // ── 물받이(열린 나무 상자) + 물 ──
  const tray = mesh(
    merge([
      boxGeo(-1.75, -1.25, 0.18, 0.2, -0.02, 0.32),
      boxGeo(-1.75, -1.73, 0.2, 0.31, -0.02, 0.32),
      boxGeo(-1.27, -1.25, 0.2, 0.31, -0.02, 0.32),
      boxGeo(-1.73, -1.27, 0.2, 0.31, -0.02, 0),
      boxGeo(-1.73, -1.27, 0.2, 0.31, 0.3, 0.32)
    ]),
    wood(0x9a7448)
  );
  tray.name = 'tray';
  const trayWater = mesh(boxGeo(-1.728, -1.272, 0.202, 0.27, 0.002, 0.298), clearGlass(0x2f8fe0, 0.6));
  trayWater.name = 'trayWater';
  trayWater.castShadow = false;
  g.add(tray, trayWater);

  // ── 물 붓는 관 + 기둥 ──
  const spoutA = new THREE.CylinderGeometry(0.03, 0.03, 0.97, 20);
  spoutA.rotateZ(Math.PI / 2);
  spoutA.translate((-1.82 + -0.85) / 2, 3.0, ZC);
  const spoutB = new THREE.SphereGeometry(0.034, 20, 14);
  spoutB.translate(-0.85, 3.0, ZC);
  const spoutC = new THREE.CylinderGeometry(0.03, 0.03, 0.12, 20);
  spoutC.translate(-0.85, 2.94, ZC);
  const spout = mesh(merge([spoutA, spoutB, spoutC]), copper());
  spout.name = 'spout';
  const spoutPost = mesh(boxGeo(-1.92, -1.8, 0.18, 3.06, 0.08, 0.22), wood(0x7a5a3a));
  spoutPost.name = 'spoutPost';
  g.add(spout, spoutPost);

  // ── 물 몸체 ──
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const basinWater = mesh(boxGeo(-1.118, 1.118, 2.162, 2.4, -0.088, 0.388), clearGlass(0x2f8fe0, 0.5));
  basinWater.name = 'basinWater';
  basinWater.castShadow = false;
  const pipeWater = mesh(unitBox, clearGlass(0x1f6fd0, 0.6));
  pipeWater.name = 'pipeWater';
  pipeWater.castShadow = false;
  const lowerWater = mesh(unitBox.clone(), clearGlass(0x1f7fe0, 0.65));
  lowerWater.name = 'lowerWater';
  lowerWater.castShadow = false;
  const bowlWater = mesh(new THREE.BufferGeometry(), clearGlass(0x2f8fe0, 0.6));
  bowlWater.name = 'bowlWater';
  bowlWater.castShadow = false;
  const jetWater = mesh(new THREE.CylinderGeometry(0.083, 0.083, 1, 28), clearGlass(0x1272e8, 0.8));
  jetWater.name = 'jetWater';
  jetWater.castShadow = false;
  jetWater.position.x = 0;
  jetWater.position.z = ZC;
  // 물 뒤를 막는 불투명 물빛 판 — 크림색 뒤판·구리색 벽이 비쳐 탁해지지 않게
  const backMat = paint(0x86c8f4);
  const basinBack = mesh(boxGeo(-1.119, 1.119, 2.161, 2.4, -0.0895, -0.0885), backMat);
  const pipeBack = mesh(boxGeo(0.651, 0.879, 0.346, 2.129, BZ0, BZ1), backMat);
  const lowerBack = mesh(new THREE.BoxGeometry(1, 1, 1), backMat);
  const bowlBack = mesh(new THREE.BufferGeometry(), backMat);
  for (const [m, n] of [
    [basinBack, 'basinBack'],
    [pipeBack, 'pipeBack'],
    [lowerBack, 'lowerBack'],
    [bowlBack, 'bowlBack']
  ] as const) {
    m.name = n;
    m.castShadow = false;
    g.add(m);
  }
  for (const m of [basinWater, pipeWater, lowerWater, bowlWater, jetWater, trayWater, basinBack, pipeBack, lowerBack, bowlBack]) setMM(m, { kind: 'flow' });
  g.add(basinWater, pipeWater, lowerWater, bowlWater, jetWater);

  // ── 공기 몸체(호박색, 압력이 크면 진해짐) ──
  const airMat = clearGlass(0xf2a13a, 0.08);
  const airLow = mesh(unitBox.clone(), airMat);
  airLow.name = 'airLow';
  airLow.castShadow = false;
  const airTube = mesh(boxGeo(-0.878, -0.652, 0.662, 2.128, WZ0, WZ1), airMat);
  airTube.name = 'airTube';
  airTube.castShadow = false;
  const airTop = mesh(new THREE.BufferGeometry(), airMat);
  airTop.name = 'airTop';
  airTop.castShadow = false;
  for (const m of [airLow, airTube, airTop]) setMM(m, { kind: 'flow' });
  g.add(airLow, airTube, airTop);

  // ── 점: 물(하늘색)·공기(호박색) ──
  const wDotGeo = new THREE.SphereGeometry(0.02, 12, 8);
  const wDotMat = glow(0xd8f2ff, 0.6);
  const aDotGeo = new THREE.SphereGeometry(0.018, 12, 8);
  const aDotMat = glow(0xff9420, 0.7);
  // 점은 흐름 표시용 덧그림(kind 'flow') — 물·공기 몸체를 지나는 것이 박힘 검사에서 빠진다
  const dotGroup = new THREE.Group();
  dotGroup.name = 'flowDots';
  setMM(dotGroup, { kind: 'flow' });
  g.add(dotGroup);
  const mkDots = (n: number, geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh[] => {
    const arr: THREE.Mesh[] = [];
    for (let j = 0; j < n; j++) {
      const m = mesh(geo, mat);
      m.name = name;
      m.castShadow = false;
      m.receiveShadow = false;
      m.visible = false;
      dotGroup.add(m);
      arr.push(m);
    }
    return arr;
  };
  const jetDots = mkDots(60, new THREE.SphereGeometry(0.023, 12, 8), glow(0x4fb4ff, 0.5), // 밝은 배경 앞에서도 보이게 물빛
    'waterDots');
  const downDots = mkDots(14, wDotGeo, wDotMat, 'waterDots');
  const lowDots = mkDots(6, wDotGeo, wDotMat, 'waterDots');
  const tubeDots = mkDots(10, wDotGeo, wDotMat, 'waterDots');
  const spoutDots = mkDots(10, wDotGeo, wDotMat, 'waterDots');
  const fillDots = mkDots(8, wDotGeo, wDotMat, 'waterDots');
  const drainDots = mkDots(10, wDotGeo, wDotMat, 'waterDots');
  const airDots = mkDots(16, aDotGeo, aDotMat, 'airDots');

  // ── 흐름 화살표 둘 ──
  const arrowDown = flowArrow464([v(1.06, 1.75, 0.5), v(1.06, 1.2, 0.5)], 0x2f7fd8);
  arrowDown.name = 'arrowDown';
  const arrowAir = flowArrow464([v(-1.06, 1.1, 0.5), v(-1.06, 1.65, 0.5)], 0xf2a13a);
  arrowAir.name = 'arrowAir';
  g.add(arrowDown, arrowAir);

  // ── 이름표 열(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('위 그릇', v(1.75, 2.3, 0.5)), 'basin'),
    leaderTo(tag('내림관', v(1.65, 1.7, 0.6)), 'downPipe'),
    leaderTo(tag('아래 그릇', v(1.7, 0.5, 0.6)), 'lowerVessel'),
    leaderTo(tag('공기 통로', v(-1.4, 1.3, 0.6)), 'airPanel'),
    leaderTo(tag('가운데 그릇', v(1.65, 1.15, 0.6)), 'bowl'),
    leaderTo(tag('분수 구멍', v(0.95, 3.22, 0.5)), 'nozzle'),
    leaderTo(tag('관 마개', v(1.5, 2.75, 0.5)), 'plugMainBody'),
    leaderTo(tag('채움 마개', v(-1.45, 2.3, 0.5)), 'plugFillBody'),
    leaderTo(tag('배수 꼭지', v(-1.45, 0.78, 0.6)), 'drainCock'),
    leaderTo(tag('물 붓는 관', v(-1.2, 3.22, 0.4)), 'spout')
  );

  crispInWater(g, ['plugMain', 'plugFill', 'guides', 'waterDots', 'airDots']);

  // ── 자세: 시간 t 만의 결정적 함수 ──
  const setBox = (m: THREE.Mesh, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => {
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.scale.set(x1 - x0, y1 - y0, z1 - z0);
  };

  const apply = (): void => {
    st = state464(t);
    const { tc, kappa, X, ym, yl, pa, hj } = st;

    plugMain.position.set(0.765, 2.16 + 0.1 * kappa, ZC);
    plugFill.position.set(-0.38, 2.16 + 0.08 * (1 - kappa), ZC);
    cockHandle.rotation.z = 90 * DEG * kappa;

    // 물 몸체
    setBox(pipeWater, 0.652, 0.878, yl - 0.002, 2.128, WZ0, WZ1);
    setBox(lowerBack, -1.013, 0.65, 0.347, yl, BZ0, BZ1);
    setBox(lowerWater, -1.013, 0.878, 0.347, yl, WZ0, WZ1);
    const bwOld = bowlWater.geometry;
    const bowlShape = shapeFrom(bowlWater464(ym));
    bowlWater.geometry = zExt(bowlShape, WZ0, WZ1);
    bwOld.dispose();
    bowlBack.geometry.dispose();
    bowlBack.geometry = zExt(bowlShape, BZ0, BZ1);
    const yTop = Math.min(ym + kappa * (2.66 - ym), 2.548) - 0.004;
    jetWater.position.y = (1.622 + yTop) / 2;
    jetWater.scale.set(1, yTop - 1.622, 1);

    // 공기 몸체
    setBox(airLow, -1.013, 0.618, yl + 0.002, 0.658, WZ0, WZ1);
    const atOld = airTop.geometry;
    airTop.geometry = zExt(shapeFrom(airTop464(ym)), WZ0, WZ1);
    atOld.dispose();
    airMat.opacity = Math.min(0.42, 0.08 + 0.17 * pa);

    arrowDown.visible = kappa > 0.3;
    arrowAir.visible = kappa > 0.3;

    // 분수 점 60
    jetDots.forEach((m, j) => {
      const Tj = 0.76;
      const tau = Tj * frac(j / 60 + t / Tj);
      const hje = state464(t - tau).hj;
      const ve = Math.sqrt(19.6 * Math.max(0, hje));
      const a = 2.39996 * j;
      const mj = 0.22 + 0.22 * frac(0.618 * j);
      const y = K464.NOZZLE_Y + ve * tau - 4.9 * tau * tau;
      m.position.set(mj * Math.cos(a) * tau, y, ZC + 0.55 * mj * Math.sin(a) * tau);
      m.visible = hje > 0.02 && y > 2.4;
    });

    const on = kappa > 0.05;
    // 내림관 속 내려가는 물 14 · 아래 끝에서 나온 물 6
    downDots.forEach((m, j) => {
      const y = 2.1 - 1.72 * frac(j / 14 + (11.5 * X) / 5);
      m.position.set(0.7 + 0.13 * (j % 2), y, 0.1 + 0.1 * (j % 2));
      m.visible = on;
    });
    lowDots.forEach((m, j) => {
      m.position.set(0.6 - 1.2 * frac(j / 6 + (11.5 * X) / 5), 0.375, ZC);
      m.visible = on;
    });
    // 분수관 속 올라가는 물 10(물기둥 위로는 숨김)
    tubeDots.forEach((m, j) => {
      const y = 1.6 + 1.05 * frac(j / 10 + (11.5 * X) / 2);
      m.position.set(j % 2 === 0 ? -0.04 : 0.04, y, ZC);
      m.visible = on && y < yTop - 0.02;
    });
    // 공기 점 16 — 직선 도막 셋(길이에 비례)
    const segs: [number, number, number, number][] = [
      [0.3, 0.625, -0.765, 0.625],
      [-0.765, 0.625, -0.765, 2.075],
      [-0.765, 2.075, 0.4, 2.075]
    ];
    const lens = segs.map((s) => Math.hypot(s[2] - s[0], s[3] - s[1]));
    const total = lens[0]! + lens[1]! + lens[2]!;
    airDots.forEach((m, j) => {
      let d = frac(j / 16 + (11.5 * X) / 6) * total;
      let k = 0;
      while (k < 2 && d > lens[k]!) {
        d -= lens[k]!;
        k++;
      }
      const s = segs[k]!;
      const u = d / lens[k]!;
      const x = s[0] + (s[2] - s[0]) * u;
      const y = s[1] + (s[3] - s[1]) * u;
      m.position.set(x, y, ZC + 0.06 * ((j % 3) - 1));
      // 첫 도막은 물 면 아래면 숨김, 분수관(x ±0.125)을 가로지르는 곳도 숨김
      m.visible = on && !(k === 0 && y < yl + 0.02) && !(k === 2 && Math.abs(x) < 0.125);
    });

    // 채우는 때(tc < 3)
    const fillOn = tc < 3;
    spoutDots.forEach((m, j) => {
      const tau = 0.31 * frac(j / 10 + t / 0.31);
      const y = 2.87 - 4.9 * tau * tau;
      m.position.set(-0.85, y, ZC);
      m.visible = fillOn && y > 2.4;
    });
    fillDots.forEach((m, j) => {
      const tau = 0.28 * frac(j / 8 + t / 0.28);
      const y = 2.12 - 4.9 * tau * tau;
      m.position.set(-0.38, y, ZC);
      const bowlY = 1.455 + K464.BOWL_C * 0.38 * 0.38 + 0.02;
      m.visible = fillOn && y > ym && y > bowlY;
    });
    drainDots.forEach((m, j) => {
      const tau = 0.16 * frac(j / 10 + t / 0.16);
      const y = 0.385 - 4.9 * tau * tau;
      m.position.set(-1.35 - 0.7 * tau, y, ZC);
      m.visible = fillOn && y > 0.27;
    });

    void hj;
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.15, 2.0, 6.2], target: [-0.15, 1.72, 0.15] },
    notes: () => [
      { label: '지금', value: st.kappa > 0.5 ? '분수가 솟음' : '아래 그릇을 비우고 가운데 그릇을 채움' },
      { label: '공기 압력', value: st.kappa > 0.05 ? '물기둥 높이 ' + st.pa.toFixed(2) + ' 만큼' : '바깥 공기와 같음' },
      { label: '가운데 그릇 수위', value: st.ym.toFixed(2) },
      { label: '분수 높이', value: st.hj > 0.02 ? st.hj.toFixed(2) + ' (이론의 45 %)' : '없음' },
      {
        label: '메모',
        value:
          '위 그릇과 아래 그릇의 물 높이 차이만큼 아래 공기가 눌린다(전체의 5 %쯤 줄어든 것으로 그림). 눌린 공기(진한 호박색)가 왼쪽 통로로 올라가 가운데 물을 밀어 올린다'
      },
      {
        label: '메모',
        value:
          '힘은 위 그릇에서 아래 그릇으로 내려간 물의 무게에서 나온다. 그래서 가운데 그릇의 물이 줄면 분수가 낮아지고, 다시 채워야 계속된다 — 저절로 영원히 솟는 장치가 아니다. 마개와 꼭지는 되풀이하려고 보충한 것이다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
