// 305 외핀 추 탈진기 — 작은 원판의 편심 핀 하나가 진자 판 창의 팔레트 둘에 걸리고 민다. 설계표 docs/mm507-sheets/305.md · 부품·식은 kit/k305
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { D2R, K305, pendulum305, pinDisk305, state305 } from '../kit/k305';
import { lathe, mesh, tubeProfile } from '../../models/parts/geom';
import { steel } from '../../models/materials';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K305;

export default function buildM305(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const [sx, sy] = K.S;
  const [ox, oy] = K.O;

  // 매단 축 S(너트 0.124~0.16 쪽) + 판 뒤 칼라
  g.add(shaftZ(sx, sy, 0.16, 0.035), shaftZ(ox, oy, 0.036, 0.03));
  const colGeo = lathe(tubeProfile(0.034, 0.06, 0.02, 0.06, 0.003), 40);
  colGeo.rotateX(Math.PI / 2);
  const col = mesh(colGeo, steel());
  col.name = 'pendulumCollar';
  col.position.set(sx, sy, 0);
  g.add(col);

  const disk = pinDisk305();
  disk.position.set(ox, oy, 0);
  const pend = pendulum305();
  pend.position.set(sx, sy, 0);
  g.add(disk, pend);

  const arrow = rotArrow(0.22, true);
  arrow.position.set(-0.95, 2.45, 0.1);
  g.add(arrow);

  g.add(
    leaderTo(tag('위 팔레트', v(1.45, 1.75, 0.3)), 'palletUR'),
    leaderTo(tag('외핀', v(1.3, 1.25, 0.3)), 'escapePin'),
    leaderTo(tag('진자', v(1.3, 0.72, 0.3)), 'pendulumPlate'),
    leaderTo(tag('아래 팔레트', v(-1.42, 1.2, 0.3)), 'palletLL'),
    leaderTo(tag('핀 원판', v(-1.42, 1.85, 0.3)), 'pinDisk')
  );

  const mUR = pend.userData.matUR as THREE.MeshStandardMaterial;
  const mLL = pend.userData.matLL as THREE.MeshStandardMaterial;
  const pinMat = disk.userData.pinMat as THREE.MeshStandardMaterial;

  let t = 0;
  let st = state305(0);
  const place = (): void => {
    st = state305(t);
    pend.rotation.z = st.psi * D2R;
    disk.rotation.z = st.phi * D2R;
    mUR.emissive.setHex(st.holder === 'UR' ? 0xb36b00 : 0x000000);
    mLL.emissive.setHex(st.holder === 'LL' ? 0xb36b00 : 0x000000);
    pinMat.emissive.setHex(st.face === 'impulse' ? 0x553300 : 0x000000);
  };
  place();

  const phi0 = state305(0).phi;
  return {
    group: g,
    view: { pos: [0, 1.85, 5.0], target: [0, 1.85, 0] },
    notes: () => [
      { label: '진자 각', value: st.psi.toFixed(2) + '°' },
      { label: '핀 각', value: st.phi.toFixed(1) + '°' },
      {
        label: '닿은 면',
        value: st.face === 'dead' ? st.holder + ' 가로 면 — 원판 멈춤' : st.face === 'impulse' ? st.holder + ' 세운 면 — 핀이 진자를 밂' : st.holder + ' 모서리'
      },
      { label: '원판 바퀴 수', value: ((st.phi - phi0) / 360).toFixed(2) },
      { label: '메모', value: '진자가 한 번 칠 때마다 원판은 반 바퀴 — 핀이 세운 면을 밀어 충격을 주고, 가로 면에 걸린 동안은 꼼짝 않는다' },
      { label: '메모', value: '가로 면은 매단 축 S 를 중심으로 한 큰 원호라서 진자가 흔들려도 핀을 밀지 않는다(죽은 면)' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      place();
    }
  };
}
