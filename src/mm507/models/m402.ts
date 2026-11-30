// 402 거니의 쌍균형 바퀴 탈진기 — 레버 끝의 안쪽·바깥 톱니 부채꼴이 두 피니언을 반대로 돌려 두 균형 바퀴가 늘 반대로 흔들리고, 레버와 한 몸인 닻이 탈진 바퀴를 한 이씩 푼다.
// 위 균형 바퀴 각만 시간표, 나머지는 맞물림·접촉(289 의 접촉 계산). 설계표 docs/mm507-sheets/402.md · 부품·계산은 kit/k402
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { D2R, K402, anchor402, balance402, escWheel402, state402 } from '../kit/k402';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K402;

export default function buildM402(): MovementModel {
  const world = new THREE.Group();
  world.add(displayStand());

  // 틀 묶음 G: 레버 축 a 가 원점, 57° 돌림
  const frame = new THREE.Group();
  frame.position.set(K.G_POS[0], K.G_POS[1], 0);
  frame.rotation.z = K.G_ROT * D2R;
  world.add(frame);

  const [wx, wy] = K.W_L;
  const [ux, uy] = K.U;
  const [lx, ly] = K.L;
  frame.add(shaftZ(0, 0, 0.12, 0.02), shaftZ(wx, wy, 0.11, 0.02), shaftZ(ux, uy, 0.13, 0.02), shaftZ(lx, ly, 0.13, 0.02));

  const wheel = escWheel402();
  wheel.position.set(wx, wy, 0);
  const anchor = anchor402();
  const balUp = balance402(0xe0b030, -0.1, -0.06, 'pinionUp', 'balanceUp');
  balUp.position.set(ux, uy, 0);
  const balLow = balance402(0xc0703a, -0.17, -0.13, 'pinionLow', 'balanceLow');
  balLow.position.set(lx, ly, 0);
  frame.add(wheel, anchor, balUp, balLow);

  // 화살표 — 세계 좌표(G 를 거치지 않음). 위 바퀴 ccw/cw, 아래 바퀴 cw/ccw 한 쌍씩 만들어 반주기마다 갈아 보임
  const toWorld = (p: readonly [number, number]): [number, number] => {
    const c = Math.cos(K.G_ROT * D2R);
    const s = Math.sin(K.G_ROT * D2R);
    return [K.G_POS[0] + p[0] * c - p[1] * s, K.G_POS[1] + p[0] * s + p[1] * c];
  };
  const mkArrow = (p: readonly [number, number], ccw: boolean): THREE.Group => {
    const a = rotArrow(0.62, ccw);
    const [x, y] = toWorld(p);
    a.position.set(x, y, 0.15);
    world.add(a);
    return a;
  };
  const upCcw = mkArrow(K.U, true);
  const upCw = mkArrow(K.U, false);
  const lowCw = mkArrow(K.L, false);
  const lowCcw = mkArrow(K.L, true);

  world.add(
    leaderTo(tag('A 닻', v(1.55, 2.05, 0.2)), 'anchorFrame'),
    leaderTo(tag('B 레버', v(1.25, 2.75, 0.2)), 'leverB'),
    leaderTo(tag('탈진 바퀴', v(1.75, 1.05, 0.2)), 'escapeWheel'),
    leaderTo(tag('균형 바퀴 1', v(0.95, 3.3, 0.2)), 'balanceUp'),
    leaderTo(tag('균형 바퀴 2', v(-1.7, 2.8, 0.2)), 'balanceLow'),
    leaderTo(tag('안쪽 톱니', v(-1.35, 3.35, 0.2)), 'segIn'),
    leaderTo(tag('바깥 톱니', v(-1.7, 1.05, 0.2)), 'segOut')
  );

  const wheelMat = wheel.userData.wheelMat as THREE.MeshStandardMaterial;
  const mK = anchor.userData.matK as THREE.MeshStandardMaterial;
  const mH = anchor.userData.matH as THREE.MeshStandardMaterial;

  let t = 0;
  let st = state402(0);
  const place = (): void => {
    st = state402(t);
    wheel.rotation.z = st.phi * D2R;
    anchor.rotation.z = st.psi * D2R;
    balUp.rotation.z = (57.5 + st.betaUp) * D2R;
    balLow.rotation.z = (292.5 + st.betaLow) * D2R;
    mK.emissive.setHex(st.holder === 'K' ? 0xb36b00 : 0x000000);
    mH.emissive.setHex(st.holder === 'H' ? 0xb36b00 : 0x000000);
    wheelMat.emissive.setHex(st.justDropped ? 0x553300 : 0x000000);
    // β_up 이 늘어나는 반주기(τ 0~0.5, 1.5~2)에는 위 바퀴 반시계·아래 바퀴 시계
    const tau = t - Math.floor(t / K.PERIOD + 1e-12) * K.PERIOD;
    const rising = tau < 0.5 || tau >= 1.5;
    upCcw.visible = rising;
    upCw.visible = !rising;
    lowCw.visible = rising;
    lowCcw.visible = !rising;
  };
  place();

  return {
    group: world,
    view: { pos: [0, 1.95, 5.2], target: [0, 1.95, 0] },
    notes: () => [
      { label: '균형 바퀴 1', value: st.betaUp.toFixed(1) + '°' },
      { label: '균형 바퀴 2', value: st.betaLow.toFixed(1) + '°' },
      { label: '레버 B', value: st.psi.toFixed(2) + '°' },
      { label: '탈진 바퀴', value: st.phi.toFixed(2) + '°' },
      { label: '닿은 면', value: st.face === 'lock' ? '원호 — 바퀴 멈춤' : '충격면 — 바퀴가 레버를 밂' },
      { label: '메모', value: '레버 끝 부채꼴의 안쪽 이는 위 피니언을 같은 방향으로, 바깥 이는 아래 피니언을 반대 방향으로 돌려 두 균형 바퀴가 늘 반대로 흔들린다' },
      { label: '메모', value: '충격이 한 바퀴를 빠르게 하면 같은 충격이 다른 바퀴는 늦추어 서로 상쇄한다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
