// 394 파슨스의 끝없는 랙 — 옆면에 홈이 있는 고리 모양 랙 틀 안쪽 이에 피니언이 맞물려 늘 반시계로 돌면, 틀이 위 줄에서는 왼쪽·아래 줄에서는 오른쪽으로
// 오가고(끝 반원에서는 오르내림), 틀에 매달린 피스톤 막대와 요동 실린더가 트러니언 둘레로 기운다. 피니언 각 하나만 입력, 나머지는 닫힌 식(반복 풀이).
// 설계표 docs/mm507-sheets/394.md · 키트 kit/k394.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, spurGear, tag } from '../kit';
import { zRod, zTube } from '../kit/k336';
import { K394, rackFrame394, state394, type State394 } from '../kit/k394';
import { castIron, ghost, paint, steel } from '../../models/materials';
import { lathe, merge, mesh, rodProfile, tubeProfile } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;

/** x 축(실린더 축 u) 방향 원기둥 */
function uRod(r: number, u0: number, u1: number, c = 0, segs = 64): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, u0, u1, c, c), segs);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** x 축 방향 관 */
function uTube(rIn: number, rOut: number, u0: number, u1: number, c = 0, segs = 64): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, u0, u1, c), segs);
  g.rotateZ(-Math.PI / 2);
  return g;
}

