// 350 홈 레버 왕복 운동 — 위 핀은 고정, 아래 핀(빨간 미끄럼 토막)이 수평으로 오가면 홈 레버가 위 핀을 받침 삼아 기울고,
// 레버 축이 달린 가로 막대가 안내 a 속에서 0.345 배만큼 같은 쪽으로 왕복한다. 8 초 주기.
// 설계표 docs/mm507-sheets/350.md · 키트 kit/k350.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { brass, castIron, darkSteel, paint, steel } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';
import { K350, guide350, lever350, post350, state350, type State350 } from '../kit/k350';
import { zExt, zRod } from '../kit/k326';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 상자 x0..x1, y0..y1, z0..z1 */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.name = name;
  return m;
}

/** 핀 그룹(원점 = (x, y, 0), 몸통 z0~0.112 은 name, 머리 반지름 0.05 z 0.112~0.127) */
function pin(name: string, z0: number): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(zRod(0.03, z0, 0.112, 0.003, 0), steel());
  body.name = name;
  g.add(body, mesh(zRod(0.05, 0.112, 0.127, 0.002, 0.002, 32), steel()));
  return g;
}

export default function buildM350(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 고정: 안내 a 둘 ──
  g.add(guide350(-1.22, 'guideL'), guide350(1.22, 'guideR'));

  // ── 막대 묶음(위치 (dx,0,0)): 가로 막대 + 기둥 + 레버 축 핀 ──
  const barGroup = new THREE.Group();
  barGroup.name = 'barGroup';
  const crossBar = box(-1.994, 1.306, 0.93, 1.07, -0.05, 0.05, brass(), 'crossBar');
  const mark = box(0.25, 0.35, 0.985, 1.015, 0.05, 0.054, paint(0xf2b619), 'barMark');
  mark.castShadow = false;
  const post = mesh(zExt(post350(), -0.05, 0.05, 0.002), brass());
  post.name = 'barPost';
  const pivot = pin('pivotPin', 0.048);
  pivot.position.set(K350.P0, K350.PIVOT_Y, 0);
  barGroup.add(crossBar, mark, post, pivot);
  g.add(barGroup);

  // ── 레버(밝은 노랑, 위치 (xP, 1.52, 0), rotation.z = −φ) ──
  const lever = mesh(zExt(lever350(), 0.07, 0.11, 0.002, 24), paint(0xe2b85c));
  lever.name = 'lever';
  g.add(lever);

  // ── 위 핀(고정): 뒤판 보스 + 핀 ──
  const boss = mesh(zRod(0.07, -0.3, -0.2, 0, 0, 40), castIron());
  boss.name = 'upperBoss';
  boss.position.set(K350.U[0], K350.U[1], 0);
  const upper = pin('upperPin', -0.205);
  upper.position.set(K350.U[0], K350.U[1], 0);
  g.add(boss, upper);

  // ── 아래 핀 구동: 레일(고정) + 빨간 미끄럼 토막 + 아래 핀 ──
  g.add(box(-1.1, 1.13, 0.66, 0.74, -0.3, -0.1, darkSteel(), 'driveRail'));
  const block = box(-0.08, 0.08, 0.74, 0.86, -0.2, 0.03, paint(0xc0392b), 'driveBlock');
  block.position.set(0, 0.8, -0.085);
  g.add(block);
  const lower = pin('lowerPin', 0.025);
  g.add(lower);

  // ── 수평 점선(뒤판 앞면 위) ──
  const dashes: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 20; k++) dashes.push(new THREE.BoxGeometry(0.06, 0.018, 0.003).translate(-0.93 + 0.1 * k, 0.8, -0.2985));
  const dash = mesh(merge(dashes), paint(0x444444));
  dash.name = 'dashLine';
  dash.castShadow = false;
  g.add(dash);

  // ── 이름표 여섯(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('홈 레버', v(-1.55, 2.35, 0.3)), 'lever'),
    leaderTo(tag('위 핀(고정)', v(1.2, 2.55, 0.3)), 'upperPin'),
    leaderTo(tag('레버 축', v(-1.55, 1.8, 0.3)), 'pivotPin'),
    leaderTo(tag('가로 막대', v(1.45, 1.55, 0.3)), 'crossBar'),
    leaderTo(tag('안내 a', v(-1.7, 0.55, 0.4)), 'guideL'),
    leaderTo(tag('아래 핀', v(0.55, 0.4, 0.5)), 'lowerPin')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State350 = state350(0);
  const apply = (): void => {
    st = state350(t);
    barGroup.position.x = st.dx;
    lever.position.set(st.xP, K350.PIVOT_Y, 0);
    lever.rotation.z = -st.phi;
    block.position.x = st.xL;
    lower.position.set(st.xL, K350.LOW_Y, 0);
  };
  apply();

  return {
    group: g,
    view: { pos: [0.3, 1.9, 5.2], target: [0, 1.28, 0] },
    notes: () => [
      { label: '아래 핀 위치', value: st.xL.toFixed(3) },
      { label: '막대 이동', value: st.dx.toFixed(3) },
      { label: '이동 비', value: '막대 / 아래 핀 = 0.345 (닮은 삼각형)' },
      { label: '레버 기울기', value: ((st.phi * 180) / Math.PI).toFixed(1) + '°' },
      { label: '원리', value: '위 핀은 고정, 아래 핀이 수평으로 움직이면 레버가 위 핀을 받침 삼아 기울고, 레버 축에 달린 막대가 안내 a 속에서 가로로 왕복한다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
