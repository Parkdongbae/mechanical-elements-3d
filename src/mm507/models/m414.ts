// 414 소용돌이 기어와 미끄럼 피니언 — 세로 축을 고르게 돌리면 파랑 피니언이 나선 띠의 지름 방향 이를 밀어 소용돌이 판 A 를 돌린다.
// 맞물리는 자리가 판 중심에서 멀어질수록(바깥) 판이 느려지고 가까울수록(안쪽) 빨라진다. 피니언은 키(페더)를 따라 축 위를 미끄러진다.
// 설계표 docs/mm507-sheets/414.md · 키트 kit/k414
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, spurGear, tag } from '../kit';
import { K414, scrollBand414, scrollTeeth414, state414, type State414 } from '../kit/k414';
import { brass, castIron, darkSteel, paint, steel, wood } from '../../models/materials';
import { lathe, merge, mesh, tubeProfile } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const [CX, CY] = K414.C;
const PZ = K414.PIN_Z;

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** z 축 방향 원기둥 z0~z1, 중심 (x, y) — 정면을 보는 끝면은 CylinderGeometry */
function cylZ(r: number, z0: number, z1: number, x = 0, y = 0, seg = 64): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, (z0 + z1) / 2);
  return g;
}

/** z 축 방향 관 */
function tubeZ(rIn: number, rOut: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, z0, z1, 0), 48);
  g.rotateX(Math.PI / 2);
  return g;
}

/** y 축 방향 관(중심 x, z) */
function tubeY(rIn: number, rOut: number, y0: number, y1: number, x: number, z: number): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, y0, y1, 0), 48);
  g.translate(x, 0, z);
  return g;
}

