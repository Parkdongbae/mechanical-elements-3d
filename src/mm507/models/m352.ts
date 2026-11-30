// 352 중국식 윈들러스(다른 배열) — 굵은 통과 가는 통에 줄을 반대로 감고, 고정 도르래 둘을 거쳐 가운데 움직도르래(추)에 V 자로 건다.
// 줄은 비스듬한 세로 평면 Π(위에서 23.96° 돌아감) 위에 놓인다. 통이 한 바퀴 돌면 추는 0.385 만 오른다.
// 설계표 docs/mm507-sheets/352.md · 부품·시간표는 kit/k352
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Rope, displayStand, leaderTo, rotArrow, tag } from '../kit';
import { K352, aFrame352, barrel352, hangPulley352, ropePath352, sheave352, state352 } from '../kit/k352';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = 180 / Math.PI;

export default function buildM352(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ── A 자 틀(고정) ──
  g.add(aFrame352());

  // ── 통 묶음 ──
  const barrel = barrel352();
  barrel.name = 'barrel';
  barrel.position.set(0, K352.AXIS_Y, K352.AXIS_Z);
  g.add(barrel);

  // ── 고정 도르래 둘(평면 Π 에 맞춰 돌려 단다) ──
  const mkHang = (name: string, pos: readonly [number, number, number]): { grp: THREE.Group; wheel: THREE.Object3D } => {
    const grp = hangPulley352();
    grp.name = name + 'Hang';
    grp.position.set(pos[0], pos[1], pos[2]);
    grp.rotation.y = K352.PSI;
    const wheel = grp.userData.wheel as THREE.Object3D;
    wheel.name = name;
    wheel.children[0]!.name = name + 'Rim';
    return { grp, wheel };
  };
  const L = mkHang('pulleyL', K352.PL);
  const R = mkHang('pulleyR', K352.PR);
  g.add(L.grp, R.grp);

  // ── 움직도르래 + 추 ──
  const sheaveGroup = sheave352();
  sheaveGroup.name = 'sheaveGroup';
  sheaveGroup.rotation.y = K352.PSI;
  const sheaveWheel = sheaveGroup.userData.wheel as THREE.Object3D;
  g.add(sheaveGroup);

  // ── 줄 ──
  const rope = new Rope(0.025);
  rope.group.name = 'rope';
  g.add(rope.group);

  // ── 화살표: 감는 동안 ccw(축 오른쪽 끝에서 보아), 푸는 동안 cw ──
  const arrowWind = rotArrow(0.3, true);
  const arrowUnwind = rotArrow(0.3, false);
  for (const a of [arrowWind, arrowUnwind]) {
    a.rotation.y = Math.PI / 2;
    a.position.set(-1.3, K352.AXIS_Y, K352.AXIS_Z);
    g.add(a);
  }

  // ── 이름표 7개(이름표 표대로) ──
  g.add(
    leaderTo(tag('큰 통', v(-1.4, 1.3, 0.6)), 'drumBig'),
    leaderTo(tag('작은 통', v(1.35, 1.3, 0.6)), 'drumSmall'),
    leaderTo(tag('손잡이 막대', v(-1.25, 0.55, 0.6)), 'handspikes'),
    leaderTo(tag('고정 도르래', v(-1.2, 2.93, 0.6)), 'pulleyLRim'),
    leaderTo(tag('움직도르래', v(1.25, 2.4, 0.6)), 'sheaveBRim'),
    leaderTo(tag('추', v(1.3, 1.85, 0.6)), 'weight'),
    leaderTo(tag('줄', v(1.3, 2.95, 0.6)), 'ropeStrand')
  );

  let t = 0;
  let st = state352(0);
  let named = false;
  const pose = (): void => {
    st = state352(t);
    barrel.rotation.x = st.beta;
    L.wheel.rotation.z = 2.2 * st.beta;
    R.wheel.rotation.z = 1.0 * st.beta;
    sheaveGroup.position.set(0, st.yb, K352.Z_SHEAVE);
    sheaveWheel.rotation.z = -2.6667 * st.beta;
    rope.setPath(ropePath352(st.yb));
    if (!named) {
      rope.group.children[0]!.name = 'ropeStrand';
      named = true;
    }
    const winding = Math.sin((Math.PI * t) / 8) >= 0;
    arrowWind.visible = winding;
    arrowUnwind.visible = !winding;
  };
  pose();

  return {
    group: g,
    view: { pos: [0, 1.72, 4.9], target: [0, 1.72, 0.3] },
    notes: () => {
      const winding = Math.sin((Math.PI * t) / 8) >= 0;
      return [
        { label: '단계', value: winding ? '감는 중(올림)' : '푸는 중(내림)' },
        { label: '통 각', value: (st.beta * DEG).toFixed(0) + '°' },
        { label: '추 높이', value: '+' + (st.yb - 1.62).toFixed(3) },
        { label: '원리', value: '굵은 통이 감는 길이 − 가는 통이 푸는 길이 = 줄이 짧아지는 길이(한 바퀴 0.754). 그 절반쯤만 추가 오른다' },
        { label: '메모', value: '윈들러스 원본과 같은 차동 방식. 줄이 고정 도르래 둘을 거쳐 V 자로 추를 단다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      pose();
    }
  };
}
