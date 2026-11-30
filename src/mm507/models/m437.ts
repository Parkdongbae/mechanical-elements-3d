// 437 소용돌이형 수차 — 판화는 위에서 본 평면도: 축이 세로로 서고 바퀴가 수평으로 돈다.
// 물탱크의 물이 맑은 물길로 덮개 입구(왼쪽이 열림)에 들어와 소용돌이 덮개 b 를 따라 시계 방향으로 돌며 날개 a 를 밀고,
// 날개 사이로 안쪽에 든 물은 바닥의 기운 버킷 c 로 들어가 틈에서 반시계로 비스듬히 뿜어지며 바퀴를 더 민 뒤 아래 물받이로 떨어진다.
// 설계표 docs/mm507-sheets/437.md · 키트 kit/k437.ts. 바퀴 각 θ = (π/2)·t 하나만 시간표, 물 입자는 모두 t 의 식.
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { floorStand, leaderTo, rotArrow, setMM, tag } from '../kit';
import { K437, arrow437, flowArrow437, louverBucket437, polar437, spiralIn437, spiralOut437, state437, troughFloorY437 } from '../kit/k437';
import { brass, castIron, darkSteel, glass, glow, ghost, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const { X0, Z0, H } = K437;

/** 흐림 없는 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게(466 과 같은 방식) */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/** 물속 부품·물 점을 물보다 나중에 한 번 더 그려 색이 물빛에 묻히지 않게(466 과 같은 방식) — 깊이 비교는 그대로 */
function crispInWater(root: THREE.Object3D, names: string[]): void {
  const found = new Set<THREE.Mesh>();
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      if ((c as THREE.Mesh).isMesh === true) found.add(c as THREE.Mesh);
    });
  });
  for (const m of found) {
    const mat = m.material as THREE.Material;
    if (/dot/i.test(m.name)) {
      mat.transparent = true;
      m.renderOrder = 3;
      continue;
    }
    const over = mat.clone();
    over.transparent = true;
    const twin = new THREE.Mesh(m.geometry, over);
    twin.name = `${m.name}Over`;
    twin.receiveShadow = true;
    twin.renderOrder = 3;
    setMM(twin, { kind: 'flow' }); // 겹쳐 그리기 — 검사·지시선에서 뺀다
    m.add(twin);
  }
}

/** 평면 그룹(x, yo, z) 안의 윤곽을 z0 ~ z1 로 압출한 메시 */
function plate(shape: THREE.Shape, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(extrude(shape, z1 - z0, 0, 64), mat);
  m.position.z = (z0 + z1) / 2;
  m.name = name;
  return m;
}

/** 평면 그룹 상자 (x0~x1, yo0~yo1, z0~z1) */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.name = name;
  return m;
}

/** 평면 그룹 원기둥(축 z), 중심 (x, yo), z0 ~ z1 */
function cylZ(x: number, y: number, r: number, z0: number, z1: number, mat: THREE.Material, name: string, segs = 40): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  geo.rotateX(Math.PI / 2);
  const m = mesh(geo, mat);
  m.position.set(x, y, (z0 + z1) / 2);
  m.name = name;
  return m;
}

/** 세계 상자 (x0~x1, y0~y1, z0~z1) */
function boxW(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  m.name = name;
  return m;
}

/** 세계 세로 원기둥 중심 (x, z), y0 ~ y1 */
function cylY(x: number, z: number, r: number, y0: number, y1: number, mat: THREE.Material, name: string, segs = 40): THREE.Mesh {
  const m = mesh(new THREE.CylinderGeometry(r, r, y1 - y0, segs), mat);
  m.position.set(x, (y0 + y1) / 2, z);
  m.name = name;
  return m;
}

/** (z, y) 윤곽을 x 방향으로 압출(폭 w, 중심 x) — 낮은 물길의 기운 바닥·옆벽·물 */
function slopeSlab(pts: V2[], cx: number, w: number, mat: THREE.Material, name: string): THREE.Mesh {
  const geo = extrude(shapeFrom(pts), w, 0, 4);
  geo.rotateY(-Math.PI / 2); // 윤곽 x → 세계 z, 압출 방향 → 세계 x
  const m = mesh(geo, mat);
  m.position.x = cx;
  m.name = name;
  return m;
}

