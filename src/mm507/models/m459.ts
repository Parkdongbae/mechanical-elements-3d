// 459 풍차 왕복 우물 펌프 — 수평 풍차가 나선(웜) 축을 돌리고, 걸쇠가 웜 축을 기울여 두 웜 바퀴에 번갈아 물려
// 두레박 둘이 줄 양 끝에서 오르내린다. 올라온 두레박은 걸이에 걸려 기울며 통에 물을 쏟고 치는 핀으로 걸쇠를 민다.
// 설계표 docs/mm507-sheets/459.md · 키트 kit/k459.ts (자세는 시간 t 만의 함수)
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, Rope, ropeAround, pulley, tag, wormScrew, wormWheel } from '../kit';
import { brass, castIron, darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';
import { circlePath, lathe, merge, mesh, shapeFrom, tubeProfile } from '../../models/parts/geom';
import { setMM } from '../kit/mm';
import {
  K459,
  bucketWater459,
  flowArrow459,
  makeBucketWater459,
  pouring459,
  state459,
  tilt459,
  PL459,
  waterSurface459,
  type State459
} from '../kit/k459';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const mod = (a: number, m: number): number => ((a % m) + m) % m;

/** 속 부품이 또렷이 보이는 물·유리: 겉 반사를 없애고 앞쪽 면만 그린다 */
function clearMat(color: number, opacity: number): THREE.Material {
  const m = glass(color, opacity);
  m.side = THREE.FrontSide;
  m.clearcoat = 0;
  m.roughness = 0.6;
  m.envMapIntensity = 0.25;
  return m;
}

/** x0~x1, y0~y1, z0~z1 상자(절대 좌표) */
function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 축이 z 인 원기둥(중심 x,y · z0~z1) */
function cylZ(r: number, x: number, y: number, z0: number, z1: number, segs = 20): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, (z0 + z1) / 2);
  return g;
}

/** XY 다각형(구멍 가능)을 z0~z1 로 압출 */
function xyExt(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: 24 });
  g.translate(0, 0, z0);
  return g;
}

/** XZ 다각형 — 모양 좌표 (x, −z) — 을 y0~y1 로 압출 */
function xzExt(shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 24 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  return g;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

function mirrorBox(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry[] {
  return [boxGeo(x0, x1, y0, y1, z0, z1), boxGeo(-x1, -x0, y0, y1, z0, z1)];
}

interface BucketParts {
  grp: THREE.Group;
  water: THREE.Mesh;
  rise: THREE.InstancedMesh;
}

function buildBucket(side: -1 | 1): BucketParts {
  const sfx = side < 0 ? 'L' : 'R';
  const o = side; // 바깥 쪽 부호(왼쪽 두레박은 −x)
  const grp = named(new THREE.Group(), `bucket${sfx}`);
  // 통
  const body = mesh(
    lathe(
      [
        [0, -0.3],
        [0.125, -0.3],
        [0.145, -0.05],
        [0.13, -0.05],
        [0.11, -0.28],
        [0, -0.28]
      ],
      64
    ),
    wood(0xc8863a)
  );
  body.name = `bucketBody${sfx}`;
  // 테 둘
  const hoops = mesh(
    merge([lathe(tubeProfile(0.128, 0.137, -0.26, -0.24), 64), lathe(tubeProfile(0.139, 0.149, -0.1, -0.08), 64)]),
    darkSteel()
  );
  hoops.name = 'hoops';
  // 손잡이 고리 + 양 끝 핀 구
  const bailPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const u = -Math.PI / 2 + (i / 24) * Math.PI;
    bailPts.push(v3(0.15 * Math.sin(u), -0.06 + 0.06 * Math.cos(u), 0));
  }
  const bailTube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bailPts), 48, 0.008, 8, false);
  const pinBall = (sx: number): THREE.BufferGeometry => {
    const s = new THREE.SphereGeometry(0.013, 12, 10);
    s.translate(sx * 0.15, -0.06, 0);
    return s;
  };
  const bail = mesh(merge([bailTube, pinBall(1), pinBall(-1)]), steel());
  bail.name = 'bail';
  // 귀 막대(바깥) + 받침쇠
  const ear = mesh(
    merge([cylZ(0.012, o * 0.155, -0.04, -0.21, 0.21), boxGeo(o > 0 ? 0.135 : -0.16, o > 0 ? 0.16 : -0.135, -0.06, -0.03, -0.015, 0.015)]),
    steel()
  );
  ear.name = `ear${sfx}`;
  // 치는 핀(안쪽) + 받침쇠
  const striker = mesh(
    merge([cylZ(0.012, -o * 0.165, -0.02, 0, 0.11), boxGeo(o > 0 ? -0.172 : 0.135, o > 0 ? -0.135 : 0.172, -0.06, -0.015, 0, 0.03)]),
    steel()
  );
  striker.name = `striker${sfx}`;
  // 물
  const water = makeBucketWater459(clearMat(0x1478e0, 0.85));
  water.name = `water${sfx}`;
  // 차오르는 물 점
  const rise = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 10, 8), glow(0xd8f2ff, 0.6), 8);
  rise.name = `riseDots${sfx}`;
  rise.frustumCulled = false;
  rise.castShadow = false;
  setMM(rise, { kind: 'arrow' });
  grp.add(body, hoops, bail, ear, striker, water, rise);
  return { grp, water, rise };
}

