// 439 물통과 추의 왕복 — 물이 찬 물통이 무거워져 내려가고, 바닥 밸브 대가 물받이 통 속 돌에 부딪혀
// 열리면 물이 빠져 가벼워진 물통이 도르래 반대쪽 추에 끌려 올라간다(왕복 주기 8 초).
// 시간표 y_b(t)·수위 h(t) 하나, 줄은 ropeAround 하나, 밸브·추·도르래는 y_b 의 한 줄 식. 설계표 docs/mm507-sheets/439.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Rope, displayStand, leaderTo, pulley, ropeAround, shaftZ, tag, weight } from '../kit';
import { castIron, copper, ghost, glass, glow, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, lathe, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const PERIOD = 8; // 주기(초)
const PX = -0.6; // 도르래 중심 x
const PY = 2.8; // 도르래 중심 y
const ROPE_C = 0.3; // 줄 중심 반지름 — 접점 (−0.90, 2.80)·(−0.30, 2.80), 회전각 식의 0.30
// 설계표의 도르래 바깥 0.345238 은 검사기 V홈 좌석 모형(줄 중심 = 림 + 0.005)에서 −0.05 묻힘이 나
// k378 선례처럼 줄 중심 0.30 을 지키고 도르래를 0.30 으로 줄임(줄 한 가닥이 x −0.90·−0.30 에 서는 구조는 그대로)
const PULLEY_R = 0.3;
const W_W = 0.24; // 추 폭
const W_H = 0.28; // 추 높이
const HOOK_TOP = W_H / 2 + W_W * 0.1 + W_W * 0.16; // 추 고리 꼭대기 = 몸통 중심 + 0.2024
const SPOUT_L = 2.0153; // 대롱 길이 (1.75, 3.20) → (−0.18, 2.62)

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const frac = (x: number): number => x - Math.floor(x);
/** 설계표 구동의 완화 함수 g(s) = s − sin(2πs)/(2π) */
const ease = (s: number): number => s - (Math.sin(2 * Math.PI * s) / (2 * Math.PI));

interface State439 {
  tc: number; // 주기 안의 시각
  yb: number; // 물통 밑면 높이
  h: number; // 물통 속 수위
  yw: number; // 추 고리 꼭대기 높이
  lift: number; // 밸브 들림
}

/** 시간표 — tc = t mod 8 의 구간별 닫힌 식 */
function state439(t: number): State439 {
  const tc = ((t % PERIOD) + PERIOD) % PERIOD;
  let yb: number;
  let h: number;
  if (tc < 3) {
    yb = 1.9; // 위에서 물을 받음
    h = (0.38 * (tc + 1.5)) / 4.5;
  } else if (tc < 5) {
    yb = 1.9 - 1.1 * ease((tc - 3) / 2); // 가득 차 내려감
    h = 0.38;
  } else if (tc < 6.5) {
    yb = 0.8; // 밸브가 열려 물이 빠짐
    h = 0.38 * (1 - (tc - 5) / 1.5);
  } else {
    yb = 0.8 + 1.1 * ease((tc - 6.5) / 1.5); // 가벼워져 추에 끌려 올라감
    h = (0.38 * (tc - 6.5)) / 4.5;
  }
  const yw = 2.85 - yb;
  const lift = Math.min(0.04, Math.max(0, 0.74 - (yb - 0.1)));
  return { tc, yb, h, yw, lift };
}

/** 두께 지정 상자 (x0~x1, y0~y1, z0~z1) */
function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

export default function buildM439(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  let cur = state439(0);
  g.add(displayStand());

  // ── 도르래 축(뒤판) · 도르래 ──
  const axle = shaftZ(PX, PY, 0.1, 0.03);
  axle.name = 'axle';
  const wheel = pulley(PULLEY_R, { grooved: true, width: 0.1, spokes: 0, hub: 0.032 });
  wheel.name = 'pulley';
  wheel.position.set(PX, PY, 0);
  g.add(axle, wheel);

  // ── 줄(밝은 삼베색) ──
  const rope = new Rope(0.016);
  rope.group.name = 'rope';
  g.add(rope.group);

  // ── 추(줄 왼쪽 끝, 고리 꼭대기에 걸림) ──
  const load = weight(W_W, W_H);
  load.name = 'weight';
  load.position.set(-0.9, cur.yw - HOOK_TOP, 0);
  g.add(load);

  // ── 물통 묶음(그룹 원점 = 물통 밑면 가운데) ──
  const bucketGroup = new THREE.Group();
  bucketGroup.name = 'bucketGroup';
  bucketGroup.position.set(-0.3, cur.yb, 0);
  g.add(bucketGroup);

  // 통 벽: 반투명 나무색 — 수위가 보이게. 바깥 r(s) = 0.17 + 0.02·sin(π·s/0.46), 안쪽 0.012 얇게
  const wallR = (s: number): number => 0.17 + 0.02 * Math.sin((Math.PI * s) / 0.46);
  const wallPts: V2[] = [];
  for (let i = 0; i <= 10; i++) {
    const s = (0.46 * i) / 10;
    wallPts.push([wallR(s), s]);
  }
  for (let i = 10; i >= 0; i--) {
    const s = (0.46 * i) / 10;
    wallPts.push([wallR(s) - 0.012, s]);
  }
  wallPts.push([wallR(0), 0]);
  const wall = mesh(lathe(wallPts, 48), ghost(0xb08850, 0.5));
  wall.name = 'bucket';
  wall.castShadow = false;
  bucketGroup.add(wall);

  // 테 둘(steel, 눕힌 토러스) — 바깥 0.1806 에 0.002 묻힘
  const hoopGeo = new THREE.TorusGeometry(0.1866, 0.008, 8, 48);
  hoopGeo.rotateX(Math.PI / 2);
  for (const y of [0.08, 0.38]) {
    const hoop = mesh(hoopGeo.clone(), steel());
    hoop.name = 'bucketHoop';
    hoop.position.y = y;
    bucketGroup.add(hoop);
  }

  // 바닥판: 원 r 0.165, 구멍 r 0.045, 두께 0.03(아래를 보는 판 — 압출 후 눕힘)
  const floorShape = new THREE.Shape();
  floorShape.absarc(0, 0, 0.165, 0, Math.PI * 2, false);
  floorShape.holes.push(circlePath(0, 0, 0.045));
  const floorGeo = extrude(floorShape, 0.03);
  floorGeo.rotateX(Math.PI / 2);
  floorGeo.translate(0, 0.015, 0);
  const floor = mesh(floorGeo, castIron());
  floor.name = 'bucketFloor';
  bucketGroup.add(floor);

  // 손잡이(반원 토러스, 꼭대기 y 0.65) + 귀 둘(손잡이 끝 x ±0.19 가 귀 윗면 0.46 에 얹힘)
  const bail = mesh(new THREE.TorusGeometry(0.19, 0.012, 8, 32, Math.PI), steel());
  bail.name = 'bail';
  bail.position.set(0, 0.46, 0);
  bucketGroup.add(bail);
  for (const x of [
    [0.168, 0.21],
    [-0.21, -0.168]
  ] as const) {
    const lug = mesh(boxGeo(x[0], x[1], 0.4, 0.46, -0.02, 0.02), steel());
    lug.name = 'bailLugs';
    bucketGroup.add(lug);
  }

  // 밸브: 판(닫히면 바닥판 위 0.03 에 얹혀 구멍을 막음) · 대 · 발
  const disk = mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.015, 32), paint(0xd8432f));
  disk.name = 'valveDisk';
  const stem = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.11, 16), steel());
  stem.name = 'valveStem';
  const foot = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 16), paint(0xd8432f));
  foot.name = 'valveFoot';
  bucketGroup.add(disk, stem, foot);

  // 통 물: r 0.155, y 0.03 ~ 0.03 + h (높이는 scale.y 로)
  const waterGeo = new THREE.CylinderGeometry(0.155, 0.155, 1, 32);
  waterGeo.translate(0, 0.5, 0);
  const bucketWater = mesh(waterGeo, glass(0x3a8fd8, 0.7));
  bucketWater.name = 'bucketWater';
  bucketWater.castShadow = false;
  bucketWater.position.y = 0.03;
  bucketGroup.add(bucketWater);

  // ── 물 대롱(축이 (1.75, 3.20, 0.10) → (−0.18, 2.62, 0.10), 왼쪽 끝이 열린 입) ──
  const spout = new THREE.Group();
  spout.name = 'spout';
  spout.position.set(1.75, 3.2, 0.1);
  spout.quaternion.setFromUnitVectors(v(0, 1, 0), v(-1.93, -0.58, 0).normalize());
  const spoutTube = mesh(lathe(tubeProfile(0.028, 0.04, 0, SPOUT_L), 24), copper());
  spoutTube.name = 'spoutTube';
  const spoutWater = mesh(new THREE.CylinderGeometry(0.025, 0.025, SPOUT_L - 0.02, 16), glass(0x3a8fd8, 0.6));
  spoutWater.name = 'spoutWater';
  spoutWater.castShadow = false;
  spoutWater.position.y = (SPOUT_L - 0.02) / 2; // 입에서 0.02 안은 비워 둠
  spout.add(spoutTube, spoutWater);
  g.add(spout);

  // 대롱 기둥(윗변 = 대롱 밑선, z 0.05 ~ 0.15)
  const postGeo = extrude(shapeFrom([[1.55, 0.18], [1.65, 0.18], [1.65, 3.1282], [1.55, 3.0981]]), 0.1);
  postGeo.translate(0, 0, 0.1);
  const post = mesh(postGeo, wood(0x7a5a3a));
  post.name = 'spoutPost';
  g.add(post);

  // ── 물받이 통(열린 상자, 벽 두께 0.03, 벽 높이 0.62 까지) ──
  const tank = new THREE.Group();
  tank.name = 'tank';
  const tankMat = wood(0x9a7448);
  const tankWallY0 = 0.21; // 바닥판 윗면에서 벽이 시작(맞물림)
  tank.add(
    mesh(boxGeo(-0.75, 0.15, 0.18, 0.21, -0.25, 0.3), tankMat), // 바닥
    mesh(boxGeo(-0.75, -0.72, tankWallY0, 0.62, -0.25, 0.3), tankMat), // 왼 벽
    mesh(boxGeo(0.12, 0.15, tankWallY0, 0.62, -0.25, 0.3), tankMat), // 오른 벽
    mesh(boxGeo(-0.72, 0.12, tankWallY0, 0.62, -0.25, -0.22), tankMat), // 뒷 벽
    mesh(boxGeo(-0.72, 0.12, tankWallY0, 0.62, 0.27, 0.3), tankMat) // 앞 벽
  );
  g.add(tank);

  // 통 물(넘침으로 수위 일정)
  const tankWater = mesh(boxGeo(-0.718, 0.118, 0.212, 0.45, -0.218, 0.268), glass(0x3a8fd8, 0.6));
  tankWater.name = 'tankWater';
  tankWater.castShadow = false;
  g.add(tankWater);

  // 부딪는 돌(통 바닥의 섬, 윗면 0.74 = 판화의 땅)
  const block = mesh(boxGeo(-0.42, -0.18, 0.21, 0.74, -0.1, 0.1), paint(0x8a8a80));
  block.name = 'strikeBlock';
  g.add(block);

  // ── 물 입자: 쏟는 물 12 + 빠지는 물 16 ──
  const dotGeo = new THREE.SphereGeometry(0.018, 12, 8);
  const dotMat = glow(0xd8f2ff, 0.6);
  const mkDots = (n: number): THREE.Mesh[] => {
    const out: THREE.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      const m = mesh(dotGeo, dotMat);
      m.name = 'waterDots';
      m.castShadow = false;
      g.add(m);
      out.push(m);
    }
    return out;
  };
  const pourDots = mkDots(12);
  const drainDots = mkDots(16);

  // ── 이름표 8(설계표 이름표 표대로) ──
  g.add(
    leaderTo(tag('도르래', v(-1.55, 3.05, 0.4)), 'pulley'),
    leaderTo(tag('줄', v(-1.6, 2.2, 0.4)), 'rope'),
    leaderTo(tag('물통', v(0.45, 2.05, 0.4)), 'bucketHoop'),
    leaderTo(tag('바닥 밸브', v(0.55, 1.6, 0.4)), 'valveDisk'),
    leaderTo(tag('추', v(-1.65, 1.25, 0.4)), 'weight'),
    leaderTo(tag('물 대롱', v(0.85, 3.15, 0.4)), 'spout'),
    leaderTo(tag('물받이 통', v(-1.6, 0.36, 0.5)), 'tank'),
    leaderTo(tag('부딪는 돌', v(0.7, 0.95, 0.5)), 'strikeBlock')
  );

  // ── 자세: t 의 닫힌 식으로 매번 다시 계산 ──
  const apply = (): void => {
    cur = state439(t);
    wheel.rotation.z = -(1.9 - cur.yb) / ROPE_C; // 물통이 내려가면 시계
    bucketGroup.position.y = cur.yb;
    load.position.y = cur.yw - HOOK_TOP;
    disk.position.y = 0.0375 + cur.lift;
    stem.position.y = -0.025 + cur.lift;
    foot.position.y = -0.09 + cur.lift;
    bucketWater.scale.y = cur.h;
    bucketWater.visible = cur.h >= 0.005;
    // 줄: 추 고리 꼭대기 → 도르래 위 180° 감음 → 손잡이 꼭대기
    rope.setPath(ropeAround({ p: [-0.9, cur.yw] }, [{ c: [PX, PY], r: ROPE_C, ccw: false }], { p: [-0.3, cur.yb + 0.65] }));
    // 쏟는 물: 대롱 입 아래로 떨어지는 점, 통 물 면 위에서만 보임
    pourDots.forEach((m, j) => {
      const tau = 0.5993 * frac(j / 12 + t / 0.8);
      const y = 2.59 - 4.9 * tau * tau;
      m.position.set(-0.21, y, 0.1);
      m.visible = y > cur.yb + 0.03 + cur.h;
    });
    // 빠지는 물: 돌 윗면 위를 퍼졌다가 네 방향으로 통 물에 떨어짐
    const dirs: [number, number][] = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];
    dirs.forEach(([dx, dz], di) => {
      const e = dz === 0 ? 0.12 : 0.1; // 퍼지는 거리(x 방향이 넓다)
      for (let j = 0; j < 4; j++) {
        const m = drainDots[di * 4 + j];
        if (!m) continue;
        const p = frac(j / 4 + t / 0.6);
        let rho: number;
        let y: number;
        if (p < 0.3) {
          rho = 0.05 + (e - 0.05) * (p / 0.3); // 돌 위를 퍼짐
          y = 0.755;
        } else {
          rho = e + 0.02; // 돌 옆으로 떨어짐
          y = 0.755 - 0.305 * Math.pow((p - 0.3) / 0.7, 2);
        }
        m.position.set(-0.3 + rho * dx, y, rho * dz);
      }
    });
    const drainOn = cur.lift > 0.02 && cur.h > 0.005;
    for (const m of drainDots) m.visible = drainOn;
  };
  apply();

  // 줄 색 — 밝은 삼베(키트 기본 삼줄색 대신)
  const strand = rope.group.children[0];
  if (strand instanceof THREE.Mesh) (strand.material as THREE.MeshStandardMaterial).color.set(0xe8d8a8);

  return {
    group: g,
    notes: () => [
      { label: '물통 높이', value: cur.yb.toFixed(2) },
      { label: '물 수위(가득 = 100)', value: ((100 * cur.h) / 0.38).toFixed(0) },
      { label: '밸브', value: cur.lift > 0.001 ? '열림(돌에 닿음)' : '닫힘' },
      {
        label: '상태',
        value: cur.tc < 3 ? '물을 받는 중' : cur.tc < 5 ? '무거워져 내려가는 중' : cur.tc < 6.5 ? '물이 빠지는 중' : '추에 끌려 올라가는 중'
      },
      {
        label: '메모',
        value: '물이 차면 물통이 추보다 무거워져 내려가고, 밸브 대가 돌에 부딪혀 밸브가 열리면 물이 빠져 가벼워진 물통을 추가 다시 끌어올린다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    },
    view: { pos: [-0.2, 1.9, 6.0], target: [-0.2, 1.75, 0.0] }
  };
}
