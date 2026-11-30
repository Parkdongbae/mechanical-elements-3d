// 441 페르시아 수차 — 강물이 굽은 물받이의 볼록한 면을 밀어 바퀴가 반시계로 돈다.
// 물받이에 고인 물은 수평을 지킨 채 올라가다 속 빈 축으로 흘러들고, 끝에 매달린 양동이는 더 높이 올라가 빨간 고정 핀에 걸려 구유에 쏟는다.
// 설계표 docs/mm507-sheets/441.md · 키트 kit/k441.ts (기울기 표 · 칸 다각형 · 수평 자르기)
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { zExt, zRod, zTube } from '../kit/k336';
import {
  K441,
  bucketShare,
  bucketWater,
  buildFloatTable,
  buildPsiTable,
  floatWater,
  psiAt,
  type P2
} from '../kit/k441';
import { annularSector, extrude, lathe, merge, mesh, shapeFrom, tubeProfile } from '../../models/parts/geom';
import { brass, castIron, darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';

const DEG = Math.PI / 180;
const CY = K441.C[1]; // 바퀴 중심 y 1.62
const frac = (x: number): number => x - Math.floor(x);
const mod = (a: number, m: number): number => ((a % m) + m) % m;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 축이 z 인 관(lathe 를 눕힘) */
function zRing(rIn: number, rOut: number, z0: number, z1: number, segs = 96): THREE.BufferGeometry {
  const g = lathe(tubeProfile(rIn, rOut, z0, z1), segs);
  g.rotateX(Math.PI / 2);
  return g;
}

/** 반투명 나무(앞벽용) — 안의 물이 비쳐 보이게 */
function seeThrough(color: number, opacity: number): THREE.Material {
  const m = wood(color);
  m.transparent = true;
  m.opacity = opacity;
  m.depthWrite = false;
  return m;
}

/** 띠쇠 윤곽: 가는 막대 + 구멍 둘레 원판(반지름 0.034)의 합집합 */
function strapShape(): THREE.Shape {
  const R = 0.034;
  const hw = 0.015;
  const yc = Math.sqrt(R * R - hw * hw);
  const a0 = Math.atan2(-yc, hw); // 오른쪽 아래 접점
  const a1 = Math.atan2(-yc, -hw) + 2 * Math.PI; // 왼쪽 아래 접점(긴 쪽으로 돌아)
  const s = new THREE.Shape();
  s.moveTo(-hw, -0.2);
  s.lineTo(hw, -0.2);
  s.lineTo(hw, -yc);
  s.absarc(0, 0, R, a0, a1, false);
  s.lineTo(-hw, -0.2);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.02, 0, 2 * Math.PI, true);
  s.holes.push(hole);
  return s;
}

/** 흐림 없는 아주 옅은 유리·물 — 반사(광택막)를 꺼서 뒤의 부품이 뿌옇게 보이지 않게 */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

