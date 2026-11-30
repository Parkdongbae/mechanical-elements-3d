// 347 원판 기관(단면) — 27° 기운 원판이 뒤뚱거리며 원뿔 머리에 한 줄로 닿고, 막대 끝이 플라이휠을 끈다(통 앞 반쪽 단면).
// 설계표 docs/mm507-sheets/347.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { bearing347, casing347, crankGroup347, K347, moveSteamDots347, rodGroup347, saddle347, state347, steamDots347, steamFan347, steamPipe347, updateSteam347 } from '../kit/k347';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const word = (f: number): string => (f < 0.34 ? '막 들어와 좁게 찬다' : f < 0.67 ? '반쯤 펼쳐진다' : '거의 한 바퀴 찬다');

export default function buildM347(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(displayStand());
  g.add(casing347(), saddle347(), bearing347());

  const crank = crankGroup347();
  const rod = rodGroup347();
  g.add(crank, rod);

  // 증기(이해를 돕는 단순화): 관 둘 + 원판 앞·뒷면 쐐기 방(흰색 = 들어온 증기, 옅은 회색 = 밀려 나가는 증기) + 관 속 점
  const pipeIn = steamPipe347(true);
  const pipeOut = steamPipe347(false);
  const dotsIn = steamDots347(true);
  const dotsOut = steamDots347(false);
  const fans = { sf: steamFan347('steamFront', true), ef: steamFan347('exhaustFront', false), sb: steamFan347('steamBack', true), eb: steamFan347('exhaustBack', false) };
  g.add(pipeIn, pipeOut, ...dotsIn, ...dotsOut, fans.sf, fans.ef, fans.sb, fans.eb);
  let fill = { front: 0, back: 0 };

  const arrow = rotArrow(0.3, true);
  arrow.position.set(-0.44, K347.C[1], K347.C[2]);
  arrow.rotation.y = Math.PI / 2;
  g.add(arrow);

  g.add(
    leaderTo(tag('플라이휠', v(-1.0, 2.02, 0.4)), 'flywheel'),
    leaderTo(tag('활꼴 팔', v(0.22, 2.12, 0.4)), 'bow'),
    leaderTo(tag('원판 피스톤', v(1.1, 1.62, 0.4)), 'diskPiston'),
    leaderTo(tag('구면 이음', v(-1.05, 1.35, 0.4)), 'crankSocket'),
    leaderTo(tag('공 받침', v(1.2, 1.05, 0.4)), 'ball'),
    leaderTo(tag('피스톤 막대', v(-0.95, 0.45, 0.55)), 'pistonRod'),
    leaderTo(tag('원뿔 머리', v(1.15, 0.42, 0.55)), 'casing'),
    leaderTo(tag('증기 들어감', v(0.8, 2.25, 0.4)), 'steamIn'),
    leaderTo(tag('증기 나감', v(1.3, 2.02, 0.4)), 'steamOut'),
    leaderTo(tag('증기 방', v(0.05, 0.78, 0.7)), 'steamFront')
  );

  let phiNow = 0;
  const apply = (): void => {
    const st = state347(tm);
    phiNow = st.phi;
    crank.rotation.x = st.phi;
    rod.quaternion.setFromAxisAngle(st.u, K347.GAMMA);
    fill = updateSteam347(fans, st.phi);
    moveSteamDots347(dotsIn, true, tm);
    moveSteamDots347(dotsOut, false, tm);
  };
  apply();

  return {
    group: g,
    notes: () => [
      { label: '플라이휠 각', value: ((phiNow * 180) / Math.PI).toFixed(0) + '°' },
      { label: '원판 기울기', value: '27° (일정) — 기운 방향만 돈다' },
      { label: '원리', value: '원판이 두 원뿔 머리에 한 줄씩 닿은 채 뒤뚱거리고, 원판에 수직인 막대 끝이 원을 그려 플라이휠을 돌린다' },
      { label: '증기', value: '앞쪽 방 ' + word(fill.front) + ' — 원판을 밀어 기운 방향이 돎 / 뒤쪽 방 ' + word(fill.back) + ' (반 바퀴 어긋나게 번갈아)' },
      { label: '메모', value: '판화처럼 통의 앞 반쪽을 잘라 냈다(주홍 면). 원판은 제 축 둘레로 돌지 않는다. 증기 방·칸막이 생략은 이해를 돕는 단순화(흰색 = 들어온 증기, 회색 = 밀려 나가는 증기)' }
    ],
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.45, 1.85, 4.0], target: [0.1, 1.12, 0.275] }
  };
}
