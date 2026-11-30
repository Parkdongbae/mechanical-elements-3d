// 490 배의 조타 장치 — 위에서 본 평면도를 바닥 틀 위 갑판에 눕혔다. 손잡이 바퀴(드럼)를 돌리면 밧줄의 한쪽은 감기고 다른 쪽은 풀려
// 키 손잡이가 움직이고, 그 축 아래 물속의 키도 함께 돌아 배의 방향이 바뀐다.
// 손잡이 바퀴 각 ψ(t) = 100°·sin(2πt/10) 하나만 시간표, 키 각 φ 는 줄 길이에서 이분법(키트 k490).
// 좌표: 평면 묶음 `plan` 의 로컬 (x, 판화 위쪽 y, 갑판 위 높이 z) 를 x 축으로 −90° 돌려 갑판 윗면(세계 y 1.4) 위에 놓는다.
//       로컬 (x, y, z) → 세계 (x, 1.4 + z, −y). 판화의 위쪽은 세계 −z(화면 안쪽), 판화의 아래쪽은 세계 +z(보는 사람 쪽).
// 설계표 docs/mm507-sheets/490.md · 키트 kit/k490.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Rope, floorStand, leaderTo, markAnchor, pulley, rotArrow, setMM, tag } from '../kit';
import { K490, ropePath490, state490 } from '../kit/k490';
import { brass, castIron, darkSteel, glass, paint, steel, wood } from '../../models/materials';
import { extrude, lathe, merge, mesh, pathFrom, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 갑판 윗면 높이(세계 y) */
const DECK_Y = 1.4;
/** 수면 높이(세계 y) */
const WATER_Y = 0.9;
/** 옛 정면 배치의 z(뒤판 기준) → 갑판 위 높이로 옮기는 값: 드럼 축 0.28 → 0.92 */
const SH = K490.AX_Z - 0.28;

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 축이 x 인 원기둥(x0 ~ x1), 원점 축 */
function cylX(r0: number, r1: number, x0: number, x1: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r1, r0, x1 - x0, 40);
  g.rotateZ(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** 축이 z(평면 묶음의 위쪽) 인 원기둥(z0 ~ z1), 원점 (cx, cy) */
function cylZ(r: number, z0: number, z1: number, cx = 0, cy = 0): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, 40);
  g.rotateX(Math.PI / 2);
  g.translate(cx, cy, (z0 + z1) / 2);
  return g;
}

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 축이 x 인 관 안 rIn 바깥 rOut, x0 ~ x1, 평면 묶음 좌표 (y, z) 에 둔다 */
function tubeX(rIn: number, rOut: number, x0: number, x1: number, y: number, z: number): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, x0, x1, 0.006), 40); // 축 y 에서 y0 ~ y1
  g.rotateZ(-Math.PI / 2); // y → x
  g.translate(0, y, z);
  return g;
}

/** 흐림 없는 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게(466 과 같은 방식) */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/** 물속 부품을 물보다 나중에 한 번 더 그려 색이 물빛에 묻히지 않게 — 깊이 비교는 그대로(466 과 같은 방식) */
function crispInWater(root: THREE.Object3D, names: string[]): void {
  const found = new Set<THREE.Mesh>();
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      if ((c as THREE.Mesh).isMesh === true) found.add(c as THREE.Mesh);
    });
  });
  for (const m of found) {
    const over = (m.material as THREE.Material).clone();
    over.transparent = true;
    const twin = new THREE.Mesh(m.geometry, over);
    twin.name = `${m.name}Over`;
    twin.receiveShadow = true;
    twin.renderOrder = 3;
    setMM(twin, { kind: 'flow' }); // 겹쳐 그리기 — 검사·지시선에서 뺀다
    m.add(twin);
  }
}