export default function buildM459(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 땅·우물 ──
  const earthMat = paint(0x7a6448);
  g.add(
    named(mesh(boxGeo(-1.85, -0.84, 0.18, 1.0, -0.25, 0.55), earthMat), 'earthL'),
    named(mesh(boxGeo(0.84, 1.85, 0.18, 1.0, -0.25, 0.55), earthMat), 'earthR'),
    named(mesh(boxGeo(-0.84, 0.84, 0.18, 1.0, -0.25, -0.19), paint(0x5a5048)), 'wellBack')
  );
  // 우물 물: 부피(표시용 — 두레박·기둥이 잠김)와 위 물 면(얇은 판, 이름표 대상)
  const wellBody = named(mesh(boxGeo(-0.838, 0.838, 0.182, K459.WELL_WATER - 0.004, -0.188, 0.54), clearMat(0x1478e0, 0.28)), 'wellWaterBody');
  wellBody.castShadow = false;
  setMM(wellBody, { kind: 'arrow' });
  const wellWater = named(mesh(boxGeo(-0.838, 0.838, K459.WELL_WATER - 0.004, K459.WELL_WATER, -0.188, 0.54), clearMat(0x3a9cf0, 0.62)), 'wellWater');
  wellWater.castShadow = false;
  g.add(wellBody, wellWater);

  // ── 옆 기둥 둘 · 뒤 판 · 윗 받침 팔 ──
  // 기둥은 뒤 판 높이(2.05) 아래는 통째, 그 위는 판 뒤(z −0.12 ~ −0.10)에 붙은 띠(판과 부피가 겹치지 않게)
  g.add(
    named(
      mesh(merge([...mirrorBox(0.9, 0.98, 1.0, 2.05, -0.12, -0.04), ...mirrorBox(0.9, 0.98, 2.05, 3.03, -0.12, -0.1)]), wood(0x4e3420)),
      'sidePosts'
    )
  );
  const bb = shapeFrom([
    [-0.98, 2.05],
    [0.98, 2.05],
    [0.98, 3.03],
    [-0.98, 3.03]
  ]);
  bb.holes.push(circlePath(-0.36, 2.4, 0.027), circlePath(0.36, 2.4, 0.027));
  g.add(named(mesh(xyExt(bb, -0.1, -0.04), wood(0xd8b888)), 'backBoard'));
  const br = shapeFrom([
    [-0.08, 0.04],
    [0.08, 0.04],
    [0.08, -0.48],
    [-0.08, -0.48]
  ]);
  br.holes.push(circlePath(0, -0.4, 0.027)); // 모양 y = −z
  g.add(named(mesh(xzExt(br, 2.95, 3.03), castIron()), 'topBracket'));

  // ── 풍차(그룹, y 축 회전) ──
  const wind = named(new THREE.Group(), 'windWheel');
  wind.position.set(0, 3.1, 0.4);
  const hub = new THREE.CylinderGeometry(0.06, 0.06, 0.06, 24);
  wind.add(named(mesh(hub, castIron()), 'windHub'));
  const sailGeos: THREE.BufferGeometry[] = [];
  const spokeGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const s = new THREE.BoxGeometry(0.26, 0.01, 0.16);
    s.rotateX(58 * DEG); // 길이 방향(반지름) 둘레로 비틀어 바람을 받게
    s.translate(0.25, 0.012, 0);
    s.rotateY(i * 45 * DEG);
    sailGeos.push(s);
    const sp = new THREE.CylinderGeometry(0.008, 0.008, 0.325, 8);
    sp.rotateZ(Math.PI / 2);
    sp.translate(0.2175, 0, 0);
    sp.rotateY(i * 45 * DEG);
    spokeGeos.push(sp);
  }
  wind.add(named(mesh(merge(sailGeos), paint(0xf0a848)), 'sails'), named(mesh(merge(spokeGeos), steel()), 'windSpokes'));
  // 풍차 축 · 받침 고리(풍차와 함께 돎)
  wind.add(named(mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.12 - 2.94, 16).translate(0, (2.94 + 3.12) / 2 - 3.1, 0), steel()), 'windShaft'));
  wind.add(named(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.042, 32).translate(0, 3.051 - 3.1, 0), brass()), 'windCollar'));
  g.add(wind);

  // ── 이음 K(위 갈래·십자 구 고정, 아래 갈래는 웜 축 묶음에) ──
  const KY = K459.YK;
  const couplingMat = darkSteel();
  const coupling = named(new THREE.Group(), 'coupling');
  coupling.add(
    mesh(boxGeo(-0.04, 0.04, KY + 0.021, KY + 0.068, 0.385, 0.415), couplingMat),
    mesh(new THREE.SphereGeometry(0.025, 16, 12).translate(0, KY, 0.4), couplingMat)
  );
  g.add(coupling);

  // ── 웜 축 묶음 ──
  const wormGroup = named(new THREE.Group(), 'wormGroup');
  wormGroup.position.set(0, KY, 0.4);
  const wormSpin = named(new THREE.Group(), 'wormSpin');
  wormGroup.add(wormSpin);
  wormSpin.add(named(mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.3598 - 0.035, 16).translate(0, -(1.3598 + 0.035) / 2, 0), steel()), 'wormShaft'));
  const worm = wormScrew(0.0225, 0.09, 0.0942, 0.4, { driver: true });
  worm.name = 'worm';
  worm.rotation.z = Math.PI / 2; // 로컬 +X 가 위로
  worm.position.y = -0.48;
  wormSpin.add(worm);
  // 아래 갈래: 웜 축과 함께 기욺(도는 축 밖)
  wormGroup.add(named(mesh(boxGeo(-0.04, 0.04, -0.081, -0.021, -0.015, 0.015), couplingMat), 'couplingLower'));
  g.add(wormGroup);

  // ── 웜 바퀴 둘 · 도르래 둘 · 바퀴 축 ──
  const mkWheel = (x: number, nm: string): THREE.Group => {
    const w = wormWheel(16, 0.03, { width: 0.1, spokes: 6, tanLead: -0.25 });
    w.name = nm;
    w.position.set(x, K459.YW, 0.4);
    return w;
  };
  const wheelL = mkWheel(-K459.XW, 'wheelL');
  const wheelR = mkWheel(K459.XW, 'wheelR');
  const mkPulley = (x: number, nm: string): THREE.Group => {
    const p = pulley(0.294, { width: 0.06, spokes: 6, hub: 0.026 });
    p.name = nm;
    p.position.set(x, K459.YW, 0.05);
    return p;
  };
  const pulleyL = mkPulley(-K459.XW, 'pulleyL');
  const pulleyR = mkPulley(K459.XW, 'pulleyR');
  const mkShaft = (x: number): THREE.Mesh => {
    const m = named(mesh(cylZ(0.025, 0, 0, -0.1, 0.47, 20), steel()), 'wheelShafts');
    m.position.set(x, K459.YW, 0);
    return m;
  };
  const shaftL = mkShaft(-K459.XW);
  const shaftR = mkShaft(K459.XW);
  // 축은 바퀴와 함께 돌지만 원기둥이라 자세를 따로 줄 필요 없다(바퀴 중심 기준 회전 = 제자리)
  g.add(wheelL, wheelR, pulleyL, pulleyR, shaftL, shaftR);

  // ── 줄 ──
  const rope = new Rope(0.014);
  rope.group.name = 'rope';
  g.add(rope.group);
  // 줄 양 끝 표시(연결 검사용) — 실제 줄 경로의 첫 점·끝 점
  const ropeEndL = new THREE.Object3D();
  ropeEndL.name = 'ropeEndL';
  const ropeEndR = new THREE.Object3D();
  ropeEndR.name = 'ropeEndR';
  g.add(ropeEndL, ropeEndR);
  let ropeColored = false;

  // ── 가운데 기둥 · 걸쇠 핀 · 걸쇠 ──
  g.add(
    named(mesh(boxGeo(-0.05, 0.05, 0.18, 1.92, 0.02, 0.08), wood(0x4e3420)), 'centerPost'),
    named(mesh(cylZ(0.015, 0, K459.YR, 0.02, 0.17), steel()), 'rockerPin')
  );
  const rocker = named(new THREE.Group(), 'rocker');
  rocker.position.set(0, K459.YR, 0);
  const red = paint(0xd8432f);
  rocker.add(
    named(mesh(boxGeo(-0.6, 0.6, -0.02, 0.02, 0.11, 0.15), red), 'rockerArms'),
    named(mesh(boxGeo(-0.015, 0.015, -0.34, 0, 0.11, 0.15), red), 'rockerDown'),
    named(mesh(cylZ(0.012, 0, -0.34, 0.13, 0.37), steel()), 'rockerPin2'),
    named(
      mesh(merge([boxGeo(-0.01, 0.01, 0, 0.18, 0.12, 0.14), new THREE.SphereGeometry(0.035, 16, 12).translate(0, 0.2, 0.13)]), castIron()),
      'toggleWeight'
    )
  );
  g.add(rocker);

  // ── 걸음 길잡이 · 걸음 ──
  g.add(
    named(
      mesh(merge([boxGeo(-0.25, 0.25, 1.44, 1.48, 0.08, 0.46), ...mirrorBox(0.215, 0.25, 1.48, 1.52, 0.34, 0.46)]), castIron()),
      'stepGuide'
    )
  );
  const outline = (): THREE.Shape =>
    shapeFrom([
      [-0.05, -0.35],
      [-0.014, -0.35],
      [-0.014, -0.372],
      [0.014, -0.372],
      [0.014, -0.35],
      [0.05, -0.35],
      [0.05, -0.45],
      [-0.05, -0.45]
    ]);
  const stepHole = outline();
  stepHole.holes.push(circlePath(0, -0.4, 0.03));
  const step = named(
    mesh(merge([boxGeo(-0.05, 0.05, 1.48, 1.505, 0.35, 0.45), xzExt(outline(), 1.505, 1.51), xzExt(stepHole, 1.51, 1.6)]), brass()),
    'step'
  );
  g.add(step);

  // ── 두레박 둘 ──
  const bL = buildBucket(-1);
  const bR = buildBucket(1);
  g.add(bL.grp, bR.grp);

  // ── 기울이는 걸이 · 물받이 통 ──
  const railMat = wood(0x6a4a2a);
  const tankMat = wood(0xd0a060);
  const waterMat = clearMat(0x1478e0, 0.75);
  for (const sg of [-1, 1] as const) {
    const sfx = sg < 0 ? 'L' : 'R';
    const sx = (a: number, b: number): [number, number] => (sg < 0 ? [a, b] : [-b, -a]);
    const [r0, r1] = sx(-1.44, -0.68);
    g.add(named(mesh(merge([boxGeo(r0, r1, 1.5578, 1.5878, -0.165, -0.135), boxGeo(r0, r1, 1.5578, 1.5878, 0.235, 0.265)]), darkSteel()), `rail${sfx}`));
    const [p0, p1] = sx(-1.52, -1.44);
    g.add(named(mesh(boxGeo(p0, p1, 1.0, 1.5878, -0.18, 0.28), railMat), `railPost${sfx}`));
    // 통: 바닥 + 벽 넷(앞뒤 벽은 옆벽 사이만)
    const [f0, f1] = sx(-1.4, -0.86);
    const [w0, w1] = sx(-1.37, -0.89);
    const [lw0, lw1] = sx(-1.4, -1.37);
    const [rw0, rw1] = sx(-0.89, -0.86);
    g.add(
      named(
        mesh(
          merge([
            boxGeo(f0, f1, 1.0, 1.03, -0.03, 0.3),
            boxGeo(lw0, lw1, 1.03, 1.4, -0.03, 0.3),
            boxGeo(rw0, rw1, 1.03, 1.4, -0.03, 0.3),
            boxGeo(w0, w1, 1.03, 1.4, -0.03, 0.0),
            boxGeo(w0, w1, 1.03, 1.4, 0.27, 0.3)
          ]),
          tankMat
        ),
        `tank${sfx}`
      )
    );
    const [tw0, tw1] = sx(-1.368, -0.892);
    const tw = named(mesh(boxGeo(tw0, tw1, 1.032, 1.36, 0.002, 0.268), waterMat), `tankWater${sfx}`);
    tw.castShadow = false;
    g.add(tw);
  }

  // ── 물 점: 쏟는 물(두레박마다 24) ──
  const pourDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 10, 8), glow(0xd8f2ff, 0.6), 48);
  pourDots.name = 'waterDots';
  pourDots.frustumCulled = false;
  pourDots.castShadow = false;
  setMM(pourDots, { kind: 'arrow' });
  g.add(pourDots);

  // ── 흐름 화살표 ──
  const flowUp = named(flowArrow459([v3(-0.4, 1.0, 0.3), v3(-0.4, 1.4, 0.3)], 0x2f7fd8), 'flowUp');
  const flowPour = named(flowArrow459([v3(-0.85, 1.86, 0.3), v3(-1.12, 1.64, 0.3)], 0x2f7fd8), 'flowPour');
  const flowUpR = named(flowArrow459([v3(0.4, 1.0, 0.3), v3(0.4, 1.4, 0.3)], 0x2f7fd8), 'flowUpR');
  const flowPourR = named(flowArrow459([v3(0.85, 1.86, 0.3), v3(1.12, 1.64, 0.3)], 0x2f7fd8), 'flowPourR');
  g.add(flowUp, flowPour, flowUpR, flowPourR);

  // ── 이름표 10 ──
  g.add(
    leaderTo(tag('풍차', v3(-0.95, 3.1, 0.6)), 'sails'),
    leaderTo(tag('나선 축', v3(0.8, 2.95, 0.6)), 'worm'),
    leaderTo(tag('웜 바퀴', v3(-1.25, 2.75, 0.6)), 'wheelL'),
    leaderTo(tag('도르래', v3(1.3, 2.45, 0.5)), 'pulleyR'),
    leaderTo(tag('흔들 걸쇠', v3(-1.3, 2.15, 0.7)), 'rockerArms'),
    leaderTo(tag('걸음', v3(0.75, 1.75, 0.7)), 'step'),
    leaderTo(tag('두레박', v3(1.45, 0.55, 0.75)), 'bucketBodyR'),
    leaderTo(tag('물받이 통', v3(-1.62, 1.5, 0.75)), 'tankL'),
    leaderTo(tag('우물 물', v3(-0.2, 0.4, 0.75)), 'wellWater'),
    leaderTo(tag('기울이는 걸이', v3(-1.55, 0.8, 0.75)), 'railL')
  );

  // ── 자세: t 만의 닫힌 식 ──
  const mtx = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const put = (im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, on: boolean): void => {
    const k = on ? 1 : 0;
    pos.set(x, y, z);
    sc.set(k, k, k);
    mtx.compose(pos, quat, sc);
    im.setMatrixAt(i, mtx);
  };

  let cur: State459 = state459(0);
  const apply = (): void => {
    const s = state459(t);
    cur = s;
    const wind0 = -TAU * K459.NW * t;
    wind.rotation.y = wind0;
    wormSpin.rotation.y = wind0;
    wormGroup.rotation.z = s.thW;
    rocker.rotation.z = -s.rho;
    step.position.x = s.xs;
    wheelR.rotation.z = s.phi + 8.625 * DEG;
    wheelL.rotation.z = s.phi + 2.625 * DEG;
    pulleyL.rotation.z = s.phi;
    pulleyR.rotation.z = s.phi;
    shaftL.rotation.z = s.phi;
    shaftR.rotation.z = s.phi;

    const ropePts = ropeAround(
        { p: [-K459.XB, s.PL], w: 0.05 },
        [
          { c: [-K459.XW, K459.YW], r: K459.RP, ccw: false, w: 0.05 },
          { c: [K459.XW, K459.YW], r: K459.RP, ccw: false, w: 0.05 }
        ],
        { p: [K459.XB, s.PR], w: 0.05 }
      );
    rope.setPath(ropePts);
    ropeEndL.position.copy(ropePts[0]!);
    ropeEndR.position.copy(ropePts[ropePts.length - 1]!);
    if (!ropeColored) {
      rope.group.traverse((o) => {
        if (o instanceof THREE.Mesh) (o.material as THREE.MeshStandardMaterial).color.set(0xeadcb0);
      });
      ropeColored = true;
    }

    bL.grp.position.set(-K459.XB, s.PL, 0.05);
    bL.grp.rotation.z = s.psiL;
    bR.grp.position.set(K459.XB, s.PR, 0.05);
    bR.grp.rotation.z = -s.psiR;
    bucketWater459(bL.water, s.AL, s.psiL, -1);
    bucketWater459(bR.water, s.AR, s.psiR, 1);

    // 차오르는 물(그룹 좌표)
    const rising = (b: BucketParts, tcOwn: number, A: number, psi: number): void => {
      const on = tcOwn >= 9.2441 && tcOwn < 9.8441;
      const yw = waterSurface459(A, psi, 0) - 0.3;
      for (let j = 0; j < 8; j++) {
        const f = mod(j / 8 + t / 0.4, 1);
        const x = -0.09 + 0.06 * (j % 4);
        const z = j < 4 ? -0.05 : 0.05;
        put(b.rise, j, x, -0.05 - (-0.05 - yw) * f, z, on);
      }
      b.rise.instanceMatrix.needsUpdate = true;
    };
    rising(bL, s.tc, s.AL, s.psiL);
    rising(bR, mod(s.tc + 5, K459.T), s.AR, s.psiR);

    // 흐름 화살표: 오르는 쪽과 쏟는 쪽만
    flowUp.visible = s.tc < 4;
    flowUpR.visible = s.tc >= 5 && s.tc < 9;
    flowPour.visible = pouring459(t);
    flowPourR.visible = pouring459(t + 5);

    // 쏟는 물(세계 좌표)
    let n = 0;
    for (const side of [-1, 1] as const) {
      const off = side < 0 ? 0 : 5;
      for (let k = 0; k < 3; k++) {
        const z = -0.03 + 0.08 * k;
        for (let j = 0; j < 8; j++) {
          const tau = 0.3 * mod(j / 8 + k / 24 + t / 0.3, 1);
          const te = t - tau + off;
          const P = PL459(te);
          const psi = tilt459(P);
          const lipX = side * (K459.XB + 0.13 * Math.cos(psi) - 0.05 * Math.sin(psi));
          const lipY = P - 0.13 * Math.sin(psi) - 0.05 * Math.cos(psi);
          const x = lipX + side * 1.4 * tau; // 바깥으로(왼쪽 −x, 오른쪽 +x)
          const y = lipY - 4.9 * tau * tau;
          put(pourDots, n++, x, y, z, pouring459(te) && y > 1.36);
        }
      }
    }
    pourDots.instanceMatrix.needsUpdate = true;
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 2.0, 6.6], target: [0, 1.8, 0.2] },
    notes: () => {
      const deg = (cur.rho / DEG);
      const moving = Math.abs(deg) < 28;
      return [
        {
          label: '물린 바퀴',
          value: moving ? '옮기는 중' : cur.rho < 0 ? '오른쪽 바퀴, 왼쪽 두레박 오름' : '왼쪽 바퀴, 왼쪽 두레박 내림'
        },
        { label: '걸쇠 각', value: deg.toFixed(1) + '°' },
        { label: '풍차', value: '초당 1.6 바퀴' },
        { label: '메모', value: '나선 축이 한 바퀴 돌 때 웜 바퀴는 16 분의 1 바퀴 — 느리지만 센 힘으로 두레박을 올린다' },
        {
          label: '메모',
          value: '올라온 두레박이 기울어 물을 쏟으며 안쪽의 치는 핀으로 걸쇠를 밀어 올리면, 걸음이 옆으로 밀려 나선이 반대 바퀴로 옮겨 가고 두레박이 거꾸로 움직인다(기울이는 걸이·치는 핀·뒤집힘 추는 보충)'
        }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
