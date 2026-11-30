// 376 동물 밟개 바퀴 — 말이 바퀴 안 왼쪽 바닥을 걸어 오르려 하면 무게가 한쪽에 실려 바퀴가 반시계로 돌고,
// 바닥이 발밑에서 뒤로 빠져 말은 제자리에서 걷는다(몸은 고정, 다리만 위상 표대로). 설계표 docs/mm507-sheets/376.md · 키트 kit/k376.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { zTube } from '../kit/k336';
import { horse376, K376, state376, wheel376, type Legs376, type State376 } from '../kit/k376';
import { castIron } from '../../models/materials';
import { mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export default function buildM376(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // 굴대 보스(고정) — 뒤판 앞면에 붙어 굴대(0.06)를 받는 관, 구멍 0.062
  const boss = mesh(zTube(0.062, 0.15, -0.3, -0.21, 0.004, 40), castIron());
  boss.name = 'axleBoss';
  boss.position.set(K376.O[0], K376.O[1], 0);
  g.add(boss);

  // 바퀴(반시계로 돎) · 말(제자리 걷기)
  const wheel = wheel376();
  const horse = horse376();
  const legs = horse.userData.legs as Legs376;
  g.add(wheel, horse);

  // 회전 화살표(반시계)
  const arrow = rotArrow(0.3, true);
  arrow.position.set(1.62, 2.55, 0.42);
  g.add(arrow);

  // 이름표 4 — 이름표 표의 자리·leaderTo 대상 그대로
  g.add(
    leaderTo(tag('밟개 바퀴', v(1.55, 3.05, 0.5)), 'rim'),
    leaderTo(tag('말', v(-1.75, 2.55, 0.5)), 'horseBody'),
    leaderTo(tag('바큇살 틀', v(1.7, 0.55, 0.5)), 'spokeB1'),
    leaderTo(tag('굴대 통', v(-1.7, 0.5, 0.5)), 'hub')
  );

  let st: State376 = state376(0);
  const apply = (): void => {
    st = state376(t);
    wheel.rotation.z = st.theta;
    for (const k of ['FN', 'FF', 'HN', 'HF'] as const) {
      const L = st.legs[k];
      const leg = legs[k];
      leg.group.rotation.z = leg.b0 + L.beta;
      leg.knee.rotation.z = L.kappa;
    }
  };
  apply();

  const degTxt = (): string => {
    const d = ((((st.theta * 180) / Math.PI) % 360) + 360) % 360;
    return d.toFixed(0) + '°';
  };

  return {
    group: g,
    notes: () => [
      { label: '바퀴', value: '26.4 초에 한 바퀴(반시계)' },
      { label: '걸음', value: '1 초에 한 걸음, 바퀴 13.6° 마다' },
      { label: '바퀴 각', value: degTxt() },
      {
        label: '메모',
        value: '말이 바퀴 안 한쪽 바닥을 걸어 오르려 하면 무게가 바퀴 가운데보다 한쪽에 실려 바퀴가 돌고, 바닥이 발밑에서 뒤로 빠져 말은 늘 같은 자리에서 걷는다. 이 회전으로 나룻배의 외륜 같은 것을 돌렸다'
      },
      {
        label: '메모',
        value: '옛날에는 턴스핏 개가 이런 작은 바퀴 안에서 걸으며 고기 꼬챙이를 돌렸다. 판화의 격자 막대는 말 앞에 그려져 있으나 말이 갇히지 않게 바퀴 뒤 면에 두었고, 받침이 없어 굴대를 뒤판에 끼웠다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    },
    view: { pos: [1.0, 1.9, 5.6], target: [0, 1.65, 0.1] }
  };
}
