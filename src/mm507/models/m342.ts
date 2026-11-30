// 342 옛 대기압 빔 양수 기관 — 빔이 벽 위에서 시소처럼 흔들리고, 양 끝 아치 머리(받침점이 원점인 호)에 사슬이 감기고 풀리며
// 피스톤 막대와 펌프 막대를 곧게 당긴다. 빔 각만 시간표, 나머지는 닫힌 식. 설계표 docs/mm507-sheets/342.md · 키트 kit/k342.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { markPin } from '../kit/mm';
import { brass, castIron, ghost, paint, steel, wood } from '../../models/materials';
import { circlePath, lathe, merge, mesh, rodProfile, shapeFrom, stadiumShape, tubeProfile, type V2 } from '../../models/parts/geom';
import { zExt, zRod, zTube } from '../kit/k336';
import { K342, arch342, bearing342, chainLink342, chainPoint342, state342, type State342 } from '../kit/k342';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const ZB = K342.ZB;

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

export default function buildM342(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const frameMat = paint(0x5b6e7a);

  // ── 벽 · 건물 들보(고정) ──
  const wall = mesh(boxGeo(-0.3, 0.3, 0.18, 2.03, -0.2, 0.5), paint(0x9a8f80));
  wall.name = 'wall';
  const houseBeam = mesh(boxGeo(-1.95, 1.95, 1.96, 2.14, -0.28, -0.16), wood());
  houseBeam.name = 'houseBeam';
  g.add(wall, houseBeam);

  // ── 베어링 둘(벽 위) ──
  const bearingBack = mesh(zExt(bearing342(), -0.08, 0.04), frameMat);
  bearingBack.name = 'bearingBack';
  const bearingFront = mesh(zExt(bearing342(), 0.26, 0.38), frameMat);
  bearingFront.name = 'bearingFront';
  g.add(bearingBack, bearingFront);

  // ── 빔 묶음(원점 F, 흔들림) ──
  const beamGroup = new THREE.Group();
  beamGroup.name = 'beamGroup';
  beamGroup.position.set(K342.F[0], K342.F[1], 0);
  markPin(beamGroup, [0, 0, 0]);
  const gudgeon = mesh(merge([zRod(0.05, -0.08, 0.38, 0, 0, 40), zTube(0.048, 0.08, 0.04, 0.093, 0, 40), zTube(0.048, 0.08, 0.207, 0.26, 0, 40)]), steel());
  gudgeon.name = 'gudgeon';
  const bodyShape = shapeFrom([[-1.42, -0.07], [0, -0.11], [1.42, -0.07], [1.42, 0.07], [0, 0.11], [-1.42, 0.07]]);
  bodyShape.holes.push(circlePath(0, 0, 0.052));
  const beam = mesh(zExt(bodyShape, 0.092, 0.208), wood());
  beam.name = 'beam';
  const archL = mesh(arch342(152 * DEG, 200 * DEG), wood());
  archL.name = 'archL';
  const archR = mesh(arch342(-20 * DEG, 28 * DEG), wood());
  archR.name = 'archR';
  const kingPost = mesh(zExt(shapeFrom([[-0.06, 0.1], [0.06, 0.1], [0.06, 0.7], [0, 0.78], [-0.06, 0.7]]), 0.094, 0.21), wood());
  kingPost.name = 'kingPost';
  beamGroup.add(gudgeon, beam, archL, archR, kingPost);

  const brace = (name: string, a: V2, b: V2, z0: number, z1: number): void => {
    const m = mesh(zExt(stadiumShape(a[0], a[1], b[0], b[1], 0.025), z0, z1, 0, 16), steel());
    m.name = name;
    beamGroup.add(m);
  };
  brace('braceL1', [0, 0.7], [-1.362, -0.365], 0.21, 0.24);
  brace('braceR1', [0, 0.7], [1.362, -0.365], 0.21, 0.24);
  brace('braceL2', [-1.307, 0.528], [-0.6, 0.095], 0.06, 0.09);
  brace('braceR2', [1.307, 0.528], [0.6, 0.095], 0.06, 0.09);

  const lugGeo = boxGeo(-0.04, 0.04, -0.03, 0.03, 0.12, 0.18);
  const lugL = mesh(lugGeo, steel());
  lugL.name = 'lugL';
  lugL.position.set(-1.3595, 0.6339, 0);
  lugL.rotation.z = 155 * DEG;
  const lugR = mesh(lugGeo.clone(), steel());
  lugR.name = 'lugR';
  lugR.position.set(1.3595, 0.6339, 0);
  lugR.rotation.z = 25 * DEG;
  markPin(lugL, [0, 0, 0]);
  markPin(lugR, [0, 0, 0]);
  beamGroup.add(lugL, lugR);
  g.add(beamGroup);

  // ── 사슬 2: 고리 하나하나가 메시 ──
  const linkGeo = chainLink342();
  const chainL: THREE.Mesh[] = [];
  const chainR: THREE.Mesh[] = [];
  for (let k = 0; k < K342.NL; k++) {
    const m = mesh(linkGeo, steel());
    m.name = `chainL_${k}`;
    m.rotation.order = 'ZXY';
    chainL.push(m);
    g.add(m);
  }
  for (let k = 0; k < K342.NR; k++) {
    const m = mesh(linkGeo, steel());
    m.name = `chainR_${k}`;
    m.rotation.order = 'ZXY';
    chainR.push(m);
    g.add(m);
  }

  // ── 왼쪽: 열린 실린더·피스톤 ──
  const cylL = new THREE.Group();
  cylL.position.set(-1.5, 0, ZB);
  const cylinder = mesh(lathe(tubeProfile(0.33, 0.36, 0.26, 1.07), 64), ghost(0x9fb4c8, 0.35));
  cylinder.castShadow = false;
  cylinder.name = 'cylinder';
  const cylBottom = mesh(lathe(rodProfile(0.38, 0.18, 0.26, 0, 0.008), 64), castIron());
  cylBottom.name = 'cylBottom';
  const cylRim = mesh(lathe(tubeProfile(0.328, 0.38, 1.06, 1.1, 0.006), 64), castIron());
  cylRim.name = 'cylRim';
  cylL.add(cylinder, cylBottom, cylRim);
  g.add(cylL);
  const piston = mesh(lathe(rodProfile(0.328, -0.08, 0, 0.006, 0.006), 64), brass());
  piston.name = 'piston';
  const pistonRod = mesh(lathe(rodProfile(0.035, 0, 0.75), 32), steel());
  pistonRod.name = 'pistonRod';
  const rodHeadL = mesh(boxGeo(-0.07, 0.07, -0.1, 0, -0.07, 0.07), steel());
  rodHeadL.name = 'rodHeadL';
  g.add(piston, pistonRod, rodHeadL);

  // ── 오른쪽: 펌프 ──
  const pump = new THREE.Group();
  pump.position.set(1.5, 0, ZB);
  const pumpBarrel = mesh(lathe(tubeProfile(0.17, 0.2, 0.26, 1.07), 48), ghost(0x9fb4c8, 0.35));
  pumpBarrel.castShadow = false;
  pumpBarrel.name = 'pumpBarrel';
  const pumpBottom = mesh(lathe(rodProfile(0.24, 0.18, 0.26, 0, 0.008), 48), castIron());
  pumpBottom.name = 'pumpBottom';
  const pumpRim = mesh(lathe(tubeProfile(0.168, 0.24, 1.06, 1.1, 0.006), 48), castIron());
  pumpRim.name = 'pumpRim';
  pump.add(pumpBarrel, pumpBottom, pumpRim);
  g.add(pump);
  const pumpBucket = mesh(lathe(rodProfile(0.168, -0.08, 0, 0.006, 0.006), 48), brass());
  pumpBucket.name = 'pumpBucket';
  const pumpRod = mesh(lathe(rodProfile(0.03, 0, 0.75), 32), steel());
  pumpRod.name = 'pumpRod';
  const pumpWeight = mesh(boxGeo(-0.15, 0.15, -0.16, 0, -0.1, 0.1), castIron());
  pumpWeight.name = 'pumpWeight';
  g.add(pumpBucket, pumpRod, pumpWeight);

  // ── 이름표 일곱(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('빔', v(0.55, 3.15, 0.7)), 'beam'),
    leaderTo(tag('아치 머리', v(-1.05, 3.2, 0.7)), 'archL'),
    leaderTo(tag('사슬', v(-0.85, 1.55, 0.7)), 'chainL_16'),
    leaderTo(tag('피스톤', v(-0.75, 0.75, 0.7)), 'piston'),
    leaderTo(tag('열린 실린더', v(-0.45, 0.35, 0.7)), 'cylinder'),
    leaderTo(tag('펌프 막대', v(0.8, 1.3, 0.7)), 'pumpRod'),
    leaderTo(tag('벽', v(0.62, 0.55, 0.7)), 'wall')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State342 = state342(0);
  const place = (m: THREE.Mesh, side: 'L' | 'R', k: number, psi: number): void => {
    const p = chainPoint342(side, (k + 0.5) * K342.PITCH, psi);
    m.position.set(p.x, p.y, ZB);
    m.rotation.set(k % 2 === 1 ? Math.PI / 2 : 0, 0, p.ang);
  };
  const apply = (): void => {
    st = state342(t);
    beamGroup.rotation.z = st.psi;
    chainL.forEach((m, k) => place(m, 'L', k, st.psi));
    chainR.forEach((m, k) => place(m, 'R', k, st.psi));
    rodHeadL.position.set(-1.5, st.hL, ZB);
    pistonRod.position.set(-1.5, st.pistonTop, ZB);
    piston.position.set(-1.5, st.pistonTop, ZB);
    pumpWeight.position.set(1.5, st.hR, ZB);
    pumpRod.position.set(1.5, st.bucketTop, ZB);
    pumpBucket.position.set(1.5, st.bucketTop, ZB);
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 1.95, 6.2], target: [0, 1.7, 0.15] },
    notes: () => [
      { label: '빔 각', value: (st.psi / DEG).toFixed(1) + '°' },
      { label: '단계', value: st.phase === 'steam' ? '증기 들임 — 펌프 쪽 무게가 피스톤을 올림' : '응결 — 대기압이 피스톤을 눌러 펌프 막대를 끌어올림' },
      { label: '왼쪽 사슬 감긴 각', value: (st.wL / DEG).toFixed(1) + '°' },
      { label: '피스톤 높이', value: st.pistonTop.toFixed(3) },
      { label: '원리', value: '아치 머리는 받침점을 원점으로 한 호라서, 빔이 흔들려도 사슬은 늘 같은 세로선으로 떨어져 피스톤 막대를 곧게 당긴다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
