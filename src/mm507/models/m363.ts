// 363 시소 — 받침 상자 위 기둥과 받침점 핀, 핀을 꿰뚫은 널판 묶음(좌석·손잡이)이 −33° ↔ +33° 로
// 번갈아 기울고, 낮아진 끝이 고무 멈춤 받침 위에 잠시 얹힌다(한정된 범위의 왕복 운동).
// 설계표 docs/mm507-sheets/363.md · 새 키트 함수 없음(상자·extrude·원기둥만)
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { circlePath, circlePts, extrude, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { paint, rubber, steel, wood } from '../../models/materials';

const DEG = Math.PI / 180;
const A33 = 33 * DEG; // 흔들림 절반각
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** z축 원기둥(z0~z1) */
function cylZ(r: number, z0: number, z1: number, seg = 24): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0, (z0 + z1) / 2);
  return geo;
}

/** g(s) = s − sin(2πs)/(2π) — 양끝에서 부드러운 시간표 */
const ease = (s: number): number => s - Math.sin(2 * Math.PI * s) / (2 * Math.PI);

/** 널판 각 β(t)(rad, 반시계 +) — 주기 4초, ±33° 멈춤에서 0.5초 머묾 (설계표 구동) */
function state363(t: number): number {
  const tc = ((t % 4) + 4) % 4;
  if (tc < 0.5) return -A33;
  if (tc < 2.0) return -A33 + 2 * A33 * ease((tc - 0.5) / 1.5);
  if (tc < 2.5) return A33;
  return A33 - 2 * A33 * ease((tc - 2.5) / 1.5);
}

