// 490 배의 조타 장치(평면) — 손잡이 바퀴(드럼)를 돌리면 밧줄의 한쪽은 감기고 다른 쪽은 풀려 키 손잡이가 움직이고 키가 꺾인다.
// 손잡이 바퀴 각 ψ(t) = 100°·sin(2πt/10) 하나만 시간표, 키 각 φ 는 줄 길이에서 이분법(키트 k490).
// 설계표 docs/mm507-sheets/490.md · 키트 kit/k490.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Rope, displayStand, leaderTo, markAnchor, pulley, rotArrow, tag } from '../kit';
import { K490, ropePath490, state490 } from '../kit/k490';
import { brass, castIron, darkSteel, paint, steel, wood } from '../../models/materials';
import { extrude, lathe, merge, mesh, pathFrom, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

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

/** 축이 z 인 원기둥(z0 ~ z1), 원점 (cx, cy) */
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

/** 축이 x 인 관 안 rIn 바깥 rOut, x0 ~ x1, 세계 (y, z) 에 둔다 */
function tubeX(rIn: number, rOut: number, x0: number, x1: number, y: number, z: number): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, x0, x1, 0.006), 40); // 축 y 에서 y0 ~ y1
  g.rotateZ(-Math.PI / 2); // y → x
  g.translate(0, y, z);
  return g;
}

