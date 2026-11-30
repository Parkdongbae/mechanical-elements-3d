// 351 톱니 빠진 피니언 스탬프 — 이가 다섯뿐인 피니언이 랙 막대를 밀어 올리다가, 이가 빠지면 막대가 제 무게로 떨어져 모루를 친다.
// 피니언 각만 시간표, 막대 높이는 이 닿음 식 + 자유 낙하. 설계표 docs/mm507-sheets/351.md · 키트 kit/k351.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, partialGear, rotArrow, shaftZ, tag } from '../kit';
import { K351, guide351, rackRod351, stampHead351, state351, type State351 } from '../kit/k351';
import { castIron, paint, steel } from '../../models/materials';
import { extrude, lathe, mesh, roundedRect, tubeProfile } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K351;

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material): THREE.Mesh {
  const m = mesh(extrude(roundedRect(x0, y0, x1, y1, 0.004), z1 - z0), mat);
  m.position.z = (z0 + z1) / 2;
  return m;
}

export default function buildM351(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 결손 피니언(축 위에서 돎) ──
  const pinion = partialGear(K.Z, K.M, K.FROM, K.COUNT, { width: 0.1, spokes: 5 });
  pinion.name = 'pinion';
  pinion.children[0]!.name = 'pinionBody';
  pinion.position.set(K.G[0], K.G[1], 0);
  g.add(pinion);

  // ── 피니언 축(고정): 뒤판 보스 + 앞 너트, 칼라가 허브 뒤를 막음 ──
  const shaft = shaftZ(K.G[0], K.G[1], 0.1185, 0.055);
  shaft.name = 'pinionShaft';
  shaft.children[0]!.name = 'pinionShaftBody';
  const collarGeo = lathe(tubeProfile(0.056, 0.085, -0.2, -0.069, 0.004), 40);
  collarGeo.rotateX(Math.PI / 2);
  const collar = mesh(collarGeo, steel());
  collar.name = 'pinionCollar';
  shaft.add(collar);
  g.add(shaft);

  // ── 기둥·안내·모루(고정) ──
  const column = box(-0.62, -0.5, 0.18, 2.3, -0.1, 0.1, paint(0x5b6e7a));
  column.name = 'column';
  const guideTop = guide351(2.185);
  guideTop.name = 'guideTop';
  const guideBottom = guide351(1.445);
  guideBottom.name = 'guideBottom';
  const anvil = box(-0.4, -0.04, 0.18, 0.3, -0.15, 0.15, castIron());
  anvil.name = 'anvil';
  g.add(column, guideTop, guideBottom, anvil);

  // ── 막대 묶음(위아래로만) ──
  const stamp = new THREE.Group();
  stamp.name = 'stamp';
  const rod = rackRod351();
  const head = stampHead351();
  stamp.add(rod, head);
  g.add(stamp);

  // ── 화살표: 피니언 시계 ──
  const arrow = rotArrow(0.55, false);
  arrow.position.set(K.G[0], K.G[1], 0.16);
  g.add(arrow);

  // ── 이름표 7(이름표 표) ──
  g.add(
    leaderTo(tag('랙 막대', v(-1.15, 2.85, 0.3)), 'rackRod'),
    leaderTo(tag('위 안내', v(-1.2, 2.22, 0.3)), 'guideTop'),
    leaderTo(tag('아래 안내', v(-1.15, 1.48, 0.3)), 'guideBottom'),
    leaderTo(tag('스탬프 머리', v(-1.1, 0.8, 0.3)), 'stampHead'),
    leaderTo(tag('결손 피니언', v(1.3, 2.6, 0.3)), 'pinionBody'),
    leaderTo(tag('피니언 축', v(1.35, 1.45, 0.3)), 'pinionShaftBody'),
    leaderTo(tag('모루', v(0.7, 0.55, 0.3)), 'anvil')
  );

  const rodMat = rod.material as THREE.MeshStandardMaterial;
  let st: State351 = state351(0);
  const apply = (): void => {
    st = state351(t);
    pinion.rotation.z = st.theta;
    stamp.position.y = st.h;
    rodMat.emissive.setHex(st.phase === 'fall' ? 0x553300 : 0x000000);
  };
  apply();

  const phaseText = (): string => (st.phase === 'rest' ? '쉼' : st.phase === 'lift' ? '들어 올림' : '떨어짐');
  return {
    group: g,
    view: { pos: [0.1, 1.72, 4.4], target: [0.1, 1.72, 0] },
    notes: () => [
      { label: '단계', value: phaseText() },
      { label: '막대 높이', value: st.h.toFixed(3) },
      { label: '피니언 각', value: `${((230 - st.phi0 + 360) % 360).toFixed(0)}°` },
      { label: '원리', value: '이가 남은 쪽이 랙을 밀어 올리고, 이가 빠진 쪽이 오면 막대가 제 무게로 떨어져 모루를 친다' },
      { label: '메모', value: '판화는 이가 반 바퀴쯤 있지만 판 높이에 맞춰 이를 다섯 자리로 줄였다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