export default function buildM363(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  let beta = -A33;
  g.add(displayStand());

  // ── 받침 상자(중간 나무) ──
  const base = mesh(new THREE.BoxGeometry(2.25, 0.18, 0.6), wood(0xb08850));
  base.name = 'base';
  base.position.set(-0.025, 0.27, 0.1);
  g.add(base);

  // ── 기둥: 직사각 + 꼭대기 반원(중심 P, 반지름 0.13), 핀 구멍 0.032 ──
  const postPts: V2[] = [
    [-0.13, 0.36],
    [-0.13, 1.7]
  ];
  for (let k = 1; k <= 18; k++) {
    const a = Math.PI * (1 - k / 18); // 180°→0°, 꼭대기 경유
    postPts.push([0.13 * Math.cos(a), 1.7 + 0.13 * Math.sin(a)]);
  }
  postPts.push([0.13, 0.36]);
  const postShape = shapeFrom(postPts);
  postShape.holes.push(circlePath(0, 1.7, 0.032));
  const post = mesh(extrude(postShape, 0.14), wood(0x7a5a3a));
  post.name = 'post';
  g.add(post);

  // ── 오목 버팀 둘: 바닥에서 기둥 옆면으로 오목하게 휜 판 ──
  const braceShape = (s: 1 | -1): THREE.Shape => {
    const pts: V2[] = [
      [-0.13 * s, 0.36],
      [-0.525 * s, 0.36]
    ];
    for (let k = 1; k <= 9; k++) {
      const ph = k * 10 * DEG;
      pts.push([s * (-0.525 + 0.395 * Math.sin(ph)), 1.396 - 1.036 * Math.cos(ph)]);
    }
    return shapeFrom(pts);
  };
  const braceL = mesh(extrude(braceShape(-1), 0.1), wood(0x7a5a3a));
  braceL.name = 'braceL';
  const braceR = mesh(extrude(braceShape(1), 0.1), wood(0x7a5a3a));
  braceR.name = 'braceR';
  g.add(braceL, braceR);

  // ── 받침점 핀(머리 둘) + 와셔 둘(기둥 ↔ 널판 사이) ──
  const pivotPin = mesh(merge([cylZ(0.03, -0.09, 0.35), cylZ(0.05, -0.11, -0.09), cylZ(0.05, 0.35, 0.37)]), steel());
  pivotPin.name = 'pivotPin';
  pivotPin.position.set(0, 1.7, 0);
  const washerB = mesh(cylZ(0.06, -0.09, -0.07), steel());
  washerB.name = 'washerB';
  washerB.position.set(0, 1.7, 0);
  const washerF = mesh(cylZ(0.06, 0.07, 0.09), steel());
  washerF.name = 'washerF';
  washerF.position.set(0, 1.7, 0);
  g.add(pivotPin, washerB, washerF);

  // ── 널판 묶음(그룹 원점 = 핀, rotation.z = β) ──
  const plankGroup = new THREE.Group();
  plankGroup.name = 'plankGroup';
  plankGroup.position.set(0, 1.7, 0);
  g.add(plankGroup);

  // 널판: 널판자 + 핀 자리 통(r 0.07), 구멍 0.032 — z 0.09~0.33
  const plankRect = shapeFrom([
    [-1.6, -0.03],
    [1.6, -0.03],
    [1.6, 0.03],
    [-1.6, 0.03]
  ]);
  plankRect.holes.push(circlePath(0, 0, 0.032));
  const boss = shapeFrom(circlePts(0.07, 32));
  boss.holes.push(circlePath(0, 0, 0.032));
  const plank = mesh(merge([extrude(plankRect, 0.24), extrude(boss, 0.24)]), wood(0xd8aa66));
  plank.name = 'plank';
  plank.position.z = 0.21;
  plankGroup.add(plank);

  // 좌석: 등받이(이름표 대상) + 옆판 둘 + 방석 — s=1 오른쪽 빨강, s=−1 왼쪽 파랑
  const buildSeat = (s: 1 | -1, color: number, name: string): void => {
    const back = mesh(new THREE.BoxGeometry(0.08, 0.5, 0.24), paint(color));
    back.name = name;
    back.position.set(s * 1.56, 0.28, 0.21);
    plankGroup.add(back);
    // 옆판: 반타원(중심 (s·1.52, 0.30), x 0.13·y 0.20), 직선 x s·1.52 로 닫음 — z 0.09~0.11 · 0.31~0.33
    const sidePts: V2[] = [];
    for (let k = 0; k <= 12; k++) {
      const ph = k * 15 * DEG;
      sidePts.push([s * (1.52 - 0.13 * Math.sin(ph)), 0.3 + 0.2 * Math.cos(ph)]);
    }
    const sideGeo = extrude(shapeFrom(sidePts), 0.02);
    const sideA = mesh(sideGeo.clone(), paint(color));
    sideA.position.z = 0.1;
    const sideB = mesh(sideGeo, paint(color));
    sideB.position.z = 0.32;
    plankGroup.add(sideA, sideB);
    // 방석: 반타원(중심 (s·1.31, 0.03), x 0.20·y 0.12), 직선 y 0.03 로 닫음 — z 0.12~0.30
    const cushPts: V2[] = [];
    for (let k = 0; k <= 12; k++) {
      const ph = k * 15 * DEG;
      cushPts.push([s * (1.31 + 0.2 * Math.cos(ph)), 0.03 + 0.12 * Math.sin(ph)]);
    }
    const cush = mesh(extrude(shapeFrom(cushPts), 0.18), paint(color));
    cush.position.z = 0.21;
    plankGroup.add(cush);
  };
  buildSeat(-1, 0x2f6db5, 'seatL');
  buildSeat(1, 0xc8553d, 'seatR');

  // 손잡이: 작은 기둥 + 가로 막대 — s=1 오른쪽, s=−1 왼쪽
  const buildHandle = (s: 1 | -1, name: string): void => {
    const stub = new THREE.BoxGeometry(0.04, 0.12, 0.18);
    stub.translate(s * 1.01, 0.09, 0.21);
    const bar = cylZ(0.02, 0.1, 0.32, 16);
    bar.translate(s * 1.01, 0.15, 0);
    const handle = mesh(merge([stub, bar]), steel());
    handle.name = name;
    plankGroup.add(handle);
  };
  buildHandle(-1, 'handleL');
  buildHandle(1, 'handleR');

  // ── 멈춤 받침 둘(보충): 나무 기둥 + 고무(윗면 = 널판 밑면보다 0.002 아래) ──
  const stopPostR = mesh(new THREE.BoxGeometry(0.12, 0.6, 0.2), wood(0x7a5a3a));
  stopPostR.name = 'stopPostR';
  stopPostR.position.set(0.95, 0.66, 0.21);
  const stopR = mesh(
    extrude(shapeFrom([[0.89, 0.96], [1.01, 0.96], [1.01, 1.006327], [0.89, 1.084256]]), 0.2),
    rubber({ color: 0x222222 })
  );
  stopR.name = 'stopR';
  stopR.position.z = 0.21;
  const stopPostL = mesh(new THREE.BoxGeometry(0.12, 0.6, 0.2), wood(0x7a5a3a));
  stopPostL.name = 'stopPostL';
  stopPostL.position.set(-0.95, 0.66, 0.21);
  const stopL = mesh(
    extrude(shapeFrom([[-0.89, 0.96], [-1.01, 0.96], [-1.01, 1.006327], [-0.89, 1.084256]]), 0.2),
    rubber({ color: 0x222222 })
  );
  stopL.name = 'stopL';
  stopL.position.z = 0.21;
  g.add(stopPostR, stopR, stopPostL, stopL);

  // ── 이름표 일곱(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('널판', v(0, 3.08, 0.5)), 'plank'),
    leaderTo(tag('받침점 핀', v(0, 2.45, 0.5)), 'pivotPin'),
    leaderTo(tag('왼쪽 좌석', v(-2.15, 2.7, 0.5)), 'seatL'),
    leaderTo(tag('오른쪽 좌석', v(2.06, 2.7, 0.5)), 'seatR'),
    leaderTo(tag('손잡이', v(-2.15, 2.22, 0.5)), 'handleL'),
    leaderTo(tag('기둥', v(-0.75, 0.7, 0.5)), 'post'),
    leaderTo(tag('멈춤 받침', v(2.1, 0.45, 0.5)), 'stopR')
  );

  // ── 자세: β 하나가 전부(결정적, 매번 다시 계산) ──
  const apply = (): void => {
    beta = state363(t);
    plankGroup.rotation.z = beta;
  };
  apply();

  const deg = (r: number): number => r / DEG;
  return {
    group: g,
    view: { pos: [0, 1.7, 6.4], target: [0, 1.65, 0.12] },
    notes: () => [
      { label: '널판 각', value: deg(beta).toFixed(1) + '°' },
      { label: '흔들림 범위', value: '−33° ~ +33°' },
      { label: '상태', value: Math.abs(deg(beta)) > 32.99 ? '멈춤 받침에 얹힘' : '흔들리는 중' },
      { label: '메모', value: '받침점 핀을 중심으로 한쪽이 올라가면 다른 쪽이 내려간다. 끝이 멈춤 받침에 닿으면 더 기울지 않아 정해진 각도 안에서만 번갈아 흔들린다' },
      { label: '메모', value: '판화에는 흔들림을 막는 것이 없어 받침 상자 위에 고무 멈춤 받침 둘을 더했다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
