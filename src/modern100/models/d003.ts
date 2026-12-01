// 003 에어컨의 소용돌이 압축기 — 고정 소용돌이 판 안에서 움직이는 판이 작은 원을 그리며(제자리 돌기는 올덤 고리가 막는다) 기체 주머니를 가운데로 몰아 누른다.
// 설계표 docs/modern100-sheets/003.md · 식은 kit/k003.ts. 평면 (x, v) → 세계 (x, y, −v).
// 움직임은 모두 시각 t 만의 닫힌 식(주기 6초). 축 = 세계 원점의 y 축.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, rotArrow, setMM, tag } from '../../mm507/kit';
import { castIron, copper, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { annularSector, circlePts, extrude, lathe, merge, mesh, pathFrom, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k003';
import { boxGeo, cylGeo, named, splitZ } from '../kit/k001b';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const GREEN = 0x2fae5a;
const CUT = 0xf2c79b;
const SHELL = 0x3f5a70;
const FRAMEC = 0x6f7f8a;
const R = K.R;
const GAS_Y = 2.3;
const DOT_Y = 2.33;
// 단계 비트: 1 = 0단계, 2 = 1단계, 4 = 2단계, 8 = 3단계
const S0 = 1;
const S1 = 2;
const S2 = 4;
const S3 = 8;

/** 위에서 본 윤곽(x, v)을 y0 ~ y1 로 압출한다. 세계 (x, y, −v) */
function planGeo(outline: V2[], holes: V2[][], y0: number, y1: number): THREE.BufferGeometry {
  const s = shapeFrom(outline);
  for (const h of holes) s.holes.push(pathFrom(h));
  const geo = extrude(s, y1 - y0, 0, 4);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, (y0 + y1) / 2, 0);
  return geo;
}
const tubeGeo = (rIn: number, rOut: number, y0: number, y1: number, segs = 96): THREE.BufferGeometry => lathe(tubeProfile(rIn, rOut, y0, y1, 0), segs);
const negate = (p: V2[]): V2[] => p.map(([x, v]) => [-x, -v] as V2);
const rot180 = negate;

export default function buildD003(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.2));

  // ───────────── 묶음 ─────────────
  const shaftG = new THREE.Group(); // 축·핀·회전자: 제자리에서 돈다
  shaftG.name = 'shaftG';
  const orbit = new THREE.Group(); // 움직이는 판: 자리만 옮기고 돌지 않는다
  orbit.name = 'orbit';
  const ringG = new THREE.Group(); // 올덤 고리: z 로만 왕복
  ringG.name = 'ringG';
  const fixedTags = new THREE.Group();
  fixedTags.name = 'tags';
  g.add(shaftG, orbit, ringG, fixedTags);

  const regs: { o: THREE.Object3D; mask: number }[] = [];
  const reg = <T extends THREE.Object3D>(o: T, mask: number): T => {
    regs.push({ o, mask });
    return o;
  };

  /** 온전한 메시(…)와 z = 0 으로 자른 먼 쪽 반(…Far)을 만든다 */
  const addPart = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string, whole: number, far: number): void => {
    if (far !== 0) {
      const f = splitZ(geo).far;
      if (f) parent.add(reg(named(mesh(f, mat), `${name}Far`), far));
    }
    if (whole !== 0) parent.add(reg(named(mesh(geo, mat), name), whole));
    else geo.dispose();
  };
  const capMat = paint(CUT, { roughness: 0.6, metalness: 0 });
  /** 고정 부품의 잘린 면(살구색, z 0 ~ 0.002) — 1단계만 */
  const cap = (x0: number, x1: number, y0: number, y1: number, parent: THREE.Object3D = g, mat: THREE.Material = capMat, name = 'cutCap'): void => {
    const m = named(mesh(boxGeo(x0, x1, y0, y1, 0, 0.002), mat), name);
    m.castShadow = false;
    parent.add(reg(m, S1));
  };
  const capBoth = (r0: number, r1: number, y0: number, y1: number, parent: THREE.Object3D = g, mat: THREE.Material = capMat): void => {
    cap(r0, r1, y0, y1, parent, mat);
    cap(-r1, -r0, y0, y1, parent, mat);
  };

  // ───────────── 다리와 통 ─────────────
  {
    const rub = rubber();
    for (const b of [90, 210, 330]) {
      const a = (b * Math.PI) / 180;
      g.add(named(mesh(cylGeo('y', 0.1, 0.18, 0.285, 1.05 * Math.cos(a), 1.05 * Math.sin(a), 24), rub), 'foot'));
    }
    g.add(named(mesh(cylGeo('y', 1.26, 0.28, 0.34, 0, 0, 96), paint(SHELL)), 'shellBase'));
  }
  const matShell = paint(SHELL);
  {
    // 통 아래쪽(y 0.338 ~ 1.90): 왼쪽(−x)에 관 구멍(y 1.36 ~ 1.52, ±3.7°)
    const dl = (3.7 * Math.PI) / 180;
    // 한 덩어리 관(틈 둘레만 비움) + 틈의 아래·위 조각: 정점이 서로 맞아 틈새가 갈라지지 않는다
    const low = merge([
      lathe(tubeProfile(1.2, 1.26, 0.338, 1.9, 0), 96, -Math.PI / 2 + dl, Math.PI * 2 - 2 * dl),
      lathe(tubeProfile(1.2, 1.26, 0.338, 1.36, 0), 2, -Math.PI / 2 - dl, 2 * dl),
      lathe(tubeProfile(1.2, 1.26, 1.52, 1.9, 0), 2, -Math.PI / 2 - dl, 2 * dl)
    ]);
    addPart(g, low, matShell, 'shellLow', S0 | S2 | S3, S1);
    // 위쪽 관과 돔도 같은 각 구간으로 나눠 이음매(y 1.90, 2.60)에서 정점이 맞게 한다
    const sameAng = (profile: V2[]): THREE.BufferGeometry =>
      merge([lathe(profile, 96, -Math.PI / 2 + dl, Math.PI * 2 - 2 * dl), lathe(profile, 2, -Math.PI / 2 - dl, 2 * dl)]);
    addPart(g, sameAng(tubeProfile(1.2, 1.26, 1.9, 2.6, 0)), matShell, 'shellUp', S0, S1);
    const dp: V2[] = [[0.07, 2.85], [0.6, 2.81], [1.07, 2.72], [1.2, 2.6], [1.26, 2.6], [1.12, 2.77], [0.62, 2.87], [0.07, 2.91]];
    addPart(g, sameAng(dp), matShell, 'dome', S0, S1);
    // 돔의 잘린 면
    for (const sg of [1, -1]) {
      const sh = shapeFrom(dp.map(([r, y]) => [sg * r, y] as V2));
      const cg = extrude(sh, 0.002, 0, 2);
      cg.translate(0, 0, 0.001);
      const m = named(mesh(cg, capMat), 'cutCap');
      m.castShadow = false;
      g.add(reg(m, S1));
    }
    // 두 관
    // 관 끝은 통 바깥 면에 붙게(설계표는 −1.205 까지 묻었지만 곡면에서 0.03 깊이로 박혀 검사에 걸려 −1.255 로 줄였다)
    const sp = tubeGeo(0.07, 0.1, -1.8, -1.255, 32);
    sp.rotateZ(-Math.PI / 2);
    sp.translate(0, 1.44, 0);
    addPart(g, sp, paint(BLUE), 'suctionPipe', S0, S1);
    addPart(g, tubeGeo(0.07, 0.1, 2.9, 3.22, 32), paint(0xd8432f), 'dischargePipe', S0, S1); // 설계표 2.855 → 돔 윗면에 붙게 2.90
    // 통·관의 잘린 면
    capBoth(1.2, 1.26, 1.52, 2.6);
    cap(1.2, 1.26, 0.338, 1.36);
    cap(-1.26, -1.2, 0.338, 1.36);
    cap(-1.26, -1.2, 1.52, 1.9);
    cap(-1.8, -1.255, 1.44 + 0.07, 1.44 + 0.1);
    cap(-1.8, -1.255, 1.44 - 0.1, 1.44 - 0.07);
    capBoth(0.07, 0.1, 2.9, 3.22);
  }

  // ───────────── 통 안의 고정 부품 ─────────────
  {
    const lowerFrame = merge([tubeGeo(0.125, 1.205, 0.42, 0.48), tubeGeo(0.125, 0.22, 0.478, 0.56, 48)]);
    addPart(g, lowerFrame, castIron(), 'lowerFrame', 0, S1);
    capBoth(0.125, 1.205, 0.42, 0.48);
    capBoth(0.125, 0.22, 0.48, 0.56);
    addPart(g, tubeGeo(0.62, 1.205, 0.66, 1.16), paint(0x8a949c), 'stator', 0, S1);
    capBoth(0.62, 1.205, 0.66, 1.16);
    addPart(g, merge([tubeGeo(0.66, 1.02, 0.58, 0.662), tubeGeo(0.66, 1.02, 1.158, 1.26)]), copper(), 'coils', 0, S1);
    capBoth(0.66, 1.02, 0.58, 0.662);
    capBoth(0.66, 1.02, 1.158, 1.26);

    // 받침 틀: 위판(기체 구멍 둘)과 아래 두 관
    const fr: THREE.BufferGeometry[] = [
      planGeo(circlePts(1.205, 96).map(([x, v]) => [x, v] as V2), [circlePts(0.345, 64).reverse(), circlePts(0.06, 24, 1.06, 0).reverse(), circlePts(0.06, 24, -1.06, 0).reverse()], 1.7, 1.9),
      tubeGeo(0.345, 0.45, 1.6, 1.702),
      tubeGeo(0.125, 0.45, 1.38, 1.602)
    ];
    addPart(g, merge(fr), paint(FRAMEC), 'frame', S2 | S3, S1);
    cap(0.125, 0.45, 1.38, 1.6);
    cap(-0.45, -0.125, 1.38, 1.6);
    capBoth(0.345, 0.45, 1.6, 1.7);
    capBoth(0.345, 1.0, 1.7, 1.9);
    capBoth(1.12, 1.205, 1.7, 1.9);

    // 안내 홈 넷(바깥 돌기가 끼는 곳)과 기둥 넷
    const kg: THREE.BufferGeometry[] = [];
    for (const sx of [1, -1]) for (const sz of [1, -1]) kg.push(boxGeo(sx > 0 ? 0.063 : -0.19, sx > 0 ? 0.19 : -0.063, 1.898, 1.965, sz > 0 ? 0.94 : -1.1, sz > 0 ? 1.1 : -0.94));
    addPart(g, merge(kg), plastic(0x2a3640), 'keyGuides', S3, S1);
    const posts: THREE.BufferGeometry[] = [];
    for (const c of [45, 135, 225, 315]) {
      const a = (c * Math.PI) / 180;
      const e = (8 * Math.PI) / 180;
      const pg = extrude(annularSector(1.04, 1.19, a - e, a + e), 0.084, 0, 4);
      pg.rotateX(-Math.PI / 2);
      pg.translate(0, 1.94, 0);
      posts.push(pg);
    }
    addPart(g, merge(posts), paint(FRAMEC), 'bodyPosts', S2 | S3, S1);

    // 고정 판의 벽·윗판
    addPart(g, tubeGeo(1.03, 1.205, 1.98, 2.442), paint(0x9db8d6), 'body', S2, S1);
    capBoth(1.03, 1.205, 1.98, 2.442);
    addPart(g, tubeGeo(0.06, 1.205, 2.44, 2.54), paint(0x9db8d6), 'fixedPlate', 0, S1);
    capBoth(0.2, 1.205, 2.44, 2.54);
    for (const sg of [1, -1]) {
      const m = named(mesh(boxGeo(sg > 0 ? 0.06 : -0.2, sg > 0 ? 0.2 : -0.06, 2.44, 2.54, 0, 0.002), capMat), 'fixedPlateCut');
      m.castShadow = false;
      g.add(reg(m, S1));
    }
  }

  // ───────────── 소용돌이 ─────────────
  const F = K.fixedPoly();
  {
    const matFix = paint(BLUE);
    const y0 = 2.036;
    const y1 = 2.442;
    g.add(reg(named(mesh(planGeo(F, [], y0, y1), matFix), 'fixedWrap'), S2));
    const far = merge(K.farFixedPieces().map((p) => planGeo(K.piecePoly(p[0], p[1], p[2], p[3]), [], y0, y1)));
    g.add(reg(named(mesh(far, matFix), 'fixedWrapFar'), S1));

    const matOrb = paint(ORANGE);
    orbit.add(reg(named(mesh(planGeo(negate(F), [], 2.028, 2.432), matOrb), 'orbWrap'), S2));
    const farO = merge(K.farOrbitPieces().map((p) => planGeo(rot180(K.piecePoly(p[0], p[1], p[2], p[3])), [], 2.028, 2.432)));
    orbit.add(reg(named(mesh(farO, matOrb), 'orbWrapFar'), S1));

    // 움직이는 판의 보스·아랫부분(홈 둘)·윗부분
    addPart(orbit, tubeGeo(0.155, 0.24, 1.67, 1.904, 64), matOrb, 'orbBoss', S3, S1);
    const Ro = 0.64;
    const hw = 0.063;
    const xin = 0.36;
    const a1 = Math.asin(hw / Ro);
    const arc = (pts: V2[], s0: number, s1: number): void => {
      const n = Math.ceil((s1 - s0) / (Math.PI / 48));
      for (let i = 0; i <= n; i++) {
        const a = s0 + ((s1 - s0) * i) / n;
        pts.push([Ro * Math.cos(a), Ro * Math.sin(a)]);
      }
    };
    const low: V2[] = [];
    arc(low, a1, Math.PI - a1);
    low.push([-xin, hw], [-xin, -hw]);
    arc(low, Math.PI + a1, Math.PI * 2 - a1);
    low.push([xin, -hw], [xin, hw]);
    addPart(orbit, planGeo(low, [circlePts(0.155, 48).reverse()], 1.902, 1.97), matOrb, 'orbLow', S3, S1);
    addPart(orbit, cylGeo('y', 0.885, 1.969, 2.03, 0, 0, 96), matOrb, 'orbTop', S2, S1);
    const om = plastic(0xf4f6f8, { grain: false });
    orbit.add(reg(named(mesh(boxGeo(-0.15, 0.15, 1.97, 1.974, 0.4225, 0.4575), om), 'orbMark'), S3));
    const capO = paint(ORANGE);
    capBoth(0.155, 0.24, 1.67, 1.904, orbit, capO);
    capBoth(0.155, 0.36, 1.902, 1.97, orbit, capO);
    cap(-0.885, 0.885, 1.969, 2.03, orbit, capO);

    // 올덤 고리: 관 + 안쪽 돌기 둘 + 바깥쪽 돌기 둘(같은 높이)
    const rg: THREE.BufferGeometry[] = [tubeGeo(0.755, 0.83, 1.902, 1.955, 64)];
    for (const s of [1, -1]) {
      rg.push(boxGeo(s > 0 ? 0.47 : -0.76, s > 0 ? 0.76 : -0.47, 1.902, 1.955, -0.06, 0.06));
      rg.push(boxGeo(-0.06, 0.06, 1.902, 1.955, s > 0 ? 0.82 : -1.09, s > 0 ? 1.09 : -0.82));
    }
    addPart(ringG, merge(rg), paint(GREEN), 'ring', S3, S1);
    const capR = paint(GREEN);
    capBoth(0.47, 0.83, 1.902, 1.955, ringG, capR);
  }

  // ───────────── 축·핀·회전자 ─────────────
  {
    const sh = merge([cylGeo('y', 0.12, 0.46, 1.62, 0, 0, 48), cylGeo('y', 0.27, 1.615, 1.66, 0, 0, 64)]);
    shaftG.add(reg(named(mesh(sh, steel()), 'shaft'), S1 | S2 | S3));
    shaftG.add(reg(named(mesh(cylGeo('y', 0.15, 1.658, 1.955, R, 0, 48), paint(0xf2c21a)), 'pin'), S1 | S2 | S3));
    shaftG.add(reg(named(mesh(boxGeo(R - 0.1, R + 0.1, 1.955, 1.959, -0.0125, 0.0125), plastic(0x15181c, { grain: false })), 'pinMark'), S3));
    shaftG.add(reg(named(mesh(tubeGeo(0.118, 0.6, 0.64, 1.2), darkSteel()), 'rotor'), S1));
    const marks: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 6; k++) {
      const b = boxGeo(0.6, 0.606, 0.66, 1.18, -0.0175, 0.0175);
      b.rotateY((k * Math.PI) / 3);
      marks.push(b);
    }
    shaftG.add(reg(named(mesh(merge(marks), paint(0xf2c21a, { roughness: 0.5, metalness: 0 })), 'rotorMarks'), S1));
    // 3단계: 축 중심에서 핀 중심까지 흰 선(축 묶음에 붙어 함께 돈다)
    const lm = glow(0xffffff, 0.9);
    lm.depthTest = false;
    lm.depthWrite = false;
    const line = named(mesh(boxGeo(0, R, 1.985, 1.989, -0.008, 0.008), lm), 'offsetLine');
    line.renderOrder = 22;
    line.castShadow = false;
    setMM(line, { kind: 'arrow' });
    shaftG.add(reg(line, S3));
  }
  // 1단계: 축의 회전 화살표(위에서 시계 방향) · 3단계: 축 중심 점 · 고리 왕복 화살표
  const overG = new THREE.Group();
  g.add(overG);
  {
    const ra = rotArrow(0.3, false);
    ra.rotation.x = -Math.PI / 2;
    ra.position.set(0, 1.32, 0);
    ra.name = 'shaftArrow';
    overG.add(reg(ra, S1));
    const dm = glow(0xe5322d, 0.9);
    dm.depthTest = false;
    dm.depthWrite = false;
    const dot = named(mesh(new THREE.SphereGeometry(0.018, 16, 12), dm), 'axisDot');
    dot.position.set(0, 1.985, 0);
    dot.renderOrder = 23;
    dot.castShadow = false;
    dot.layers.set(1);
    dot.userData.noAO = true;
    setMM(dot, { kind: 'arrow' });
    overG.add(reg(dot, S3));
    // 고리 왕복 화살표: (±0.93, y 1.985, 0) 에 z 방향 양쪽 화살표(길이 0.24)
    const am = glow(GREEN, 0.9);
    am.depthTest = false;
    am.depthWrite = false;
    const arrow = new THREE.Group();
    arrow.name = 'ringArrow';
    const shaftGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.12, 10);
    shaftGeo.rotateX(Math.PI / 2);
    const coneP = new THREE.ConeGeometry(0.035, 0.07, 14);
    coneP.rotateX(Math.PI / 2);
    coneP.translate(0, 0, 0.085);
    const coneN = coneP.clone();
    coneN.rotateY(Math.PI);
    for (const sx of [0.93, -0.93]) {
      const grp = new THREE.Group();
      for (const gg of [shaftGeo, coneP, coneN]) {
        const m = mesh(gg, am);
        m.castShadow = false;
        m.renderOrder = 22;
        grp.add(m);
      }
      grp.position.set(sx, 1.985, 0);
      arrow.add(grp);
    }
    arrow.traverse((o) => {
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(arrow, { kind: 'arrow' });
    overG.add(reg(arrow, S3));
  }

  // ───────────── 2단계: 기체 색판 ─────────────
  const skyC = new THREE.Color(K.COL_SKY);
  const purC = new THREE.Color(K.COL_PURPLE);
  const redC = new THREE.Color(K.COL_RED);
  const gasG = new THREE.Group();
  gasG.name = 'gas';
  g.add(reg(gasG, S2));
  const basicMat = (c: number): THREE.MeshBasicMaterial => {
    const m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, toneMapped: false });
    m.polygonOffset = true;
    m.polygonOffsetFactor = -1;
    m.polygonOffsetUnits = -1;
    return m;
  };
  const gasMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const m = named(new THREE.Mesh(geo, mat), name);
    m.frustumCulled = false;
    m.castShadow = false;
    m.receiveShadow = false;
    setMM(m, { kind: 'flow' });
    gasG.add(m);
    return m;
  };
  {
    const cg = new THREE.CircleGeometry(1.03, 96);
    cg.rotateX(-Math.PI / 2);
    cg.translate(0, 2.294, 0);
    const bm = new THREE.MeshBasicMaterial({ color: K.COL_SKY, side: THREE.DoubleSide, toneMapped: false });
    gasMesh(cg, bm, 'gasSuction');
  }
  const pocketMat = basicMat(K.COL_SKY);
  const redMat = basicMat(K.COL_RED);
  const bandGeo = (): { geo: THREE.BufferGeometry; pos: Float32Array } => {
    const pos = new Float32Array(K.BAND_VERTS * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(K.bandIndex());
    return { geo, pos };
  };
  const bandPocketA = bandGeo();
  const bandPocketB = bandGeo();
  const bandArmA = bandGeo();
  const bandArmB = bandGeo();
  gasMesh(bandPocketA.geo, pocketMat, 'pocketA');
  gasMesh(bandPocketB.geo, pocketMat, 'pocketB');
  gasMesh(bandArmA.geo, redMat, 'gasArmA');
  gasMesh(bandArmB.geo, redMat, 'gasArmB');
  const corePos = new Float32Array(K.CORE_VERTS * 3);
  const coreGeo = new THREE.BufferGeometry();
  coreGeo.setAttribute('position', new THREE.BufferAttribute(corePos, 3));
  coreGeo.setIndex(K.coreIndex());
  gasMesh(coreGeo, redMat, 'gasCore');
  // 포트 테(배출 구멍 자리) — 고정 소용돌이 시작 끝 위에 얹힘
  g.add(reg(named(mesh(tubeGeo(0.06, 0.078, 2.441, 2.456, 48), paint(0xffd21f)), 'portRing'), S2));

  // 기체 점(2단계)
  const dotMat = glow(0xffffff, 1.0);
  const gasDots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), dotMat, K.DOT_COUNT);
  gasDots.name = 'gasDots';
  gasDots.castShadow = false;
  gasDots.frustumCulled = false;
  setMM(gasDots, { kind: 'flow' });
  gasG.add(gasDots);

  // 0·1단계: 관을 드나드는 점
  const sPath = K.makePath(K.SUCTION_PATH);
  const dPath = K.makePath(K.DISCHARGE_PATH);
  const NS = 14;
  const ND = 10;
  const sDots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), glow(0x7cc8ff, 1.0), NS);
  sDots.name = 'suctionDots';
  const dDots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), glow(0xe8432e, 1.0), ND);
  dDots.name = 'dischargeDots';
  for (const d of [sDots, dDots]) {
    d.castShadow = false;
    d.frustumCulled = false;
    setMM(d, { kind: 'flow' });
    g.add(reg(d, S0 | S1));
  }

  // ───────────── 이름표 열여덟 ─────────────
  const TF = [0.7, 0.56, 0.6, 0.56];
  const tagWraps: { w: THREE.Group; stage: number }[] = [];
  const addTag = (stage: number, text: string, parent: THREE.Object3D, pos: [number, number, number], target: string): void => {
    const w = new THREE.Group();
    w.name = `tagWrap_${stage}_${tagWraps.length}`;
    w.position.set(...pos);
    w.scale.set(TF[stage]!, TF[stage]!, 1);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target));
    parent.add(w);
    tagWraps.push({ w, stage });
  };
  addTag(0, '기체가 들어오는 관', fixedTags, [-1.45, 1.95, 0.4], 'suctionPipe');
  addTag(0, '눌린 기체가 나가는 관', fixedTags, [0.95, 3.1, 0.2], 'dischargePipe');
  addTag(0, '압축기 통', fixedTags, [1.3, 1.2, 0.8], 'shellLow');
  addTag(1, '고정 소용돌이 판', fixedTags, [1.45, 2.72, 0.1], 'fixedPlateFar');
  addTag(1, '움직이는 소용돌이 판', ringG, [1.45, 2.28, 0.15], 'orbTopFar');
  addTag(1, '제자리 돌기 막이 고리', ringG, [1.45, 1.94, 0.15], 'ringFar');
  addTag(1, '편심 핀', fixedTags, [1.45, 1.66, 0.2], 'pin');
  addTag(1, '모터가 돌리는 축', fixedTags, [1.45, 1.38, 0.2], 'shaft');
  addTag(1, '모터', fixedTags, [1.45, 0.85, 0.2], 'statorFar');
  addTag(1, '기체가 들어오는 관', fixedTags, [-1.55, 1.8, 0.1], 'suctionPipeFar');
  addTag(1, '배출 구멍', fixedTags, [-0.6, 3.0, 0.1], 'fixedPlateCut');
  addTag(2, '고정 소용돌이 판', fixedTags, [-1.18, 2.45, -0.98], 'fixedWrap');
  addTag(2, '움직이는 소용돌이 판', orbit, [1.05, 2.45, -0.98], 'orbWrap');
  addTag(2, '가운데 배출 구멍', fixedTags, [1.12, 2.45, 1.02], 'portRing');
  addTag(3, '편심 핀', orbit, [-1.02, 2.0, 0.9], 'pin');
  addTag(3, '움직이는 판의 아랫부분', orbit, [1.05, 2.0, -0.95], 'orbLow');
  addTag(3, '제자리 돌기 막이 고리', ringG, [-1.15, 2.0, -0.95], 'ring');
  addTag(3, '고정된 안내 홈', fixedTags, [1.0, 2.0, 0.95], 'keyGuides');

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  const ph: K.Phase = { sigma: 0, phi1: K.PE, theta: K.PE - Math.PI / 2 };
  const tmpMat = new THREE.Matrix4();
  const dotOut = new Float64Array(3);
  const pOut = new Float64Array(2);
  const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

  const setStageVis = (): void => {
    const bit = 1 << stage;
    for (const r of regs) r.o.visible = (r.mask & bit) !== 0;
    for (const t of tagWraps) t.w.visible = t.stage === stage;
  };

  const frac = (x: number): number => x - Math.floor(x);
  const apply = (): void => {
    K.phaseAt(tm, ph);
    const th = ph.theta;
    const ux = R * Math.cos(th);
    const uy = R * Math.sin(th);
    shaftG.rotation.y = th;
    orbit.position.set(ux, 0, -uy);
    ringG.position.set(0, 0, -uy);

    if (stage === 0 || stage === 1) {
      for (let k = 0; k < NS; k++) {
        const f = frac(tm / 3 + k / NS);
        K.pathAt(sPath, f, pOut);
        let s = 0.02;
        if (pOut[1]! > 1.9) s *= 0.6;
        s *= clamp01(Math.min(f / 0.08, (1 - f) / 0.08));
        if (stage === 0 && pOut[0]! > -1.3) s = 0;
        tmpMat.makeScale(s, s, s);
        tmpMat.setPosition(pOut[0]!, pOut[1]!, 0);
        sDots.setMatrixAt(k, tmpMat);
      }
      sDots.instanceMatrix.needsUpdate = true;
      for (let k = 0; k < ND; k++) {
        const f = frac(tm / 2 + k / ND);
        K.pathAt(dPath, f, pOut);
        let s = 0.02 * clamp01(Math.min(f / 0.08, (1 - f) / 0.08));
        if (stage === 0 && pOut[1]! < 3.15) s = 0;
        tmpMat.makeScale(s, s, s);
        tmpMat.setPosition(pOut[0]!, pOut[1]!, 0);
        dDots.setMatrixAt(k, tmpMat);
      }
      dDots.instanceMatrix.needsUpdate = true;
    }

    if (stage === 2) {
      const sg = ph.sigma;
      const p1 = ph.phi1;
      if (sg < 0.5) pocketMat.color.copy(skyC).lerp(purC, sg / 0.5);
      else pocketMat.color.copy(purC).lerp(redC, (sg - 0.5) / 0.5);
      K.writeBand(bandPocketA.pos, p1 - K.TAU, p1, ux, uy, false, GAS_Y);
      K.writeBand(bandPocketB.pos, p1 - K.TAU, p1, ux, uy, true, GAS_Y);
      K.writeBand(bandArmA.pos, K.PSI_S, p1 - K.TAU, ux, uy, false, GAS_Y);
      K.writeBand(bandArmB.pos, K.PSI_S, p1 - K.TAU, ux, uy, true, GAS_Y);
      K.writeCore(corePos, ux, uy, GAS_Y);
      for (const b of [bandPocketA, bandPocketB, bandArmA, bandArmB]) (b.geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (coreGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      let i = 0;
      for (let gi = 0; gi < K.DOT_G; gi++) {
        for (let k = 0; k < K.DOT_K; k++) {
          for (let sd = 0; sd < 2; sd++) {
            K.dotAt(gi, k, sd, p1, ux, uy, dotOut);
            const s = dotOut[2]!;
            tmpMat.makeScale(s, s, s);
            tmpMat.setPosition(dotOut[0]!, DOT_Y, -dotOut[1]!);
            gasDots.setMatrixAt(i++, tmpMat);
          }
        }
      }
      gasDots.instanceMatrix.needsUpdate = true;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    setStageVis();
    apply();
  };
  // 작은 부품은 그림자를 던지지 않는다
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.075) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const deg = Math.round(360 * ph.sigma);
    if (stage <= 1) {
      out.push({ label: '축의 회전', value: '한 바퀴에 6초(실제는 1초에 수십 번)' });
      out.push({ label: '축의 각', value: `${deg}°` });
      out.push({ label: '원리', value: '축의 중심에서 비켜난 핀이 판을 밀어요. 그래서 판이 작은 원을 그리며 움직여요' });
    } else if (stage === 2) {
      const pct = Math.round(K.volumePct(ph.phi1));
      out.push({ label: '갇힌 기체의 부피', value: `처음의 ${pct}%` });
      out.push({ label: '지금', value: ph.sigma < 0.33 ? '갇힌 바로 뒤' : ph.sigma < 0.8 ? '가운데로 가며 눌리는 중' : '곧 가운데 구멍으로 나가요' });
      out.push({ label: '원리', value: '두 판이 닿은 곳 사이에 기체가 갇혀요. 닿은 곳이 안쪽으로 옮겨 가면 갇힌 자리가 좁아져 기체의 압력과 온도가 높아져요' });
    } else {
      out.push({ label: '편심 핀', value: `${deg}° 돎` });
      out.push({ label: '움직이는 판', value: '제자리에서 0° 돎(작은 원만 그려요)' });
      out.push({ label: '고리', value: '화면에서 위아래로만 왕복' });
      out.push({ label: '원리', value: '고리는 틀의 홈을 따라 한 방향으로만, 판은 고리의 돌기를 따라 직각 방향으로만 미끄러져요. 두 움직임을 더하면 원을 그릴 수 있지만 제자리에서 돌 수는 없어요' });
    }
    const m1 = stage === 2 ? '위의 고정 판을 떼어 낸 모습이에요. 노란 테가 배출 구멍이에요' : stage === 3 ? '움직이는 판의 윗부분을 잘라 낸 모습이에요' : '통은 실제보다 납작하게, 움직임은 훨씬 느리게 그렸어요. 기체의 색은 압력을 나타내요';
    out.push({ label: '메모', value: stage === 1 ? `소용돌이 속에서 기체가 가는 길은 기체 주머니 단계에서 볼 수 있어요. ${m1}` : m1 });
    out.push({ label: '메모', value: '균형추, 기름, 배출 밸브, 전선은 그리지 않았어요. 고리의 자리와 소용돌이 바퀴 수는 제품마다 달라요' });
    out.push({ label: '메모', value: '작은 에어컨에는 로터리 압축기처럼 다른 방식도 많이 써요' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '에어컨 실외기에 들어 있는 압축기예요. 낮은 압력의 기체가 옆으로 들어가고, 눌린 기체가 위로 나와요.', view: { pos: [0.8, 2.9, 5.35], target: [-0.22, 1.56, 0] } },
      { id: 'inside', label: '속 보기', hint: '모터가 축을 돌리면, 중심에서 비켜난 노란 편심 핀이 주황색 판을 움직여요. 파란 판은 고정되어 있어요.', view: { pos: [-0.1, 2.35, 4.75], target: [-0.14, 1.68, 0] } },
      { id: 'pocket', label: '기체 주머니', hint: '하늘색 기체가 갇혀 가운데로 가면서 빨간색으로 바뀌어요. 갇힌 자리가 얼마나 작아지나요?', view: { pos: [0, 5.95, 0.75], target: [0, 2.35, 0.03] } },
      { id: 'ring', label: '안 도는 까닭', hint: '핀의 검은 줄은 돌지만 판의 흰 줄은 늘 같은 쪽을 가리켜요. 초록 고리는 어느 쪽으로 움직이나요?', view: { pos: [0, 5.15, 1.83], target: [0, 1.9, 0.11] } }
    ],
    setStage,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.8, 2.9, 5.35], target: [-0.22, 1.56, 0] },
    dispose(): void {
      fixedTags.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
      ringG.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
      orbit.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