export default function buildM414(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  let t = 0;

  // ── 판 축 받이 + 판 축(고정) ──
  const boss = mesh(cylZ(0.1, -0.31, -0.24, CX, CY), castIron());
  boss.name = 'plateBoss';
  const plateAxle = mesh(cylZ(0.05, -0.31, -0.06, CX, CY, 32), steel());
  plateAxle.name = 'plateAxle';
  g.add(boss, plateAxle);

  // ── 소용돌이 판 A 묶음(판 중심, rotation.z = Ψ) ──
  const scrollG = new THREE.Group();
  scrollG.name = 'scrollG';
  scrollG.position.set(CX, CY, 0);
  const disc = mesh(cylZ(0.97, -0.18, -0.12, 0, 0, 96), paint(0x4a4f55, { roughness: 0.55 }));
  disc.name = 'scrollDisc';
  const hub = mesh(tubeZ(0.052, 0.11, -0.2, -0.08), darkSteel());
  hub.name = 'scrollHub';
  // 흰 표시 넷(가운데에서 판이 도는 것이 보이게) — 받침 원판 앞면 −0.12 에 0.0005 묻음
  const marks = [0, 90, 180, 270].map((deg) => {
    const m = box(0.13, 0.25, -0.015, 0.015, -0.1195, -0.1135);
    m.rotateZ(deg * DEG);
    return m;
  });
  const markMesh = mesh(merge(marks), paint(0xf4f1e6, { roughness: 0.5 }));
  markMesh.name = 'scrollMarks';
  const band = mesh(scrollBand414(K414.A, K414.B, K414.ALPHA_END, K414.HALF_BAND), brass());
  band.name = 'scrollBand';
  const teeth = mesh(scrollTeeth414(), brass({ roughness: 0.26 }));
  teeth.name = 'scrollTeeth';
  scrollG.add(disc, hub, markMesh, band, teeth);
  g.add(scrollG);

  // ── 세로 축(β) · 키 · 손잡이 크랭크 ──
  const shaftGeo = new THREE.CylinderGeometry(0.035, 0.035, 3.02 - 0.5, 40);
  shaftGeo.translate(0, (3.02 + 0.5) / 2, 0);
  const shaft = mesh(shaftGeo, steel());
  shaft.name = 'shaft';
  shaft.position.set(0, 0, PZ);
  const feather = mesh(box(-0.009, 0.009, 0.8, 1.4, 0.03, 0.047), brass({ roughness: 0.22 }));
  feather.name = 'feather';
  const crankArm = mesh(box(0, 0.25, 2.97, 3.01, -0.025, 0.025), steel());
  crankArm.name = 'crankArm';
  const knobGeo = new THREE.CylinderGeometry(0.03, 0.03, 3.16 - 2.965, 28);
  knobGeo.translate(0.25, (3.16 + 2.965) / 2, 0);
  const knob = mesh(knobGeo, wood(0x7a4a2a));
  knob.name = 'crankKnob';
  shaft.add(feather, crankArm, knob);
  g.add(shaft);

  // ── 위·아래 받이(고정): 뒤판에서 나온 팔 + 축을 받는 관 ──
  const bearTop = mesh(
    merge([box(-0.06, 0.06, 2.8, 2.9, -0.31, 0.02), tubeY(0.037, 0.08, 2.78, 2.92, 0, PZ)]),
    castIron()
  );
  bearTop.name = 'bearingTop';
  const bearBot = mesh(
    merge([box(-0.06, 0.06, 0.55, 0.65, -0.31, 0.02), tubeY(0.037, 0.08, 0.53, 0.67, 0, PZ)]),
    castIron()
  );
  bearBot.name = 'bearingBottom';
  g.add(bearTop, bearBot);

  // ── 미끄럼 피니언 B 묶음(축 위를 오르내림) ──
  const pinionG = new THREE.Group();
  pinionG.name = 'pinionG';
  pinionG.position.set(0, 1.3, PZ);
  const gearOuter = new THREE.Group();
  gearOuter.rotation.x = -Math.PI / 2; // 로컬 z → 세계 +y, 로컬 +y → 세계 −z
  const gearInner = spurGear(12, K414.M, { width: 0.1, spokes: 0 });
  const gearBody = gearInner.children[0] as THREE.Mesh;
  gearBody.material = paint(0x2f6db5, { roughness: 0.38 });
  gearBody.name = 'pinionB';
  gearInner.remove(gearInner.children[1] as THREE.Object3D); // 기본 노랑 표시는 빼고 흰 표시를 단다
  const pinMark = mesh(box(-0.025, 0.025, -0.0075, 0.0075, 0.0495, 0.0555), paint(0xf4f1e6, { roughness: 0.5 }));
  pinMark.position.set(0.1 * Math.cos(15 * DEG), 0.1 * Math.sin(15 * DEG), 0);
  pinMark.rotation.z = 15 * DEG; // 이 가운데(15°)에 얹음
  pinMark.name = 'pinionMark';
  gearInner.add(pinMark);
  gearOuter.add(gearInner);
  const pinHub = mesh(tubeY(0.036, 0.07, -0.08, 0.08, 0, 0), darkSteel());
  pinHub.name = 'pinionHub';
  pinionG.add(gearOuter, pinHub);
  g.add(pinionG);

  // ── 빠르기 눈금 띠(고정, 아래 받이 팔에 붙음) ──
  const scaleArm = mesh(box(0.06, 0.24, 0.6, 0.64, 0.045, 0.075), castIron());
  scaleArm.name = 'scaleArm';
  const strip = mesh(box(0.2, 0.24, 0.636, 1.32, 0.05, 0.07), paint(0xf4f1e6, { roughness: 0.5 }));
  strip.name = 'speedScale';
  const zone = (y0: number, y1: number, color: number, name: string): THREE.Mesh => {
    const m = mesh(box(0.2, 0.24, y0, y1, 0.068, 0.072), paint(color, { roughness: 0.5 }));
    m.name = name;
    return m;
  };
  const fastZone = zone(1.15, 1.3, 0xd8432f, 'fastZone');
  const midZone = zone(1.05, 1.15, 0xe8c040, 'midZone');
  const slowZone = zone(0.9, 1.05, 0x2f6db5, 'slowZone');
  const tickYs = [1.27, 1.2167, 1.15, 1.0643, 0.95];
  const ticks = mesh(
    merge(tickYs.map((y) => box(0.195, 0.245, y - 0.003, y + 0.003, 0.069, 0.0765))),
    darkSteel()
  );
  ticks.name = 'speedTicks';
  g.add(scaleArm, strip, fastZone, midZone, slowZone, ticks);

  // ── 회전 화살표(판이 앞으로 갈 때 시계, 거꾸로 갈 때 반시계) ──
  const arrowCw = rotArrow(0.16, false);
  const arrowCcw = rotArrow(0.16, true);
  for (const a of [arrowCw, arrowCcw]) a.position.set(-1.02, 1.45, 0.15);
  g.add(arrowCw, arrowCcw);

  // ── 이름표 여덟(이름표 표대로) ──
  g.add(
    leaderTo(tag('A 소용돌이 판', v(-1.2, 2.7, 0.3)), 'scrollBand'),
    leaderTo(tag('B 미끄럼 피니언', v(-1.05, 0.72, 0.3)), 'pinionB'),
    leaderTo(tag('키(페더)', v(1.05, 0.6, 0.3)), 'feather'),
    leaderTo(tag('축', v(0.75, 2.85, 0.3)), 'shaft'),
    leaderTo(tag('손잡이', v(-0.75, 3.1, 0.3)), 'crankKnob'),
    leaderTo(tag('빠름', v(1.1, 1.42, 0.3)), 'fastZone'),
    leaderTo(tag('느림', v(1.1, 1.0, 0.3)), 'slowZone'),
    leaderTo(tag('소용돌이 이', v(1.3, 2.15, 0.3)), 'scrollTeeth')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State414 = state414(0);
  const pose = (): void => {
    st = state414(t);
    shaft.rotation.y = st.beta;
    scrollG.rotation.z = st.psi;
    pinionG.position.y = st.yB;
    gearInner.rotation.z = st.beta;
    if (st.betaDot > 1e-6) {
      arrowCw.visible = true;
      arrowCcw.visible = false;
    } else if (st.betaDot < -1e-6) {
      arrowCw.visible = false;
      arrowCcw.visible = true;
    }
  };
  pose();

  const deg = (r: number): number => r / DEG;
  return {
    group: g,
    view: { pos: [0.3, 1.88, 4.55], target: [0.08, 1.8, 0] },
    notes: () => [
      { label: '축 B', value: deg(st.betaDot).toFixed(0) + '°/s' },
      { label: '판 A', value: Math.abs(deg(st.plateSpeed)).toFixed(1) + '°/s' },
      { label: '피니언 자리', value: '반지름 ' + st.r.toFixed(3) },
      { label: '빠르기 비', value: '판 : 축 = 0.12 : ' + st.r.toFixed(3) },
      {
        label: '지금',
        value: st.betaDot > 0 ? '바깥으로 — 판이 점점 느려짐' : st.betaDot < 0 ? '안으로 — 판이 점점 빨라짐' : '바뀌는 중'
      },
      {
        label: '메모',
        value:
          '축을 고른 빠르기로 돌리면 피니언 B 가 소용돌이 이를 밀어 판 A 를 돌린다. 이는 나선 띠에 있어 판이 돌수록 맞물리는 자리가 판 중심에서 멀어지거나 가까워지고, 피니언은 키를 따라 축 위를 미끄러진다. 판 빠르기 = 피니언 반지름 ÷ 맞물리는 반지름 × 축 빠르기 — 안쪽(빨강 칸)에서 빠르고 바깥(파랑 칸)에서 느리다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      pose();
    }
  };
}
