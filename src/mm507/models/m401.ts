// 401 브라우넬의 사점 없는 크랭크 — 플라이휠 앞면의 홈 미끄럼쇠 A 가 손목을 싣고 바퀴보다 앞서 나가 사점을 먼저 넘고,
// 넘은 뒤 소용돌이 스프링 B 가 A 를 멈추개 쪽으로 되민다. 입력은 플라이휠 각 하나(일정 속도).
// 설계표 docs/mm507-sheets/401.md · 시간표·부품은 kit/k401
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { K401, pitman401, slidePlate401, spiralSpring401, state401, treadle401, zCyl401, type State401 } from '../kit/k401';
import { castIron, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, merge, mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const D2R = Math.PI / 180;

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
};

export default function buildM401(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const [OX, OY] = K401.O;
  const [QX, QY] = K401.Q;

  // ── 플라이휠 축(뒤판 보스에서 앞 너트까지) ──
  const shaft = shaftZ(OX, OY, 0.059, 0.025);

  // ── 바퀴 묶음(로컬 +x = 크랭크 반지름, +y = 회전 방향) ──
  const wheelG = new THREE.Group();
  wheelG.position.set(OX, OY, 0);

  const ringShape = new THREE.Shape();
  ringShape.absarc(0, 0, 0.8, 0, Math.PI * 2, false);
  ringShape.holes.push(circlePath(0, 0, 0.7));
  const ringGeo = extrude(ringShape, 0.14, 0.004, 96);
  ringGeo.translate(0, 0, -0.05);
  const diskGeo = new THREE.CylinderGeometry(0.78, 0.78, 0.1, 96);
  diskGeo.rotateX(Math.PI / 2);
  diskGeo.translate(0, 0, -0.05);
  const bossGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.154, 40);
  bossGeo.rotateX(Math.PI / 2);
  bossGeo.translate(0, 0, -0.043);
  const flywheel = mesh(merge([diskGeo, ringGeo, bossGeo]), castIron({ color: 0x3c3f44 }));
  flywheel.name = 'flywheel';
  const stripe = mesh(box(0.71, 0.79, -0.01, 0.01, 0.018, 0.022), paint(0xffffff));
  stripe.name = 'rimMark';

  // 멈추개 나사: 몸통(바퀴에 박힘) + 머리(미끄럼쇠 앞면 위)
  const screws = K401.TS.map((ty, i) => {
    const geo = merge([zCyl401(0.02, -0.01, 0.03), zCyl401(0.035, 0.03, 0.045)]);
    const m = mesh(geo, steel());
    m.name = `stopScrew${i + 1}`;
    m.position.set(K401.RC, ty, 0);
    return m;
  });

  // 눈금(흰 줄 다섯): k 0 = u 0, k 4 = u 0.10
  const tickMat = paint(0xffffff);
  const ticks: THREE.Mesh[] = [];
  for (let k = 0; k <= 4; k++) {
    const m = mesh(box(0.318, 0.345, -0.003, 0.003, -0.002, 0.002), tickMat);
    m.name = `scaleTick${k}`;
    m.position.set(0, 0.4 + 0.025 * k, 0);
    ticks.push(m);
  }

  // 스프링 앵커 핀(허브 보스 앞면에 박힘)
  const anchor = mesh(zCyl401(0.01, 0.03, 0.048), steel());
  anchor.name = 'springAnchor';
  anchor.position.set(0.08 * Math.cos(K401.A_IN), 0.08 * Math.sin(K401.A_IN), 0);

  // 미끄럼쇠 묶음: 판 + 붉은 바늘 + 손목 핀 + 스프링 고리 핀
  const slideG = new THREE.Group();
  const plate = slidePlate401();
  const plateMat = plate.material as THREE.MeshPhysicalMaterial;
  const needleShape = new THREE.Shape();
  [[0.05, 0.39], [0.07, 0.39], [0.098, 0.4], [0.07, 0.41], [0.05, 0.41]].forEach(([x, y], i) =>
    i === 0 ? needleShape.moveTo(x!, y!) : needleShape.lineTo(x!, y!)
  );
  needleShape.closePath();
  const needleExtr = extrude(needleShape, 0.006, 0.0005, 8);
  needleExtr.translate(0, 0, 0.031);
  const needle = mesh(needleExtr, paint(0xd8362f));
  needle.name = 'needle';
  const wristPin = mesh(merge([zCyl401(0.025, 0.03, 0.09), zCyl401(0.04, 0.09, 0.105)]), steel());
  wristPin.name = 'wristPin';
  const loopPin = mesh(zCyl401(0.01, 0.028, 0.048), steel());
  loopPin.name = 'springLoopPin';
  loopPin.position.set(-0.07, -0.2, 0);
  slideG.add(plate, needle, wristPin, loopPin);

  // 스프링 B(매 프레임 다시 만듦)
  const springMat = paint(0x3b7dd8);
  const spring = mesh(spiralSpring401(0), springMat);
  spring.name = 'springB';

  wheelG.add(flywheel, stripe, ...screws, ...ticks, anchor, slideG, spring);

  // ── 연결 막대(맨 앞 층) ──
  const pitmanG = new THREE.Group();
  pitmanG.add(pitman401());

  // ── 발판 받침 기둥 + 받침 핀 + 발판 ──
  const column = mesh(box(0.26, 0.34, 0.17, 0.84, -0.14, -0.04), wood(0x8a5a30));
  column.name = 'treadleColumn';
  const pivot = mesh(merge([zCyl401(0.02, -0.13, 0.04), zCyl401(0.035, 0.04, 0.055)]), steel());
  pivot.name = 'treadlePivot';
  pivot.position.set(QX, QY, 0);
  const treadleG = treadle401();
  treadleG.position.set(QX, QY, 0);

  const arrow = rotArrow(0.95, true);
  arrow.position.set(OX, OY, 0.11);

  g.add(shaft, wheelG, pitmanG, column, pivot, treadleG, arrow);

  // ── 이름표 일곱(이름표 표대로) ──
  g.add(
    leaderTo(tag('A 홈 미끄럼쇠', v(-1.75, 3.2, 0.1)), 'slideA'),
    leaderTo(tag('B 스프링', v(1.25, 2.3, 0.1)), 'springB'),
    leaderTo(tag('크랭크 손목', v(1.15, 3.15, 0.1)), 'wristPin'),
    leaderTo(tag('멈추개 나사', v(-1.95, 2.5, 0.1)), 'stopScrew1'),
    leaderTo(tag('플라이휠', v(-1.85, 1.8, 0.1)), 'flywheel'),
    leaderTo(tag('연결 막대', v(-1.45, 0.95, 0.1)), 'pitman'),
    leaderTo(tag('발판', v(1.75, 1.25, 0.1)), 'treadle')
  );

  let t = 0;
  let st: State401 = state401(0);
  let lastSpringU = -1;
  const pose = (): void => {
    st = state401(t);
    wheelG.rotation.z = st.phi * D2R;
    slideG.position.set(K401.RC, st.u, 0);
    if (Math.abs(st.u - lastSpringU) > 1e-6) {
      const old = spring.geometry;
      spring.geometry = spiralSpring401(st.u);
      old.dispose();
      lastSpringU = st.u;
    }
    pitmanG.position.set(st.W[0], st.W[1], 0);
    pitmanG.rotation.z = Math.atan2(st.T[1] - st.W[1], st.T[0] - st.W[0]);
    treadleG.rotation.z = -st.eps * D2R;
    plateMat.emissive.set(st.phase === 'pushed' ? 0x664400 : 0x000000);
    springMat.emissive.set(st.phase === 'spring' ? 0x1a3a77 : 0x000000);
  };
  pose();

  const nowText = (): string =>
    st.phase === 'pushed'
      ? '발판 압력으로 앞으로'
      : st.phase === 'held'
        ? '손목이 사점을 먼저 넘음'
        : st.phase === 'spring'
          ? '스프링 B 가 되돌림'
          : '뒤 멈추개에 붙음';

  return {
    group: g,
    view: { pos: [0.1, 1.75, 6.0], target: [0.1, 1.75, 0] },
    notes: () => [
      { label: '바퀴 각', value: ((((st.phi % 360) + 360) % 360)).toFixed(0) + '°' },
      { label: '미끄럼쇠 앞섬', value: st.u.toFixed(3) },
      { label: '손목이 앞선 각', value: (Math.atan2(st.u, K401.RC) / D2R).toFixed(1) + '°' },
      { label: '지금', value: nowText() },
      { label: '메모', value: '발판을 누르는 동안 미끄럼쇠 A 가 손목을 싣고 바퀴보다 앞서 나가, 손목이 크랭크보다 먼저 사점을 넘는다' },
      { label: '메모', value: '사점을 넘은 뒤 소용돌이 스프링 B 가 A 를 멈추개 쪽으로 되밀며 그 반작용으로 바퀴를 앞으로 돌린다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      pose();
    }
  };
}
