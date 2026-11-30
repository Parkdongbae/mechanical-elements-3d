// 364 직각 축 간헐 회전 — 왼쪽 작은 바퀴(구동)의 마찰 롤러가 3 시 자리에서 큰 바퀴(세로 축) 둘레의 홈에 들어가 비스듬한 부분을 밀면
// 큰 바퀴가 30° 돌고, 롤러가 곧은 부분에 끼여 있는 동안은 잠겨 쉰다. 작은 바퀴 각 하나만 입력, 큰 바퀴 각은 닫힌 식.
// 설계표 docs/mm507-sheets/364.md · 키트 kit/k364.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { K364, drumRibs364, driveWheel364, state364, type State364 } from '../kit/k364';
import { brass, castIron, darkSteel, steel } from '../../models/materials';
import { lathe, merge, mesh, tubeProfile } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** y 축 둘레 관(반지름 안·바깥, y0~y1) */
function yTube(rIn: number, rOut: number, y0: number, y1: number, cx: number, cz: number): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, y0, y1), 48);
  g.translate(cx, 0, cz);
  return g;
}

export default function buildM364(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const [WX, WY] = K364.W;

  // ── 작은 바퀴 축(뒤판에서 나옴, 바퀴와 함께 돎) ──
  const axle = shaftZ(WX, WY, 0.33, 0.04);
  (axle.children[0] as THREE.Mesh).name = 'wheelAxle';
  g.add(axle);

  // ── 구동 바퀴 묶음 ──
  const drive = driveWheel364();
  drive.position.set(WX, WY, K364.ZC);
  g.add(drive);

  // ── 세로 축 묶음 ──
  const drum = new THREE.Group();
  drum.name = 'drumGroup';
  drum.position.set(K364.XD, 0, K364.ZC);
  const shaftGeo = lathe(
    [
      [0, 0.36],
      [0.05, 0.36],
      [0.05, 2.42],
      [0.08, 2.42],
      [0.08, 2.46],
      [0, 2.46]
    ],
    48
  );
  const vShaft = mesh(shaftGeo, steel());
  vShaft.name = 'verticalShaft';
  const coreGeo = lathe(
    [
      [0.05, 1.15],
      [0.3, 1.15],
      [0.3, 1.19],
      [0.44, 1.19],
      [0.44, 1.71],
      [0.3, 1.71],
      [0.3, 1.75],
      [0.05, 1.75],
      [0.05, 1.15]
    ],
    64
  );
  const core = mesh(coreGeo, darkSteel());
  core.name = 'drumCore';
  const ribs = drumRibs364();
  drum.add(vShaft, core, ribs);
  g.add(drum);

  // ── 발받침(주철) + 부시(놋쇠) ──
  const foot = mesh(box(K364.XD - 0.12, K364.XD + 0.12, 0.18, 0.36, K364.ZC - 0.12, K364.ZC + 0.12), castIron());
  foot.name = 'footBearing';
  const bush = mesh(yTube(0.052, 0.08, 0.36, 0.4, K364.XD, K364.ZC), brass());
  bush.name = 'footBushing';
  g.add(foot, bush);

  // ── 위 축받이: 뒤판에서 나온 팔 + 고리 ──
  const bracketGeo = merge([box(K364.XD - 0.06, K364.XD + 0.06, 2.3, 2.4, -0.3, 0.18), yTube(0.052, 0.1, 2.28, 2.42, K364.XD, K364.ZC)]);
  const bracket = mesh(bracketGeo, castIron());
  bracket.name = 'topBracket';
  g.add(bracket);

  // ── 회전 화살표(작은 바퀴 반시계) · 이름표 일곱 ──
  const arrow = rotArrow(0.18, true);
  arrow.position.set(WX, 2.05, 0.4);
  g.add(arrow);
  g.add(
    leaderTo(tag('구동 바퀴', v(-1.45, 2.25, 0.8)), 'driveWheel'),
    leaderTo(tag('바퀴 축', v(-1.62, 1.5, 0.8)), 'wheelAxle'),
    leaderTo(tag('마찰 롤러', v(-1.45, 0.8, 0.8)), 'roller0'),
    leaderTo(tag('세로 축', v(0.85, 2.55, 0.8)), 'verticalShaft'),
    leaderTo(tag('비스듬한 홈', v(1.05, 1.95, 0.8)), 'drumRibs'),
    leaderTo(tag('큰 바퀴', v(1.1, 1.05, 0.8)), 'drumCore'),
    leaderTo(tag('축받이', v(0.95, 0.4, 0.8)), 'footBearing')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State364 = state364(0);
  const apply = (): void => {
    st = state364(t);
    drive.rotation.z = st.thetaW;
    axle.rotation.z = st.thetaW;
    drum.rotation.y = st.psi;
  };
  apply();

  const deg = (r: number): number => r / DEG;
  const mod = (a: number, m: number): number => ((a % m) + m) % m;
  return {
    group: g,
    view: { pos: [-0.8, 2.0, 4.9], target: [-0.2, 1.4, 0.275] },
    notes: () => [
      { label: '작은 바퀴', value: mod(deg(st.thetaW), 360).toFixed(0) + '°' },
      { label: '큰 바퀴', value: mod(deg(st.psi), 360).toFixed(1) + '°' },
      { label: '상태', value: Math.abs(deg(st.alpha)) < 15 ? '롤러가 비스듬한 부분을 밂' : '곧은 부분에 끼여 쉼' },
      { label: '메모', value: '작은 바퀴가 계속 돌면 3 시 자리를 지나는 롤러가 큰 바퀴의 홈에 들어가 비스듬한 부분을 밀어 한 칸(30°) 돌리고, 곧은 부분을 지나는 동안은 큰 바퀴가 잠겨 쉰다' },
      { label: '메모', value: '판화 비율대로면 큰 바퀴가 쉬지 않아 홈을 곧은 부분·비스듬한 부분·곧은 부분으로 나눴다. 깊이 한계로 큰 바퀴를 줄이고 작은 바퀴를 조금 키웠다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