export default function buildM394(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const [GX, GY] = K394.G;
  const [TX, TY] = K394.T;

  // ── 피니언 축(뒤판 보스 · 피니언·플랜지와 함께 돎). 축 끝 너트는 작은 플랜지 속에 묻힘 ──
  const shaft = shaftZ(GX, GY, 0.12, 0.024);
  (shaft.children[0] as THREE.Mesh).name = 'pinionShaft';
  g.add(shaft);
  const shaftBoss = mesh(zTube(0.025, 0.07, -0.3, -0.19, 0.003, 40), castIron());
  shaftBoss.name = 'pinionBoss';
  shaftBoss.position.set(GX, GY, 0);
  g.add(shaftBoss);

  // ── 피니언(이 12, 청동) ──
  const pg = spurGear(K394.ZP, K394.M, { width: 0.06, spokes: 0, driver: true });
  pg.name = 'pinionGroup';
  (pg.children[0] as THREE.Mesh).name = 'pinion';
  pg.position.set(GX, GY, 0);
  g.add(pg);

  // ── 큰 플랜지(고리 + 가는 살 셋 + 허브) · 작은 플랜지(원판) ──
  const [fIn, fOut] = K394.FLANGE_BIG;
  const bigParts: THREE.BufferGeometry[] = [zTube(fIn, fOut, 0.05, 0.08, 0.0015, 96), zRod(0.04, 0.02, 0.082, 0.003, 0.003, 40)];
  for (let i = 0; i < 3; i++) {
    const b = new THREE.BoxGeometry(fIn + 0.005 - 0.024, 0.02, 0.02);
    b.translate(0.024 + (fIn + 0.005 - 0.024) / 2, 0, 0.065);
    b.rotateZ((i * 120 * Math.PI) / 180);
    bigParts.push(b);
  }
  const flangeBig = mesh(merge(bigParts), paint(0xf2b619, { roughness: 0.35 }));
  flangeBig.name = 'flangeBig';
  flangeBig.position.set(GX, GY, 0);
  g.add(flangeBig);

  const flangeSmall = mesh(zRod(K394.FLANGE_SMALL, 0.095, 0.125, 0.003, 0.003, 80), paint(0xf08c1e, { roughness: 0.35 }));
  flangeSmall.name = 'flangeSmall';
  flangeSmall.position.set(GX, GY, 0);
  g.add(flangeSmall);

  // ── 랙 틀 묶음 ──
  const frame = rackFrame394();
  g.add(frame);

  // ── 요동 실린더 묶음(트러니언 둘레로 기욺) ──
  const cyl = new THREE.Group();
  cyl.name = 'cylGroup';
  cyl.position.set(TX, TY, 0);
  const cylinder = mesh(uTube(0.1, 0.13, -0.342, 0.7817, 0, 96), ghost(0xcfe8ff, 0.3));
  cylinder.name = 'cylinder';
  cylinder.castShadow = false;
  // 덮개 둘 — 앞(막대 구멍 0.026) · 뒤
  const frontCover = uTube(0.026, 0.14, -0.38, -0.34, 0.002, 80);
  const backCover = uRod(0.14, 0.7797, 0.8197, 0.002, 80);
  const covers = mesh(merge([frontCover, backCover]), castIron());
  covers.name = 'cylCovers';
  // 트러니언 보스(구멍 0.041) — 실린더 뒤 겉면 −0.13 에 박힘
  const bossGeo = zTube(0.041, 0.06, -0.17, -0.11, 0.002, 40);
  const tBoss = mesh(bossGeo, castIron());
  tBoss.name = 'trunnionBoss';
  // 실린더 속 증기 둘: 길이 1 짜리를 만들어 x 비율로 늘임
  const steamBack = mesh(uRod(0.097, 0, 1, 0, 64), ghost(0xffffff, 0.45));
  steamBack.name = 'steamBack';
  steamBack.castShadow = false;
  const steamFront = mesh(uTube(0.027, 0.097, 0, 1, 0, 64), ghost(0x8a8a8a, 0.25));
  steamFront.name = 'steamFront';
  steamFront.castShadow = false;
  cyl.add(cylinder, covers, tBoss, steamBack, steamFront);
  g.add(cyl);

  // ── 트러니언(고정, 뒤판 받침에서 나옴) ──
  const trunnion = mesh(zRod(0.04, -0.3, -0.12, 0, 0.003, 40), steel());
  trunnion.name = 'trunnion';
  trunnion.position.set(TX, TY, 0);
  const mount = mesh(zTube(0.041, 0.09, -0.3, -0.2, 0.003, 48), castIron());
  mount.name = 'trunnionMount';
  mount.position.set(TX, TY, 0);
  g.add(trunnion, mount);

  // ── 회전 화살표(피니언 둘레, 반시계 — 틀보다 앞) ──
  const arrow = rotArrow(0.3, true);
  arrow.position.set(GX, GY, 0.2);
  g.add(arrow);

  // ── 이름표 아홉 ──
  g.add(
    leaderTo(tag('끝없는 랙', v(-1.3, 2.35, 0.3)), 'rackTeeth'),
    leaderTo(tag('피니언', v(-0.15, 2.4, 0.3)), 'pinion'),
    leaderTo(tag('큰 플랜지', v(-1.5, 0.95, 0.3)), 'flangeBig'),
    leaderTo(tag('작은 플랜지', v(-0.3, 0.9, 0.3)), 'flangeSmall'),
    leaderTo(tag('안쪽 섬', v(0.75, 0.95, 0.3)), 'island'),
    leaderTo(tag('피스톤 막대', v(0.8, 2.25, 0.3)), 'pistonRod'),
    leaderTo(tag('요동 실린더', v(1.45, 2.45, 0.3)), 'cylinder'),
    leaderTo(tag('트러니언', v(1.6, 1.2, 0.3)), 'trunnion'),
    leaderTo(tag('옆 홈 틀', v(-1.7, 1.6, 0.3)), 'sideCase')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State394 = state394(0);
  const apply = (): void => {
    st = state394(t);
    const th = st.theta;
    pg.rotation.z = th;
    shaft.rotation.z = th;
    flangeBig.rotation.z = th;
    flangeSmall.rotation.z = th;
    frame.position.set(st.framePos[0], st.framePos[1], 0);
    frame.rotation.z = st.alpha;
    cyl.rotation.z = st.alpha;
    // 증기: 뒤 = 피스톤 뒷면 ~ 뒤 덮개, 앞 = 앞 덮개 ~ 피스톤 앞면(맞닿는 면은 0.002 씩 박음)
    steamBack.position.x = st.up + 0.028;
    steamBack.scale.x = 0.7817 - (st.up + 0.028);
    steamFront.position.x = -0.342;
    steamFront.scale.x = st.up - 0.028 + 0.342;
    const mB = steamBack.material as THREE.MeshStandardMaterial;
    const mF = steamFront.material as THREE.MeshStandardMaterial;
    if (st.steamBack) {
      mB.color.setHex(0xffffff);
      mB.opacity = 0.45;
      mF.color.setHex(0x8a8a8a);
      mF.opacity = 0.25;
    } else {
      mB.color.setHex(0x8a8a8a);
      mB.opacity = 0.25;
      mF.color.setHex(0xffffff);
      mF.opacity = 0.45;
    }
  };
  apply();

  const deg = (r: number): number => r / DEG;
  const mod = (a: number, m: number): number => ((a % m) + m) % m;
  const bite = ['위 줄 → 틀이 왼쪽으로', '오른쪽 반원(돌아 넘어감)', '아래 줄 → 틀이 오른쪽으로', '왼쪽 반원(돌아 넘어감)'];
  return {
    group: g,
    view: { pos: [0.2, 1.85, 5.0], target: [0.1, 1.6, 0] },
    notes: () => [
      { label: '피니언', value: mod(deg(st.theta), 360).toFixed(0) + '°, 늘 반시계' },
      { label: '피니언이 무는 곳', value: bite[st.seg]! },
      { label: '틀·실린더 기울기', value: deg(st.alpha).toFixed(2) + '°' },
      { label: '피스톤 자리', value: st.up.toFixed(3) },
      {
        label: '메모',
        value: '피스톤이 틀을 밀고 당기면 피니언이 위 줄과 아래 줄을 번갈아 물어 늘 같은 방향으로 돈다. 끝에서는 피니언이 반원 이를 돌아 넘어가고, 그동안 틀이 오르내리며 실린더가 트러니언 둘레로 기운다'
      },
      { label: '메모', value: '노란 큰 플랜지는 피치선 레일 안쪽을, 주황 작은 플랜지는 안쪽 섬 바깥을 굴러 피니언이 이에서 빠지지 않게 잡는다(옆면 홈)' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
