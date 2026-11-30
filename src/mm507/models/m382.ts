// 382 높이·방향 조절 거울 받침대 — 기둥 옆 멈춤 나사를 풀면 줄기가 소켓 안에서 오르내리고 돈다. 조이면 나사 끝이 줄기를 눌러 붙든다.
// 줄기 꼭대기 경첩의 나사를 풀면 거울 틀이 기울고, 조이면 그 기울기로 멈춘다. 세 조절을 한 주기에 차례로(풀기 → 움직이기 → 조이기) 보이고 거꾸로 되돌린다.
// 설계표 docs/mm507-sheets/382.md · 키트 kit/k382.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { K382, pillar382, screwA382, state382, stemGroup382, type State382 } from '../kit/k382';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;

export default function buildM382(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 받침·기둥(고정) ──
  const { base, pillar } = pillar382();
  g.add(base, pillar);

  // ── 기둥 나사(소켓 오른쪽 구멍에 꽂힘) ──
  const sa = screwA382();
  sa.group.name = 'screwAGroup';
  g.add(sa.group);

  // ── 줄기 그룹(줄기·눈금·경첩·핀·나사 B·거울) ──
  const stem = stemGroup382();
  g.add(stem.group);

  // ── 이름표 ──
  g.add(
    leaderTo(tag('받침', v(-0.95, 0.4, 0.75)), 'base'),
    leaderTo(tag('기둥', v(-0.85, 0.95, 0.45)), 'pillar'),
    leaderTo(tag('기둥 나사', v(0.95, 0.85, 0.45)), 'screwA'),
    leaderTo(tag('줄기', v(-0.95, 1.5, 0.45)), 'stem'),
    leaderTo(tag('경첩', v(1.0, 1.85, 0.5)), 'yoke'),
    leaderTo(tag('경첩 나사', v(-1.05, 2.1, 0.5)), 'screwB'),
    leaderTo(tag('거울 틀', v(1.05, 2.55, 0.3)), 'frame')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State382 = state382(0);
  const apply = (): void => {
    st = state382(t);
    stem.group.position.set(0, st.h, K382.AXIS_Z);
    stem.group.rotation.y = st.psi;
    stem.mirror.rotation.x = st.phi;
    sa.group.position.set(K382.SCREW_A_TIP + K382.SCREW_A_OUT * st.sA, K382.SCREW_A_Y, K382.AXIS_Z);
    sa.group.rotation.x = 720 * DEG * st.sA;
    stem.screwB.position.x = -K382.SCREW_B_OUT * st.sB;
    stem.screwB.rotation.x = -540 * DEG * st.sB;
  };
  apply();

  const deg = (r: number): number => r / DEG;
  return {
    group: g,
    view: { pos: [0.8, 1.7, 5.5], target: [0.0, 1.52, 0.35] },
    notes: () => [
      { label: '높이', value: '+' + st.h.toFixed(3) },
      { label: '좌우 방향', value: deg(st.psi).toFixed(1) + '°' },
      { label: '기울기', value: deg(st.phi).toFixed(1) + '°' },
      { label: '기둥 멈춤 나사', value: st.sA > 0.01 ? '풀림' : '조임' },
      { label: '경첩 멈춤 나사', value: st.sB > 0.01 ? '풀림' : '조임' },
      { label: '메모', value: '기둥 나사를 풀면 줄기가 구멍 안에서 오르내리고 돈다. 조이면 나사 끝이 줄기를 눌러 붙든다. 경첩 나사를 풀어 기울기를 바꾸고 다시 조인다. 사진기 받침대도 같다' },
      { label: '메모', value: '깊이에 맞추려고 받침을 판화보다 작게 그렸다. 판화처럼 거울 뒷면이 앞을 본다. 나사가 풀린 동안 붙드는 손은 그리지 않았다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