export default function buildM441(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  const psiTab = buildPsiTable();
  const fTab = buildFloatTable();

  // ── 바퀴 묶음(위치 C, rotation.z = θ) ──
  const wheel = new THREE.Group();
  wheel.name = 'wheelGroup';
  wheel.position.set(0, CY, 0);
  g.add(wheel);

  const backShroud = mesh(zRing(0.145, 1.0, 0.0, 0.02, 128), wood(0x8a6a48));
  backShroud.name = 'backShroud';
  const frontShroud = mesh(zRing(0.145, 1.0, 0.16, 0.18, 128), clearGlass(0xdfeef5, 0.025));
  frontShroud.name = 'frontShroud';
  const frontRim = mesh(zRing(0.985, 1.0, 0.178, 0.19, 128), darkSteel());
  frontRim.name = 'frontRim';
  wheel.add(backShroud, frontShroud, frontRim);

  // 굽은 물받이 6(주황)
  const floats = new THREE.Group();
  floats.name = 'floats';
  const floatShape = annularSector(0.4767, 0.5017, -2.07029, 0.61511);
  for (let k = 0; k < 6; k++) {
    const geo = extrude(floatShape, 0.14, 0, 48);
    geo.translate(0.4535, 0.2102, 0.09); // z 0.02 ~ 0.16
    geo.rotateZ(k * 60 * DEG);
    const f = mesh(geo, paint(0xd8572a));
    f.name = `float${k}`;
    floats.add(f);
  }
  wheel.add(floats);

  // 허브 조각 6(주철) — 조각 사이 20° 틈이 물 통로
  const hubGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const a0 = (-23 + 60 * k) * DEG;
    const geo = extrude(annularSector(0.11, 0.31, a0, a0 + 40 * DEG), 0.14, 0, 16);
    geo.translate(0, 0, 0.09);
    hubGeos.push(geo);
  }
  const hubBlocks = mesh(merge(hubGeos), castIron());
  hubBlocks.name = 'hubBlocks';
  wheel.add(hubBlocks);

  // 속 빈 축 — 뒤쪽·앞쪽 두 토막, 허브 조각이 가운데를 잇는다(0.002 묻힘)
  const hollowShaft = mesh(merge([zTube(0.11, 0.15, -0.22, 0.022, 0, 64), zTube(0.11, 0.15, 0.158, 0.6, 0, 64)]), steel());
  hollowShaft.name = 'hollowShaft';
  wheel.add(hollowShaft);

  // 양동이 핀 6 + 머리
  const pinGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (30 + 60 * k) * DEG;
    const x = 0.97 * Math.cos(a);
    const y = 0.97 * Math.sin(a);
    const shaft = zRod(0.018, 0.15, 0.41, 0, 0, 24);
    const head = zRod(0.03, 0.4, 0.418, 0, 0, 24);
    shaft.translate(x, y, 0);
    head.translate(x, y, 0);
    pinGeos.push(shaft, head);
  }
  const eyePins = mesh(merge(pinGeos), steel());
  eyePins.name = 'eyePins';
  wheel.add(eyePins);

  // ── 양동이 6(세계에 바로 둠) ──
  const buckets = new THREE.Group();
  buckets.name = 'buckets';
  g.add(buckets);
  const tubGeo = merge([
    boxGeo(-0.08, 0.08, -0.32, -0.3, 0.22, 0.38), // 바닥
    boxGeo(-0.08, 0.08, -0.3, -0.12, 0.22, 0.235), // 뒷벽
    boxGeo(-0.08, -0.065, -0.3, -0.12, 0.235, 0.365), // 왼벽
    boxGeo(0.065, 0.08, -0.3, -0.12, 0.235, 0.365) // 오른벽
  ]);
  const frontGeo = boxGeo(-0.08, 0.08, -0.3, -0.12, 0.365, 0.38); // 앞벽(맑은 유리)
  const sShape = strapShape();
  const strapGeo = merge([zExt(sShape, 0.208, 0.221, 0, 32), zExt(sShape.clone(), 0.379, 0.392, 0, 32)]);
  const waterMat = glass(0x2f8fe0, 0.75);
  const bucketGroups: THREE.Group[] = [];
  const bucketWaters: THREE.Mesh[] = [];
  for (let k = 0; k < 6; k++) {
    const bg = new THREE.Group();
    bg.name = `bucket${k}`;
    const tub = mesh(tubGeo.clone(), wood(0xd9a35b));
    tub.name = 'bucketTub';
    const front = mesh(frontGeo.clone(), clearGlass(0xdfeef5, 0.1)); // 안의 물이 파랗게 보이게 맑은 앞벽
    front.name = 'bucketFront';
    const straps = mesh(strapGeo.clone(), darkSteel());
    straps.name = 'bucketStraps';
    const bw = mesh(new THREE.BufferGeometry(), waterMat.clone());
    bw.name = 'bucketWater';
    bw.castShadow = false;
    bw.visible = false;
    bg.add(tub, front, straps, bw);
    buckets.add(bg);
    bucketGroups.push(bg);
    bucketWaters.push(bw);
  }

  // ── 고정 핀 · 핀 받침 막대 ──
  const tipGeo = zRod(0.025, 0.187, 0.43, 0, 0, 32);
  tipGeo.translate(-0.6, 2.12, 0);
  const tipPin = mesh(tipGeo, paint(0xd62f2f));
  tipPin.name = 'tipPin';
  const pinBar = mesh(boxGeo(-0.615, -0.585, 1.32, 2.12, 0.186, 0.202), darkSteel());
  pinBar.name = 'pinBar';
  g.add(tipPin, pinBar);

  // ── 구유 ──
  const innerTrough = mesh(
    merge([
      boxGeo(-0.7, -0.38, 1.32, 1.34, 0.2, 0.66), // 바닥
      boxGeo(-0.7, -0.68, 1.34, 1.47, 0.2, 0.66), // 옆벽
      boxGeo(-0.4, -0.38, 1.34, 1.47, 0.2, 0.66),
      boxGeo(-0.68, -0.4, 1.34, 1.47, 0.2, 0.22), // 뒷벽(옆벽과 겹치지 않게 사이만)
      boxGeo(-0.56, -0.52, 1.25, 1.32, 0.62, 0.64) // 받침 토막
    ]),
    wood(0x7a5230)
  );
  innerTrough.name = 'innerTrough';
  g.add(innerTrough);

  // ── 속 홈통(놋쇠, 돌지 않음) + 걸이 판 ──
  const gutterGeo = extrude(annularSector(0.094, 0.104, Math.PI, 5.44543), 0.68, 0, 48);
  gutterGeo.translate(0, CY, 0.36); // z 0.02 ~ 0.70
  const innerGutter = mesh(merge([gutterGeo, boxGeo(-0.02, 0.02, 1.25, 1.521, 0.625, 0.64)]), brass());
  innerGutter.name = 'innerGutter';
  g.add(innerGutter);

  // ── 논 물길 + 다리 ──
  const fieldChannel = mesh(
    merge([
      boxGeo(-0.95, 1.98, 1.08, 1.1, 0.62, 0.78), // 바닥
      boxGeo(-0.95, 1.98, 1.1, 1.25, 0.62, 0.64), // 뒷벽
      boxGeo(-0.95, -0.93, 1.1, 1.25, 0.64, 0.76) // 왼쪽 끝벽
    ]),
    wood(0x5b3f26)
  );
  fieldChannel.name = 'fieldChannel';
  const channelFront = mesh(boxGeo(-0.95, 1.98, 1.1, 1.25, 0.76, 0.78), seeThrough(0x5b3f26, 0.45));
  channelFront.name = 'channelFront';
  const channelLegs = mesh(merge([boxGeo(-0.9, -0.82, 0.18, 1.08, 0.66, 0.74), boxGeo(1.41, 1.49, 0.18, 1.08, 0.66, 0.74)]), wood(0x5b3f26));
  channelLegs.name = 'channelLegs';
  g.add(fieldChannel, channelFront, channelLegs);

  // ── 축 받침 둘 ──
  const backRing = zRing(0.152, 0.2, -0.24, -0.12);
  backRing.translate(0, CY, 0);
  const backBearing = mesh(merge([backRing, boxGeo(-0.1, 0.1, 0.18, 1.46, -0.24, -0.12)]), castIron());
  backBearing.name = 'backBearing';
  const frontRing = zRing(0.152, 0.2, 0.44, 0.56);
  frontRing.translate(0, CY, 0);
  const bearingArm = mesh(merge([frontRing, boxGeo(0.19, 1.41, 1.58, 1.66, 0.44, 0.56)]), castIron());
  bearingArm.name = 'bearingArm';
  const armPost = mesh(boxGeo(1.41, 1.49, 0.18, 1.66, 0.44, 0.6), castIron());
  armPost.name = 'armPost';
  g.add(backBearing, bearingArm, armPost);

  // ── 물 ──
  const river = new THREE.Group();
  river.name = 'river';
  // 강물 상자(x ±1.99, y 0.182~0.83, z −0.24~0.60)는 두께 없는 판 다섯 장으로 — 바퀴·양동이가 잠기는 물이라 속이 찬 상자면 모두 '박힘'이 된다
  const plane = (name: string, w: number, h: number, pos: [number, number, number], ry: number, rx: number, op: number, solid = false): THREE.Mesh => {
    const geo = new THREE.PlaneGeometry(w, h);
    geo.rotateX(rx);
    geo.rotateY(ry);
    const m = mesh(geo, solid ? paint(0x4f9fd8) : op < 0.6 ? clearGlass(0x2f9fe8, op) : glass(0x2f9fe8, op));
    m.name = name;
    m.position.set(...pos);
    m.castShadow = false;
    return m;
  };
  const rw = 3.98;
  const rh = 0.83 - 0.182;
  const rd = 0.84;
  river.add(
    plane('riverFront', rw, rh, [0, (0.83 + 0.182) / 2, 0.6], 0, 0, 0.16),
    // 뒤쪽 면과 강바닥은 불투명한 물빛 — 갈색 나무 뒤판이 비쳐 물이 보랏빛이 되지 않게
    plane('riverBack', rw, rh, [0, (0.83 + 0.182) / 2, -0.241], 0, 0, 1, true),
    plane('riverBed', rw, rd, [0, 0.186, 0.18], 0, -Math.PI / 2, 1, true),
    plane('riverEndL', rd, rh, [-1.99, (0.83 + 0.182) / 2, 0.18], -Math.PI / 2, 0, 0.3),
    plane('riverEndR', rd, rh, [1.99, (0.83 + 0.182) / 2, 0.18], Math.PI / 2, 0, 0.3),
    // 수면(0.62) — 이름표 지시선이 닿을 수 있는 몸통(0.6 미만은 지시선 대상에서 빠짐)
    plane('riverSurface', rw, rd, [0, 0.83, 0.18], 0, -Math.PI / 2, 0.62)
  );
  g.add(river);

  const heldMat = (): THREE.Material => glass(0x3a8fd8, 0.7);
  const troughWater = mesh(boxGeo(-0.678, -0.402, 1.342, 1.4, 0.222, 0.66), heldMat());
  troughWater.name = 'heldWater';
  const gutterPts: P2[] = [];
  const aLo = Math.PI + Math.asin(0.08 / 0.0935);
  const aHi = 2 * Math.PI - Math.asin(0.08 / 0.0935);
  for (let i = 0; i <= 24; i++) {
    const a = aLo + ((aHi - aLo) * i) / 24;
    gutterPts.push([0.0935 * Math.cos(a), 0.0935 * Math.sin(a)]);
  }
  const gutterWater = mesh(zExt(shapeFrom(gutterPts), 0.03, 0.7, 0, 24), heldMat());
  gutterWater.name = 'heldWater';
  gutterWater.position.set(0, CY, 0);
  const channelWater = mesh(boxGeo(-0.928, 1.98, 1.102, 1.16, 0.642, 0.758), heldMat());
  channelWater.name = 'heldWater';
  for (const m of [troughWater, gutterWater, channelWater]) m.castShadow = false;
  const held = new THREE.Group(); // 고인 물과 흐르는 점은 한 묶음(같은 부품으로 쳐서 서로 박힘 검사에서 뺀다)
  held.name = 'waterDots';
  held.add(troughWater, gutterWater, channelWater);
  g.add(held);

  // 물받이 물 6 — 세계 방향(C 기준 점을 그대로), 바퀴 묶음 밖
  const floatWaterGroup = new THREE.Group();
  floatWaterGroup.name = 'floatWater';
  g.add(floatWaterGroup);
  const fWaters: THREE.Mesh[] = [];
  const fMat = glass(0x2f8fe0, 0.75);
  for (let k = 0; k < 6; k++) {
    const m = mesh(new THREE.BufferGeometry(), fMat.clone());
    m.name = `floatWater${k}`;
    m.castShadow = false;
    m.visible = false;
    m.position.set(0, CY, 0.09); // z 0.024 ~ 0.156
    floatWaterGroup.add(m);
    fWaters.push(m);
  }

  // ── 물 입자 ──
  const dotGeo = new THREE.SphereGeometry(0.018, 10, 8);
  const dotMat = glow(0xd8f2ff, 0.7);
  const mkDots = (n: number, parent: THREE.Object3D = held): THREE.Mesh[] => {
    const a: THREE.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      const m = mesh(dotGeo, dotMat);
      m.name = 'waterDots';
      m.castShadow = false;
      m.visible = false;
      parent.add(m);
      a.push(m);
    }
    return a;
  };
  const dRiver = mkDots(24, river); // 강물 안에 흐르는 점은 강물 묶음에 넣는다
  const dShaft = mkDots(24);
  const dGutter = mkDots(8);
  const dGutterFall = mkDots(5);
  const dSpill = mkDots(60);
  const dTrough = mkDots(8);
  const dTroughFall = mkDots(5);
  const dChannel = mkDots(16);

  // 회전 화살표(반시계)
  const arrow = rotArrow(1.12, true);
  arrow.name = 'rotArrow';
  arrow.position.set(0, CY, 0.2);
  g.add(arrow);

  // 이름표 여덟(이름표 표 그대로)
  g.add(
    leaderTo(tag('고정 핀', v(-1.3, 2.35, 0.85)), 'tipPin'),
    leaderTo(tag('양동이', v(1.4, 2.15, 0.85)), 'buckets'),
    leaderTo(tag('굽은 물받이', v(1.6, 0.9, 0.85)), 'floats'),
    leaderTo(tag('구유', v(-1.35, 1.25, 0.85)), 'innerTrough'),
    leaderTo(tag('속 빈 축', v(1.6, 1.45, 0.85)), 'hollowShaft'),
    leaderTo(tag('논 물길', v(1.75, 0.5, 0.85)), 'fieldChannel'),
    leaderTo(tag('축 받침', v(1.7, 2.55, 0.85)), 'bearingArm'),
    leaderTo(tag('강물', v(-1.5, 0.55, 0.85)), 'riverSurface')
  );

  // ── 자세: 시간 t 만의 결정적 함수 ──
  const eOf = (k: number, tt: number): number => mod(30 + 60 * k + 18 * tt, 360);
  let theta = 0;
  let noteTilt = 0;
  let noteV = 0;
  let noteFlow = false;

  /** 양동이 k 가 시각 tt 에 있는 자리·기울기 */
  const bucketPose = (k: number, tt: number): { x: number; y: number; psi: number; e: number } => {
    const e = eOf(k, tt);
    const a = psiAt(psiTab, e);
    const E = e * DEG;
    return { x: K441.RB * Math.cos(E), y: CY + K441.RB * Math.sin(E), psi: a ? a.psi : 0, e };
  };
  /** 양동이 물이 줄고 있는가(핀에서 쏟는 중) */
  const spilling = (e: number): boolean => e >= 95 && e <= 200 && bucketShare(psiTab, e + 0.2) < bucketShare(psiTab, e) - 1e-9;

  const setPoly = (m: THREE.Mesh, pts: P2[], z0: number, z1: number, inset = false): void => {
    const old = m.geometry;
    let q = pts;
    if (inset) q = pts.map(([x, y]) => [x * (0.064 / 0.065), -0.299 + (y + 0.3) * (0.178 / 0.18)] as P2);
    // 연속 중복점 제거
    const clean: P2[] = [];
    for (const p of q) {
      const l = clean[clean.length - 1];
      if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 1e-6) clean.push(p);
    }
    if (clean.length > 2) {
      const f = clean[0]!;
      const l = clean[clean.length - 1]!;
      if (Math.hypot(f[0] - l[0], f[1] - l[1]) <= 1e-6) clean.pop();
    }
    if (clean.length < 3) {
      m.visible = false;
      return;
    }
    const geo = extrude(shapeFrom(clean), z1 - z0);
    m.geometry = geo;
    m.visible = true;
    old.dispose();
  };

  const apply = (): void => {
    theta = 18 * DEG * t;
    wheel.rotation.z = theta;

    // 양동이 6 + 양동이 물
    let bestTilt = -1;
    let bestScore = 1e9;
    for (let k = 0; k < 6; k++) {
      const p = bucketPose(k, t);
      const bg = bucketGroups[k]!;
      bg.position.set(p.x, p.y, 0);
      bg.rotation.z = p.psi;
      const V = bucketShare(psiTab, p.e);
      setPoly(bucketWaters[k]!, bucketWater(p.psi, V), 0.236, 0.364, true);
      bucketWaters[k]!.position.z = 0.3;
      if (p.e >= 95 && p.e <= 200) {
        const sc = Math.abs(p.e - 140);
        if (sc < bestScore) {
          bestScore = sc;
          bestTilt = k;
          noteTilt = p.psi;
          noteV = V;
        }
      }
    }
    if (bestTilt < 0) {
      noteTilt = 0;
      noteV = 1;
    }

    // 물받이 물 6
    noteFlow = false;
    for (let k = 0; k < 6; k++) {
      const e = eOf(k, t);
      const w = floatWater(fTab, e);
      if (w.pts.length >= 3) setPoly(fWaters[k]!, w.pts, 0.024, 0.156);
      else fWaters[k]!.visible = false;
      const eN = mod(e + 180, 360) - 180;
      if (eN >= 40.2 && eN <= 73) noteFlow = true;
    }

    // 강물 24
    dRiver.forEach((m, i) => {
      const row = Math.floor(i / 6);
      const j = i % 6;
      m.position.set(-1.9 + 3.8 * frac(j / 6 + row / 24 + 0.09 * t), 0.3 + 0.15 * row, 0.5);
      m.visible = true;
    });

    // 축으로 넘치는 물 6칸 × 4
    dShaft.forEach((m, i) => {
      const k = Math.floor(i / 4);
      const j = i % 4;
      const s = frac(j / 4 + t / 0.4);
      const te = t - 0.4 * s;
      const eN = mod(eOf(k, te) + 180, 360) - 180;
      if (eN < 40.2 || eN > 73) {
        m.visible = false;
        return;
      }
      let x: number;
      let y: number;
      if (s < 0.5) {
        const ang = ((eN - 63) * (1 - 2 * s) - 48 * 2 * s) * DEG; // 통로 가운데(설계표는 아랫벽 가장자리 e−73° 라 점이 허브 조각 옆면에 걸쳐 e−63°)
        // 설계표는 반지름 0.13 → 0.107 인데 점 반지름 0.018 이 허브 조각(안쪽 면 0.11)에 박혀, 통로를 나온 뒤 바로 0.092 로 내려 속 빈 곳으로 탄다
        const r = Math.min(0.13 - 0.046 * s, 0.13 - 0.038 * Math.min(1, s / 0.12));
        x = r * Math.cos(ang);
        y = CY + r * Math.sin(ang);
      } else {
        const u = (s - 0.5) * 2;
        const x0 = 0.092 * Math.cos(-48 * DEG);
        const y0 = CY + 0.092 * Math.sin(-48 * DEG);
        x = x0 + u * (0.03 - x0);
        y = y0 + u * (1.545 - y0);
      }
      m.position.set(x, y, 0.05 + 0.03 * j);
      m.visible = true;
    });

    // 속 홈통 8 + 끝에서 떨어지는 5
    dGutter.forEach((m, j) => {
      m.position.set(0, 1.545, 0.06 + 0.64 * frac(j / 8 + t / 1.4));
      m.visible = true;
    });
    dGutterFall.forEach((m, j) => {
      const tau = 0.29 * frac(j / 5 + t / 0.29);
      const y = 1.545 - 4.9 * tau * tau;
      m.position.set(0, y, 0.7);
      m.visible = y > 1.16;
    });

    // 양동이가 쏟는 물 6통 × 10
    dSpill.forEach((m, i) => {
      const k = Math.floor(i / 10);
      const j = i % 10;
      const tau = 0.46 * frac(j / 10 + t / 0.46);
      const te = t - tau;
      const e = eOf(k, te);
      if (!spilling(e)) {
        m.visible = false;
        return;
      }
      const p = bucketPose(k, te);
      const c = Math.cos(p.psi);
      const s = Math.sin(p.psi);
      const corner = (cx: number): P2 => [p.x + cx * c + 0.12 * s, p.y + cx * s - 0.12 * c];
      const a = corner(-0.065);
      const b = corner(0.065);
      const st = a[1] <= b[1] ? a : b;
      const w = Math.min(1, tau / 0.1);
      const xs = st[0] < -0.6 ? -0.65 : -0.55;
      const x = (1 - w) * st[0] + w * xs;
      const y = st[1] - 4.9 * tau * tau;
      m.position.set(x, y, 0.25 + 0.011 * j);
      m.visible = y > 1.4;
    });

    // 구유 8 + 끝에서 떨어지는 5
    dTrough.forEach((m, j) => {
      m.position.set(-0.6 + 0.12 * (j % 2), 1.385, 0.24 + 0.42 * frac(j / 8 + t / 1.6));
      m.visible = true;
    });
    dTroughFall.forEach((m, j) => {
      const tau = 0.21 * frac(j / 5 + t / 0.21);
      const y = 1.37 - 4.9 * tau * tau;
      m.position.set(-0.54, y, 0.67 + 0.15 * tau);
      m.visible = y > 1.16;
    });

    // 논 물길 16
    dChannel.forEach((m, j) => {
      m.position.set(-0.9 + 2.86 * frac(j / 16 + t / 6), 1.15, 0.68 + 0.04 * (j % 2));
      m.visible = true;
    });
  };
  apply();

  return {
    group: g,
    view: { pos: [0.15, 1.85, 5.3], target: [0.2, 1.52, 0.3] },
    notes: () => [
      { label: '바퀴 각', value: mod(theta / DEG, 360).toFixed(0) + '°' },
      { label: '양동이 기울기', value: (noteTilt / DEG).toFixed(0) + '°' },
      { label: '그 양동이의 물', value: (noteV * 100).toFixed(0) + '%' },
      { label: '축으로 물 보내기', value: noteFlow ? '흘러드는 중' : '올라가는 중' },
      {
        label: '메모',
        value: '강물이 물받이의 볼록한 면을 민다. 오목한 쪽에 고인 물은 올라가다가 속 빈 축으로 흘러들고, 양동이는 더 높이 올라가 빨간 고정 핀에 걸려 물을 쏟는다.'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