/** 나선 점열: α 를 a0 → a1 (step 도) 로 가며 반지름 함수 rf 적용(평면 좌표) */
function spiralPts(rf: (a: number) => number, a0: number, a1: number, step: number): V2[] {
  const out: V2[] = [];
  const n = Math.round(Math.abs(a1 - a0) / step);
  const sgn = a1 >= a0 ? 1 : -1;
  for (let i = 0; i <= n; i++) {
    const a = a0 + sgn * step * i;
    out.push(polar437(rf(a), a));
  }
  return out;
}

export default function buildM437(): MovementModel {
  const g = new THREE.Group();
  let tm = 0;
  g.add(floorStand(4.6, 4.2));

  const iron = castIron();
  const legMat = steel();
  const tankMat = paint(0x7d8792, { roughness: 0.55 });
  const basinMat = paint(0x2f9e6b, { roughness: 0.5 });
  const waterMat = (o: number): THREE.MeshPhysicalMaterial => clearGlass(0x3a8fd8, o);
  const water = <T extends THREE.Object3D>(o: T): T => setMM(o, { kind: 'flow' });

  // 평면 그룹: 판화(위에서 본 평면도)의 (x, yo, z) → 세계 (X0 + x, H + z, Z0 − yo)
  const pl = new THREE.Group();
  pl.name = 'plan';
  pl.rotation.x = -Math.PI / 2;
  pl.position.set(X0, H, Z0);
  g.add(pl);

  // ── 덮개 바닥판: 나선 바깥 + 왼쪽으로 열린 입구 물길 바닥 · 바퀴 자리 구멍 r 0.82 ──
  {
    const pts: V2[] = [[-0.74, 1.54], [-0.74, 0.61], ...spiralPts(spiralOut437, -220, 85, 5), [0.0, 1.54]];
    const shape = shapeFrom(pts);
    shape.holes.push(circlePath(0, 0, 0.82));
    pl.add(plate(shape, -0.06, -0.02, iron, 'casingPlate'));
  }

  // ── 소용돌이 덮개 b: 위 토막(위 벽이 왼쪽으로 곧게 이어짐) + 나머지(혀까지) ──
  {
    const top: V2[] = [[-0.7, 1.54], ...spiralPts(spiralOut437, 90, 20, 5), ...spiralPts(spiralIn437, 20, 90, 5), [-0.7, 1.48]];
    pl.add(plate(shapeFrom(top), -0.02, 0.22, iron, 'spiralWallTop'));
    // 혀: 나선 끝(α 125°)에서 α 90° 까지 이어지는 두꺼운 벽 r 0.86 ~ 0.92 — 입구 물길의 아래 벽
    const tongueOut: V2[] = [];
    const tongueIn: V2[] = [];
    for (let a = 120; a >= 90; a -= 5) tongueOut.push(polar437(0.92, a));
    for (let a = 90; a <= 120; a += 5) tongueIn.push(polar437(0.86, a));
    const rest: V2[] = [...spiralPts(spiralOut437, 20, -235, 5), ...tongueOut, ...tongueIn, ...spiralPts(spiralIn437, -235, 20, 5)];
    pl.add(plate(shapeFrom(rest), -0.02, 0.22, iron, 'spiralWall'));
  }

  // ── 입구 테(플랜지): 입구 물길 왼쪽 끝에 두른 놋쇠 틀 — 안은 열린 직사각형 yo 0.66 ~ 1.48, z −0.02 ~ 0.22 ──
  {
    const fl = new THREE.Group();
    fl.name = 'inletFlange';
    const fm = brass();
    fl.add(
      box(-0.745, -0.68, 1.48, 1.6, -0.062, 0.26, fm, 'flangeTop'),
      box(-0.745, -0.68, 0.56, 0.66, -0.062, 0.26, fm, 'flangeBottom'),
      box(-0.745, -0.68, 0.56, 1.6, 0.22, 0.26, fm, 'flangeCeil')
    );
    pl.add(fl);
  }

  // ── 볼트 귀: 덮개 바닥판 둘레(판화처럼) ──
  {
    const boltMat = brass();
    [-215, -185, -155, -125, -95, -65, -35, -5, 25, 55].forEach((a, i) => {
      const [x, y] = polar437(spiralOut437(a) + 0.04, a);
      pl.add(cylZ(x, y, 0.055, -0.062, -0.017, iron, `lug${i}`, 24));
      pl.add(cylZ(x, y, 0.028, -0.019, -0.004, boltMat, `bolt${i}`, 16));
    });
  }

  // ── 바퀴 묶음 ──
  const wheelGroup = new THREE.Group();
  wheelGroup.name = 'wheelGroup';
  pl.add(wheelGroup);
  {
    // 바퀴 판: 반투명 밝은 놋쇠, 부채꼴 구멍 넷
    const wp = new THREE.Shape();
    wp.absarc(0, 0, K437.R_WHEEL, 0, Math.PI * 2, false);
    for (const a0 of [45, -45, 225, 135]) wp.holes.push(annularSector(0.13, 0.5, a0 * DEG, (a0 + 45) * DEG));
    const pm = mesh(extrude(wp, 0.04, 0, 64), ghost(0xd9c27a, 0.45));
    pm.position.z = -0.02;
    pm.name = 'wheelPlate';
    wheelGroup.add(pm);

    // 굴대
    wheelGroup.add(cylZ(0, 0, K437.R_HUB, -0.05, 0.24, brass(), 'hub', 48));

    // 날개 a 여덟(빨강) — 판 앞면에 0.002 묻어 섬
    const vaneMat = paint(0xd8432f, { roughness: 0.5 });
    for (let k = 0; k < 8; k++) {
      const m = box(0.52, 0.8, -0.0175, 0.0175, -0.002, 0.2, vaneMat, `vaneA${k}`);
      const holder = new THREE.Group();
      holder.rotation.z = k * 45 * DEG;
      holder.add(m);
      wheelGroup.add(holder);
    }

    // 갈비 여덟: 한 메시
    const ribGeos: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 8; k++) {
      const b = new THREE.BoxGeometry(0.405, 0.014, 0.052); // 반지름 0.12 ~ 0.525
      b.translate((0.12 + 0.525) / 2, 0, (-0.002 + 0.05) / 2);
      b.rotateZ(k * 45 * DEG);
      ribGeos.push(b);
    }
    const ribMerged = merge(ribGeos);
    const ribs = mesh(ribMerged, brass());
    ribs.name = 'ribs';
    wheelGroup.add(ribs);

    // 기운 버킷 c 넷 — 바퀴 판 밑(바닥 쪽)에서 덮개 바닥판 구멍 속으로 내려옴
    const names = ['bucketC1', 'bucketC2', 'bucketC3', 'bucketC4'];
    [45, -45, 225, 135].forEach((a0, i) => {
      const b = louverBucket437(a0, 0.13, 0.5);
      b.name = names[i]!;
      wheelGroup.add(b);
    });

    // 분사 화살표 넷: 구멍 끝(반지름 0.32, a1)에서 반시계 접선 + 아래로
    const jets = new THREE.Group();
    jets.name = 'jetArrows';
    for (const a0 of [45, -45, 225, 135]) {
      const a1 = (a0 + 45) * DEG;
      const ar = arrow437(0.24, 0x2f7fd8);
      ar.position.set(0.32 * Math.cos(a1), 0.32 * Math.sin(a1), -0.17);
      ar.quaternion.setFromUnitVectors(v(1, 0, 0), v(-Math.sin(a1) * 1.6, Math.cos(a1) * 1.6, -0.5).normalize());
      jets.add(ar);
    }
    wheelGroup.add(jets);
  }

  // ── 세로 축(바퀴와 함께 돎): 아래 끝이 물받이 가운데 받침 속에 ──
  const shaft = cylZ(0, 0, 0.05, -0.3, 0.27, steel(), 'shaft', 32);
  pl.add(shaft);

  // ── 물(투명 파랑, 고정) — 덮개 속 ──
  {
    // 입구 물길 물: 위 벽 안쪽 ~ 혀 바깥쪽, x −0.67 ~ 0
    const rb = (a: number): number => (a >= 125 ? spiralOut437(a - 360) + 0.003 : 0.923);
    const pts: V2[] = [[-0.67, 1.475], [0.0, 1.475]];
    for (let a = 90; a <= 150; a += 1) {
      const [x, y] = polar437(rb(a), a);
      if (x < -0.67) break;
      pts.push([x, y]);
    }
    const dw = plate(shapeFrom(pts), 0, 0.2, waterMat(0.3), 'ductWater');
    dw.castShadow = false;
    pl.add(water(dw));
    const inner = spiralPts((a) => spiralIn437(a) - 0.003, 90, -235, 5);
    const outer = spiralPts(() => 0.815, -235, 90, 5);
    const vw = plate(shapeFrom([...inner, ...outer]), 0, 0.2, waterMat(0.22), 'voluteWater');
    vw.castShadow = false;
    pl.add(water(vw));
  }

  // ── 흐름 화살표 · 회전 화살표(평면 그룹 안) ──
  const flow = flowArrow437([v(0.2, 1.23, 0.24), v(0.75, 1.0, 0.24), v(1.08, 0.53, 0.24)], 0x2f7fd8);
  flow.name = 'flowArrow';
  pl.add(flow);
  const rot = rotArrow(0.36, false);
  rot.position.set(0, 0, 0.26);
  pl.add(rot);

  // ── 덮개 다리: 덮개 바닥판 밑 가는 기둥 넷(앞쪽은 틔움) ──
  {
    const legs: [number, number][] = [
      [1.128, 0.41],
      [0.525, -0.909],
      [-0.63, -0.751],
      [-0.4, 1.15]
    ];
    legs.forEach(([x, y], i) => g.add(cylY(X0 + x, Z0 - y, 0.035, 0.178, H - 0.055, legMat, `casingLeg${i}`, 20)));
  }

  // ── 물받이: 바퀴 밑 낮은 둥근 통 + 가운데 받침 기둥(세로 축 아래 축받이) + 흘러나가는 낮은 물길 ──
  {
    const R = K437.BASIN_R;
    const grp = new THREE.Group();
    grp.name = 'basin';
    grp.add(cylY(X0, Z0, R + 0.04, 0.178, 0.22, basinMat, 'basinFloor', 72));
    const dlt = Math.asin(0.17 / (R + 0.02));
    const wallHi = mesh(lathe(tubeProfile(R, R + 0.04, 0.2, 0.55), 72, dlt, Math.PI * 2 - 2 * dlt), basinMat);
    wallHi.position.set(X0, 0, Z0);
    wallHi.name = 'basinWall';
    grp.add(wallHi);
    const wallLo = mesh(lathe(tubeProfile(R, R + 0.04, 0.2, 0.345), 16, -dlt, 2 * dlt), basinMat);
    wallLo.position.set(X0, 0, Z0);
    wallLo.name = 'basinSill';
    grp.add(wallLo);
    g.add(grp);
    // 가운데 받침 기둥 + 축받이 목(놋쇠): 축 아래 끝(y 0.85)이 목 속에
    g.add(cylY(X0, Z0, 0.06, 0.2, 0.8, darkSteel(), 'basinPost', 24));
    g.add(cylY(X0, Z0, 0.09, 0.78, 0.92, brass(), 'basinCollar', 32));
    // 물받이 물
    const bw = cylY(X0, Z0, R - 0.005, 0.222, K437.BASIN_SURF + 0.01, waterMat(0.45), 'basinWater', 72);
    bw.castShadow = false;
    g.add(water(bw));
    // 수면 테두리 선(떨어진 물이 닿는 자리를 알리는 흰 물결 테)
    const ringGeo = new THREE.TorusGeometry(0.66, 0.01, 8, 80, Math.PI * 2 - 0.56);
    ringGeo.rotateZ(1.85); // 물길 문턱 쪽(+z) 0.56 rad 를 비워 물 점이 지나게
    ringGeo.rotateX(Math.PI / 2);
    const ring = mesh(ringGeo, paint(0xeef1f4, { roughness: 0.4 }));
    ring.position.set(X0, K437.BASIN_SURF + 0.006, Z0);
    ring.name = 'splashRing';
    g.add(ring);

    // 흘러나가는 낮은 물길(앞으로, 바닥 틀 가장자리에서 끝)
    const zs = Z0 + 0.74;
    const ze = K437.TROUGH_END_Z;
    const f = (z: number): number => troughFloorY437((z - zs) / (ze - zs));
    const tg = new THREE.Group();
    tg.name = 'trough';
    tg.add(slopeSlab([[zs, 0.178], [ze, 0.178], [ze, f(ze)], [zs, f(zs)]], X0, 0.34, basinMat, 'troughFloor'));
    const zs2 = Z0 + 0.74;
    for (const sx of [-0.185, 0.185]) tg.add(slopeSlab([[zs2, 0.178], [ze, 0.178], [ze, f(ze) + 0.12], [zs2, f(zs2) + 0.12]], X0 + sx, 0.03, basinMat, `troughSide${sx < 0 ? 'L' : 'R'}`));
    g.add(tg);
    const tw = slopeSlab([[zs, f(zs) + 0.002], [ze, f(ze) + 0.002], [ze, f(ze) + 0.075], [zs, f(zs) + 0.075]], X0, 0.3, waterMat(0.5), 'troughWater');
    tw.castShadow = false;
    g.add(water(tw));
  }

  // ── 물탱크(다리 위, 앞은 맑은 유리) + 맑은 네모 물길(덮개 입구 테까지, 내리막은 없고 평평) ──
  {
    const tk = new THREE.Group();
    tk.name = 'tankFrame';
    const Y0 = 1.09;
    const Y1 = 1.13;
    const YT = 2.2;
    tk.add(
      boxW(-1.95, -1.17, Y0, Y1, -1.26, -0.24, tankMat, 'tankFloor'),
      boxW(-1.95, -1.91, Y1, YT, -1.26, -0.24, tankMat, 'tankLeft'),
      boxW(-1.91, -1.21, Y1, YT, -1.26, -1.22, tankMat, 'tankBack'),
      // 오른쪽 벽: 입구(물길) 구멍 z −1.18 ~ −0.36, y 1.13 ~ 1.37 을 비움
      boxW(-1.21, -1.17, 1.37, YT, -1.26, -0.24, tankMat, 'tankRightTop'),
      boxW(-1.21, -1.17, Y1, 1.37, -1.26, -1.18, tankMat, 'tankRightA'),
      boxW(-1.21, -1.17, Y1, 1.37, -0.36, -0.24, tankMat, 'tankRightB')
    );
    g.add(tk);
    g.add(boxW(-1.91, -1.21, Y1, YT, -0.28, -0.24, clearGlass(0xcfe8ff, 0.06), 'tankGlass'));
    const tw = boxW(-1.909, -1.211, 1.132, 1.9, -1.218, -0.282, waterMat(0.45), 'tankWater');
    tw.castShadow = false;
    g.add(water(tw));
    for (const [x, z] of [[-1.9, -1.21], [-1.22, -1.21], [-1.9, -0.29], [-1.22, -0.29]] as [number, number][]) g.add(cylY(x, z, 0.035, 0.178, Y0 + 0.005, legMat, `tankLeg_${x}_${z}`, 20));

    // 맑은 네모 물길: 탱크 오른쪽 벽 x −1.17 ~ 덮개 입구 테 x X0 − 0.745
    const xe = X0 - 0.745;
    const gl = clearGlass(0xcfe8ff, 0.1);
    const floorMat = paint(0x2a6fb0, { roughness: 0.6 });
    const edge = paint(0x7d8792, { roughness: 0.5 });
    const ch = new THREE.Group();
    ch.name = 'inletChannel';
    ch.add(
      boxW(-1.17, xe, Y0, Y1, -1.2, -0.34, floorMat, 'channelFloor'),
      boxW(-1.17, xe, Y1, 1.39, -1.2, -1.18, gl, 'channelBack'),
      boxW(-1.17, xe, Y1, 1.39, -0.36, -0.34, gl, 'channelFront'),
      boxW(-1.17, xe, 1.39, 1.41, -1.2, -1.17, edge, 'channelRailBack'),
      boxW(-1.17, xe, 1.39, 1.41, -0.37, -0.34, edge, 'channelRailFront')
    );
    g.add(ch);
    const cw = boxW(-1.17, xe - 0.002, 1.133, 1.35, -1.178, -0.362, clearGlass(0x2a7fd4, 0.8), 'channelWater');
    cw.castShadow = false;
    g.add(water(cw));
  }

  // ── 물 입자 ──
  const NDOT = state437(0).dots.length;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 12, 8), glow(0xd8f2ff, 0.6), NDOT);
  dots.name = 'waterDots';
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.frustumCulled = false;
  g.add(water(dots));
  const mat4 = new THREE.Matrix4();

  crispInWater(g, ['basinPost', 'basinCollar', 'waterDots', 'ribs', 'hub', 'bucketC1', 'bucketC2', 'bucketC3', 'bucketC4', ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => `vaneA${k}`)]);

  // ── 이름표 10 ──
  g.add(
    leaderTo(tag('a 날개(위)', v(-0.61, 1.76, -1.44)), 'vaneA3'),
    leaderTo(tag('a 날개(왼쪽)', v(-2.06, 0.26, 0.72)), 'vaneA5'),
    leaderTo(tag('a 날개(오른쪽)', v(1.83, 1.76, -1.58)), 'vaneA7'),
    leaderTo(tag('b 소용돌이 덮개', v(1.47, 2.32, -1.9)), 'spiralWallTop'),
    leaderTo(tag('c 버킷(위)', v(2.12, 1.18, -0.67)), 'bucketC1'),
    leaderTo(tag('c 버킷(아래)', v(2.15, 0.38, 0.4)), 'bucketC2'),
    leaderTo(tag('물 들어오는 관', v(-0.9, 2.32, -1.76)), 'inletFlange'),
    leaderTo(tag('빠지는 물', v(2.02, 0.07, 0.58)), 'splashRing'),
    leaderTo(tag('물받이 통', v(-1.14, 0.15, 1.19)), 'basinWall'),
    leaderTo(tag('물탱크', v(-2.6, 2.32, -1.66)), 'tankFrame')
  );

  // ── 자세: 시간 t 만의 닫힌 식 ──
  let theta = 0;
  const apply = (): void => {
    const s = state437(tm);
    theta = s.theta;
    wheelGroup.rotation.z = -theta;
    shaft.rotation.z = -theta;
    for (let i = 0; i < NDOT; i++) {
      const p = s.dots[i]!;
      mat4.makeScale(p[3], p[3], p[3]);
      mat4.setPosition(p[0], p[1], p[2]);
      dots.setMatrixAt(i, mat4);
    }
    dots.instanceMatrix.needsUpdate = true;
  };
  apply();

  return {
    group: g,
    notes: () => [
      { label: '바퀴 각', value: ((((theta / DEG) % 360) + 360) % 360).toFixed(0) + '°' },
      { label: '도는 방향', value: '시계 방향(위에서 볼 때, 물길과 같은 쪽)' },
      { label: '메모', value: '판화는 위에서 내려다본 그림이다. 그래서 축이 세로로 서고 바퀴가 수평으로 돈다. 위에서 보면 판화와 같은 모양이다' },
      { label: '메모', value: '물탱크의 물이 맑은 물길을 따라 덮개 입구(왼쪽이 열림)로 들어와, 소용돌이 덮개 b 를 시계 방향으로 돌며 바퀴 둘레의 날개 a 를 민다' },
      { label: '메모', value: '날개 사이로 안쪽에 든 물은 바닥의 기운 버킷 c 로 들어가, 틈에서 반시계 쪽으로 비스듬히 아래로 뿜어진다. 그 반작용으로 바퀴가 한 번 더 밀리고, 물은 아래 물받이로 떨어진다' },
      { label: '메모', value: '물받이에 모인 물은 더 낮은 물길로 흘러나간다. 물은 늘 높은 곳에서 낮은 곳으로만 흐른다' },
      { label: '메모', value: '물탱크·물받이·다리는 판화에 없어 보충했다. 위 덮개는 속을 보이려고 뺐다' }
    ],
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.2, 3.9, 5.4], target: [-0.1, 0.85, 0.3] }
  };
}
