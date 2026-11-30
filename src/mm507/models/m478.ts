// 478 증기 트랩(2, 레이의 특허) — 관 A 에 증기가 차면 길어져(왼쪽은 받침 B 에 묶임) 구 C 가 오른쪽으로 가고,
// 관 끝이 플런저 밸브 a 에 닿아 막힌다. 더 늘면 플런저가 지레 D 를 밀어 추가 들린다. 물이 차 식으면 줄어 다시 열려 물이 빠진다.
// 관 온도 T(t) 하나만 시간표, 나머지는 접촉·기하 식(키트 k478 state478). 설계표 docs/mm507-sheets/478.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, setMM, tag } from '../kit';
import {
  K478,
  NSTEAM478,
  NWATER478,
  cutPlate478,
  flipY478,
  flowArrow478,
  halfX478,
  halfY478,
  sphereC478,
  sphereCutLower478,
  pour478,
  pourGeo478,
  sphereCutUpper478,
  state478,
  steam478,
  walk478
} from '../kit/k478';
import { brass, castIron, darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';
import { extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 다각형을 z0 ~ z1 로 압출 */
function zExt(pts: V2[], z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shapeFrom(pts), z1 - z0);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** x 축 원기둥 */
function cylX(r: number, x0: number, x1: number, y: number, z: number, seg = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, seg);
  g.rotateZ(Math.PI / 2);
  g.translate((x0 + x1) / 2, y, z);
  return g;
}

/** z 축 원기둥 */
function cylZ(r: number, z0: number, z1: number, cx: number, cy: number, seg = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(Math.PI / 2);
  g.translate(cx, cy, (z0 + z1) / 2);
  return g;
}

/** 맑은 물 재질 — 번쩍임(clearcoat) 없이 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 회전체 반쪽 재질 — 양면(안쪽 면도 보이게) */
function twoSided<T extends THREE.Material>(m: T): T {
  m.side = THREE.DoubleSide;
  return m;
}

const YA = K478.AY;
const ZCUT0 = 0.246;
const ZCUT1 = 0.252;

export default function buildM478(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 바닥 판 · 판 다리 ──
  const basePlate = named(
    mesh(
      merge([boxGeo(-1.74, -0.02, 1.15, 1.27, -0.2, 0.45), boxGeo(0.5, 1.74, 1.15, 1.27, -0.2, 0.45), boxGeo(-0.02, 0.5, 1.15, 1.27, -0.2, -0.02)]),
      paint(0x56646e)
    ),
    'basePlate'
  );
  const plateLegs = named(
    mesh(
      merge([
        boxGeo(-1.68, -1.56, 0.18, 1.15, -0.18, -0.06),
        boxGeo(1.56, 1.68, 0.18, 1.15, -0.18, -0.06),
        boxGeo(-1.68, -1.56, 0.18, 1.15, 0.31, 0.43),
        boxGeo(1.56, 1.68, 0.18, 1.15, 0.31, 0.43)
      ]),
      wood(0x6a4a2a)
    ),
    'plateLegs'
  );
  g.add(basePlate, plateLegs);

  // ── 고정 받침 B(앞을 잘라 낸 단면) ──
  const supportB = named(
    mesh(
      merge([
        boxGeo(-1.64, -1.32, 1.27, 1.98, 0.02, 0.165),
        boxGeo(-1.64, -1.32, 1.27, 1.775, 0.165, ZCUT0),
        boxGeo(-1.64, -1.32, 1.945, 1.98, 0.165, ZCUT0),
        boxGeo(-1.32, -1.1, 1.27, 1.36, 0.02, ZCUT0)
      ]),
      castIron()
    ),
    'supportB'
  );
  const rect = (x0: number, x1: number, y0: number, y1: number): V2[] => [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1]
  ];
  const supportBCut = named(
    mesh(cutPlate478([rect(-1.64, -1.32, 1.27, 1.775), rect(-1.64, -1.32, 1.945, 1.98), rect(-1.32, -1.1, 1.27, 1.36)], ZCUT0, ZCUT1), paint(0xc0562c)),
    'supportBCut'
  );
  const boltB = named(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 24).translate(-1.2, 1.39, 0.13), darkSteel()), 'boltB');
  g.add(supportB, supportBCut, boltB);

  // ── 관 A: 세 토막이 한 재질(색은 T 로 파랑 ↔ 주황) ──
  const pipeMat = twoSided(paint(0x3f78b8));
  const pipeCutMat = paint(0x9cc6ee);
  const ZP1 = 0.254; // 관 자른 면은 구 자른 면(0.252)보다 0.002 앞
  const pipeProfile = (x0: number, x1: number): V2[] => [
    [0.055, x0],
    [0.085, x0],
    [0.085, x1],
    [0.055, x1],
    [0.055, x0]
  ];
  const wallPolys = (x0: number, x1: number): V2[][] => {
    const up = rect(x0, x1, 1.915, 1.945);
    return [up, flipY478(up)];
  };

  const pipeFixed = named(mesh(halfX478(pipeProfile(-1.92, -1.32)), pipeMat), 'pipeFixed');
  const pipeFixedCut = named(mesh(cutPlate478(wallPolys(-1.92, -1.32), ZCUT0, ZP1), pipeCutMat), 'pipeFixedCut');
  g.add(pipeFixed, pipeFixedCut);

  const pipeStretch = named(new THREE.Group(), 'pipeStretch');
  pipeStretch.position.set(-1.32, 0, 0);
  const pipeA = named(mesh(halfX478(pipeProfile(0, 0.72)), pipeMat), 'pipeA');
  const pipeACut = named(mesh(cutPlate478(wallPolys(0, 0.72), ZCUT0, ZP1), pipeCutMat), 'pipeACut');
  const markBoxes: THREE.BufferGeometry[] = [];
  for (let k = 1; k <= 5; k++) markBoxes.push(boxGeo(0.12 * k - 0.01, 0.12 * k + 0.01, 1.916, 1.944, 0.2565, 0.2605));
  const pipeMarks = named(mesh(merge(markBoxes), paint(0x161616)), 'pipeMarks');
  pipeStretch.add(pipeA, pipeACut, pipeMarks);
  g.add(pipeStretch);

  // ── 구 묶음(위치 (e, 0, 0)) ──
  const sphereGroup = named(new THREE.Group(), 'sphereGroup');
  const ironLight = (): THREE.MeshStandardMaterial => twoSided(castIron({ color: 0x8a949c }));
  const sphereC = named(mesh(sphereC478(), ironLight()), 'sphereC');
  const sphereCut = named(mesh(cutPlate478([sphereCutUpper478().slice(0, -1), ...sphereCutLower478()], ZCUT0, ZCUT1), paint(0x6fb04a)), 'sphereCut');
  const pipeEnd = named(mesh(halfX478(pipeProfile(-0.6, 0.244)), pipeMat), 'pipeEnd');
  const pipeEndCut = named(mesh(cutPlate478(wallPolys(-0.6, 0.244), ZCUT0, ZP1), pipeCutMat), 'pipeEndCut');
  const packUp = rect(0.66, 0.77, 1.947, 1.985);
  const packing = named(mesh(cutPlate478([packUp, flipY478(packUp)], 0.2545, 0.2585), paint(0x161616)), 'packing');
  const outlet = named(
    mesh(
      halfY478(
        [
          [0.06, 0.83],
          [0.17, 0.83],
          [0.17, 1.4848],
          [0.06, 1.4848],
          [0.06, 0.83]
        ],
        K478.XS
      ),
      ironLight()
    ),
    'outlet'
  );
  const outletCut = named(mesh(cutPlate478(
        [
          // 윗변은 구 바깥 호를 따라 — 구 자른 면과 겹쳐 생기던 가는 줄을 없앰
          [[0.02, 0.83], [0.13, 0.83], [0.13, 1.386], [0.02, 1.414]],
          [[0.25, 0.83], [0.36, 0.83], [0.36, 1.414], [0.25, 1.386]]
        ],
        0.249,
        0.255
      ), paint(0x6fb04a)), 'outletCut');
  const foot = named(
    mesh(
      halfY478(
        [
          [0.165, 1.272],
          [0.34, 1.272],
          [0.34, 1.31],
          [0.2, 1.424],
          [0.165, 1.424],
          [0.165, 1.272]
        ],
        K478.XS
      ),
      ironLight()
    ),
    'foot'
  );
  const footL: V2[] = [
    [0.36, 1.272],
    [0.53, 1.272],
    [0.53, 1.31],
    [0.39, 1.424],
    [0.36, 1.424]
  ];
  const footR = footL.map(([x, y]): V2 => [0.38 - x, y]).reverse();
  const footCut = named(mesh(cutPlate478([footL, footR], ZCUT0, ZCUT1), paint(0x6fb04a)), 'footCut');
  sphereGroup.add(sphereC, sphereCut, pipeEnd, pipeEndCut, packing, outlet, outletCut, foot, footCut);
  g.add(sphereGroup);

  // ── 플런저(밸브 a) ──
  const plungerGroup = named(new THREE.Group(), 'plungerGroup');
  const nose = new THREE.SphereGeometry(0.083, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2);
  nose.rotateZ(-Math.PI / 2);
  nose.translate(0.88, YA, 0.25);
  const plungerA = named(mesh(merge([cylX(0.083, K478.PLUNGER_X0, 0.88, YA, 0.25, 40), nose]), paint(0xd8261c)), 'plungerA');
  plungerGroup.add(plungerA);
  g.add(plungerGroup);

  // ── 지레 D(굴대 (1.063, 2.19)) ──
  const blue = paint(0x2f6db5);
  const leverGroup = named(new THREE.Group(), 'leverGroup');
  leverGroup.position.set(1.063, 2.19, 0);
  const hubGeo = lathe(tubeProfile(0.037, 0.11, 0.18, 0.32), 40); // 굴대가 지나는 구멍
  hubGeo.rotateX(Math.PI / 2);
  const leverHub = named(mesh(hubGeo, blue), 'leverHub');
  const leverArm = named(
    mesh(
      zExt(
        [
          [-0.1, -0.045],
          [-0.1, -0.75],
          [0.06, -0.75],
          [0.0976, -0.045]
        ],
        0.19,
        0.31
      ),
      blue
    ),
    'leverArm'
  );
  const leverNeck = named(
    mesh(
      zExt(
        [
          [0.06, -0.08],
          [0.06, 0.08],
          [0.3, 0.17],
          [0.3, -0.11]
        ],
        0.2,
        0.3
      ),
      blue
    ),
    'leverNeck'
  );
  const loadGeo = new THREE.SphereGeometry(0.24, 48, 28);
  loadGeo.translate(0.467, 0.03, 0.25);
  const loadD = named(mesh(loadGeo, darkSteel()), 'loadD');
  const screwB = named(mesh(merge([cylX(0.028, -0.175, 0.2, -0.605, 0.25, 20), cylX(0.075, 0.18, 0.285, -0.605, 0.25, 32)]), brass()), 'screwB');
  leverGroup.add(leverHub, leverArm, leverNeck, loadD, screwB);
  g.add(leverGroup);

  // ── 굴대 받침(보충) · 사이 고리 · 굴대 ──
  const leverPost = named(mesh(boxGeo(0.99, 1.136, 1.27, 2.3, 0.02, 0.1), wood(0x6a4a2a)), 'leverPost');
  const spacerGeo = lathe(tubeProfile(0.036, 0.06, 0.1, 0.18), 40);
  spacerGeo.rotateX(Math.PI / 2);
  spacerGeo.translate(1.063, 2.19, 0);
  const leverSpacer = named(mesh(spacerGeo, darkSteel()), 'leverSpacer');
  const pivotPin = named(mesh(cylZ(0.035, 0.05, 0.36, 1.063, 2.19, 24), steel()), 'pivotPin');
  const pivotHead = named(mesh(cylZ(0.06, 0.32, 0.35, 1.063, 2.19, 28), brass()), 'pivotHead');
  g.add(leverPost, leverSpacer, pivotPin, pivotHead);

  // ── 멈춤쇠 기둥 c ──
  g.add(named(mesh(boxGeo(0.75, 0.888, 1.27, 1.66, 0.17, 0.33), paint(0x2e8b74)), 'stopC'));

  // ── 받는 통 · 통 물 ──
  const wallW = wood(0x9a7448);
  const tub = named(
    mesh(
      merge([
        boxGeo(-0.25, 0.75, 0.18, 0.21, -0.1, 0.6),
        boxGeo(-0.25, -0.22, 0.21, 0.6, -0.1, 0.6),
        boxGeo(0.72, 0.75, 0.21, 0.6, -0.1, 0.6),
        boxGeo(-0.22, 0.72, 0.21, 0.6, -0.1, -0.07),
        boxGeo(-0.22, 0.72, 0.21, 0.48, 0.57, 0.6)
      ]),
      wallW
    ),
    'tub'
  );
  const tubWater = named(mesh(boxGeo(-0.218, 0.718, 0.212, 0.44, -0.068, 0.568), clearGlass(0x3a8fd8, 0.6)), 'tubWater');
  tubWater.castShadow = false;
  setMM(tubWater, { kind: 'flow' });
  g.add(tub, tubWater);

  // ── 관 속 물(얇은 판) ──
  const pipeWater = named(mesh(new THREE.PlaneGeometry(1, 1), clearGlass(0x1672d8, 0.97)), 'pipeWater');
  pipeWater.castShadow = false;
  pipeWater.receiveShadow = false;
  setMM(pipeWater, { kind: 'flow' });
  g.add(pipeWater);

  // ── 문을 지나 떨어지는 물줄기(매 프레임 다시 만듦) ──
  const pourWater = named(
    mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x1672d8, roughness: 0.9, side: THREE.DoubleSide })),
    'pourWater'
  );
  pourWater.castShadow = false;
  pourWater.receiveShadow = false;
  setMM(pourWater, { kind: 'flow' });
  g.add(pourWater);

  // ── 점 ──
  const dotGeo = new THREE.SphereGeometry(0.018, 10, 8);
  const waterDotMat = glow(0xd8f2ff, 0.7);
  const steamDotMat = glow(0xffffff, 0.9);
  const leakDotMat = glow(0xffffff, 0.9);
  const mkDots = (n: number, name: string, mat: THREE.Material): THREE.Mesh[] => {
    const out: THREE.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      const m = mesh(dotGeo, mat);
      m.name = name;
      m.castShadow = false;
      m.receiveShadow = false;
      setMM(m, { kind: 'flow' });
      g.add(m);
      out.push(m);
    }
    return out;
  };
  const waterDots = mkDots(NWATER478, 'waterDots', waterDotMat);
  const leakDots = mkDots(NWATER478, 'leakDots', leakDotMat);
  const steamDots = mkDots(NSTEAM478, 'steamDots', steamDotMat);
  const ZD = 0.262;

  // ── 화살표(진짜 화살표만 kind 'arrow') ──
  const mkArrow = (name: string, a: THREE.Vector3, b: THREE.Vector3, color: number): THREE.Group => {
    const ar = flowArrow478([a, b], color);
    ar.name = name;
    setMM(ar, { kind: 'arrow' });
    g.add(ar);
    return ar;
  };
  mkArrow('arrowIn', v3(-1.96, 2.08, 0.3), v3(-1.7, 2.08, 0.3), 0x2f7fd8);
  const arrowExpandF = mkArrow('arrowExpand', v3(-1.05, 2.08, 0.3), v3(-0.75, 2.08, 0.3), 0xe0602a);
  const arrowExpandB = mkArrow('arrowExpandBack', v3(-0.75, 2.08, 0.3), v3(-1.05, 2.08, 0.3), 0xe0602a);
  mkArrow('arrowLoad', v3(1.86, 2.62, 0.25), v3(1.86, 2.3, 0.25), 0xd8432f);

  // ── 이름표 아홉(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('A 배수관', v3(-1.52, 2.45, 0.5)), 'pipeA'),
    leaderTo(tag('B 고정 받침', v3(-1.45, 0.85, 0.6)), 'supportBCut'),
    leaderTo(tag('C 속 빈 구', v3(-0.6, 2.92, 0.5)), 'sphereCut'),
    leaderTo(tag('a 플런저 밸브', v3(-0.02, 2.52, 0.6)), 'plungerA'),
    leaderTo(tag('D 추 달린 지레', v3(1.35, 2.86, 0.6)), 'leverArm'),
    leaderTo(tag('b 정지 나사', v3(1.65, 0.96, 0.6)), 'screwB'),
    leaderTo(tag('c 멈춤쇠', v3(1.55, 0.57, 0.7)), 'stopC'),
    leaderTo(tag('패킹', v3(0.66, 2.66, 0.6)), 'packing'),
    leaderTo(tag('받는 통', v3(-0.98, 0.38, 0.8)), 'tub')
  );

  // ── 자세: t 하나에서 매번 다시 계산(결정적) ──
  const cCold = new THREE.Color(0x3f78b8);
  const cHot = new THREE.Color(0xf08a1e);
  const cCutCold = new THREE.Color(0x9cc6ee);
  const cCutHot = new THREE.Color(0xffb27a);
  let st = state478(0);
  const apply = (): void => {
    st = state478(t);
    const { e, u, delta, w, T, tc } = st;
    pipeStretch.scale.x = (0.72 + e) / 0.72;
    sphereGroup.position.x = e;
    plungerGroup.position.x = u;
    leverGroup.rotation.z = delta;
    pipeMat.color.copy(cCold).lerp(cHot, T);
    pipeCutMat.color.copy(cCutCold).lerp(cCutHot, T);

    // 관 속 물 판: 왼쪽 끝 −1.92 ~ 오른쪽 끝 0.244 + e, y 1.808 ~ 1.808 + 0.104 w, z 0.247
    const x1 = K478.PIPE_END + e;
    pipeWater.scale.set(x1 + 1.92, 0.104 * w, 1);
    pipeWater.position.set((x1 - 1.92) / 2, 1.808 + 0.052 * w, 0.247);

    // 물길 점
    const wk = walk478(t, st);
    const waterShown = tc < 1.8 || tc >= 9.3;
    const pour = pour478(st);
    pourWater.visible = pour !== null && pour.y1 - pour.y0 > 0.01;
    if (pour !== null && pourWater.visible) {
      const old = pourWater.geometry;
      pourWater.geometry = pourGeo478(st, pour.y0, pour.y1, 0.2475);
      old.dispose();
    }
    const leakShown = tc >= 2.0 && tc <= 3.7;
    wk.dots.forEach((d, j) => {
      waterDots[j]!.position.set(d.x, d.y, ZD);
      waterDots[j]!.visible = wk.s[j]! <= wk.sg ? waterShown : pour !== null && d.y >= pour.y0 && d.y <= pour.y1;
      leakDots[j]!.position.set(d.x, d.y, ZD);
      leakDots[j]!.scale.setScalar(d.y < 1.7 ? 1.5 : 1);
      leakDots[j]!.visible = leakShown && wk.s[j]! > wk.sg && d.y > 0.64; // 출구관 아래에서 흩어짐
    });
    steam478(t, st).forEach((d, i) => {
      steamDots[i]!.position.set(d.x, d.y, ZD);
      steamDots[i]!.visible = d.visible;
    });

    // 늘어남 화살표: 온도가 오르는 동안 오른쪽, 내리는 동안 반대
    arrowExpandF.visible = tc >= 2 && tc < 5;
    arrowExpandB.visible = tc >= 8 && tc < 11;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.0, 1.75, 5.6], target: [0.0, 1.52, 0.2] },
    notes: () => [
      { label: '관 온도', value: (100 * st.T).toFixed(0) + ' 퍼센트' },
      { label: '밸브', value: st.gap < 0.0001 ? '닫힘(증기를 가둠)' : '열림(물이 빠짐)' },
      { label: '관 끝이 옮겨 간 길이', value: st.e.toFixed(3) },
      { label: '지레 D', value: st.u > 0.0001 ? '관이 플런저를 밀어 추가 들림' : '나사 b 가 멈춤쇠 c 에 닿아 멈춤' },
      { label: '메모', value: '관의 왼쪽은 B 에 묶여 있어서, 뜨거워져 늘어나면 오른쪽 끝과 구 C 가 오른쪽으로 가 플런저에 닿는다' },
      { label: '메모', value: '나사 b 를 돌리면 플런저가 멈추는 자리가 달라져 닫히는 온도를 조절한다. 실제 늘어남은 아주 작아서 크게 그렸다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
