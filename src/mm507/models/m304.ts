// 304 핀 바퀴 탈진기 — 바퀴 테 앞면의 핀 30(B 반쪽 핀 15 + A 둥근 핀 15)을 닻의 위 팔레트 U·아래 팔레트 L 이 차례로 받친다.
// 잠금면이 닻 축 F 를 중심으로 한 원호라 받친 동안 바퀴는 완전히 멈춘다. 설계표 docs/mm507-sheets/304.md · 부품·접촉 계산은 kit/k304
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { D2R, K304, anchor304, pinWheel304, state304 } from '../kit/k304';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K304;

export default function buildM304(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const [wx, wy] = K.WC;
  const [fx, fy] = K.F;

  const wheel = pinWheel304();
  wheel.position.set(wx, wy, 0);
  const anchor = anchor304();
  anchor.position.set(fx, fy, 0);
  g.add(shaftZ(wx, wy, 0.127, 0.04), shaftZ(fx, fy, 0.28, 0.04), wheel, anchor);

  const arrow = rotArrow(0.3, false);
  arrow.position.set(-1.55, 0.4, 0.1);
  g.add(arrow);

  g.add(
    leaderTo(tag('A 핀', v(-2.0, 1.25, 0.3)), 'pinsA'),
    leaderTo(tag('B 핀', v(1.45, 1.95, 0.3)), 'pinsB'),
    leaderTo(tag('위 팔레트', v(1.45, 1.4, 0.3)), 'palletU'),
    leaderTo(tag('아래 팔레트', v(1.45, 0.95, 0.3)), 'palletL'),
    leaderTo(tag('탈진 바퀴', v(-1.9, 2.3, 0.3)), 'escapeWheel'),
    leaderTo(tag('진자', v(1.45, 0.45, 0.3)), 'pendulumBob')
  );

  const mU = anchor.userData.matU as THREE.MeshStandardMaterial;
  const mL = anchor.userData.matL as THREE.MeshStandardMaterial;
  const bobMat = anchor.userData.bobMat as THREE.MeshStandardMaterial;

  let t = 0;
  let st = state304(0);
  const place = (): void => {
    st = state304(t);
    wheel.rotation.z = st.phi * D2R;
    anchor.rotation.z = st.psi * D2R;
    mU.emissive.setHex(st.holder === 'U' ? 0xb36b00 : 0x000000);
    mL.emissive.setHex(st.holder === 'L' ? 0xb36b00 : 0x000000);
    bobMat.emissive.setHex(st.face === 'impulse' ? 0x553300 : 0x000000);
  };
  place();

  return {
    group: g,
    view: { pos: [-0.2, 1.55, 5.7], target: [-0.2, 1.55, 0] },
    notes: () => [
      { label: '진자 각', value: st.psi.toFixed(2) + '°' },
      { label: '바퀴 각', value: st.phi.toFixed(2) + '°' },
      { label: '핀이 얹힌 곳', value: st.holder === 'U' ? '위 팔레트' : '아래 팔레트' },
      { label: '나아간 핀 칸', value: (-st.phi / 12).toFixed(2) },
      { label: '원리', value: '같은 핀이 위 팔레트에 얹혔다가 아래 팔레트로 떨어지고, 거기서 풀려 빠져나간다 — 팔레트 윗면이 닻 축 중심 원호라 얹힌 동안 바퀴가 멈춘다' },
      { label: 'A·B 핀', value: 'A 는 둥근 핀, B 는 뒤가 평평한 반쪽 핀 — 닿는 앞쪽은 같고, B 는 뒤가 비어 팔레트가 곧바로 뒤따라 들어갈 수 있어 더 좋다' },
      { label: '장점', value: '핀 하나가 망가지면 그것만 갈아 끼우면 된다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
