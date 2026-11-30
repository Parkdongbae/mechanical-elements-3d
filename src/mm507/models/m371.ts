// 371 양면 톱니 맹글 바퀴 — 큰 고리 바퀴는 반지름 방향 살 막대 66 개를 고리로 감은 꼴(앞면·뒷면 모두 물 수 있음).
// 일정하게 도는 피니언이 앞면 살을 물면 바퀴가 한쪽으로, 틈에서 끝 살을 돌아 뒷면으로 넘어가 물면 반대쪽으로 돈다.
// 설계표 docs/mm507-sheets/371.md · 키트 kit/k371.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { coilSpring } from '../kit/gear2';
import { K371, pinion371, staveRing371, state371, type State371 } from '../kit/k371';
import { castIron, darkSteel, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, rodProfile, shapeFrom } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** x 축 방향 원기둥(반지름 r, x0~x1, 중심선 y = 0, z = 0) */
function xRod(r: number, x0: number, x1: number, c = 0): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, x0, x1, c, c), 40);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** z 축 방향 원기둥 */
function zRodAt(r: number, z0: number, z1: number, x: number, y: number): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, z0, z1, 0, 0), 24);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, 0);
  return g;
}

export default function buildM371(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const [CX, CY] = K371.C;
  const ZC = K371.ZC;
  const RPX = CX - K371.RM; // 피니언 중심 x = −0.75
  const YA = CY; // 축 높이

  // ── 바퀴 축(뒤판 보스에서 나옴, 바퀴와 함께 돎) ──
  const wAxle = shaftZ(CX, CY, 0.17, 0.05);
  (wAxle.children[0] as THREE.Mesh).name = 'wheelAxle';
  g.add(wAxle);

  // ── 바퀴 묶음 ──
  const wheel = staveRing371();
  wheel.position.set(CX, CY, ZC);
  g.add(wheel);

  // ── 피니언 묶음(피니언 · 축 · 안내 깃 · 크랭크가 한 몸으로 돎) ──
  const pg = new THREE.Group();
  pg.name = 'pinionGroup';
  pg.position.set(RPX, YA, ZC);
  const pin = pinion371();
  const shaft = mesh(xRod(0.03, -1.16, 0.0, 0.003), steel());
  shaft.name = 'pinionShaft';
  const collar = mesh(xRod(K371.RC, -0.1, -0.07, 0.003), steel());
  collar.name = 'guideCollar';
  // 크랭크: 팔(상자) + 손잡이(원기둥) — 축 왼끝(x −1.90 = 로컬 −1.15)
  const armX0 = -1.17;
  const armX1 = -1.15;
  const armGeo = box(armX0, armX1, -0.015, 0.12 + 0.015, -0.015, 0.015);
  const handleGeo = lathe(rodProfile(0.012, 0, 0.075, 0.002, 0.002), 20);
  handleGeo.rotateZ(-Math.PI / 2); // 축 +y → +x
  handleGeo.translate(-1.23, 0.12, 0); // x −1.23 ~ −1.155 (팔 −1.17 ~ −1.15 에 박힘)
  const crank = mesh(merge([armGeo, handleGeo]), steel());
  crank.name = 'crank';
  pg.add(pin, shaft, collar, crank);
  g.add(pg);

  // ── 미끄럼 받이 · 레일 · 멈춤판 · 용수철 ──
  const sliderShape = shapeFrom([[-1.86, 1.62], [-1.74, 1.62], [-1.74, 1.78], [-1.86, 1.78]]);
  sliderShape.holes.push(circlePath(-1.8, 1.64, 0.013), circlePath(-1.8, 1.76, 0.013));
  const slider = mesh(extrude(sliderShape, 0.1, 0, 24), darkSteel());
  slider.name = 'slider';
  g.add(slider);
  const rails = mesh(merge([zRodAt(0.012, -0.232, 0.335, -1.8, 1.64), zRodAt(0.012, -0.232, 0.335, -1.8, 1.76)]), steel());
  rails.name = 'rail';
  g.add(rails);
  const post = mesh(box(-1.86, -1.74, 0.18, 1.82, -0.29, -0.23), castIron());
  post.name = 'railPost';
  const stop = mesh(box(-1.86, -1.74, 1.58, 1.82, 0.33, 0.35), castIron());
  stop.name = 'railStop';
  g.add(post, stop);

  const springs: { m: THREE.Mesh; back: boolean }[] = [];
  for (const [nm, y, back] of [
    ['springBack0', 1.64, true],
    ['springBack1', 1.76, true],
    ['springFront0', 1.64, false],
    ['springFront1', 1.76, false]
  ] as const) {
    const s = coilSpring(0.022, 0.004, 6);
    s.name = nm;
    s.rotation.y = -Math.PI / 2; // 로컬 +x → 세계 +z
    s.position.set(-1.8, y, 0);
    g.add(s);
    springs.push({ m: s, back });
  }

  // ── 회전 화살표(바퀴 각속도 부호로 방향이 바뀜) ──
  const arrow = rotArrow(0.16, true);
  arrow.position.set(1.45, 2.75, 0.1);
  g.add(arrow);

  // ── 이름표 아홉 ──
  g.add(
    leaderTo(tag('피니언', v(-0.8, 0.95, 0.5)), 'pinion'),
    leaderTo(tag('살 막대 이', v(1.45, 3.05, 0.5)), 'staves'),
    leaderTo(tag('바깥 테', v(1.75, 0.65, 0.5)), 'outerRim'),
    leaderTo(tag('테 끝 안내', v(-0.05, 0.25, 0.5)), 'rimCapE2'),
    leaderTo(tag('안내 깃', v(-1.15, 2.45, 0.5)), 'guideCollar'),
    leaderTo(tag('미끄럼 받이', v(-2.05, 0.3, 0.5)), 'slider'),
    leaderTo(tag('되돌림 용수철', v(-1.85, 3.1, 0.5)), 'springFront0'),
    leaderTo(tag('바퀴살', v(1.0, 1.7, 0.5)), 'spokes'),
    leaderTo(tag('손잡이', v(-2.35, 1.95, 0.5)), 'crank')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State371 = state371(0);
  const apply = (): void => {
    st = state371(t);
    wheel.rotation.z = st.psi;
    wAxle.rotation.z = st.psi;
    const zc = ZC + st.zp; // 피니언 축 z
    pg.position.z = zc;
    pg.rotation.x = st.sigma;
    slider.position.z = zc;
    for (const s of springs) {
      if (s.back) {
        // 뒤 멈춤판 앞면 z −0.23 → 받이 뒷면 zc − 0.05
        s.m.position.z = -0.23;
        s.m.scale.x = zc - 0.05 + 0.23;
      } else {
        // 받이 앞면 zc + 0.05 → 앞 멈춤판 뒷면 z 0.33
        s.m.position.z = zc + 0.05;
        s.m.scale.x = 0.33 - (zc + 0.05);
      }
    }
    arrow.scale.x = st.dpsi > 0 ? 1 : -1; // 반시계 화살표를 거울로 뒤집으면 시계
  };
  apply();

  const deg = (r: number): number => r / DEG;
  const mod = (a: number, m: number): number => ((a % m) + m) % m;
  return {
    group: g,
    view: { pos: [-1.1, 2.3, 6.2], target: [-0.25, 1.7, 0.05] },
    notes: () => [
      { label: '피니언', value: mod(deg(st.sigma), 360).toFixed(0) + '°, 늘 같은 방향' },
      { label: '큰 바퀴', value: deg(st.psi).toFixed(1) + '°' },
      {
        label: '피니언 자리',
        value:
          st.phase === 'e1' || st.phase === 'e2' ? '틈에서 끝 살을 돌아 넘어감' : st.zp > 0 ? '앞면을 물음 → 바퀴 시계' : '뒷면을 물음 → 바퀴 반시계'
      },
      { label: '메모', value: '피니언은 늘 같은 방향으로 돈다. 앞면 살을 물면 바퀴가 시계로, 끝 살에서 틈을 지나 뒷면으로 넘어가 물면 반시계로 돈다' },
      { label: '메모', value: '판화에 없는 미끄럼 받이·되돌림 용수철·안내 깃을 더해 피니언이 앞뒤로만 움직이며 살에서 떨어지지 않게 했다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
