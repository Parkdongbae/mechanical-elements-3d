// 442 물 푸는 항아리 수차 — 강물이 아래 물갈퀴 판을 밀어 바퀴가 반시계로 돌고, 둘레의 항아리가 물속에서 차올라
// 올라가는 동안 새지 않다가 꼭대기에서 입이 아래로 돌며 옆의 구유에 쏟는다.
// 바퀴 각 θ = 24°·t 하나만 시간표, 항아리 속 물·쏟는 물은 키트 k442 의 부피 식(담는 양 V(e))에서 계산(결정적).
// 설계표 docs/mm507-sheets/442.md · 키트 kit/k442.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { circlePath, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { castIron, darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';
import { zExt } from '../kit/k336';
import {
  K442,
  jarAxis442,
  jarCenter442,
  jarGeometry442,
  jarLevelFor442,
  jarWaterGeometry,
  phi442,
  pouring442,
  vOf442
} from '../kit/k442';

const DEG = Math.PI / 180;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const frac = (x: number): number => x - Math.floor(x);
const mod = (a: number, m: number): number => ((a % m) + m) % m;
const Y_UP = v(0, 1, 0);
const Z_UP = v(0, 0, 1);
const CY = K442.C[1];

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** z 방향 원기둥(반지름 r, z0~z1) — 정면 끝면은 CylinderGeometry 원판 */
function cylZ(r: number, z0: number, z1: number, segs = 32): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 축 z 인 관(lathe 를 눕힌 것) */
function tubeZ(rIn: number, rOut: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, z0, z1), 64);
  g.rotateX(Math.PI / 2);
  return g;
}

