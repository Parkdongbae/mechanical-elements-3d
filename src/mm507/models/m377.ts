// 377 사람이 밟는 디딜 방아 바퀴(밟개 바퀴) — 둘레의 디딤판을 사람이 한 칸씩 밟아 오르면 무게로 통이 돌고, 같은 굴대의 톱니바퀴가 함께 돈다.
// 통 각만 시간표(12°/s, 시계), 발 위상과 무릎은 닫힌 식(코사인 법칙). 설계표 docs/mm507-sheets/377.md · 키트 kit/k377.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { zRod, zTube } from '../kit/k336';
import { K377, drum377, pedestalGeo377, person377, plankGeo377, posePerson377, state377, type State377 } from '../kit/k377';
import { castIron, steel, wood } from '../../models/materials';
import { mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const [OX, OY] = K377.O;

export default function buildM377(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 고정부: 뒤 보스 · 앞 받침대 · 손잡이 막대 · 비스듬한 판자 ──
  const boss = mesh(zTube(0.062, 0.15, -0.302, -0.24, 0.002), castIron());
  boss.name = 'axleBoss';
  boss.position.set(OX, OY, 0);
  g.add(boss);

  const pedestal = mesh(pedestalGeo377(), castIron());
  pedestal.name = 'pedestal';
  g.add(pedestal);

  const rail = mesh(zRod(0.03, -0.31, 0.54, 0, 0.002, 24), steel());
  rail.name = 'handRail';
  rail.position.set(K377.RAIL[0], K377.RAIL[1], 0);
  g.add(rail);

  const plankMat = wood(0x9a7a50).clone();
  plankMat.transparent = true;
  plankMat.opacity = 0.45;
  plankMat.depthWrite = false;
  const plank = mesh(plankGeo377(), plankMat);
  plank.name = 'plank';
  g.add(plank);
  const plankBase = mesh(new THREE.BoxGeometry(0.2, 0.044, 0.12), wood(0x9a7a50));
  plankBase.name = 'plankBase';
  plankBase.position.set(1.8, 0.2, 0.49);
  g.add(plankBase);

  // ── 도는 통(굴대·디딤판·톱니바퀴) ──
  const drumG = drum377();
  drumG.position.set(OX, OY, 0);
  g.add(drumG);

  // ── 사람 ──
  const person = person377();
  g.add(person.group);

  // ── 회전 화살표 · 이름표 ──
  const arrow = rotArrow(0.22, false);
  arrow.position.set(0.85, 0.45, 0.4);
  g.add(arrow);
  g.add(
    leaderTo(tag('디딤판', v(-1.62, 2.5, 0.5)), 'treads'),
    leaderTo(tag('밟개 바퀴', v(-0.55, 3.05, 0.4)), 'drum'),
    leaderTo(tag('사람', v(2.05, 1.15, 0.3)), 'personBody'),
    leaderTo(tag('톱니바퀴', v(-1.5, 0.4, 0.75)), 'gear'),
    leaderTo(tag('손잡이 막대', v(0.85, 3.0, 0.5)), 'handRail'),
    leaderTo(tag('받침대', v(-0.35, 0.05, 0.85)), 'pedestal')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State377 = state377(0);
  const apply = (): void => {
    st = state377(t);
    drumG.rotation.z = -st.theta;
    posePerson377(person, st);
  };
  apply();

  return {
    group: g,
    view: { pos: [-1.0, 2.2, 5.4], target: [0.15, 1.45, 0.15] },
    notes: () => [
      { label: '바퀴', value: '30 초에 한 바퀴(시계)' },
      { label: '디딤판', value: '12° 간격, 1 초에 한 칸' },
      { label: '걸음', value: '발 하나가 2 초에 두 칸 오름' },
      { label: '메모', value: '사람이 손잡이 막대를 잡고 둘레의 디딤판을 계단처럼 밟아 오르면, 무게가 한쪽에 실려 바퀴가 돌고 사람은 제자리에서 계속 오른다. 같은 굴대의 톱니바퀴로 방아를 돌리거나 물을 퍼 올린다' },
      { label: '메모', value: '감옥에서 죄수를 일하게 하는 데 쓰였고, 중국에서 비롯되어 논에 물을 대는 데 지금도 쓴다. 전시 깊이 안에 넣으려고 통의 축을 앞뒤로 두고 사람을 통 옆에 세웠다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
