// 002 회오리 청소기 — 공기를 통 안에서 돌려 굵은 먼지는 벽으로 떨어뜨리고, 공기는 가운데로 올라가 필터와 팬을 지나 나간다.
// 설계표 docs/modern100-sheets/002.md · 점의 식은 kit/k002.ts. 움직임은 모두 시각 t 만의 식(팬 한 바퀴 = 1초, 점 한 바퀴 = 10초).
// 좌표: 통의 축 x = CX, z = 0. 앞쪽 반(nearHalf, z ≥ 0)과 뒤쪽 반(farHalf, z ≤ 0). 통 둘레 각 β 는 위에서 보아 +x 에서 반시계(z = −r sin β).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, rotArrow, setMM, tag } from '../../mm507/kit';
import { brass, glow, paint, plastic, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k002';
import { boxGeo, named, ringGeo, splitZ } from '../kit/k001b';

const CX = K.CX;
const PI = Math.PI;
const DEG = PI / 180;
const CUT = 0xf2c79b;
const DARK = 0x3d4c59;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

type Vis = [boolean, boolean, boolean];
const ALL: Vis = [true, true, true];
const HIDE1: Vis = [true, false, true]; // 속 보기에서 숨기는 앞쪽 반
const NOTOP: Vis = [true, true, false]; // 위에서 보기에서 숨기는 윗부분(뚜껑 위)
const NOTOP_NEAR: Vis = [true, false, false];

export default function buildD002(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 2.6));

  const items: { o: THREE.Object3D; v: Vis }[] = [];
  const reg = <T extends THREE.Object3D>(o: T, v: Vis, parent: THREE.Object3D = g): T => {
    parent.add(o);
    items.push({ o, v });
    return o;
  };

  // ───────────── 재질 ─────────────
  // 일반 투명 재질(투과 재질은 속이 회색이 된다): 옅은 하늘색, 불투명도 0.28
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x6fb4e4, roughness: 0.35, metalness: 0, transparent: true, opacity: 0.33, depthWrite: false, side: THREE.FrontSide });
  const dbl = <M extends THREE.Material>(m: M): M => {
    m.side = THREE.DoubleSide;
    return m;
  };
  // 설계표의 옅은 벽(0xc9e2f0, 0xa9c9dd)은 속 보기에서 하늘색 안쪽 흐름이 묻혀 중간 회색 청색으로 진하게 했다
  const WALL_BIN = 0x7b8c9a;
  const WALL_CONE = 0x71828f;
  // 회전체(lathe)는 속에서 볼 때 앞면이 뒤집혀 보이지 않게 양면 재질로 한다
  const matBin = dbl(paint(WALL_BIN, { roughness: 0.7, metalness: 0 }));
  const matCone = dbl(paint(WALL_CONE, { roughness: 0.7, metalness: 0 }));
  const matDark = dbl(paint(DARK, { roughness: 0.6, metalness: 0.05 }));
  const matCase = dbl(paint(0x56697a, { roughness: 0.6, metalness: 0.05 }));
  const matPeach = dbl(paint(CUT, { roughness: 0.6, metalness: 0 }));
  const DUCT = 0x9cc6ee;
  const matDuct = dbl(paint(DUCT, { roughness: 0.6, metalness: 0 }));
  const matHose = dbl(plastic(0x55616b));
  const matOrange = dbl(paint(0xf08c1e, { roughness: 0.5, metalness: 0 }));
  const matPile = dbl(plastic(0x7d4d28, { roughness: 0.95, grain: false }));

  // 투명한 통(0단계) ↔ 불투명한 통(1·2단계): 재질만 바꾼다
  const walls: { m: THREE.Mesh; opaque: THREE.Material; s0?: THREE.Material }[] = [];

  // ───────────── 모양 도우미 ─────────────
  /** 회전체 앞·뒤 반쪽(통의 축 둘레). profile = (r, y) 반시계 */
  const lathePair = (name: string, profile: V2[], matN: THREE.Material, matF: THREE.Material, vN: Vis, vF: Vis, asWall = false): THREE.Group => {
    const grp = named(new THREE.Group(), name);
    const fg = lathe(profile, 96, PI / 2, PI);
    fg.translate(CX, 0, 0);
    const ng = lathe(profile, 96, -PI / 2, PI);
    ng.translate(CX, 0, 0);
    const f = reg(named(mesh(fg, matF), `${name}Far`), vF, grp);
    const n = reg(named(mesh(ng, matN), `${name}Near`), vN, grp);
    if (asWall) {
      walls.push({ m: f, opaque: matF });
      walls.push({ m: n, opaque: matN });
    }
    g.add(grp);
    return grp;
  };
  /** 둘레 일부(β 범위)의 벽 — 뒤쪽 반과 앞쪽 반을 따로. 범위는 도 */
  const arcMesh = (name: string, rIn: number, rOut: number, y0: number, y1: number, ranges: [number, number][], mat: THREE.Material): THREE.Mesh => {
    const gs = ranges.map(([b0, b1]) => {
      const a = ringGeo(rIn, rOut, y0, y1, -b1, -b0, 0);
      a.translate(CX, 0, 0);
      return a;
    });
    return named(mesh(gs.length === 1 ? gs[0]! : merge(gs), mat), name);
  };
  const arcPair = (name: string, rIn: number, rOut: number, y0: number, y1: number, farR: [number, number][], nearR: [number, number][], matN: THREE.Material, matF: THREE.Material, vN: Vis, vF: Vis, asWall = false): THREE.Group => {
    const grp = named(new THREE.Group(), name);
    if (farR.length) {
      const f = reg(arcMesh(`${name}Far`, rIn, rOut, y0, y1, farR, matF), vF, grp);
      if (asWall) walls.push({ m: f, opaque: matF });
    }
    if (nearR.length) {
      const n = reg(arcMesh(`${name}Near`, rIn, rOut, y0, y1, nearR, matN), vN, grp);
      if (asWall) walls.push({ m: n, opaque: matN });
    }
    g.add(grp);
    return grp;
  };
  /** 위에서 본 다각형 (x, −z) 을 y0 ~ y1 로 세운 입체 */
  const planGeo = (shape: THREE.Shape, y0: number, y1: number): THREE.BufferGeometry => {
    const geo = extrude(shape, y1 - y0, 0, 48);
    geo.rotateX(-PI / 2);
    geo.translate(0, (y0 + y1) / 2, 0);
    return geo;
  };
  const splitAt = (geo: THREE.BufferGeometry, zc: number): { near: THREE.BufferGeometry | null; far: THREE.BufferGeometry | null } => {
    geo.translate(0, 0, -zc);
    const s = splitZ(geo);
    s.near?.translate(0, 0, zc);
    s.far?.translate(0, 0, zc);
    return s;
  };

  // ───────────── 잘린 면(1단계에서만) ─────────────
  const caps = new THREE.Group();
  caps.name = 'cutCaps';
  g.add(caps);
  const capMats = new Map<number, THREE.Material>();
  const capMat = (c: number): THREE.Material => {
    if (c === CUT) return matPeach;
    let m = capMats.get(c);
    if (!m) {
      m = dbl(paint(c, { roughness: 0.6, metalness: 0 }));
      capMats.set(c, m);
    }
    return m;
  };
  const addCap = (name: string, polys: V2[][], color: number, z: number): THREE.Mesh => {
    const gs = polys.map((p) => {
      const sg = new THREE.ShapeGeometry(shapeFrom(p));
      sg.translate(0, 0, z);
      return sg;
    });
    const m = named(mesh(gs.length === 1 ? gs[0]! : merge(gs), capMat(color)), name);
    m.castShadow = false;
    caps.add(m);
    return m;
  };
  /** 고리 단면의 좌우 두 직사각형 */
  const ringPolys = (rIn: number, rOut: number, y0: number, y1: number, left = true, right = true): V2[][] => {
    const out: V2[][] = [];
    if (right) out.push([[CX + rIn, y0], [CX + rOut, y0], [CX + rOut, y1], [CX + rIn, y1]]);
    if (left) out.push([[CX - rOut, y0], [CX - rIn, y0], [CX - rIn, y1], [CX - rOut, y1]]);
    return out;
  };
  const discPoly = (r: number, y0: number, y1: number): V2[][] => [[[CX - r, y0], [CX + r, y0], [CX + r, y1], [CX - r, y1]]];

  // ───────────── 받침 위: 먼지통·원뿔·통 ─────────────
  // 먼지통 벽(유리 ↔ 불투명) · 바닥판(늘 불투명) · 윗고리 · 쌓인 먼지
  lathePair('bin', [[0.5, 0.24], [0.54, 0.24], [0.54, 0.74], [0.5, 0.74]], matBin, matBin, HIDE1, ALL, true);
  lathePair('binBottom', [[0, 0.18], [0.54, 0.18], [0.54, 0.24], [0, 0.24]], matDark, matDark, HIDE1, ALL);
  lathePair('binTop', [[0.262, 0.7], [0.505, 0.7], [0.505, 0.735], [0.262, 0.735]], matDark, matDark, HIDE1, ALL);
  lathePair('dustPile', [[0, 0.24], [0.49, 0.24], [0.49, 0.263], [0, 0.41]], matPile, matPile, HIDE1, ALL);
  lathePair('cone', [[0.24, 0.72], [0.28, 0.72], [0.66, 1.5], [0.62, 1.5]], matCone, matCone, HIDE1, ALL, true);
  lathePair('barrelLow', [[0.62, 1.5], [0.66, 1.5], [0.66, 1.74], [0.62, 1.74]], matCone, matCone, HIDE1, ALL, true);
  // 원뿔과 원통이 만나는 이음 테두리(실제 통에도 있는 얇은 불투명 테): 투명한 0단계에서 윤곽이 또렷하게
  lathePair('joinRim', [[0.62, 1.485], [0.675, 1.485], [0.675, 1.515], [0.62, 1.515]], matDark, matDark, HIDE1, ALL);
  // 띠: β 90° ~ 139.82° 는 비움(입구). 뒤쪽 반 = β 0~90 과 139.82~180, 앞쪽 반 = 180~360
  arcPair('barrelBand', 0.62, 0.66, 1.74, 1.96, [[0, 90], [139.82, 180]], [[180, 360]], matCone, matCone, HIDE1, ALL, true);
  lathePair('barrelUp', [[0.62, 1.96], [0.66, 1.96], [0.66, 2.1], [0.62, 2.1]], matCone, matCone, HIDE1, ALL, true);

  // 윗판 · 가운데 배출관 · 필터 통 · 칸막이 · 팬 통 · 윗덮개 · 모터 덮개
  lathePair('lid', [[0.245, 2.1], [0.66, 2.1], [0.66, 2.16], [0.245, 2.16]], matDark, matDark, NOTOP_NEAR, NOTOP);
  // 배출관 윗끝은 윗판보다 0.005 올려 윗면이 겹치지 않게(설계표 2.16 → 2.165)
  lathePair('finder', [[0.22, 1.55], [0.25, 1.55], [0.25, 2.165], [0.22, 2.165]], matOrange, matOrange, HIDE1, ALL);
  lathePair('filterCase', [[0.6, 2.16], [0.66, 2.16], [0.66, 2.5], [0.6, 2.5]], matCase, matCase, NOTOP_NEAR, NOTOP);
  lathePair('partition', [[0.17, 2.5], [0.66, 2.5], [0.66, 2.54], [0.17, 2.54]], matDark, matDark, NOTOP_NEAR, NOTOP);
  // 팬 통: 오른쪽 ±40° 가 배기구
  arcPair('fanCase', 0.62, 0.66, 2.54, 2.8, [[40, 180]], [[180, 320]], matCase, matCase, NOTOP_NEAR, NOTOP);
  {
    const grp = named(new THREE.Group(), 'ventBars');
    const bar = (b: number): THREE.BufferGeometry => {
      const a = ringGeo(0.62, 0.66, 2.54, 2.8, -(b + 1.25), -(b - 1.25), 0);
      a.translate(CX, 0, 0);
      return a;
    };
    reg(named(mesh(merge([10, 20, 30, 40].map(bar)), matDark), 'ventBarsFar'), NOTOP, grp);
    reg(named(mesh(merge([-10, -20, -30, -40].map(bar)), matDark), 'ventBarsNear'), NOTOP_NEAR, grp);
    g.add(grp);
  }
  lathePair('topCover', [[0.04, 2.8], [0.66, 2.8], [0.66, 2.86], [0.04, 2.86]], matDark, matDark, NOTOP_NEAR, NOTOP);
  // 모터 덮개(빨강): 0단계는 닫힌 통짜(motorCapWhole), 1단계는 뒤쪽 반(motorCapFar)만 — 반쪽 안에 도는 축이 있어도 닫힌 입체로 검사되게
  {
    const red = dbl(paint(0xd8432f, { roughness: 0.5, metalness: 0 }));
    const prof: V2[] = [[0.3, 2.858], [0.34, 2.858], [0.34, 3.16], [0, 3.16], [0, 3.12], [0.3, 3.12]];
    const grp = named(new THREE.Group(), 'motorCap');
    const wg = lathe(prof, 96, 0, PI * 2);
    wg.translate(CX, 0, 0);
    const fg = lathe(prof, 96, PI / 2, PI);
    fg.translate(CX, 0, 0);
    reg(named(mesh(wg, red), 'motorCapWhole'), [true, false, false], grp);
    reg(named(mesh(fg, red), 'motorCapFar'), [false, true, false], grp);
    g.add(grp);
  }

  // 필터: 초록 테 · 흰 천 · 흰 주름 21장
  const matGreen = dbl(paint(0x2fae5a, { roughness: 0.6, metalness: 0 }));
  const matWhite = dbl(paint(0xf7f7f2, { roughness: 0.8, metalness: 0 }));
  {
    const grp = named(new THREE.Group(), 'filter');
    const fg = lathe([[0.565, 2.25], [0.602, 2.25], [0.602, 2.39], [0.565, 2.39]], 96, PI / 2, PI);
    fg.translate(CX, 0, 0);
    const fn = lathe([[0.565, 2.25], [0.602, 2.25], [0.602, 2.39], [0.565, 2.39]], 96, -PI / 2, PI);
    fn.translate(CX, 0, 0);
    const cg = lathe([[0, 2.315], [0.57, 2.315], [0.57, 2.325], [0, 2.325]], 96, PI / 2, PI);
    cg.translate(CX, 0, 0);
    const cn = lathe([[0, 2.315], [0.57, 2.315], [0.57, 2.325], [0, 2.325]], 96, -PI / 2, PI);
    cn.translate(CX, 0, 0);
    reg(named(mesh(fg, matGreen), 'filterFrameFar'), NOTOP, grp);
    reg(named(mesh(fn, matGreen), 'filterFrameNear'), NOTOP_NEAR, grp);
    reg(named(mesh(cg, matWhite), 'filterClothFar'), NOTOP, grp);
    reg(named(mesh(cn, matWhite), 'filterClothNear'), NOTOP_NEAR, grp);
    const pl: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 21; i++) {
      const dx = (i - 10) * 0.05;
      const L = Math.sqrt(0.57 * 0.57 - dx * dx);
      pl.push(boxGeo(CX + dx - 0.009, CX + dx + 0.009, 2.26, 2.38, -L, L));
    }
    const sp = splitZ(merge(pl));
    if (sp.far) reg(named(mesh(sp.far, matWhite), 'filterPleatFar'), NOTOP, grp);
    if (sp.near) reg(named(mesh(sp.near, matWhite), 'filterPleatNear'), NOTOP_NEAR, grp);
    g.add(grp);
  }

  // ───────────── 팬 · 모터 ─────────────
  const fan = named(new THREE.Group(), 'fan');
  fan.position.set(CX, 0, 0);
  {
    const matFan = paint(0x7a4fd0, { roughness: 0.5, metalness: 0 });
    const back = new THREE.CylinderGeometry(0.38, 0.38, 0.02, 64);
    back.translate(0, 2.72, 0);
    fan.add(named(mesh(back, matFan), 'fanBack'));
    const blade = (i: number): THREE.BufferGeometry => {
      const Lp: V2[] = [];
      const Rp: V2[] = [];
      const n = 12;
      const dbdr = (40 * DEG) / 0.22;
      for (let j = 0; j <= n; j++) {
        const r = 0.14 + (0.22 * j) / n;
        const b = i * 40 * DEG + dbdr * (r - 0.14);
        const tx = Math.cos(b) - r * Math.sin(b) * dbdr;
        const ty = Math.sin(b) + r * Math.cos(b) * dbdr;
        const l = Math.hypot(tx, ty);
        const nx = -ty / l;
        const ny = tx / l;
        Lp.push([r * Math.cos(b) + nx * 0.008, r * Math.sin(b) + ny * 0.008]);
        Rp.push([r * Math.cos(b) - nx * 0.008, r * Math.sin(b) - ny * 0.008]);
      }
      return planGeo(shapeFrom([...Lp, ...Rp.reverse()]), 2.588, 2.712);
    };
    fan.add(named(mesh(blade(0), paint(0xffd21f, { roughness: 0.5, metalness: 0 })), 'fanBladeMark'));
    fan.add(named(mesh(merge([1, 2, 3, 4, 5, 6, 7, 8].map(blade)), matFan), 'fanBlades'));
    const sh = new THREE.CylinderGeometry(0.03, 0.03, 0.19, 24);
    sh.translate(0, 2.805, 0);
    fan.add(named(mesh(sh, steel()), 'fanShaft'));
    reg(fan, NOTOP);
    const mg = lathe([[0.034, 2.857], [0.24, 2.857], [0.24, 3.08], [0, 3.08], [0, 2.9], [0.034, 2.9]], 64, 0, PI * 2);
    mg.translate(CX, 0, 0);
    reg(named(mesh(mg, dbl(paint(0xd8432f, { roughness: 0.5, metalness: 0 }))), 'fanMotor'), NOTOP);
    const bg = lathe([[0.24, 2.95], [0.244, 2.95], [0.244, 2.98], [0.24, 2.98]], 64, 0, PI * 2);
    bg.translate(CX, 0, 0);
    reg(named(mesh(bg, brass()), 'fanMotorBand'), NOTOP);
  }

  // ───────────── 옆으로 들어가는 네모 관 · 이음판 ─────────────
  {
    const outer = boxGeo(-0.54, CX, 1.74, 1.96, -0.66, -0.62);
    reg(named(mesh(outer, matDuct), 'ductOuter'), ALL);
    const near = planGeo(shapeFrom([[-0.54, 0.36], [-0.09, 0.36], [-0.0237, 0.4], [-0.54, 0.4]]), 1.74, 1.96);
    reg(named(mesh(near, matDuct), 'ductNear'), HIDE1);
    const b0 = 180 - Math.asin(0.36 / 0.66) / DEG;
    const arc: V2[] = [];
    for (let i = 0; i <= 10; i++) {
      const b = (b0 + ((90 - b0) * i) / 10) * DEG;
      arc.push([CX + 0.66 * Math.cos(b), 0.66 * Math.sin(b)]);
    }
    const poly: V2[] = [[-0.54, 0.36], [arc[0]![0], 0.36], ...arc, [CX, 0.66], [-0.54, 0.66]];
    // arc[0] 은 (−0.1028, 0.36) — 점이 겹치지 않게 첫 점 하나를 뺀다
    poly.splice(2, 1);
    reg(named(mesh(planGeo(shapeFrom(poly), 1.71, 1.74), matDuct), 'ductFloor'), ALL);
    reg(named(mesh(planGeo(shapeFrom(poly), 1.96, 1.99), matDuct), 'ductCeil'), [true, true, false]);
    // 이음판: 가운데 구멍 r 0.10
    const s = new THREE.Shape();
    s.moveTo(-0.18, 1.68);
    s.lineTo(0.18, 1.68);
    s.lineTo(0.18, 2.02);
    s.lineTo(-0.18, 2.02);
    s.closePath();
    s.holes.push(circlePath(0, 1.85, 0.1));
    const cg = extrude(s, 0.04, 0, 48);
    cg.rotateY(-PI / 2);
    const sp = splitZ(cg);
    const grp = named(new THREE.Group(), 'ductCollar');
    if (sp.far) {
      sp.far.translate(-0.56, 0, -0.51);
      reg(named(mesh(sp.far, matDark), 'ductCollarFar'), ALL, grp);
    }
    if (sp.near) {
      sp.near.translate(-0.56, 0, -0.51);
      reg(named(mesh(sp.near, matDark), 'ductCollarNear'), HIDE1, grp);
    }
    g.add(grp);
  }

  // ───────────── 호스(주름 있는 관) ─────────────
  const HZ = K.HOSE_Z;
  const hoseD0 = K.HOSE_BODY_D0;
  const hoseD1 = hoseD0 + 1.11 + (PI / 2) * 0.4 + 0.605;
  const hoseRidge = (d: number): number => (d < hoseD0 + 0.1 ? 0 : 0.007 * Math.pow(0.5 + 0.5 * Math.cos((2 * PI * (d - hoseD0)) / 0.08), 2));
  const hoseGeo = (far: boolean): THREE.BufferGeometry => {
    const n = Math.ceil((hoseD1 - hoseD0) / 0.008) + 1;
    const M = 12;
    const fr = [0, 0, 0, 0, 0];
    const pos: number[] = [];
    const idx: number[] = [];
    for (const rIn of [false, true]) {
      const base = pos.length / 3;
      for (let i = 0; i < n; i++) {
        const d = hoseD0 + ((hoseD1 - hoseD0) * i) / (n - 1);
        K.hoseFrame(d, fr);
        const R = rIn ? 0.1 : 0.13 + hoseRidge(d);
        for (let j = 0; j <= M; j++) {
          const th = (far ? PI : 0) + (PI * j) / M;
          const a = R * Math.cos(th);
          const b = R * Math.sin(th);
          pos.push(fr[0]! + fr[2]! * a, fr[1]! + fr[3]! * a, HZ + b);
        }
      }
      for (let i = 0; i < n - 1; i++)
        for (let j = 0; j < M; j++) {
          const a = base + i * (M + 1) + j;
          const b = a + M + 1;
          idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  };
  for (const far of [true, false]) {
    const hm = reg(named(mesh(hoseGeo(far), matHose), far ? 'hoseFar' : 'hoseNear'), far ? ALL : HIDE1);
    hm.castShadow = false;
  }
  // 호스 잘린 면(관 두께만큼의 띠 둘)
  {
    const n = Math.ceil((hoseD1 - hoseD0) / 0.008) + 1;
    const fr = [0, 0, 0, 0, 0];
    const pos: number[] = [];
    const idx: number[] = [];
    for (const sg of [1, -1]) {
      const base = pos.length / 3;
      for (let i = 0; i < n; i++) {
        const d = hoseD0 + ((hoseD1 - hoseD0) * i) / (n - 1);
        K.hoseFrame(d, fr);
        const R = 0.13 + hoseRidge(d);
        for (const r of [0.1, R]) pos.push(fr[0]! + fr[2]! * sg * r, fr[1]! + fr[3]! * sg * r, HZ + 0.001);
      }
      for (let i = 0; i < n - 1; i++) {
        const a = base + i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = named(mesh(geo, matPeach), 'hoseCut');
    m.castShadow = false;
    caps.add(m);
  }

  // ───────────── 바닥 머리 ─────────────
  {
    const plate = new THREE.Shape();
    plate.moveTo(-1.86, 0.11);
    plate.lineTo(-1.3, 0.11);
    plate.lineTo(-1.3, 0.91);
    plate.lineTo(-1.86, 0.91);
    plate.closePath();
    plate.holes.push(circlePath(-1.55, 0.51, 0.1));
    const plateS = splitAt(planGeo(plate, 0.3, 0.34), HZ);
    const body = merge([
      boxGeo(-1.34, -1.3, 0.18, 0.302, -0.91, -0.11),
      boxGeo(-1.86, -1.82, 0.245, 0.302, -0.91, -0.11),
      boxGeo(-1.86, -1.3, 0.18, 0.302, -0.91, -0.87),
      boxGeo(-1.86, -1.3, 0.18, 0.302, -0.15, -0.11)
    ]);
    const sb = splitAt(body, HZ);
    const band = splitAt(boxGeo(-1.868, -1.858, 0.25, 0.296, -0.87, -0.15), HZ);
    const collar = (half: 'far' | 'near'): THREE.BufferGeometry => {
      const c = lathe([[0.125, 0.338], [0.16, 0.338], [0.16, 0.42], [0.125, 0.42]], 48, half === 'far' ? PI / 2 : -PI / 2, PI);
      c.translate(-1.55, 0, HZ);
      return c;
    };
    const matBand = paint(0xf2b619, { roughness: 0.5, metalness: 0 });
    for (const half of ['far', 'near'] as const) {
      const grp = named(new THREE.Group(), half === 'far' ? 'headFar' : 'headNear');
      const vis = half === 'far' ? ALL : HIDE1;
      const bg = half === 'far' ? sb.far : sb.near;
      const yg = half === 'far' ? band.far : band.near;
      if (bg) reg(named(mesh(bg, matDark), `${grp.name}Body`), vis, grp);
      const pg = half === 'far' ? plateS.far : plateS.near;
      if (pg) {
        reg(named(mesh(pg, matDark), `${grp.name}Plate`), vis, grp);
      }
      if (yg) reg(named(mesh(yg, matBand), `${grp.name}Band`), vis, grp);
      reg(named(mesh(collar(half), matDark), `${grp.name}Collar`), vis, grp);
      g.add(grp);
    }
  }
  // 바닥 부스러기(가만히 있는 12개)
  {
    const geo = new THREE.DodecahedronGeometry(1, 0);
    const cr = new THREE.InstancedMesh(geo, paint(0x5a3a22, { roughness: 0.9, metalness: 0 }), 12);
    cr.name = 'crumbs';
    cr.castShadow = false;
    cr.frustumCulled = false;
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 12; i++) {
      const x = -2.12 + 0.17 * K.frac((i + 0.5) * 0.618034);
      const z = -0.75 + 0.48 * K.frac((i + 0.5) * 0.754878);
      const s = 0.011 + 0.005 * K.frac((i + 0.5) * 0.56984);
      m4.compose(v3(x, 0.19, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(i, i * 1.7, i * 0.6)), v3(s, s, s));
      cr.setMatrixAt(i, m4);
    }
    setMM(cr, { kind: 'flow' });
    reg(cr, ALL);
  }

  // ───────────── 잘린 면 만들기 ─────────────
  {
    const z0 = 0.001;
    const zi = 0.0015;
    addCap('binCut', [...ringPolys(0.5, 0.54, 0.24, 0.74), ...ringPolys(0.262, 0.505, 0.7, 0.735)], CUT, z0);
    addCap('binBottomCut', discPoly(0.54, 0.18, 0.24), CUT, z0);
    addCap('dustPileCut', [[[CX - 0.49, 0.24], [CX + 0.49, 0.24], [CX + 0.49, 0.263], [CX, 0.41], [CX - 0.49, 0.263]]], 0x6b4a30, zi);
    addCap(
      'coneCut',
      [
        [[CX + 0.24, 0.72], [CX + 0.28, 0.72], [CX + 0.66, 1.5], [CX + 0.62, 1.5]],
        [[CX - 0.28, 0.72], [CX - 0.24, 0.72], [CX - 0.62, 1.5], [CX - 0.66, 1.5]]
      ],
      CUT,
      z0
    );
    addCap('barrelCut', [...ringPolys(0.62, 0.66, 1.5, 2.1)], CUT, z0);
    addCap('joinRimCut', ringPolys(0.62, 0.675, 1.485, 1.515), CUT, z0);
    addCap('lidCut', ringPolys(0.245, 0.66, 2.1, 2.16), CUT, z0);
    addCap('finderCut', ringPolys(0.22, 0.25, 1.55, 2.165), 0xf08c1e, zi);
    addCap('filterCaseCut', ringPolys(0.6, 0.66, 2.16, 2.5), CUT, z0);
    addCap('filterFrameCut', ringPolys(0.565, 0.602, 2.25, 2.39), 0x2fae5a, zi);
    const white: V2[][] = [[[CX - 0.57, 2.315], [CX + 0.57, 2.315], [CX + 0.57, 2.325], [CX - 0.57, 2.325]]];
    for (let i = 0; i < 21; i++) {
      const x = CX + (i - 10) * 0.05;
      white.push([[x - 0.009, 2.26], [x + 0.009, 2.26], [x + 0.009, 2.38], [x - 0.009, 2.38]]);
    }
    addCap('filterWhiteCut', white, 0xf7f7f2, zi + 0.0005);
    addCap('partitionCut', ringPolys(0.17, 0.66, 2.5, 2.54), CUT, z0);
    addCap('fanCaseCut', ringPolys(0.62, 0.66, 2.54, 2.8, true, false), CUT, z0);
    addCap('topCoverCut', ringPolys(0.04, 0.66, 2.8, 2.86), CUT, z0);
    addCap(
      'motorCapCut',
      [[[CX + 0.3, 2.858], [CX + 0.34, 2.858], [CX + 0.34, 3.16], [CX - 0.34, 3.16], [CX - 0.34, 2.858], [CX - 0.3, 2.858], [CX - 0.3, 3.12], [CX + 0.3, 3.12]]],
      0xd8432f,
      zi
    );
    // 이음판(구멍 가운데를 자름): x −0.58 ~ −0.54, y 1.68~1.75 · 1.95~2.02
    const zc = HZ + 0.001;
    addCap('collarCut', [[[-0.58, 1.68], [-0.54, 1.68], [-0.54, 1.75], [-0.58, 1.75]], [[-0.58, 1.95], [-0.54, 1.95], [-0.54, 2.02], [-0.58, 2.02]]], DARK, zc);
    addCap(
      'headCutL',
      [
        [[-1.86, 0.245], [-1.82, 0.245], [-1.82, 0.3], [-1.65, 0.3], [-1.65, 0.34], [-1.86, 0.34]],
        [[-1.34, 0.18], [-1.3, 0.18], [-1.3, 0.34], [-1.45, 0.34], [-1.45, 0.3], [-1.34, 0.3]],
        [[-1.71, 0.338], [-1.675, 0.338], [-1.675, 0.42], [-1.71, 0.42]],
        [[-1.425, 0.338], [-1.39, 0.338], [-1.39, 0.42], [-1.425, 0.42]]
      ],
      CUT,
      zc
    );
  }

  // ───────────── 흐름의 점 ─────────────
  const BLUE = 0x1f5fe8; // 바깥(내려가는) 공기: 진한 파랑. 설계표 0x2f7fd8 은 벽·관과 비슷해 진하게
  const SKY = 0xb4fbff; // 안쪽(올라가는) 공기: 밝은 하늘색
  const unit = new THREE.SphereGeometry(1, 10, 8);
  const mkFlow = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material, n: number): THREE.InstancedMesh => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.name = name;
    m.castShadow = false;
    m.receiveShadow = false;
    m.frustumCulled = false;
    m.userData.noAO = true; // 점 둘레에 어두운 번짐이 생기지 않게
    setMM(m, { kind: 'flow' });
    reg(m, ALL);
    return m;
  };
  const dustMat = plastic(0x8a5528, { roughness: 0.9, grain: false });
  dustMat.emissive.set(0x4a2a10); // 투명한 통 너머에서도 밤색으로 보이게
  dustMat.emissiveIntensity = 0.7;
  const airOuter = mkFlow('airOuter', unit, glow(BLUE, 1.0), K.N_AIR);
  const airInner = mkFlow('airInner', unit, glow(SKY, 1.1), K.N_AIR);
  const dustMesh = mkFlow('dustCoarse', new THREE.DodecahedronGeometry(1, 0), dustMat, K.N_DUST);
  const fineMesh = mkFlow('dustFine', unit, glow(0xc9a36a, 0.5), K.N_FINE);
  const airP = Array.from({ length: K.N_AIR }, (_, k) => K.airParams(k));
  const dustP = Array.from({ length: K.N_DUST }, (_, k) => K.dustParams(k));
  const fineP = Array.from({ length: K.N_FINE }, (_, k) => K.airParams(k));
  const dustQ = Array.from({ length: K.N_DUST }, (_, i) => new THREE.Quaternion().setFromEuler(new THREE.Euler(i, i * 1.7, i * 0.6)));

  // 2단계 화살표: 먼지가 곧게 가려는 방향(원의 접선) 아홉 개
  const markLayer = (o: THREE.Object3D): void => {
    o.traverse((c) => {
      c.layers.set(1);
      c.userData.noAO = true;
    });
  };
  const arrowMat = glow(0xffd21f, 1.0);
  arrowMat.depthTest = false;
  arrowMat.depthWrite = false;
  const shaftG = new THREE.CylinderGeometry(0.016, 0.016, 0.21, 10);
  shaftG.rotateZ(-PI / 2);
  shaftG.translate(0.105, 0, 0);
  const headG = new THREE.ConeGeometry(0.044, 0.09, 14);
  headG.rotateZ(-PI / 2);
  headG.translate(0.255, 0, 0);
  const NARR = 9;
  const arrShaft = new THREE.InstancedMesh(shaftG, arrowMat, NARR);
  const arrHead = new THREE.InstancedMesh(headG, arrowMat, NARR);
  arrShaft.name = 'straightArrowShafts';
  arrHead.name = 'straightArrowHeads';
  for (const m of [arrShaft, arrHead]) {
    m.castShadow = false;
    m.frustumCulled = false;
    m.renderOrder = 20;
    setMM(m, { kind: 'arrow' });
    markLayer(m);
    reg(m, [false, false, true]);
  }
  // 위에서 본 도는 방향 화살표(시계 방향), 윗판 높이 아래 배출관 둘레
  const spinArrow = rotArrow(0.4, false);
  spinArrow.name = 'spinArrow';
  spinArrow.rotation.x = -PI / 2;
  spinArrow.position.set(CX, 2.06, 0);
  reg(spinArrow, [false, false, true]);
  // 1단계: 바깥 흐름은 아래로, 안쪽 흐름은 위로
  const mkArrow = (name: string, color: number, from: THREE.Vector3, to: THREE.Vector3): THREE.Group => {
    const grp = named(new THREE.Group(), name);
    const len = from.distanceTo(to);
    const m = glow(color, 1.0);
    m.depthTest = false;
    m.depthWrite = false;
    const sg = new THREE.CylinderGeometry(0.018, 0.018, len - 0.1, 12);
    sg.translate(0, (len - 0.1) / 2, 0);
    const hg = new THREE.ConeGeometry(0.05, 0.1, 16);
    hg.translate(0, len - 0.05, 0);
    const s = mesh(sg, m);
    const h = mesh(hg, m);
    s.castShadow = h.castShadow = false;
    s.renderOrder = h.renderOrder = 20;
    grp.add(s, h);
    grp.position.copy(from);
    grp.quaternion.setFromUnitVectors(v3(0, 1, 0), to.clone().sub(from).normalize());
    setMM(grp, { kind: 'arrow' });
    markLayer(grp);
    return grp;
  };
  reg(mkArrow('downArrow', BLUE, v3(0.93, 1.8, 0.04), v3(0.93, 1.52, 0.04)), [false, true, false]);
  reg(mkArrow('upArrow', SKY, v3(0.45, 1.12, 0.04), v3(0.45, 1.48, 0.04)), [false, true, false]);

  // ───────────── 이름표 ─────────────
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const tagGroups: THREE.Group[][] = [[], [], []];
  const addTag = (st: number, text: string, p: [number, number, number], target: string, sc: number): void => {
    const w = new THREE.Group();
    w.name = `tag${st}_${tagGroups[st]!.length}`;
    w.position.set(...p);
    w.scale.set(sc, sc, 1);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target));
    tagRoot.add(w);
    tagGroups[st]!.push(w);
  };
  addTag(0, '바닥 흡입 머리', [-1.5, 0.8, 0.1], 'headNear', 0.65);
  addTag(0, '호스', [-1.85, 1.75, -0.4], 'hoseNear', 0.65);
  addTag(0, '투명한 회오리 통', [-0.7, 1.35, 0.5], 'lidNear', 0.65);
  addTag(0, '먼지통', [-0.55, 0.5, 0.6], 'binBottomNear', 0.65);
  addTag(1, '바닥 흡입 머리', [-1.5, 0.75, 0], 'headFar', 0.6);
  addTag(1, '옆으로 들어가는 입구', [-0.65, 2.28, 0], 'ductCeil', 0.6);
  addTag(1, '원뿔 모양 회오리 통', [1.4, 1.35, 0.1], 'coneCut', 0.6);
  addTag(1, '가운데 배출관', [1.45, 1.85, 0.1], 'finderFar', 0.6);
  addTag(1, '먼지통', [1.35, 0.5, 0.1], 'binCut', 0.6);
  addTag(1, '고운 먼지 필터', [-0.6, 2.62, 0.1], 'filterFrameFar', 0.6);
  addTag(1, '흡입 팬', [-0.5, 2.92, 0.1], 'fan', 0.6);
  addTag(1, '팬 모터', [1.2, 3.1, 0.1], 'fanMotor', 0.6);
  addTag(1, '배기구', [1.5, 2.35, 0.1], 'ventBarsFar', 0.6);
  addTag(2, '옆으로 들어가는 입구', [-0.3, 2.0, -0.18], 'ductNear', 0.45);
  addTag(2, '통의 벽', [1.03, 2.0, 0.55], 'barrelUpNear', 0.45);
  addTag(2, '가운데 배출관', [-0.4, 2.0, 0.5], 'finder', 0.45);

  // ───────────── 단계·그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const setStageVis = (): void => {
    for (const it of items) it.o.visible = it.v[stage]!;
    caps.visible = stage === 1;
    for (const w of walls) {
      w.m.material = stage === 0 ? (w.s0 ?? glassMat) : w.opaque;
      w.m.castShadow = stage !== 0 && w.s0 === undefined;
    }
    tagGroups.forEach((arr, s) => arr.forEach((w) => (w.visible = s === stage)));
  };
  const m4 = new THREE.Matrix4();
  const qI = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pp = new THREE.Vector3();
  const o6 = [0, 0, 0, 0, 0, 0];
  const EPS = 1e-5;
  const place = (im: THREE.InstancedMesh, i: number, o: number[], rad: number, q: THREE.Quaternion = qI, on = true): void => {
    let s = on ? rad * o[3]! : 0;
    if (stage === 2 && o[1]! > 2.1) s = 0;
    s = Math.max(EPS, s);
    pp.set(o[0]!, o[1]!, o[2]!);
    sc.set(s, s, s);
    m4.compose(pp, q, sc);
    im.setMatrixAt(i, m4);
  };
  const qa = new THREE.Quaternion();
  const yAxis = v3(0, 1, 0);
  const apply = (): void => {
    fan.rotation.y = -2 * PI * tm;
    const ph = tm / K.T;
    for (let i = 0; i < K.N_AIR; i++) {
      const f = K.frac(ph + i / K.N_AIR);
      K.airPos(airP[i]!, f, o6);
      const outer = f < 0.54;
      place(airOuter, i, o6, 0.016, qI, outer);
      place(airInner, i, o6, 0.016, qI, !outer);
    }
    airOuter.instanceMatrix.needsUpdate = true;
    airInner.instanceMatrix.needsUpdate = true;
    let a = 0;
    for (let i = 0; i < K.N_DUST; i++) {
      const f = K.frac(ph + i / K.N_DUST);
      K.dustPos(dustP[i]!, f, o6);
      // 1단계: 숨겨진 앞쪽 반의 쌓인 먼지 자리(앞쪽에 앉는다)는 허공에 뜬 점으로 보이므로 그리지 않는다
      place(dustMesh, i, o6, 0.021, dustQ[i]!, !(stage === 1 && o6[2]! > 0.03 && o6[1]! < 0.8));
      if (i % 4 === 0 && a < NARR) {
        // 노란 화살표: 먼지가 곧게 가려는 방향 = 지금 있는 자리에서 원의 접선(시계 방향이라 (sin β, cos β))
        const show = stage === 2 && f >= 0.22 && f < 0.68 && o6[1]! > 1.6;
        const b = o6[4]! * DEG;
        const dx = Math.sin(b);
        const dz = Math.cos(b);
        pp.set(o6[0]!, o6[1]!, o6[2]!);
        qa.setFromAxisAngle(yAxis, -Math.atan2(dz, dx));
        const s = show ? 1 : EPS;
        sc.set(s, s, s);
        m4.compose(pp, qa, sc);
        arrShaft.setMatrixAt(a, m4);
        arrHead.setMatrixAt(a, m4);
        a++;
      }
    }
    dustMesh.instanceMatrix.needsUpdate = true;
    arrShaft.instanceMatrix.needsUpdate = true;
    arrHead.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < K.N_FINE; i++) {
      const f = K.frac(ph + i / K.N_FINE);
      K.finePos(fineP[i]!, f, o6);
      place(fineMesh, i, o6, 0.011);
    }
    fineMesh.instanceMatrix.needsUpdate = true;
  };
  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    setStageVis();
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage < 2) {
      out.push({ label: '바깥쪽 소용돌이', value: '빙글빙글 돌며 아래로' });
      out.push({ label: '안쪽 소용돌이', value: '같은 방향으로 돌며 위로' });
      out.push({ label: '팬의 자리', value: '필터 뒤(깨끗한 공기 쪽)' });
      out.push({ label: '원리', value: '팬이 속 공기를 밖으로 내보내면 속의 압력이 낮아져, 바깥 공기가 먼지를 싣고 밀려 들어와요. 도는 동안 굵은 먼지는 벽을 따라 떨어지고, 남은 고운 먼지는 필터가 걸러요' });
    } else {
      out.push({ label: '도는 방향', value: '위에서 보아 시계 방향' });
      out.push({ label: '먼지의 길', value: '공기보다 덜 휘어 벽에 닿아요' });
      out.push({ label: '원리', value: '움직이는 것은 곧게 가려고 해요. 먼지는 도는 공기를 다 따라가지 못해 벽 쪽으로 가고, 벽에 부딪혀 느려지며 아래로 떨어져요' });
    }
    out.push({ label: '메모', value: '공기와 먼지는 보기 쉽게 크고 느리게 그렸어요' });
    out.push({ label: '메모', value: '작은 원뿔을 여러 개 쓰는 제품도 많아요. 여기서는 하나만 그렸고 솔과 손잡이는 뺐어요. 호스는 통보다 작게, 쌓인 먼지 높이는 그대로 그렸어요' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '바닥 머리에서 들어온 공기와 먼지가 어디로 가는지 따라가 보세요. 통 안에서 빙글빙글 돌아요.', view: { pos: [-0.1, 2.3, 5.05], target: [-0.36, 1.6, -0.1] } },
      { id: 'inside', label: '속 보기', hint: '공기가 바깥쪽에서 돌며 내려갔다가 가운데로 올라와요. 밤색 먼지는 어디로 떨어지나요?', view: { pos: [0.0, 2.0, 5.0], target: [-0.22, 1.63, 0] } },
      { id: 'spin', label: '위에서 보기', hint: '먼지의 노란 화살표는 먼지가 곧게 가려는 방향이에요. 휘어 도는 공기를 다 따라가지 못하고 벽에 닿아요.', view: { pos: [0.28, 4.25, 0.65], target: [0.28, 1.95, -0.06] } }
    ],
    setStage,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [-0.1, 2.3, 5.05], target: [-0.36, 1.6, -0.1] },
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
