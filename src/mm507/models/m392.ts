// 392 실톱 기계 — 아래 크랭크 바퀴가 연결 막대로 아래 미끄럼쇠(톱날 아래 끝)를 오르내리고,
// 톱날 위 끝의 미끄럼쇠는 위 팔에 걸린 용수철이 늘 위로 당겨 톱날 틀(게이트) 없이도 팽팽하다.
// 보통 세로 슬라이더-크랭크 + 닫힌 식 하나 · 설계표 docs/mm507-sheets/392.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { coilSpring, displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { castIron, darkSteel, paint, steel, wood } from '../../models/materials';
import { extrude, lathe, mesh, merge, pathFrom, rodProfile, shapeFrom, stadiumShape, tubeProfile } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = 180 / Math.PI;

/** 상자 하나를 x0~x1 · y0~y1 · z0~z1 로 만들어 제자리에 놓는 지오메트리 */
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
};

/** 설계표 상수(세계 좌표) */
const K392 = {
  WY: 0.65, // 크랭크 바퀴 중심 y
  RC: 0.25, // 크랭크 반지름
  ROD: 0.75, // 연결 막대 길이
  BLADE: 1.12, // 톱날 길이(두 미끄럼쇠 사이 — 길이 불변)
  SLIDE: 0.06, // 미끄럼쇠 반높이(용수철 아래 끝 = 눈고리 자리 y_u + 0.06)
  SPRING_TOP: 2.99 // 용수철 위 끝 = 갈고리 아래 끝
} as const;

interface State392 {
  th: number; // 크랭크 각 θ′
  px: number; // 크랭크 핀 P
  py: number;
  yb: number; // 아래 미끄럼쇠 핀 B 높이
  yu: number; // 위 미끄럼쇠 높이 = y_b + 톱날 길이
  ls: number; // 용수철 길이
  a: number; // 연결 막대 기울기
}

/** θ′(t) = 180° + 180°·t (반시계, 한 바퀴 2초) — 이것 하나가 입력, 나머지는 닫힌 식 */
function state392(t: number): State392 {
  const th = Math.PI + Math.PI * t;
  const px = K392.RC * Math.cos(th);
  const py = K392.WY + K392.RC * Math.sin(th);
  const yb = py + Math.sqrt(K392.ROD * K392.ROD - (K392.RC * Math.cos(th)) ** 2);
  const yu = yb + K392.BLADE;
  const ls = K392.SPRING_TOP - (yu + K392.SLIDE);
  const a = Math.atan2(px, yb - py); // 막대 로컬 +y 가 P → B
  return { th, px, py, yb, yu, ls, a };
}