/** 흐림 없는 아주 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

export default function buildM442(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 바퀴 묶음(위치 (0, 1.78, 0), rotation.z = θ) ──
  const wheel = new THREE.Group();
  wheel.name = 'wheelGroup';
  wheel.position.set(0, CY, 0);
  g.add(wheel);

  const backRim = mesh(tubeZ(1.0, 1.07, -0.06, -0.02), wood(0x4e3420));
  backRim.name = 'backRim';
  const frontRim = mesh(tubeZ(1.0, 1.07, 0.26, 0.3), wood(0x4e3420));
  frontRim.name = 'frontRim';
  wheel.add(backRim, frontRim);

  // 바퀴살: 두 벌 × 8, r 0.10 ~ 1.01, 폭 0.05
  const spokeGeos: THREE.BufferGeometry[] = [];
  for (const [z0, z1] of [
    [-0.055, -0.025],
    [0.265, 0.295]
  ] as const) {
    for (let i = 0; i < 8; i++) {
      const sg = boxGeo(0.1, 1.01, -0.025, 0.025, z0, z1);
      sg.rotateZ((11.25 + 45 * i) * DEG);
      spokeGeos.push(sg);
    }
  }
  const spokes = mesh(merge(spokeGeos), wood(0x4e3420));
  spokes.name = 'spokes';
  wheel.add(spokes);

  const hub = mesh(cylZ(0.12, -0.1, 0.34, 40), castIron());
  hub.name = 'hub';
  wheel.add(hub);

  // 가로대 16개: 반지름 1.04, z −0.05 ~ 0.29(두 테에 박힘)
  const rungGeos: THREE.BufferGeometry[] = [];
  const boardGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < K442.NJ; k++) {
    const rg = cylZ(0.022, -0.05, 0.29, 14);
    rg.translate(1.04, 0, 0);
    rg.rotateZ(22.5 * k * DEG);
    rungGeos.push(rg);
    // 물갈퀴 판: 반지름 1.00 ~ 1.30, 두께 0.024, z −0.02 ~ 0.26 (두 테 안쪽 옆면에 0.002 묻음)
    const bg = boxGeo(0.995, 1.3, -0.012, 0.012, -0.022, 0.262);
    bg.rotateZ((22.5 * k - 11.25) * DEG);
    boardGeos.push(bg);
  }
  const rungs = mesh(merge(rungGeos), darkSteel());
  rungs.name = 'rungs';
  const boards = mesh(merge(boardGeos), wood(0xb98a52));
  boards.name = 'boards';
  wheel.add(rungs, boards);

  // 항아리 16개 + 묶음 띠 + 속 물
  const jarGeo = jarGeometry442(32);
  const jarMat = glass(0xc96a3a, 0.62);
  const jars = new THREE.Group();
  jars.name = 'jars';
  const straps = new THREE.Group();
  straps.name = 'straps';
  const jarWater = new THREE.Group();
  jarWater.name = 'jarWater';
  const strapGeo = new THREE.TorusGeometry(0.094, 0.006, 10, 40);
  const strapMat = darkSteel();
  const waterMat = glass(0x2f8fe0, 0.85);
  const qJar: THREE.Quaternion[] = [];
  const qJarInv: THREE.Quaternion[] = [];
  const waters: THREE.Mesh[] = [];
  for (let k = 0; k < K442.NJ; k++) {
    const al = 22.5 * k * DEG;
    const axis = jarAxis442(al);
    const c = jarCenter442(al);
    const q = new THREE.Quaternion().setFromUnitVectors(Y_UP, axis);
    qJar.push(q);
    qJarInv.push(q.clone().invert());
    const jar = mesh(jarGeo, jarMat);
    jar.name = `jar${k}`;
    jar.position.copy(c);
    jar.quaternion.copy(q);
    jar.castShadow = false;
    jars.add(jar);
    const st = mesh(strapGeo, strapMat);
    st.position.copy(c).addScaledVector(axis, -0.03);
    st.quaternion.setFromUnitVectors(Z_UP, axis);
    straps.add(st);
    const w = mesh(new THREE.BufferGeometry(), waterMat);
    w.name = `water${k}`;
    w.castShadow = false;
    w.receiveShadow = false;
    w.frustumCulled = false;
    w.position.copy(c);
    w.visible = false;
    jarWater.add(w);
    waters.push(w);
  }
  wheel.add(jars, straps, jarWater);

  // ── 굴대(받침 구멍 0.052 ↔ 굴대 0.05, 앞 끝은 받침 앞면 0.60 보다 0.02 내밀어 같은 면을 피함) ──
  const axle = mesh(cylZ(0.05, -0.24, 0.62, 24), steel());
  axle.name = 'axle';
  axle.position.set(0, CY, 0);
  g.add(axle);

  // ── 뒤 받침(기둥 + 축 구멍 상자를 한 모양으로) ──
  const backShape = shapeFrom([
    [-0.08, 0.175],
    [0.08, 0.175],
    [0.08, 1.68],
    [0.1, 1.68],
    [0.1, 1.88],
    [-0.1, 1.88],
    [-0.1, 1.68],
    [-0.08, 1.68]
  ]);
  backShape.holes.push(circlePath(0, CY, 0.052));
  const backFrame = mesh(zExt(backShape, -0.25, -0.15, 0, 48), wood(0x6e4d30));
  backFrame.name = 'backFrame';
  g.add(backFrame);

  // ── 앞 받침 틀: 축 구멍 상자 + 다리 둘 + 가로대 + 구유 받침 짧은 기둥 ──
  const boxShape = shapeFrom([
    [-0.11, 1.67],
    [0.11, 1.67],
    [0.11, 1.89],
    [-0.11, 1.89]
  ]);
  boxShape.holes.push(circlePath(0, CY, 0.052));
  const legPoly = (s: 1 | -1): V2[] => {
    const p: V2[] = [
      [0.85 * s, 0.175],
      [0.73 * s, 0.175],
      [0.02 * s, 1.69],
      [0.1 * s, 1.69]
    ];
    return s > 0 ? p : p.reverse();
  };
  const aGeos: THREE.BufferGeometry[] = [
    zExt(boxShape, 0.48, 0.6, 0, 48),
    zExt(shapeFrom(legPoly(1)), 0.5, 0.58),
    zExt(shapeFrom(legPoly(-1)), 0.5, 0.58),
    boxGeo(-0.58, 0.58, 0.62, 0.7, 0.51, 0.57),
    boxGeo(-0.04, 0.04, 1.87, 2.124, 0.5, 0.58)
  ];
  const aFrame = mesh(merge(aGeos), wood(0x6e4d30));
  aFrame.name = 'aFrame';
  g.add(aFrame);

  // ── 구유: 바닥 + 뒷벽을 한 단면(L)으로, 앞벽은 물이 보이게 맑은 유리, 오른쪽 끝벽, 왼쪽 기둥 ──
  const trMat = wood(0x8a6238);
  const uShape = shapeFrom([
    [0.38, 2.12],
    [0.71, 2.12],
    [0.71, 2.15],
    [0.41, 2.15],
    [0.41, 2.4],
    [0.38, 2.4]
  ]);
  const uGeo = zExt(uShape, -1.3, 1.3, 0, 4); // 눕히기 전: 압출 z = 구유 길이 2.6(가운데 정렬)
  uGeo.rotateY(-Math.PI / 2); // 단면 x → 세계 z, 압출 z → 세계 −x
  uGeo.translate(-0.65, 0, 0); // x −1.95 ~ 0.65
  const trough = mesh(merge([uGeo, boxGeo(0.62, 0.65, 2.15, 2.4, 0.41, 0.71), boxGeo(-1.95, 0.65, 2.12, 2.16, 0.71, 0.74)]), trMat);
  trough.name = 'trough';
  g.add(trough);
  const troughFront = mesh(boxGeo(-1.95, 0.65, 2.16, 2.4, 0.71, 0.74), clearGlass(0xdfeef5, 0.14));
  troughFront.name = 'troughFront';
  troughFront.castShadow = false;
  g.add(troughFront);
  const troughPost = mesh(boxGeo(-1.84, -1.74, 0.175, 2.13, 0.52, 0.62), wood(0x6e4d30));
  troughPost.name = 'troughPost';
  g.add(troughPost);
  const troughWater = mesh(boxGeo(-1.95, 0.618, 2.152, 2.23, 0.412, 0.708), glass(0x2f9fe8, 0.85));
  troughWater.name = 'troughWater';
  troughWater.castShadow = false;
  g.add(troughWater);

  // ── 강물: 묶음 river = 반투명 물 + 불투명 강바닥(이름표 지시선 대상) ──
  const river = new THREE.Group();
  river.name = 'river';
  // 물 상자(x ±1.99, y 0.182 ~ 0.86, z −0.24 ~ 0.79)는 여섯 면 중 바닥을 뺀 다섯 장의 얇은 물 면으로 — 바퀴·받침이 물속에 잠긴 모습은 같고, 속을 지나는 부품과 부피가 겹치지 않는다
  const pane = (name: string, w: number, h: number, rx: number, ry: number, x: number, y: number, z: number): void => {
    const pg = new THREE.PlaneGeometry(w, h);
    pg.rotateX(rx);
    pg.rotateY(ry);
    const solid = name === 'riverBack'; // 뒤쪽 면은 불투명한 물빛 — 갈색 뒤판이 비쳐 물이 보랏빛이 되지 않게
    const pm = mesh(pg, solid ? paint(0x4f9fd8) : clearGlass(0x2f9fe8, name === 'riverTop' ? 0.35 : 0.16));
    pm.name = name;
    pm.castShadow = false;
    pm.receiveShadow = false;
    pm.position.set(x, y, z);
    river.add(pm);
  };
  pane('riverTop', 3.98, 1.03, -Math.PI / 2, 0, 0, 0.86, 0.275);
  pane('riverFront', 3.98, 0.678, 0, 0, 0, 0.521, 0.79);
  pane('riverBack', 3.98, 0.678, 0, 0, 0, 0.521, -0.241);
  pane('riverLeft', 1.03, 0.678, 0, -Math.PI / 2, -1.99, 0.521, 0.275);
  pane('riverRight', 1.03, 0.678, 0, Math.PI / 2, 1.99, 0.521, 0.275);
  const riverBed = mesh(boxGeo(-1.985, 1.985, 0.17, 0.19, -0.235, 0.785), paint(0x4f9fd8));
  riverBed.name = 'riverBed';
  river.add(riverBed);
  g.add(river);

  // ── 물 입자(표시용): 강물·구유 `waterDots`, 쏟는 물 `pourDots` ──
  const dotGeo = new THREE.SphereGeometry(0.017, 10, 8);
  const dotMat = glow(0xd8f2ff, 0.7);
  const waterDots = new THREE.Group();
  waterDots.name = 'waterDots';
  const riverDots: THREE.Mesh[] = [];
  for (let n = 0; n < 30; n++) {
    const m = mesh(dotGeo, dotMat);
    m.castShadow = false;
    riverDots.push(m);
    waterDots.add(m);
  }
  const troughDots: THREE.Mesh[] = [];
  for (let n = 0; n < 18; n++) {
    const m = mesh(dotGeo, dotMat);
    m.castShadow = false;
    troughDots.push(m);
    waterDots.add(m);
  }
  const pourDots = new THREE.Group();
  pourDots.name = 'pourDots';
  const pour: THREE.Mesh[] = []; // 인덱스 = k·10 + j
  for (let n = 0; n < K442.NJ * 10; n++) {
    const m = mesh(dotGeo, dotMat);
    m.castShadow = false;
    pour.push(m);
    pourDots.add(m);
  }
  // 쏟은 물이 구유에 떨어지는 자리의 물거품 — 늘 두 항아리가 쏟으므로 늘 보인다('쏟는 물' 지시선이 깜박이지 않게 여기를 가리킴)
  const splash = mesh(
    merge(
      [-0.22, -0.05, 0.12, 0.29, 0.44].map((x, i) => {
        const s = new THREE.SphereGeometry(0.036 + 0.006 * (i % 2), 14, 10);
        s.scale(1, 0.4, 1);
        s.translate(x, 2.232, 0.555 + 0.03 * (i % 2));
        return s;
      })
    ),
    dotMat
  );
  splash.name = 'pourSplash';
  splash.castShadow = false;
  pourDots.add(splash);
  g.add(waterDots, pourDots);

  // 회전 화살표(앞에서 보아 반시계)
  const arrow = rotArrow(1.4, true);
  arrow.name = 'rotArrow';
  arrow.position.set(0, CY, 0.32);
  g.add(arrow);

  // 이름표 여덟(이름표 표 그대로)
  g.add(
    leaderTo(tag('쏟는 물', v(-0.2, 1.9, 0.85)), 'pourSplash'),
    leaderTo(tag('항아리', v(1.7, 2.25, 0.85)), 'jars'),
    leaderTo(tag('물갈퀴 판', v(1.5, 0.85, 0.85)), 'boards'),
    leaderTo(tag('구유', v(-1.45, 2.6, 0.85)), 'trough'),
    leaderTo(tag('굴대', v(-0.15, 1.5, 0.85)), 'axle'),
    leaderTo(tag('바퀴 테', v(-1.75, 1.7, 0.85)), 'frontRim'),
    leaderTo(tag('받침 틀', v(0.1, 0.5, 0.85)), 'aFrame'),
    leaderTo(tag('강물', v(1.1, 0.45, 0.85)), 'river')
  );

  // ── 자세: 시간 t 만의 결정적 함수 ──
  let theta = 0;
  let pouringNow = false;
  const tmp = new THREE.Vector3();
  const qy = new THREE.Quaternion();
  const apply = (): void => {
    theta = K442.OMEGA_DEG * DEG * t;
    wheel.rotation.z = theta;
    const thDeg = K442.OMEGA_DEG * t;

    // 항아리 속 물: 부피 V(e) → 물 높이 L → 수평 물 면
    pouringNow = false;
    const wx = Math.sin(theta);
    const wy = Math.cos(theta);
    for (let k = 0; k < K442.NJ; k++) {
      const e = 22.5 * k + thDeg;
      const V = vOf442(e);
      const wm = waters[k]!;
      if (pouring442(e)) pouringNow = true;
      if (V < 0.005) {
        wm.visible = false;
        continue;
      }
      const phi = phi442(e);
      const L = jarLevelFor442(V, phi);
      wm.geometry = jarWaterGeometry(L, phi, wm.geometry);
      // 세계의 위를 항아리 좌표로: 원판 안 "위"(x) 방향으로 돌려 맞춘다
      tmp.set(wx, wy, 0).applyQuaternion(qJarInv[k]!);
      qy.setFromAxisAngle(Y_UP, -Math.atan2(tmp.z, tmp.x));
      wm.quaternion.copy(qJar[k]!).multiply(qy);
      wm.visible = true;
    }

    // 강물 입자 30: 줄 6 × 5, 오른쪽으로 흐름
    riverDots.forEach((m, n) => {
      const row = Math.floor(n / 5);
      const j = n % 5;
      const y = [0.3, 0.5, 0.7][Math.floor(row / 2)]!;
      const z = [0.1, 0.45][row % 2]!;
      m.position.set(-1.9 + 3.8 * frac(j / 5 + row / 30 + 0.14 * t), y, z);
    });
    // 구유 입자 18: 왼쪽으로 흘러 나감
    troughDots.forEach((m, j) => {
      m.position.set(0.58 - 2.5 * frac(j / 18 + t / 5), 2.24, 0.48 + 0.08 * (j % 3));
    });

    // 쏟는 물 16 × 10: 나온 때 te 의 입 자세로 입을 떠나 포물선, 입이 비는 중(dV/de < 0)일 때만 보임
    for (let k = 0; k < K442.NJ; k++) {
      for (let j = 0; j < 10; j++) {
        const m = pour[k * 10 + j]!;
        const tau = 0.38 * frac(j / 10 + k / 16 + t / 0.38);
        const te = t - tau;
        const e = 22.5 * k + K442.OMEGA_DEG * te;
        if (!pouring442(e)) {
          m.visible = false;
          continue;
        }
        const er = e * DEG;
        const ax = -0.5 * Math.sin(er);
        const ay = 0.5 * Math.cos(er);
        const az = 0.866025;
        const sx = K442.RJ * Math.cos(er) + 0.24 * ax;
        const sy = CY + K442.RJ * Math.sin(er) + 0.24 * ay - 0.037;
        const sz = K442.ZJ + 0.24 * az;
        const y = sy + 0.45 * ay * tau - 4.9 * tau * tau;
        if (y <= 2.23) {
          m.visible = false;
          continue;
        }
        m.position.set(sx + 0.45 * ax * tau, y, sz + 0.45 * az * tau);
        m.visible = true;
      }
    }
  };
  apply();

  return {
    group: g,
    view: { pos: [0.5, 2.75, 6.0], target: [-0.15, 1.72, 0.25] },
    notes: () => [
      { label: '바퀴 각', value: mod(theta / DEG, 360).toFixed(0) + '°' },
      { label: '꼭대기 항아리', value: pouringNow ? '구유에 쏟는 중' : '다음 차례를 기다림' },
      { label: '올라가는 항아리의 물', value: '속의 67%' },
      { label: '쏟는 자리', value: '꼭대기 앞뒤(62° ~ 107°)' },
      {
        label: '메모',
        value: '목을 도는 방향으로 30° 앞세워 묶었다. 물에서 나올 때와 올라가는 동안에는 입이 위를 향해 물을 흘리지 않고, 꼭대기를 지나며 입이 아래로 돌아 옆의 구유에 쏟는다.'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
