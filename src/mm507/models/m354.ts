// 354 끝없는 홈 십자머리 — 원판 뒷면의 크랭크 핀이 십자머리의 8 자 닫힌 홈을 따라 돌고,
// 십자머리·왕복 막대는 위아래로만 같은 빠르기로 오르내린다(끝 ±10° 만 둥글림). 원판 각만 시간으로, 높이는 닫힌 식.
// 설계표 docs/mm507-sheets/354.md · 키트 kit/k354.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { wallBearing } from '../kit/gear6';
import { castIron, darkSteel } from '../../models/materials';
import { lathe, mesh, tubeProfile } from '../../models/parts/geom';
import { K354, crank354, crossHead354, state354 } from '../kit/k354';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export default function buildM354(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // 안내 둘(뒤판 벽걸이 축받이)
  const guideTop = wallBearing(0, 2.35, 0, 'y', 0.04);
  guideTop.name = 'guideTop';
  guideTop.children[2]!.name = 'guideTopRing';
  const guideBottom = wallBearing(0, 1.07, 0, 'y', 0.04);
  guideBottom.name = 'guideBottom';
  g.add(guideTop, guideBottom);

  const crossHeadGroup = crossHead354();
  const crankGroup = crank354();
  crankGroup.position.set(K354.C[0], K354.C[1], 0);
  g.add(crossHeadGroup, crankGroup);

  // 앞 기둥(고정) + 축받이 링
  const post = mesh(new THREE.BoxGeometry(0.06, 1.47, 0.06), castIron());
  post.name = 'frontPost';
  post.position.set(0, (0.18 + 1.65) / 2, 0.4);
  const ringGeo = lathe(tubeProfile(0.041, 0.075, 0.37, 0.43), 48);
  ringGeo.rotateX(Math.PI / 2);
  const ring = mesh(ringGeo, darkSteel());
  ring.name = 'postRing';
  ring.position.set(0, K354.C[1], 0);
  g.add(post, ring);

  const arrow = rotArrow(0.52, true);
  arrow.position.set(0, K354.C[1], 0.25);
  g.add(arrow);

  g.add(
    leaderTo(tag('십자머리', v(-1.1, 2.55, 0.3)), 'crossHead'),
    leaderTo(tag('끝없는 홈', v(-1.15, 1.95, 0.3)), 'grooveFloor'),
    leaderTo(tag('크랭크 핀', v(1.15, 2.45, 0.3)), 'crankPin'),
    leaderTo(tag('크랭크 원판', v(1.2, 1.15, 0.3)), 'diskRim'),
    leaderTo(tag('왕복 막대', v(-1.05, 0.75, 0.3)), 'rod'),
    leaderTo(tag('위 안내', v(1.05, 2.88, 0.3)), 'guideTopRing')
  );

  let theta = 0;
  let Y = 0;
  let edge = false;
  const apply = (): void => {
    const st = state354(t);
    theta = st.theta;
    Y = st.Y;
    const p = ((((theta + Math.PI / 2) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI / 2;
    const q = p > Math.PI / 2 ? Math.PI - p : p;
    edge = Math.abs(q) > Math.PI / 2 - K354.DELTA;
    crankGroup.rotation.z = theta;
    crossHeadGroup.position.set(0, K354.C[1] + Y, 0);
  };
  apply();

  return {
    group: g,
    view: { pos: [0.05, 1.7, 4.4], target: [0.05, 1.7, 0] },
    notes: () => [
      { label: '크랭크 각', value: ((((theta * 180) / Math.PI) % 360 + 360) % 360).toFixed(0) + '°' },
      { label: '막대 높이', value: Y.toFixed(3) },
      { label: '막대 속도', value: edge ? '방향 바뀜' : '일정 0.268' },
      { label: '원리', value: '홈을 8 자로 굽혀 크랭크 핀이 원을 돌아도 막대는 같은 빠르기로 오르내린다' },
      { label: '93 과 비교', value: '곧은 홈(93)은 가운데에서 빠르고 끝에서 느리다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