export default function buildM392(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 작업대 다리 넷(한 메시) ──
  const legGeos: THREE.BufferGeometry[] = [];
  for (const [x0, x1] of [
    [-1.4, -1.3],
    [1.3, 1.4]
  ] as const) {
    for (const [z0, z1] of [
      [-0.2, -0.1],
      [0.32, 0.42]
    ] as const) {
      legGeos.push(box(x0, x1, 0.18, 1.802, z0, z1)); // 위 끝 작업대 속 0.002
    }
  }
  const tableLeg = mesh(merge(legGeos), wood(0x7a5a3a));
  tableLeg.name = 'tableLeg';
  g.add(tableLeg);

  // ── 작업대(톱날 구멍 x ±0.02 · z ±0.03, 위아래로 뚫림) ──
  // Shape 평면 (sx, sy) → 회전 후 세계 (x, y, z) = (sx, 두께, −sy) — sy = −세계 z
  const tableShape = shapeFrom([
    [-1.5, -0.45],
    [1.5, -0.45],
    [1.5, 0.25],
    [-1.5, 0.25]
  ]);
  tableShape.holes.push(pathFrom([[-0.02, -0.03], [0.02, -0.03], [0.02, 0.03], [-0.02, 0.03]]));
  const tableGeo = extrude(tableShape, 0.12);
  tableGeo.rotateX(-Math.PI / 2);
  tableGeo.translate(0, 1.86, 0); // y 1.80 ~ 1.92
  const table = mesh(tableGeo, wood(0xb08850));
  table.name = 'table';
  g.add(table);

  // ── 나무판(자르는 감, 앞까지 열린 톱 자국 x ±0.008 · z −0.03 ~ 0.35) ──
  const workShape = shapeFrom([
    [-0.7, -0.35],
    [-0.008, -0.35],
    [-0.008, 0.03],
    [0.008, 0.03],
    [0.008, -0.35],
    [0.5, -0.35],
    [0.5, 0.15],
    [-0.7, 0.15]
  ]);
  const workGeo = extrude(workShape, 0.052);
  workGeo.rotateX(-Math.PI / 2);
  workGeo.translate(0, 1.944, 0); // y 1.918 ~ 1.97(아래 0.002 작업대 속)
  const workpiece = mesh(workGeo, wood(0xd9b57a));
  workpiece.name = 'workpiece';
  g.add(workpiece);

  // ── 기둥(위 팔을 받침 — 판화에 없어 보충한 것, 설계표 기본값) ──
  const column = mesh(box(1.3, 1.42, 1.918, 3.032, -0.05, 0.05), castIron());
  column.name = 'column';
  g.add(column);

  // ── 위 팔 + 오른쪽 끝 죔쇠 장식 ──
  const arm = new THREE.Group();
  arm.name = 'arm';
  arm.add(mesh(box(-0.2, 1.42, 3.03, 3.13, -0.05, 0.05), castIron()));
  arm.add(mesh(box(1.22, 1.42, 3.13, 3.18, -0.07, 0.07), darkSteel()));
  g.add(arm);

  // ── 갈고리(팔 아래 매달림, 고리 면 = xy) ──
  const hook = mesh(new THREE.TorusGeometry(0.02, 0.006, 12, 32), steel());
  hook.name = 'hook';
  hook.position.set(0, 3.01, 0); // 위 끝 3.036 은 팔 속
  g.add(hook);

  // ── 위·아래 안내 막대 둘(각각 한 메시) ──
  const upperGuide = mesh(
    merge([box(0.1, 0.14, 2.18, 3.032, -0.06, 0.06), box(-0.14, -0.1, 2.18, 3.032, -0.06, 0.06)]),
    steel()
  );
  upperGuide.name = 'upperGuide';
  g.add(upperGuide);
  const lowerGuide = mesh(
    merge([box(0.1, 0.14, 1.08, 1.802, -0.06, 0.06), box(-0.14, -0.1, 1.08, 1.802, -0.06, 0.06)]),
    steel()
  );
  lowerGuide.name = 'lowerGuide';
  g.add(lowerGuide);

  // ── 아래 미끄럼쇠 + 미끄럼쇠 핀(y_b 로 함께 움직임) ──
  const lowerSlide = mesh(new THREE.BoxGeometry(0.196, 0.12, 0.12), paint(0x2f6db5));
  lowerSlide.name = 'lowerSlide';
  g.add(lowerSlide);
  const slidePinGeo = lathe(rodProfile(0.025, -0.04, 0.04, 0.004, 0.004), 24);
  slidePinGeo.rotateX(Math.PI / 2);
  const slidePin = mesh(slidePinGeo, steel());
  slidePin.name = 'slidePin';
  slidePin.position.set(0, state392(0).yb, 0.1); // z 0.06 ~ 0.14
  g.add(slidePin);

  // ── 위 미끄럼쇠 + 윗면 눈고리(용수철 아래 끝이 걸림) ──
  const upperSlide = new THREE.Group();
  upperSlide.name = 'upperSlide';
  upperSlide.add(mesh(new THREE.BoxGeometry(0.196, 0.12, 0.12), paint(0x2f6db5)));
  const eyeRing = mesh(new THREE.TorusGeometry(0.015, 0.005, 10, 24), steel());
  eyeRing.position.set(0, 0.07, 0); // 아래 끝 0.005 미끄럼쇠 속
  upperSlide.add(eyeRing);
  g.add(upperSlide);

  // ── 톱날(그룹 y = y_b, 로컬 y 0 ~ 1.12 양 끝이 두 미끄럼쇠 속) ──
  const blade = new THREE.Group();
  blade.name = 'blade';
  const bladeMat = steel({ color: 0xdfe6ee }); // 밝은 강재
  const bladeBody = new THREE.BoxGeometry(0.008, 1.12, 0.03);
  bladeBody.translate(0, 0.56, 0);
  blade.add(mesh(bladeBody, bladeMat));
  // 톱니 40: 앞(+z) 가장자리, 뾰족한 끝이 아래로. Shape(z, y) → rotateY(−90°) 로 세계 (x, y, z) = (−두께, y, z)
  const toothGeos: THREE.BufferGeometry[] = [];
  for (let j = 0; j < 40; j++) {
    const y0 = 0.12 + 0.022 * j;
    const tGeo = extrude(shapeFrom([[0.015, y0], [0.015, y0 + 0.022], [0.024, y0]]), 0.008);
    tGeo.rotateY(-Math.PI / 2);
    toothGeos.push(tGeo);
  }
  blade.add(mesh(merge(toothGeos), bladeMat));
  g.add(blade);

  // ── 용수철(로컬 +x → 세계 +y, 아래 끝 y_u+0.06 에서 위 끝 2.99 까지, scale.x = 길이) ──
  const spring = coilSpring(0.035, 0.007, 8);
  spring.name = 'spring';
  spring.rotation.z = Math.PI / 2;
  g.add(spring);

  // ── 바퀴 축 + 뒤판 보스 ──
  const wheelAxle = shaftZ(0, 0.65, 0.06, 0.035);
  wheelAxle.name = 'wheelAxle';
  g.add(wheelAxle);
  const bossGeo = lathe(tubeProfile(0.036, 0.08, -0.3, -0.2, 0.006), 36);
  bossGeo.rotateX(Math.PI / 2);
  const wheelBoss = mesh(bossGeo, castIron());
  wheelBoss.position.set(0, 0.65, 0);
  g.add(wheelBoss);

  // ── 크랭크 바퀴 묶음(rotation.z = θ′ − 180°) ──
  const crankGroup = new THREE.Group();
  crankGroup.name = 'crankWheelGroup';
  crankGroup.position.set(0, K392.WY, 0);

  const rimGeo = lathe(tubeProfile(0.34, 0.4, -0.04, 0.04, 0.006), 64);
  rimGeo.rotateX(Math.PI / 2);
  const crankWheel = mesh(rimGeo, castIron());
  crankWheel.name = 'crankWheel';
  for (let k = 0; k < 4; k++) {
    // 앞면 각 90° 자리 노란 표시 — 회전이 보이게
    const ang = (k * Math.PI) / 2;
    const mark = mesh(new THREE.BoxGeometry(0.05, 0.03, 0.004), paint(0xf2b619));
    mark.position.set(Math.cos(ang) * 0.37, Math.sin(ang) * 0.37, 0.042);
    mark.rotation.z = ang;
    crankWheel.add(mark);
  }
  crankGroup.add(crankWheel);

  const hubGeo = lathe(tubeProfile(0.036, 0.07, -0.05, 0.05, 0.006), 40);
  hubGeo.rotateX(Math.PI / 2);
  const wheelHub = mesh(hubGeo, castIron());
  wheelHub.name = 'wheelHub';
  crankGroup.add(wheelHub);

  const spokeGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const ang = Math.PI / 4 + (k * Math.PI) / 2;
    const sGeo = new THREE.BoxGeometry(0.28, 0.05, 0.04); // 반지름 0.065 ~ 0.345
    sGeo.rotateZ(ang);
    sGeo.translate(Math.cos(ang) * 0.205, Math.sin(ang) * 0.205, 0);
    spokeGeos.push(sGeo);
  }
  const spokes = mesh(merge(spokeGeos), castIron());
  spokes.name = 'spokes';
  crankGroup.add(spokes);

  const crankArmGeo = extrude(stadiumShape(-0.25, -0.035, 0, 0.035, 0.035), 0.03, 0.004);
  crankArmGeo.translate(0, 0, 0.055); // z 0.04 ~ 0.07
  const crankArm = mesh(crankArmGeo, darkSteel());
  crankArm.name = 'crankArm';
  crankGroup.add(crankArm);

  const crankPinGeo = lathe(rodProfile(0.025, -0.05, 0.05, 0.004, 0.004), 24);
  crankPinGeo.rotateX(Math.PI / 2);
  crankPinGeo.translate(-0.25, 0, 0.09); // z 0.04 ~ 0.14
  const crankPin = mesh(crankPinGeo, steel());
  crankPin.name = 'crankPin';
  crankGroup.add(crankPin);
  g.add(crankGroup);

  // ── 연결 막대(그룹 위치 = P, rotation.z = a, 로컬 +y 가 P → B) ──
  const conRod = new THREE.Group();
  conRod.name = 'conRod';
  const rodMat = paint(0xd8432f);
  const rodBox = new THREE.BoxGeometry(0.05, K392.ROD, 0.03);
  rodBox.translate(0, K392.ROD / 2, 0.1); // z 0.085 ~ 0.115
  conRod.add(mesh(rodBox, rodMat));
  // 양 끝 눈: 고리 안 0.026 바깥 0.045(핀 0.025 와 0.001 틈)
  for (const ey of [0, K392.ROD]) {
    const eye = mesh(new THREE.TorusGeometry(0.0355, 0.0095, 12, 28), rodMat);
    eye.position.set(0, ey, 0.1);
    conRod.add(eye);
  }
  g.add(conRod);

  // ── 회전 화살표(바퀴 둘레, 반시계) ──
  const arrow = rotArrow(0.5, true);
  arrow.position.set(0, K392.WY, 0.18);
  g.add(arrow);

  // ── 이름표 아홉(설계표 ★ 이름표 표 그대로) ──
  g.add(
    leaderTo(tag('크랭크 바퀴', v(-1.25, 0.5, 0.55)), 'crankWheel'),
    leaderTo(tag('연결 막대', v(1.0, 0.85, 0.55)), 'conRod'),
    leaderTo(tag('아래 미끄럼쇠', v(-1.2, 1.4, 0.55)), 'lowerSlide'),
    leaderTo(tag('톱날', v(-0.85, 2.1, 0.55)), 'blade'),
    leaderTo(tag('위 미끄럼쇠', v(-1.05, 2.6, 0.55)), 'upperSlide'),
    leaderTo(tag('용수철', v(-0.85, 3.1, 0.55)), 'spring'),
    leaderTo(tag('위 팔', v(1.1, 3.3, 0.55)), 'arm'),
    leaderTo(tag('작업대', v(1.3, 1.62, 0.55)), 'table'),
    leaderTo(tag('안내 막대', v(1.05, 1.25, 0.55)), 'lowerGuide')
  );

  // ── 자세: θ′ 하나에서 매번 다시 계산 ──
  let st = state392(0);
  const apply = (): void => {
    st = state392(t);
    crankGroup.rotation.z = st.th - Math.PI;
    conRod.position.set(st.px, st.py, 0);
    conRod.rotation.z = st.a;
    lowerSlide.position.y = st.yb;
    slidePin.position.y = st.yb;
    blade.position.y = st.yb;
    upperSlide.position.y = st.yu;
    spring.position.y = st.yu + K392.SLIDE;
    spring.scale.x = st.ls;
  };
  apply();

  const mod = (x: number, m: number): number => ((x % m) + m) % m;
  return {
    group: g,
    view: { pos: [0.6, 1.9, 6.2], target: [0.3, 1.75, 0] },
    notes: () => [
      { label: '크랭크', value: mod(st.th * DEG, 360).toFixed(0) + '°' },
      { label: '톱날 높이', value: (st.yb - 1.15).toFixed(3) + ' (0 ~ 0.5)' },
      { label: '용수철 길이', value: st.ls.toFixed(3) },
      { label: '톱날', value: Math.cos(st.th) < 0 ? '내려가며 자름' : '올라감' },
      { label: '메모', value: '크랭크가 톱날 아래 끝을 당겨 내리고, 위 끝의 용수철이 늘 위로 당겨 톱날 틀 없이도 톱날이 팽팽하다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