export default function buildM490(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(floorStand(4.6, 4.0));
  const { AX_Z, PLANE_Z, RS, A, B, H } = K490;

  // ── 평면 묶음: 판화의 평면을 갑판 위에 눕힌다(정지) ──
  const plan = named(new THREE.Group(), 'plan');
  plan.position.set(0, DECK_Y, 0);
  plan.rotation.x = -Math.PI / 2;
  g.add(plan);

  // ── 갑판(윗면 y 1.4, 두께 0.08) — 오른쪽 끝과 앞(보는 쪽) 오른쪽을 잘라 내 갑판 밑 키가 보이게, 키 축 구멍 r 0.075 ──
  // 평면 묶음 좌표(x, y): y 가 작을수록 세계 +z(앞)
  const deckPoly: V2[] = [
    [-1.95, 1.6],
    [1.65, 1.6],
    [1.65, -0.3],
    [0.85, -0.3],
    [0.85, -1.6],
    [-1.95, -1.6]
  ];
  const deckShape = shapeFrom(deckPoly);
  const holePath = new THREE.Path();
  holePath.absarc(H[0], H[1], 0.075, 0, Math.PI * 2, true);
  deckShape.holes.push(holePath);
  const deckGeo = extrude(deckShape, 0.08);
  deckGeo.translate(0, 0, -0.04);
  plan.add(named(mesh(deckGeo, wood(0xc99b5c)), 'deck'));

  // 갑판을 받치는 기둥 넷(바닥 틀 윗면 y 0.18 → 갑판 아래)
  const postBottom = 0.18 - DECK_Y - 0.01;
  const deckPostGeos: THREE.BufferGeometry[] = [];
  for (const [px, pz] of [
    [-1.82, -1.45],
    [-1.82, 1.45],
    [0.62, 1.45],
    [1.4, -1.45]
  ] as const) {
    deckPostGeos.push(cylZ(0.07, postBottom, -0.07, px, -pz));
  }
  plan.add(named(mesh(merge(deckPostGeos), darkSteel()), 'deckPosts'));

  // ── 조타 축 묶음 ──
  const helm = named(new THREE.Group(), 'helm');
  helm.position.set(0, 0, AX_Z);
  plan.add(helm);
  helm.add(named(mesh(cylX(0.045, 0.045, -1.47, -0.07), steel()), 'helmShaft'));

  // 손잡이 바퀴: 판화 비율대로 키움(테 0.52 ~ 0.64, 손잡이 끝 구 바깥 0.838)
  const hw = named(new THREE.Group(), 'handWheel');
  helm.add(hw);
  hw.add(named(mesh(cylX(0.12, 0.12, -1.46, -1.32), darkSteel()), 'wheelHub'));
  const rimGeo = lathe(tubeProfile(0.52, 0.64, -0.06, 0.06, 0.008), 64);
  rimGeo.rotateZ(Math.PI / 2);
  rimGeo.translate(-1.39, 0, 0);
  hw.add(named(mesh(rimGeo, wood(0x7a4a28)), 'wheelRim'));
  const spokeMat = wood(0xb98a52);
  const handleMat = wood(0xd8b27a);
  const redMat = paint(0xd8432f);
  for (let i = 0; i < 8; i++) {
    const a = i * 45 * DEG;
    const dy = Math.cos(a);
    const dz = Math.sin(a);
    // 살: 반지름 0.09 ~ 0.60
    const sp = new THREE.CylinderGeometry(0.022, 0.022, 0.51, 12);
    sp.translate(0, 0.345, 0);
    const spm = mesh(sp, spokeMat);
    spm.name = `spoke${i}`;
    spm.position.x = -1.39;
    spm.rotation.x = a; // +y → (0, cos, sin)
    hw.add(spm);
    // 손잡이: 반지름 0.63 ~ 0.80(안쪽 r 0.026, 바깥쪽 r 0.036) + 끝 구
    const mat = i === 0 ? redMat : handleMat;
    const hg = new THREE.CylinderGeometry(0.036, 0.026, 0.17, 14); // top = +y 바깥
    hg.translate(0, 0.715, 0);
    const hm = mesh(hg, mat);
    hm.name = `handle${i}`;
    hm.position.x = -1.39;
    hm.rotation.x = a;
    hw.add(hm);
    const ball = mesh(new THREE.SphereGeometry(0.038, 14, 10), mat);
    ball.name = `handleBall${i}`;
    ball.position.set(-1.39, 0.8 * dy, 0.8 * dz);
    hw.add(ball);
  }

  helm.add(named(mesh(cylX(0.15, 0.15, -0.91, -0.325), wood(0x5a3a22)), 'drum'));
  helm.add(named(mesh(merge([cylX(0.26, 0.26, -0.98, -0.9), cylX(0.26, 0.26, -0.335, -0.275)]), castIron()), 'drumFlanges'));
  helm.add(named(mesh(boxGeo(-0.895, -0.79, -0.018, 0.018, 0.146, 0.156), paint(0xf2c230)), 'drumMark'));
  helm.add(named(mesh(merge([cylX(0.075, 0.075, -1.026, -0.978), cylX(0.075, 0.075, -0.277, -0.229)]), brass()), 'helmCollars'));

  // ── 베어링 둘(고정, 한 메시) — 다리는 갑판에 서고 관을 받친다 ──
  const bearingParts: THREE.BufferGeometry[] = [
    tubeX(0.047, 0.13, -1.17, -1.028, 0, AX_Z),
    tubeX(0.047, 0.13, -0.227, -0.1, 0, AX_Z),
    boxGeo(-1.166, -1.032, -0.1, 0.1, -0.01, 0.2 + SH),
    boxGeo(-0.223, -0.104, -0.1, 0.1, -0.01, 0.2 + SH)
  ];
  plan.add(named(mesh(merge(bearingParts), castIron()), 'bearings'));

  // ── 안내 도르래 둘(축이 세로) + 갑판에 선 기둥·핀·막대 받침 ──
  const pulleyTop = named(pulley(0.19, { width: 0.17, grooved: true, spokes: 4 }), 'pulleyTop');
  pulleyTop.position.set(A[0], A[1], PLANE_Z);
  const pulleyBottom = named(pulley(0.19, { width: 0.17, grooved: true, spokes: 4 }), 'pulleyBottom');
  pulleyBottom.position.set(B[0], B[1], PLANE_Z);
  plan.add(pulleyTop, pulleyBottom);

  const postGeos: THREE.BufferGeometry[] = [];
  const pinGeos: THREE.BufferGeometry[] = [];
  const strapGeos: THREE.BufferGeometry[] = [];
  for (const sg of [1, -1]) {
    const c: V2 = sg > 0 ? A : B;
    postGeos.push(cylZ(0.07, -0.01, 0.345 + SH, c[0], c[1]));
    pinGeos.push(cylZ(0.029, 0.3 + SH, 0.61 + SH, c[0], c[1]), cylZ(0.045, 0.6 + SH, 0.618 + SH, c[0], c[1]));
    const sgeo = extrude(stadiumShape(0, 0, 0.2065, sg * 0.2949, 0.055), 0.03);
    sgeo.translate(c[0], c[1], 0.587 + SH);
    strapGeos.push(sgeo);
    postGeos.push(cylZ(0.045, -0.01, 0.575 + SH, c[0] + 0.2065, c[1] + sg * 0.2949));
  }
  plan.add(named(mesh(merge(postGeos), castIron()), 'pulleyPosts'));
  plan.add(named(mesh(merge(pinGeos), steel()), 'pulleyPins'));
  plan.add(named(mesh(merge(strapGeos), paint(0x4a5560)), 'pulleyStraps'));

  // ── 밧줄 ──
  const rope = new Rope(K490.ROPE);
  rope.group.name = 'steeringRope';
  plan.add(rope.group);

  // ── 밧줄 표시 구슬 둘 ──
  const beadMat = paint(0xd8261c);
  const beadU = named(mesh(new THREE.SphereGeometry(0.036, 20, 14), beadMat), 'ropeMarkU');
  const beadD = named(mesh(new THREE.SphereGeometry(0.036, 20, 14), beadMat), 'ropeMarkD');
  plan.add(beadU, beadD);

  // ── 키 묶음(손잡이 + 축 + 물속의 키 판) ──
  const rudder = named(new THREE.Group(), 'rudderGroup');
  rudder.position.set(H[0], H[1], 0);
  plan.add(rudder);
  const blue = paint(0x2f6db5);
  const tp: V2[] = [
    [-0.18, 0.09],
    [-1.28, 0.05]
  ];
  for (let a = 100; a <= 260; a += 10) tp.push([-1.28 + 0.05 * Math.cos(a * DEG), 0.05 * Math.sin(a * DEG)]);
  tp.push([-1.28, -0.05], [-0.18, -0.09]);
  const tillerGeo = extrude(shapeFrom(tp), 0.08);
  tillerGeo.translate(0, 0, PLANE_Z);
  rudder.add(named(mesh(tillerGeo, blue), 'tiller'));
  const headShape = new THREE.Shape();
  headShape.absarc(0, 0, 0.225, 0, Math.PI * 2, false);
  headShape.holes.push(
    pathFrom([
      [0.1, 0],
      [0, -0.1],
      [-0.1, 0],
      [0, 0.1]
    ])
  );
  const headGeo = extrude(headShape, 0.1);
  headGeo.translate(0, 0, PLANE_Z);
  rudder.add(named(mesh(headGeo, blue), 'tillerHead'));
  const knotMat = paint(0xe0cfa0);
  for (const [nm, ky] of [
    ['knotTop', 0.08],
    ['knotBottom', -0.08]
  ] as const) {
    const k = named(mesh(new THREE.SphereGeometry(0.035, 18, 14), knotMat), nm);
    k.position.set(-1.29, ky, PLANE_Z);
    markAnchor(k, [0, 0, 0]);
    rudder.add(k);
  }
  // 키 축: 네모 부분(머리의 마름모 구멍에 낌) + 둥근 부분(갑판 구멍을 지나 물속 키 통까지)
  const sqm = named(mesh(boxGeo(-0.069, 0.069, -0.069, 0.069, 0.52, 0.53 + SH), steel()), 'rudderStockSq');
  sqm.rotation.z = 45 * DEG;
  rudder.add(sqm);
  rudder.add(named(mesh(cylZ(0.065, -0.98, 0.55), steel()), 'rudderStock'));
  rudder.add(named(mesh(cylZ(0.1, 0.097, 0.132), brass()), 'stockCollar'));
  // 물속의 키: 통 + 넓적한 판(수면 아래, 바닥보다 위)
  const rudderRed = paint(0xd8261c);
  rudder.add(named(mesh(cylZ(0.1, -1.04, -0.56), rudderRed), 'rudderHub'));
  rudder.add(named(mesh(boxGeo(0.05, 0.55, -0.025, 0.025, -1.03, -0.57), rudderRed), 'rudderBlade'));

  // 키 축받이(고정) — 갑판에 선 관. 어깨 고리가 윗면에 닿음(틈 0.002)
  const sbGeo = lathe(tubeProfile(0.067, 0.15, -0.01, 0.095, 0.004), 48);
  sbGeo.rotateX(Math.PI / 2); // y → z
  sbGeo.translate(H[0], H[1], 0);
  plan.add(named(mesh(sbGeo, castIron()), 'stockBearing'));

  // ── 회전 화살표(방향에 따라 하나만 보임) ──
  const arrowCcw = rotArrow(0.3, true);
  const arrowCw = rotArrow(0.3, false);
  for (const a of [arrowCcw, arrowCw]) {
    a.rotation.y = -Math.PI / 2;
    a.position.set(-1.6, 0, AX_Z);
    plan.add(a);
  }
  arrowCcw.name = 'rotArrowCcw';
  arrowCw.name = 'rotArrowCw';

  // ── 배의 뒷부분(선미) 윤곽: 뒤 널·오른쪽 널(고물 판) — 판화에 없어 보충 ──
  const hullMat = wood(0x5f4026);
  g.add(named(mesh(merge([boxGeo(-2.0, 2.14, 0.17, 1.48, -1.7, -1.595), boxGeo(2.06, 2.14, 0.17, 1.48, -1.7, 0.55)]), hullMat), 'sternHull'));

  // ── 바닷물(갑판 밑): 뒤·옆·바닥은 불투명한 연파랑, 앞판과 수면은 맑은 물 — 모두 kind 'flow' ──
  const sea = named(new THREE.Group(), 'sea');
  g.add(sea);
  const seaSolid = paint(0x8fc8ea);
  const seaX0 = -1.95;
  const seaX1 = 2.04;
  const seaZ0 = -1.58;
  const seaZ1 = 1.7;
  const wallParts: [string, THREE.BufferGeometry][] = [
    ['seaBack', boxGeo(seaX0, seaX1, 0.17, WATER_Y, seaZ0 - 0.02, seaZ0 + 0.02)],
    ['seaLeft', boxGeo(seaX0 - 0.02, seaX0 + 0.02, 0.17, WATER_Y, seaZ0, seaZ1)],
    ['seaRight', boxGeo(seaX1 - 0.02, seaX1 + 0.02, 0.17, WATER_Y, seaZ0, seaZ1)],
    ['seaBottom', boxGeo(seaX0, seaX1, 0.17, 0.22, seaZ0, seaZ1)]
  ];
  for (const [nm, geo] of wallParts) sea.add(named(mesh(geo, seaSolid), nm));
  sea.add(named(mesh(boxGeo(seaX0, seaX1, 0.2, WATER_Y, seaZ1 - 0.01, seaZ1 + 0.01), clearGlass(0x2f8fe0, 0.2)), 'seaFront'));
  sea.add(named(mesh(boxGeo(seaX0, seaX1, WATER_Y - 0.004, WATER_Y + 0.004, seaZ0, seaZ1), clearGlass(0x2f8fe0, 0.22)), 'seaSurface'));
  sea.traverse((o) => {
    if ((o as THREE.Mesh).isMesh === true) setMM(o, { kind: 'flow' });
  });
  // 수면 테두리 선(불투명) — 바닷물 이름표가 가리킨다
  const rimMat = paint(0x2a6fb8);
  g.add(
    named(
      mesh(
        merge([
          boxGeo(seaX0 - 0.03, seaX1 + 0.02, WATER_Y - 0.015, WATER_Y + 0.015, seaZ1 - 0.02, seaZ1 + 0.02),
          boxGeo(seaX0 - 0.03, seaX0 + 0.01, WATER_Y - 0.015, WATER_Y + 0.015, seaZ0 - 0.014, seaZ1 + 0.02),
          boxGeo(seaX1 - 0.01, seaX1 + 0.018, WATER_Y - 0.015, WATER_Y + 0.015, seaZ0 - 0.014, seaZ1 + 0.02),
          boxGeo(seaX0 - 0.03, seaX1 + 0.018, WATER_Y - 0.015, WATER_Y + 0.015, seaZ0 - 0.014, seaZ0 + 0.035)
        ]),
        rimMat
      ),
      'waterRim'
    )
  );
  crispInWater(g, ['rudderBlade', 'rudderHub', 'rudderStock']);

  // ── 이름표 10 ──
  g.add(
    leaderTo(tag('손잡이 바퀴', v(-1.55, 3.3, 0.9)), 'wheelRim'),
    leaderTo(tag('드럼', v(-0.89, 1.5, 1.3)), 'drum'),
    leaderTo(tag('밧줄', v(0.47, 3.0, -1.08)), 'steeringRope'),
    leaderTo(tag('안내 도르래', v(-1.01, 3.0, -0.9)), 'pulleyTop'),
    leaderTo(tag('키 손잡이', v(0.85, 3.0, -0.04)), 'tiller'),
    leaderTo(tag('키', v(2.07, 0.6, 0.8)), 'rudderBlade'),
    leaderTo(tag('베어링', v(-1.55, 1.5, 1.02)), 'bearings'),
    leaderTo(tag('키 축', v(1.87, 3.0, 0.32)), 'rudderStock'),
    leaderTo(tag('갑판', v(-1.03, 0.6, 1.1)), 'deck'),
    leaderTo(tag('바닷물', v(-1.0, 0.6, 1.9)), 'waterRim')
  );

  // ── 자세: 시간 t 하나에서 매번 다시 계산(결정적) ──
  let psi = 0;
  let phi = 0;
  let rate = 0; // 실제 dψ/dt(rad/초, 사용자 속도 배율 반영)
  let spd = 1;
  let ropeColored = false;
  const apply = (): void => {
    const st = state490(t);
    psi = st.psi;
    phi = st.phi;
    rate = st.psiDot * spd;
    helm.rotation.x = psi;
    const pa = (K490.RB / RS) * psi;
    pulleyTop.rotation.z = pa;
    pulleyBottom.rotation.z = pa;
    rudder.rotation.z = phi;
    beadU.position.set(st.marks.u[0], st.marks.u[1], PLANE_Z);
    beadD.position.set(st.marks.d[0], st.marks.d[1], PLANE_Z);
    rope.setPath(ropePath490(psi, phi));
    if (!ropeColored) {
      const strand = rope.group.children[0];
      if (strand instanceof THREE.Mesh) (strand.material as THREE.MeshStandardMaterial).color.set(0xf2e6c8);
      ropeColored = true;
    }
    arrowCcw.visible = rate < 0;
    arrowCw.visible = rate >= 0;
  };
  apply();

  const word = (up: boolean): string => {
    if (rate > 0.02) return up ? '감김' : '풀림';
    if (rate < -0.02) return up ? '풀림' : '감김';
    return '멈춤';
  };

  return {
    group: g,
    view: { pos: [0.3, 5.1, 6.0], target: [0.1, 1.35, 0] },
    notes: () => [
      { label: '손잡이 바퀴', value: (psi / DEG).toFixed(0) + '°' },
      { label: '키 각', value: Math.abs(phi / DEG).toFixed(1) + '°' },
      { label: '위쪽 밧줄', value: word(true) },
      { label: '아래쪽 밧줄', value: word(false) },
      { label: '메모', value: '손잡이 바퀴를 돌리면 드럼이 밧줄의 한쪽을 감고 다른 쪽을 같은 길이만큼 푼다. 감기는 쪽이 키 손잡이를 당겨 키 손잡이가 움직이고, 그 축 아래 물속의 키가 함께 돌아 배의 방향이 바뀐다. 바퀴를 거꾸로 돌리면 모두 거꾸로 된다' },
      { label: '메모', value: '이 모형은 위에서 내려다본 평면도를 갑판 위에 눕혀 놓은 것이다. 갑판, 바닷물, 물속의 키 판, 도르래 기둥은 판화에 없어 보충했다. 키 손잡이 끝이 원을 그려서 밧줄이 1 퍼센트 안쪽으로 늘어난다' }
    ],
    update(dt: number, speed: number): void {
      if (speed !== 0) spd = speed;
      t += dt * speed;
      apply();
    }
  };
}
