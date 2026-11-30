// 356 보넨베르거의 기계 — 받침째 기울여도 짐벌 고리 A′·A2 가 저절로 돌아 공 축은 세계에서 같은 방향을 가리킨다.
// 입력은 받침 기울기 γ 하나(8 초 주기), 나머지는 닫힌 식. 설계표 docs/mm507-sheets/356.md · 키트 kit/k356.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { K356, bossesX, bossesY, clevis356, flatRing356, hingePin356, post356, state356, twoPinsX, twoPinsY } from '../kit/k356';
import { aluminum, brass, castIron, copper, darkSteel, paint, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh } from '../../models/parts/geom';

const PI = Math.PI;
const deg = (r: number): number => (r * 180) / PI;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export default function buildM356(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  const [, HY] = K356.H;
  const ZC = K356.ZC;
  g.add(displayStand());

  // ── 고정: 받침 몸통·경첩 볼·경첩 핀 ──
  const hinge = hingePin356();
  hinge.name = 'hingePin';
  hinge.position.set(0, HY, ZC);
  g.add(post356(), clevis356(), hinge);

  // ── 움직이는 받침 묶음(원점 H, rotation.z = γ) ──
  const pedestal = new THREE.Group();
  pedestal.name = 'pedestal';
  pedestal.position.set(0, HY, ZC);
  const tongueSh = new THREE.Shape();
  tongueSh.absarc(0, 0, 0.085, 0, PI * 2, false);
  tongueSh.holes.push(circlePath(0, 0, 0.032));
  const tongue = mesh(extrude(tongueSh, 0.1, 0, 48), castIron());
  tongue.name = 'tongue';
  const stem = mesh(
    lathe(
      [
        [0, 0.04],
        [0.045, 0.04],
        [0.045, 0.32],
        [0.07, 0.4],
        [0.05, 0.48],
        [0.05, 0.56],
        [0.14, 0.64],
        [0.14, 0.68],
        [0, 0.68]
      ],
      56
    ),
    castIron()
  );
  stem.name = 'stem';
  // 바깥 고리 A(받침 좌표 (0, 1.30, 0), 법선 z)
  const ringA = mesh(flatRing356(K356.A_IN, K356.A_OUT, 0.08), steel());
  ringA.name = 'ringA';
  ringA.position.set(0, K356.ARM, 0);
  const pinsA = mesh(twoPinsY(0.02, [K356.ARM + 0.53, K356.ARM - 0.53], 0.14), steel());
  pinsA.name = 'pinsA';
  pedestal.add(tongue, stem, ringA, pinsA);

  // ── 가운데 고리 묶음 A′(받침 좌표 (0,1.30,0), rotation.y = a) ──
  const gimbalA1 = new THREE.Group();
  gimbalA1.name = 'gimbalA1';
  gimbalA1.position.set(0, K356.ARM, 0);
  const ringA1 = mesh(merge([flatRing356(K356.A1_IN, K356.A1_OUT, 0.05), ...bossesY(0.02, 0.035, 0.5, 0.52)]), brass());
  ringA1.name = 'ringA1';
  const pinsA1 = mesh(twoPinsX(0.018, [0.42, -0.42], 0.12), steel());
  pinsA1.name = 'pinsA1';
  gimbalA1.add(ringA1, pinsA1);
  pedestal.add(gimbalA1);

  // ── 안쪽 고리 묶음 A2(gimbalA1 자식, rotation.x = b) ──
  const gimbalA2 = new THREE.Group();
  gimbalA2.name = 'gimbalA2';
  const ringA2Geo = flatRing356(K356.A2_IN, K356.A2_OUT, 0.05);
  ringA2Geo.rotateX(PI / 2); // 법선 y
  const ringA2 = mesh(merge([ringA2Geo, ...bossesX(0.018, 0.03, 0.4, 0.42)]), copper());
  ringA2.name = 'ringA2';
  const axle = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.74, 24).rotateX(PI / 2), steel());
  axle.name = 'ballAxle';
  const axisTip = mesh(new THREE.ConeGeometry(0.022, 0.04, 24).rotateX(PI / 2), paint(0xd8362f));
  axisTip.name = 'axisTip';
  axisTip.position.z = 0.42;
  gimbalA2.add(ringA2, axle, axisTip);
  gimbalA1.add(gimbalA2);

  // ── 공 B 묶음(rotation.z = spin) ──
  const ballSpin = new THREE.Group();
  ballSpin.name = 'ballSpin';
  const ball = mesh(new THREE.SphereGeometry(K356.BALL, 64, 40), aluminum());
  ball.name = 'ball';
  const equator = mesh(new THREE.TorusGeometry(K356.BALL, 0.01, 12, 72), darkSteel());
  const meridian = mesh(new THREE.TorusGeometry(K356.BALL, 0.012, 12, 72).rotateX(PI / 2), paint(0xd8362f));
  ball.add(equator, meridian);
  ballSpin.add(ball);
  gimbalA2.add(ballSpin);

  g.add(pedestal);

  g.add(
    leaderTo(tag('바깥 고리 A', v(-1.3, 3.05, 0.3)), 'ringA'),
    leaderTo(tag('가운데 고리 A′', v(1.15, 3.05, 0.3)), 'ringA1'),
    leaderTo(tag('안쪽 고리 A2', v(1.35, 2.5, 0.3)), 'ringA2'),
    leaderTo(tag('공 B', v(-1.65, 2.35, 0.3)), 'ball'),
    leaderTo(tag('공 축', v(1.45, 1.6, 0.3)), 'axisTip'),
    leaderTo(tag('기울이는 받침', v(-1.35, 1.1, 0.3)), 'stem'),
    leaderTo(tag('경첩 핀', v(0.85, 0.7, 0.3)), 'hingePin')
  );

  let st = state356(0);
  const apply = (): void => {
    st = state356(t);
    pedestal.rotation.z = st.gamma;
    gimbalA1.rotation.y = st.a;
    gimbalA2.rotation.x = st.b;
    ballSpin.rotation.z = st.spin;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.9, 2.0, 5.9], target: [0, 1.7, 0.275] },
    notes: () => [
      { label: '받침 기울기', value: deg(st.gamma).toFixed(1) + '°' },
      { label: 'A′ 각', value: deg(st.a).toFixed(1) + '°' },
      { label: 'A2 각', value: deg(st.b).toFixed(1) + '°' },
      { label: '공 축(세계)', value: '오른쪽 위 45°, 앞 30° — 그대로' },
      { label: '메모', value: '받침째 기울여도 A′ 와 A2 가 저절로 돌아(위 식) 공 축은 공간에서 같은 방향을 가리킨다 — 빠르게 도는 공이 방향을 지키려는 성질(자이로)' },
      { label: '메모', value: '판화의 받침은 바닥에 서 있기만 하다. 모델은 "위치를 바꾸는" 움직임을 보이려고 받침 목 아래에 경첩을 더해 좌우로 기울였다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
