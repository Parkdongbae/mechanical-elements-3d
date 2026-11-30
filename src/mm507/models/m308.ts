// 308 분리형 추 탈진기 — 진자의 걸쇠 C 가 레버 Q 꼬리를 밀어 올려 바퀴를 풀고, 풀린 바퀴 이가 팔레트 I 를 밀어 준다.
// 설계표 docs/mm507-sheets/308.md · 부품·접촉 계산은 kit/k308
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { D2R, K308, escWheel308, lever308, pendulum308, state308 } from '../kit/k308';
import { lathe, mesh, rodProfile } from '../../models/parts/geom';
import { castIron, steel } from '../../models/materials';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K308;

export default function buildM308(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const [wx, wy] = K.W;
  const [qx, qy] = K.QL;
  const [sx, sy] = K.S;

  // 축: 바퀴 칼라(~0.095) 앞에 너트(0.097~0.133), 레버 허브(~0.16) 앞에 너트(0.162~0.198)
  g.add(shaftZ(wx, wy, 0.133, 0.04), shaftZ(qx, qy, 0.198, 0.04));

  const wheel = escWheel308();
  wheel.position.set(wx, wy, 0);
  const lever = lever308();
  lever.position.set(qx, qy, 0);
  const pend = pendulum308();
  pend.position.set(sx, sy, 0);
  const click = pend.userData.click as THREE.Group;
  g.add(wheel, lever, pend);

  // 레버 받침 핀(고정): 반지름 0.03, (0.40, 1.955), z −0.31(뒤판 속)~0.16 — 윗면 1.985 가 머리 팔 아랫면을 받친다
  const stopGeo = lathe(rodProfile(0.03, 0, 0.47, 0, 0.003), 28);
  stopGeo.rotateX(Math.PI / 2);
  const stop = mesh(stopGeo, steel());
  stop.name = 'leverStop';
  stop.position.set(0.4, 1.955, -0.31);
  g.add(stop);

  // 매단 곳 S: 받침 상자(뒤판 위) + 핀(허브 구멍을 지남) + 머리
  const boxGeo = new THREE.BoxGeometry(0.24, 0.14, 0.26);
  const susp = mesh(boxGeo, castIron());
  susp.name = 'suspension';
  susp.position.set(sx, 3.17, -0.18); // z −0.31(뒤판 속 0.01)~−0.05
  g.add(susp);
  const pinGeo = lathe(
    [
      [0, 0],
      [0.03, 0],
      [0.03, 0.101],
      [0.05, 0.101],
      [0.05, 0.12],
      [0, 0.12]
    ],
    32
  );
  pinGeo.rotateX(Math.PI / 2);
  const spin = mesh(pinGeo, steel());
  spin.position.set(sx, sy, -0.06);
  g.add(spin);

  const arrow = rotArrow(0.22, false);
  arrow.position.set(wx, wy, 0.2);
  g.add(arrow);

  g.add(
    leaderTo(tag('탈진 바퀴', v(-0.85, 2.25, 0.3)), 'escapeWheel'),
    leaderTo(tag('Q 레버', v(1.45, 2.4, 0.3)), 'leverQ'),
    leaderTo(tag('C 걸쇠', v(-0.85, 0.85, 0.3)), 'clickC'),
    leaderTo(tag('I 팔레트', v(1.45, 1.05, 0.3)), 'palletI'),
    leaderTo(tag('P 추', v(1.5, 0.5, 0.3)), 'pendulumFrame'),
    leaderTo(tag('매단 곳', v(-0.9, 2.7, 0.3)), 'suspension')
  );

  const leverMat = lever.userData.mat as THREE.MeshStandardMaterial;
  const iMat = pend.userData.matI as THREE.MeshStandardMaterial;
  const clickMat = pend.userData.matClick as THREE.MeshStandardMaterial;

  let t = 0;
  let st = state308(0);
  const place = (): void => {
    st = state308(t);
    pend.rotation.z = st.psi * D2R;
    click.rotation.z = st.kap * D2R;
    lever.rotation.z = -st.lam * D2R;
    wheel.rotation.z = st.phi * D2R;
    leverMat.emissive.setHex(st.lam > 0 ? 0xb36b00 : 0x000000);
    iMat.emissive.setHex(st.holder === 'I' ? 0x553300 : 0x000000);
    clickMat.emissive.setHex(st.kap > 0 ? 0x204080 : 0x000000);
  };
  place();

  return {
    group: g,
    view: { pos: [0.3, 1.6, 3.6], target: [0.3, 1.55, 0] },
    notes: () => [
      { label: '진자 각', value: st.psi.toFixed(1) + '°' },
      { label: '바퀴 각', value: st.phi.toFixed(1) + '°' },
      {
        label: '레버',
        value: st.lam > 0 ? '걸쇠가 밀어 들림 ' + st.lam.toFixed(1) + '°' : st.kap > 0 ? '그대로 — 걸쇠만 젖혀져 지나감' : '바퀴를 잠금'
      },
      { label: '나아간 이 수', value: (-st.phi / 72).toFixed(2) },
      { label: '메모', value: '진자는 왼쪽으로 갈 때 잠깐만 바퀴와 닿는다 — 걸쇠가 레버를 풀고 바퀴 이가 I 를 민다' },
      { label: '돌아올 때', value: '오른쪽으로 돌아올 때는 걸쇠가 레버 꼬리에 밀려 젖혀졌다가 제자리로 돌아온다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