export default function buildM490(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const { YC, AX_Z, PLANE_Z, RS, A, B, H } = K490;

  // ── 조타 축 묶음 ──
  const helm = named(new THREE.Group(), 'helm');
  helm.position.set(0, YC, AX_Z);
  g.add(helm);
  helm.add(named(mesh(cylX(0.045, 0.045, -1.47, -0.07), steel()), 'helmShaft'));

  const hw = named(new THREE.Group(), 'handWheel');
  helm.add(hw);
  hw.add(named(mesh(cylX(0.1, 0.1, -1.46, -1.32), darkSteel()), 'wheelHub'));
  const rimGeo = lathe(tubeProfile(0.27, 0.36, -0.06, 0.06, 0.008), 48);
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
    // 살: 반지름 0.08 ~ 0.38
    const sp = new THREE.CylinderGeometry(0.018, 0.018, 0.3, 12);
    sp.translate(0, 0.23, 0); // y 0.08 ~ 0.38
    const spm = mesh(sp, spokeMat);
    spm.name = `spoke${i}`;
    spm.position.x = -1.39;
    spm.rotation.x = a; // +y → (0, cos, sin)
    hw.add(spm);
    // 손잡이: 반지름 0.35 ~ 0.47(안쪽 r 0.022, 바깥쪽 r 0.030) + 끝 구
    const mat = i === 0 ? redMat : handleMat;
    const hg = new THREE.CylinderGeometry(0.03, 0.022, 0.12, 14); // top = +y 바깥
    hg.translate(0, 0.41, 0);
    const hm = mesh(hg, mat);
    hm.name = `handle${i}`;
    hm.position.x = -1.39;
    hm.rotation.x = a;
    hw.add(hm);
    const ball = mesh(new THREE.SphereGeometry(0.03, 14, 10), mat);
    ball.name = `handleBall${i}`;
    ball.position.set(-1.39, 0.47 * dy, 0.47 * dz);
    hw.add(ball);
  }

  helm.add(named(mesh(cylX(0.15, 0.15, -0.91, -0.325), wood(0x5a3a22)), 'drum'));
  helm.add(named(mesh(merge([cylX(0.26, 0.26, -0.98, -0.9), cylX(0.26, 0.26, -0.335, -0.275)]), castIron()), 'drumFlanges'));
  helm.add(named(mesh(boxGeo(-0.895, -0.79, -0.018, 0.018, 0.146, 0.156), paint(0xf2c230)), 'drumMark'));
  helm.add(named(mesh(merge([cylX(0.075, 0.075, -1.026, -0.978), cylX(0.075, 0.075, -0.277, -0.229)]), brass()), 'helmCollars'));

  // ── 베어링 둘(고정, 한 메시) ──
  const bearingParts: THREE.BufferGeometry[] = [
    tubeX(0.047, 0.13, -1.17, -1.028, YC, AX_Z),
    tubeX(0.047, 0.13, -0.227, -0.1, YC, AX_Z),
    boxGeo(-1.166, -1.032, 1.62, 1.82, -0.3, 0.2),
    boxGeo(-0.223, -0.104, 1.62, 1.82, -0.3, 0.2)
  ];
  g.add(named(mesh(merge(bearingParts), castIron()), 'bearings'));

  // ── 안내 도르래 둘 + 기둥·핀·막대 받침 ──
  const pulleyTop = named(pulley(0.19, { width: 0.17, grooved: true, spokes: 4 }), 'pulleyTop');
  pulleyTop.position.set(A[0], A[1], PLANE_Z);
  const pulleyBottom = named(pulley(0.19, { width: 0.17, grooved: true, spokes: 4 }), 'pulleyBottom');
  pulleyBottom.position.set(B[0], B[1], PLANE_Z);
  g.add(pulleyTop, pulleyBottom);

  const postGeos: THREE.BufferGeometry[] = [];
  const pinGeos: THREE.BufferGeometry[] = [];
  const strapGeos: THREE.BufferGeometry[] = [];
  for (const sg of [1, -1]) {
    const c: V2 = sg > 0 ? A : B;
    postGeos.push(cylZ(0.07, -0.3, 0.345, c[0], c[1]));
    pinGeos.push(cylZ(0.029, 0.3, 0.61, c[0], c[1]), cylZ(0.045, 0.6, 0.618, c[0], c[1]));
    const sgeo = extrude(stadiumShape(0, 0, 0.2065, sg * 0.2949, 0.055), 0.03);
    sgeo.translate(c[0], c[1], 0.587);
    strapGeos.push(sgeo);
    postGeos.push(cylZ(0.045, -0.3, 0.575, c[0] + 0.2065, c[1] + sg * 0.2949));
  }
  g.add(named(mesh(merge(postGeos), castIron()), 'pulleyPosts'));
  g.add(named(mesh(merge(pinGeos), steel()), 'pulleyPins'));
  g.add(named(mesh(merge(strapGeos), paint(0x4a5560)), 'pulleyStraps'));

  // ── 밧줄 ──
  const rope = new Rope(K490.ROPE);
  rope.group.name = 'steeringRope';
  g.add(rope.group);

  // ── 밧줄 표시 구슬 둘 ──
  const beadMat = paint(0xd8261c);
  const beadU = named(mesh(new THREE.SphereGeometry(0.036, 20, 14), beadMat), 'ropeMarkU');
  const beadD = named(mesh(new THREE.SphereGeometry(0.036, 20, 14), beadMat), 'ropeMarkD');
  g.add(beadU, beadD);

  // ── 키 묶음 ──
  const rudder = named(new THREE.Group(), 'rudderGroup');
  rudder.position.set(H[0], H[1], 0);
  g.add(rudder);
  const blue = paint(0x2f6db5);
  const tp: V2[] = [
    [-0.18, 0.09],
    [-1.28, 0.05]
  ];
  for (let a = 100; a <= 260; a += 10) tp.push([-1.28 + 0.05 * Math.cos(a * DEG), 0.05 * Math.sin(a * DEG)]);
  tp.push([-1.28, -0.05], [-0.18, -0.09]);
  const tillerGeo = extrude(shapeFrom(tp), 0.08);
  tillerGeo.translate(0, 0, 0.455);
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
  headGeo.translate(0, 0, 0.455);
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
  const stockSq = boxGeo(-0.069, 0.069, -0.069, 0.069, -0.1, 0.53);
  const sqm = named(mesh(stockSq, steel()), 'rudderStock');
  sqm.rotation.z = 45 * DEG;
  // 둥근 부분은 같은 이름의 다른 메시(고정 축받이 속) — 지시선은 네모 부분을 가리킨다
  const stockRound = named(mesh(cylZ(0.065, -0.29, -0.09), steel()), 'rudderStockRound');
  rudder.add(sqm, stockRound);
  rudder.add(named(mesh(cylZ(0.1, -0.203, -0.168), brass()), 'stockCollar'));
  // 키 통은 파란 머리 뒤에 숨으므로 지시선은 늘 보이는 판(rudderBlade)만 가리키게 나눔
  const rudderRed = paint(0xd8261c);
  rudder.add(named(mesh(cylZ(0.11, -0.17, 0.1), rudderRed), 'rudderHub'));
  rudder.add(named(mesh(boxGeo(0.08, 0.52, -0.025, 0.025, -0.16, 0.09), rudderRed), 'rudderBlade'));

  // 키 축받이(고정) — 뒤판에 붙은 관
  const sbGeo = lathe(tubeProfile(0.067, 0.15, -0.3, -0.205, 0.004), 48);
  sbGeo.rotateX(Math.PI / 2); // y → z
  sbGeo.rotateY(0);
  sbGeo.translate(H[0], H[1], 0);
  g.add(named(mesh(sbGeo, castIron()), 'stockBearing'));

  // ── 회전 화살표(방향에 따라 하나만 보임) ──
  const arrowCcw = rotArrow(0.16, true);
  const arrowCw = rotArrow(0.16, false);
  for (const a of [arrowCcw, arrowCw]) {
    a.rotation.y = -Math.PI / 2;
    a.position.set(-1.56, YC, AX_Z);
    g.add(a);
  }
  arrowCcw.name = 'rotArrowCcw';
  arrowCw.name = 'rotArrowCw';

  // ── 이름표 8 ──
  g.add(
    leaderTo(tag('손잡이 바퀴', v(-1.4, 2.45, 0.5)), 'wheelRim'),
    leaderTo(tag('드럼', v(-0.85, 1.12, 0.5)), 'drum'),
    leaderTo(tag('밧줄', v(0.55, 2.5, 0.5)), 'steeringRope'),
    leaderTo(tag('안내 도르래', v(-1.05, 2.98, 0.4)), 'pulleyTop'),
    leaderTo(tag('키 손잡이', v(0.8, 1.08, 0.5)), 'tiller'),
    leaderTo(tag('키', v(1.92, 2.12, 0.3)), 'rudderBlade'),
    leaderTo(tag('베어링', v(-1.2, 0.86, 0.5)), 'bearings'),
    leaderTo(tag('키 축', v(1.55, 1.15, 0.5)), 'rudderStock')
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
    view: { pos: [-0.6, 2.0, 5.3], target: [0.14, 1.7, 0.2] },
    notes: () => [
      { label: '손잡이 바퀴', value: (psi / DEG).toFixed(0) + '°' },
      { label: '키 각', value: Math.abs(phi / DEG).toFixed(1) + '°' },
      { label: '위쪽 밧줄', value: word(true) },
      { label: '아래쪽 밧줄', value: word(false) },
      { label: '메모', value: '손잡이 바퀴를 돌리면 드럼이 밧줄의 한쪽을 감고 다른 쪽을 같은 길이만큼 푼다. 감기는 쪽이 키 손잡이를 당겨 키가 반대쪽으로 꺾이고, 바퀴를 거꾸로 돌리면 모두 거꾸로 된다' },
      { label: '메모', value: '이 그림은 위에서 본 평면을 세워 놓은 것이다. 키는 실제로는 갑판 밑 물속에 있다. 키 손잡이 끝이 원을 그려서 밧줄이 1 퍼센트 안쪽으로 늘어난다' }
    ],
    update(dt: number, speed: number): void {
      if (speed !== 0) spd = speed;
      t += dt * speed;
      apply();
    }
  };
}
