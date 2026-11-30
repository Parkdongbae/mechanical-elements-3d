// 365 비스듬한 롤러로 막대 보내기 — 막대 앞뒤에서 축이 X 자로 엇갈린(±13.5°) 두 롤러가 막대를 물고 반대로 돌면
// 롤러 겉면이 막대를 비스듬히 밀어 막대가 나사처럼 돌면서 길이 방향으로 나아간다. 뒤 롤러를 8초 주기로 정·역회전.
// 설계표 docs/mm507-sheets/365.md · 키트 kit/k365.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { K365, roller365, rodStripe365, state365, type State365 } from '../kit/k365';
import { brass, castIron, paint, steel } from '../../models/materials';
import { lathe, merge, mesh, rodProfile, tubeProfile } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;

export default function buildM365(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ── 막대 묶음 ──
  const rodGroup = new THREE.Group();
  rodGroup.name = 'rodGroup';
  rodGroup.position.set(0, K365.Y0, K365.ZC);
  const rod = mesh(lathe(rodProfile(K365.R_ROD, -1, 1, 0.01, 0.01), 48), steel());
  rod.name = 'rod';
  rodGroup.add(rod, rodStripe365());
  g.add(rodGroup);

  // ── 롤러 둘 ──
  const back = roller365(brass(), 'backRoller');
  back.outer.position.set(0, K365.Y0, K365.ZC - K365.DZ);
  back.outer.rotation.z = -K365.LAM;
  const frontMat = paint(0x6fa8dc); frontMat.transparent = true; frontMat.opacity = 0.55; frontMat.depthWrite = false; // 반투명 — 뒤 막대와 닿는 곳이 보이게(Opus 판정)
  const front = roller365(frontMat, 'frontRoller');
  front.outer.traverse((o) => { o.castShadow = false; });
  front.outer.position.set(0, K365.Y0, K365.ZC + K365.DZ);
  front.outer.rotation.z = K365.LAM;
  g.add(back.outer, front.outer);

  // ── 축받이 넷 (고리 관 + 기둥) ──
  const cl = Math.cos(K365.LAM);
  const sl = Math.sin(K365.LAM);
  const zb = K365.ZC - K365.DZ;
  const zf = K365.ZC + K365.DZ;
  const addBearing = (sgn: number, zc: number, s: number): void => {
    // 롤러 축 방향 단위 (cos λ, sgn·sin λ) — 뒤는 −sin, 앞은 +sin
    const cx = s * cl;
    const cy = K365.Y0 + s * sgn * sl;
    const tube = lathe(tubeProfile(0.037, 0.07, -0.04, 0.04, 0), 40);
    tube.rotateZ(-Math.PI / 2);
    tube.rotateZ(sgn * K365.LAM);
    tube.translate(cx, cy, zc);
    const postH = cy - 0.05 - 0.18;
    const post = new THREE.BoxGeometry(0.07, postH, 0.07);
    post.translate(cx, 0.18 + postH / 2, zc);
    const b = mesh(merge([tube, post]), castIron());
    b.name = 'bearing';
    g.add(b);
  };
  addBearing(-1, zb, 0.84);
  addBearing(-1, zb, -0.84);
  addBearing(1, zf, 0.84);
  addBearing(1, zf, -0.84);

  // ── 안내 고리 둘 + 뒤판 팔(뒤끝은 뒤판 안으로 0.01 묻음: z −0.31 ~ 0.18) ──
  for (const [y0, y1] of [[1.21, 1.29], [2.21, 2.29]] as const) {
    const ring = mesh(lathe(tubeProfile(0.093, 0.13, y0, y1, 0), 48), steel());
    ring.name = 'guideRing';
    ring.position.set(0, 0, K365.ZC);
    const arm = mesh(new THREE.BoxGeometry(0.08, 0.06, 0.49), castIron());
    arm.name = 'guideArm';
    arm.position.set(0, (y0 + y1) / 2, (-0.31 + 0.18) / 2);
    g.add(ring, arm);
  }

  // ── 이름표 ──
  g.add(
    leaderTo(tag('막대', v(0.7, 3.05, 0.8)), 'rod'),
    leaderTo(tag('앞 롤러', v(-1.55, 2.45, 0.8)), 'frontRoller'),
    leaderTo(tag('뒤 롤러', v(1.6, 2.3, 0.8)), 'backRoller'),
    leaderTo(tag('나선 표시', v(-1.55, 1.15, 0.8)), 'rodStripe'),
    leaderTo(tag('안내 고리', v(1.55, 1.35, 0.8)), 'guideRing'),
    leaderTo(tag('축받이', v(1.45, 0.55, 0.8)), 'bearing')
  );

  let t = 0;
  let st: State365 = state365(0);
  const apply = (): void => {
    st = state365(t);
    back.inner.rotation.x = st.thetaB;
    front.inner.rotation.x = st.thetaF;
    rodGroup.position.y = st.yc;
    rodGroup.rotation.y = st.phiRod;
  };
  apply();

  const deg = (r: number): number => r / DEG;
  return {
    group: g,
    view: { pos: [1.5, 2.2, 5.6], target: [0, 1.72, 0.3] },
    notes: () => [
      { label: '뒤 롤러 각', value: deg(st.thetaB).toFixed(0) + '°' },
      { label: '막대 높이', value: st.yc.toFixed(3) },
      { label: '막대 각', value: deg(st.phiRod).toFixed(1) + '°' },
      { label: '원리', value: '나아감 = R·cos 13.5°·롤러 각, 막대 회전 = (R/r)·sin 13.5°·롤러 각 — 한 바퀴에 2.36 나아감' },
      { label: '메모', value: '비스듬히 엇갈린 두 롤러가 앞뒤에서 막대를 물고 돌면 롤러 겉면이 막대를 비스듬히 밀어 막대가 돌면서 길이 방향으로 나아간다. 노란 나선이 롤러가 구르는 자리이다' },
      { label: '메모', value: '두 접촉점에서 미끄럼이 없도록 두 롤러를 막대에 대해 같은 각도로 반대로 기울였다(엇갈림은 판화와 같다). 막대가 판 밖으로 나가지 않게 롤러를 번갈아 반대로 돌린다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
