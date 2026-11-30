// 389 편심 래칫 잭 — 손잡이로 편심을 돌리면 편심을 감싼 띠쇠(아래 걸쇠, 주황빨강)가 오르내리며 끝이 랙 이의 아랫면 구석을 받쳐 한 바퀴에 한 이(0.10)씩 랙을 밀어 올리고,
// 내려가는 동안에는 위 걸쇠(멈추개, 파랑)가 랙 이 밑에 걸려 받친다. 두 걸쇠는 무게로 랙에 기대어 비탈을 타고 들렸다가 이 끝을 넘으면 딸깍 떨어진다.
// 6 ~ 10 초: 세 번 올린 뒤 손으로 랙을 조금 들고 두 걸쇠를 젖혀 내리고 다시 놓는다. 설계표 docs/mm507-sheets/389.md · 키트 kit/k389.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { K389, column389, crankParts389, cup389, liftPawl389, pivotPin389, rack389, state389, stopPawl389, type State389 } from '../kit/k389';
import { steel, wood } from '../../models/materials';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;

export default function buildM389(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 받침판·받침 기둥·앞 띠·멈춤 걸쇠 받침판 ──
  const { base, column, strap, stopPlate } = column389();
  g.add(base, column, strap, stopPlate);

  // ── 랙(+ 머리 받침) ──
  const rackG = new THREE.Group();
  rackG.name = 'rackGroup';
  const rack = rack389();
  rackG.add(rack, cup389());
  g.add(rackG);

  // ── 편심 축 묶음(편심 원판·크랭크·손잡이 꼭지가 함께 돎) ──
  const axis = new THREE.Group();
  axis.name = 'eccAxis';
  axis.position.set(K389.S[0], K389.S[1], 0);
  const { shaft, disc, crank, knob } = crankParts389(steel(), wood(0x7a5a3a));
  axis.add(shaft, disc, crank, knob);
  g.add(axis);

  // ── 두 걸쇠 ──
  const lift = liftPawl389();
  g.add(lift);
  const stop = stopPawl389();
  stop.position.set(K389.Q[0], K389.Q[1], 0);
  const pin = pivotPin389(steel());
  pin.position.set(K389.Q[0], K389.Q[1], 0);
  g.add(stop, pin);

  // ── 회전 화살표 · 이름표 ──
  const arrow = rotArrow(0.18, true);
  arrow.position.set(0.8, 1.55, 0.3);
  g.add(arrow);
  g.add(
    leaderTo(tag('래칫 기둥(랙)', v(-1.1, 2.6, 0.3)), 'rack'),
    leaderTo(tag('받침 기둥', v(-1.1, 1.1, 0.3)), 'column'),
    leaderTo(tag('편심', v(1.15, 1.5, 0.3)), 'eccentric'),
    leaderTo(tag('들어 올리는 걸쇠', v(1.35, 2.42, 0.3)), 'liftPawl'),
    leaderTo(tag('멈춤 걸쇠(멈추개)', v(1.35, 2.88, 0.3)), 'stopPawl'),
    leaderTo(tag('손잡이', v(1.15, 1.05, 0.3)), 'crank'),
    leaderTo(tag('머리 받침', v(-1.0, 3.15, 0.3)), 'cup')
  );

  // ── 자세: 닫힌 식·표로 매번 다시 계산 ──
  let st: State389 = state389(0);
  const apply = (): void => {
    st = state389(t);
    axis.rotation.z = st.theta;
    lift.position.set(st.E[0], st.E[1], 0);
    lift.rotation.z = st.psi;
    stop.rotation.z = st.phi;
    rackG.position.set(0, K389.RACK_Y0 + st.Yr, 0);
    arrow.visible = st.phase === 'lift';
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.05, 1.8, 4.7], target: [-0.05, 1.72, 0] },
    notes: () => [
      { label: '단계', value: st.phase === 'lift' ? '들어 올림' : '손으로 걸쇠를 젖히고 내림' },
      { label: '올라간 높이', value: st.Yr.toFixed(3) },
      { label: '들어 올리는 걸쇠', value: st.pushing ? '이를 밂' : '비탈을 타고 내려감' },
      { label: '멈춤 걸쇠', value: st.phi / DEG > 135.8 ? '이 밑에 걸림(받침)' : '비탈에 들림' },
      { label: '메모', value: '손잡이로 편심을 돌리면 띠쇠 끝(아래 걸쇠)이 이 아랫면을 받쳐 한 바퀴에 한 이씩 밀어 올리고, 내려가는 동안에는 위 걸쇠(멈추개)가 랙을 받친다. 두 걸쇠는 무게로 이에 기대어 비탈을 타고 들렸다 딸깍 떨어진다' },
      { label: '메모', value: '랙이 위로만 가므로 세 번 올린 뒤 손으로 걸쇠를 젖혀 내린다(판화에 없음). 손잡이도 판화에 없어 더했다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
