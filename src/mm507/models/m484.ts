// 484 나선 날개 회전체 — 원통 둘레에 꼭 한 바퀴 감긴 나사 날개가 흐름(물·바람)을 받아 돈다.
// 흐름이 날개의 비스듬한 면을 오른쪽으로 밀면 날개는 옆으로 비켜나 원통을 돌린다
// (판화 484, 설계표 docs/mm507-sheets/484.md).
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { arrow484, helicoid484, state484 } from '../kit/k484';
import { setMM } from '../kit/mm';
import { brass, glow, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, merge, mesh, shapeFrom } from '../../models/parts/geom';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const mod = (a: number, m: number): number => ((a % m) + m) % m;

export default function buildM484(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // 바닥 판: 받침 윗면 0.18 에 얹힘
  const baseGeo = new THREE.BoxGeometry(2.4, 0.06, 0.4);
  baseGeo.translate(0, 0.21, 0.28);
  const basePlate = mesh(baseGeo, wood(0x8a6a48));
  basePlate.name = 'basePlate';
  g.add(basePlate);

  // 기둥 둘: 축 구멍 r 0.048 을 뚫어 압출, rotateY 로 두께를 x 방향으로, 아래 0.005 는 바닥 판에 묻힘
  const postShape = shapeFrom([
    [-0.1, 0.235],
    [0.1, 0.235],
    [0.1, 1.34],
    [-0.1, 1.34]
  ]);
  postShape.holes.push(circlePath(0, 1.1, 0.048));
  const postGeo = extrude(postShape, 0.18);
  postGeo.rotateY(Math.PI / 2);
  const postL = mesh(postGeo, wood(0x7a5a3a));
  postL.name = 'postL';
  postL.position.set(-0.95, 0, 0.28);
  const postR = mesh(postGeo, wood(0x7a5a3a));
  postR.name = 'postR';
  postR.position.set(0.95, 0, 0.28);
  g.add(postL, postR);

  // 회전체(원통·날개·축·축 테 한 몸) — 축이 그룹 x 축, rotation.x +(위→앞→아래)
  const rotor = new THREE.Group();
  rotor.name = 'rotor';
  rotor.position.set(0, 1.1, 0.28);
  g.add(rotor);

  const axleGeo = new THREE.CylinderGeometry(0.045, 0.045, 2.24, 32);
  axleGeo.rotateZ(Math.PI / 2);
  const axle = mesh(axleGeo, steel());
  axle.name = 'axle';
  rotor.add(axle);

  // 축 테 둘(한 메시): 원통 끝에 0.005 묻히고 기둥과 0.005 틈 — 옆 밀림 막음
  const collarGeo = (cx: number): THREE.BufferGeometry => {
    const c = new THREE.CylinderGeometry(0.08, 0.08, 0.06, 32);
    c.rotateZ(Math.PI / 2);
    c.translate(cx, 0, 0);
    return c;
  };
  const collars = mesh(merge([collarGeo(0.825), collarGeo(-0.825)]), brass());
  collars.name = 'collars';
  rotor.add(collars);

  const cylGeo = new THREE.CylinderGeometry(0.19, 0.19, 1.6, 64);
  cylGeo.rotateZ(Math.PI / 2);
  const cylinder = mesh(cylGeo, paint(0x34495e));
  cylinder.name = 'cylinder';
  rotor.add(cylinder);

  // 나선 날개 두 면 — 색을 달리해 도는 것이 보이게, DoubleSide
  const vaneMat = paint(0xf07a1e, { grain: false });
  vaneMat.side = THREE.DoubleSide;
  const vane = mesh(helicoid484(-1), vaneMat);
  vane.name = 'vane';
  rotor.add(vane);
  const vaneBackMat = paint(0xffd45a, { grain: false });
  vaneBackMat.side = THREE.DoubleSide;
  const vaneBack = mesh(helicoid484(1), vaneBackMat);
  vaneBack.name = 'vaneBack';
  rotor.add(vaneBack);

  // 빨간 끝 모서리(이름표용): 왼쪽 끝 바깥 모서리를 감쌈
  const tipGeo = new THREE.BoxGeometry(0.03, 0.065, 0.03);
  tipGeo.translate(-0.8, 0.4725, 0);
  const vaneTip = mesh(tipGeo, paint(0xd8261c));
  vaneTip.name = 'vaneTip';
  rotor.add(vaneTip);

  // 흐름 점 128(한 InstancedMesh, 세계 좌표)
  const NDOTS = 128;
  const dotMat = glow(0x2f9be8, 0.8);
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.024, 14, 10), dotMat, NDOTS);
  dots.name = 'flowDots';
  dots.frustumCulled = false;
  dots.castShadow = false;
  dots.userData.noAO = true; // 뒤판에 얼룩 그늘이 지지 않게
  setMM(dots, { kind: 'flow' });
  // '물의 흐름' 지시선이 닿는 점 — flow 표식은 지시선 대상에서 빠지므로,
  // 들어오는 쪽(x −1.6 ~ −1.2)의 흐름 점 하나에 늘 겹치는 보통 메시를 둔다
  const leadDot = mesh(new THREE.SphereGeometry(0.0245, 14, 10), dotMat);
  leadDot.name = 'leadDot';
  leadDot.castShadow = false;
  leadDot.userData.noAO = true;
  g.add(dots, leadDot);

  // 흐름 화살표 둘(+x 쪽)과 회전 화살표(위쪽이 앞으로 넘어오는 방향)
  const arrowTop = arrow484(0.3, 0x1f7fd0);
  arrowTop.name = 'arrowFlowTop';
  arrowTop.position.set(-1.98, 1.36, 0.45);
  const arrowBot = arrow484(0.3, 0x1f7fd0);
  arrowBot.name = 'arrowFlowBot';
  arrowBot.position.set(-1.98, 0.86, 0.45);
  const turnArrow = rotArrow(0.2, true);
  turnArrow.name = 'turnArrow';
  turnArrow.rotation.y = Math.PI / 2;
  turnArrow.position.set(1.28, 1.1, 0.28);
  g.add(arrowTop, arrowBot, turnArrow);

  // 이름표 5(이름표 표 그대로, leaderTo 로 대상을 직접 정함)
  g.add(
    leaderTo(tag('나선 날개', v3(0.1, 2.03, 0.4)), 'vane'),
    leaderTo(tag('원통', v3(0.0, 0.36, 0.6)), 'cylinder'),
    leaderTo(tag('축', v3(1.1, 1.75, 0.4)), 'axle'),
    leaderTo(tag('기둥', v3(-1.5, 0.45, 0.5)), 'postL'),
    leaderTo(tag('물의 흐름', v3(-1.4, 1.95, 0.4)), 'leadDot')
  );

  // 모든 자세를 t 의 닫힌 식으로 다시 계산
  const mtx = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const apply = (): void => {
    const st = state484(t);
    rotor.rotation.x = st.angle;
    st.dots.forEach((p, i) => {
      pos.set(p[0], p[1], p[2]);
      mtx.compose(pos, quat, one);
      dots.setMatrixAt(i, mtx);
    });
    dots.instanceMatrix.needsUpdate = true;
    const p0 = st.dots[NDOTS - 8]!; // 바깥 길 340°(마지막 길)의 첫 점
    leadDot.position.set(-1.6 + mod(p0[0] + 1.6, 0.4), p0[1], p0[2]);
  };
  apply();

  return {
    group: g,
    view: { pos: [0.75, 1.75, 4.35], target: [-0.1, 0.98, 0.25] },
    notes: () => [
      { label: '회전각', value: mod(90 * t, 360).toFixed(0) + '°' },
      { label: '돈 횟수', value: (t / 4).toFixed(1) },
      { label: '흐름이 간 길이', value: '피치 × ' + (t / 4).toFixed(1) },
      { label: '메모', value: '흐름이 나선 날개의 비스듬한 면을 오른쪽으로 밀면, 날개는 오른쪽으로 갈 수 없어 옆으로 비켜나며 원통을 돌린다' },
      { label: '메모', value: '짐이 없고 미끄러지지 않으면 흐름이 나선 한 바퀴의 길이(피치)만큼 갈 때마다 원통이 한 바퀴 돈다. 바람으로도 돈다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
