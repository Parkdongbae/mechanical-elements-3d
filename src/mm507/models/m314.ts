// 314 레버 크로노미터 탈진기 — 레버의 팔레트 A·B 는 바퀴를 잠그기만 하고, 충격은 바퀴 이가 밸런스 롤러의 팔레트 C 를 바로 밀어 준다.
// 밸런스 각만 시간표, 레버 각은 롤러 핀–포크 기하, 바퀴 각은 이끝–팔레트·C 접촉. 설계표 docs/mm507-sheets/314.md · 부품·계산은 kit/k314
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { D2R, K314, bankPins314, escWheel314, lever314, roller314, state314 } from '../kit/k314';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K314;

export default function buildM314(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const [wx, wy] = K.W;
  const [lx, ly] = K.L;
  const [ox, oy] = K.O;

  const wheel = escWheel314();
  wheel.position.set(wx, wy, 0);
  const roller = roller314();
  roller.position.set(ox, oy, 0);
  const lever = lever314();
  lever.position.set(lx, ly, 0);
  g.add(shaftZ(wx, wy, 0.127, 0.04), shaftZ(ox, oy, 0.15, 0.04), shaftZ(lx, ly, 0.15, 0.035), bankPins314(), wheel, roller, lever);

  const arrow = rotArrow(0.3, false);
  arrow.position.set(wx, wy, 0.15);
  g.add(arrow);

  g.add(
    leaderTo(tag('C 충격 팔레트', v(-1.4, 2.75, 0.3)), 'palletC'),
    leaderTo(tag('탈진 바퀴', v(0.0, 2.75, 0.3)), 'escapeWheel'),
    leaderTo(tag('밸런스 롤러', v(1.3, 2.75, 0.3)), 'balanceRoller'),
    leaderTo(tag('포크', v(1.3, 1.95, 0.3)), 'leverFork'),
    leaderTo(tag('A 팔레트', v(1.32, 1.5, 0.3)), 'palletA'),
    leaderTo(tag('레버', v(1.25, 1.05, 0.3)), 'leverArm'),
    leaderTo(tag('B 팔레트', v(-1.62, 0.35, 0.3)), 'palletB')
  );

  const mA = lever.userData.mA as THREE.MeshPhysicalMaterial;
  const mB = lever.userData.mB as THREE.MeshPhysicalMaterial;
  const cMat = roller.userData.cMat as THREE.MeshPhysicalMaterial;
  const pinMat = roller.userData.pinMat as THREE.MeshStandardMaterial;

  let t = 0;
  let st = state314(0);
  const place = (): void => {
    st = state314(t);
    roller.rotation.z = st.psi * D2R;
    lever.rotation.z = st.lam * D2R;
    wheel.rotation.z = st.phi * D2R;
    mA.emissive.setHex(st.holder === 'A' ? 0xb36b00 : 0x000000);
    mB.emissive.setHex(st.holder === 'B' ? 0xb36b00 : 0x000000);
    cMat.emissive.setHex(st.holder === 'C' ? 0x661010 : 0x000000);
    pinMat.emissive.setHex(st.engaged ? 0x664400 : 0x000000);
  };
  place();

  return {
    group: g,
    view: { pos: [-0.1, 1.45, 4.9], target: [-0.1, 1.45, 0] },
    notes: () => [
      { label: '밸런스 각', value: st.psi.toFixed(0) + '°' },
      { label: '레버 각', value: st.lam.toFixed(2) + '°' },
      { label: '바퀴 각', value: st.phi.toFixed(1) + '°' },
      { label: '잡은 곳', value: st.holder === 'C' ? 'C — 바퀴가 밸런스를 바로 밂' : st.holder + ' 팔레트 — 잠금만' },
      { label: '메모', value: 'A·B 팔레트 면은 레버 축을 중심으로 한 원호라 잠그기만 하고 힘을 주지 않는다' },
      { label: '메모', value: '충격은 밸런스가 반시계로 지날 때 한 번, 바퀴 이가 롤러의 C 를 바로 민다 — 16° 나아가고, 돌아올 때는 8° 만 떨어진다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
