// 083 전기 차단기 — 손잡이를 올리면 접점이 맞닿고 여는 용수철이 눌린다. 전자석(큰 전류)이나 바이메탈(조금 큰 전류가 오래)이
// 빨간 트립 막대를 밀어 주황 걸쇠를 풀면, 눌려 있던 용수철이 접점 판을 먼저 열고 손잡이는 뒤따라 내려온다.
// 설계표 docs/modern100-sheets/083.md · 식은 kit/k083.ts(three 없음). 세계 x 오른쪽·y 위·z 앞(카메라 쪽). 시각만의 닫힌 식(주기 15초).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, stadiumShape, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import { coilSpring } from '../kit/spring';
import * as K from '../kit/k083';

const DEG = K.DEG;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const named = <T extends THREE.Object3D>(o: T, n: string): T => {
  o.name = n;
  return o;
};
const bx = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
};
/** 축이 z 인 원기둥 */
const cylZ = (r: number, z0: number, z1: number, x: number, y: number, segs = 24): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, segs);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, (z0 + z1) / 2);
  return g;
};
const cylX = (r: number, x0: number, x1: number, y: number, z: number, segs = 24): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, segs);
  g.rotateZ(-Math.PI / 2);
  g.translate((x0 + x1) / 2, y, z);
  return g;
};
const cylY = (r: number, y0: number, y1: number, x: number, z: number, segs = 24): THREE.BufferGeometry => {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, segs);
  g.translate(x, (y0 + y1) / 2, z);
  return g;
};
/** 모양을 z0~z1 로 압출 */
const prism = (shape: THREE.Shape, z0: number, z1: number, segs = 24): THREE.BufferGeometry => {
  const g = extrude(shape, z1 - z0, 0, segs);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
};
const arcPts = (cx: number, cy: number, r: number, a0: number, a1: number, n: number): V2[] => {
  const o: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return o;
};

export default function buildD083(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 2.4));

  // ───────────── 재질 ─────────────
  const M = (c: number, rough = 0.5, metal = 0.08): THREE.MeshPhysicalMaterial => paint(c, { roughness: rough, metalness: metal });
  const COPPER = 0xc87545;
  const matCase = M(0x7f98a8, 0.55, 0.05);
  const matCut = M(0xf2c79b, 0.6, 0);
  const matCover = M(0xe5eaed, 0.4, 0);
  const matWall = M(0xaebdc7, 0.6, 0);
  const matSteel = M(0xaab6bf, 0.35, 0.7);
  const matBrass = M(0xd7a53c, 0.3, 0.7);
  const matCopper = M(COPPER, 0.35, 0.6);
  const matWhite = M(0xe1e8eb, 0.5, 0);
  const matGreen = M(0x2fae5a, 0.4, 0.1);

  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };

  // ───────────── 벽과 몸통 ─────────────
  add(g, bx(-1.85, -1.75, 0.18, 3.22, -0.7, 0.7), matWall, 'wallBoard');
  add(g, bx(-1.75, -1.66, 1.3, 2.1, -0.3, 0.3), matSteel, 'rail');
  {
    const wall: THREE.BufferGeometry[] = [
      bx(-1.66, 1.46, 0.42, 2.98, -0.3, -0.24),
      bx(-1.66, -1.6, 0.48, 2.92, -0.24, 0.5),
      // 윗벽·아랫벽: x −1.40~−1.30, z .10~.24 에 전선이 지나는 구멍
      bx(-1.66, -1.4, 2.92, 2.98, -0.24, 0.5),
      bx(-1.3, 1.46, 2.92, 2.98, -0.24, 0.5),
      bx(-1.4, -1.3, 2.92, 2.98, -0.24, 0.1),
      bx(-1.4, -1.3, 2.92, 2.98, 0.24, 0.5),
      bx(-1.66, -1.4, 0.42, 0.48, -0.24, 0.5),
      bx(-1.3, 1.46, 0.42, 0.48, -0.24, 0.5),
      bx(-1.4, -1.3, 0.42, 0.48, -0.24, 0.1),
      bx(-1.4, -1.3, 0.42, 0.48, 0.24, 0.5),
      // 오른쪽 벽: y 1.6558~2.1042, z .30~.50 은 손잡이 구멍
      bx(1.4, 1.46, 0.48, 1.6558, -0.24, 0.5),
      bx(1.4, 1.46, 2.1042, 2.92, -0.24, 0.5),
      bx(1.4, 1.46, 1.6558, 2.1042, -0.24, 0.3)
    ];
    add(g, merge(wall), matCase, 'caseBox');
    // 앞쪽 테두리의 살구색 면
    const rim: THREE.BufferGeometry[] = [
      bx(-1.66, 1.46, 2.92, 2.98, 0.5, 0.504),
      bx(-1.66, 1.46, 0.42, 0.48, 0.5, 0.504),
      bx(-1.66, -1.6, 0.48, 2.92, 0.5, 0.504),
      bx(1.4, 1.46, 0.48, 1.6558, 0.5, 0.504),
      bx(1.4, 1.46, 2.1042, 2.92, 0.5, 0.504)
    ];
    add(g, merge(rim), matCut, 'caseRim');
  }
  const cover = add(g, bx(-1.66, 1.46, 0.42, 2.98, 0.504, 0.56), matCover, 'frontCover');

  // 고정 핀 O, H
  add(g, merge([cylZ(0.06, -0.24, 0.12, K.OX, K.OY), cylZ(0.05, -0.24, 0.46, K.HX, K.HY)]), steel({ grain: false }), 'fixedPins');

  // 단자와 전선
  add(g, bx(-1.42, -1.28, 2.68, 2.84, -0.24, 0.2), matBrass, 'topTerminal');
  add(g, bx(-1.42, -1.28, 0.58, 0.74, -0.24, 0.2), matBrass, 'bottomTerminal');
  add(g, cylY(0.04, 2.84, 3.28, -1.35, 0.17, 16), matCopper, 'inWire');
  add(g, cylY(0.04, 0.18, 0.58, -1.35, 0.17, 16), matCopper, 'outWire');
  // 코일 바깥 철사의 윗면(1.89 + 0.025)에 닿게 한다
  add(g, bx(-1.39, -1.31, 1.915, 2.68, 0.13, 0.21), matCopper, 'busIn');
  add(g, merge([bx(-1.39, -0.38, 0.9, 0.98, 0.07, 0.15), bx(-1.39, -1.31, 0.74, 0.98, 0.07, 0.15)]), matCopper, 'busOut');

  // ───────────── 전자석 ─────────────
  {
    const pts: THREE.Vector3[] = [];
    const t = [0, 0, 0];
    for (let i = 0; i <= 240; i++) {
      K.coilPoint((5 * i) / 240, K.COIL_R_WIRE, t);
      pts.push(v3(t[0]!, t[1]!, t[2]!));
    }
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 480, 0.025, 8, false), matCopper, 'coil');
  }
  // 코일관: 철사가 감기는 틀(바깥 반지름을 철사 안쪽 0.145 에 맞춤)
  {
    const tube = lathe([[0.1, -1.5], [0.145, -1.5], [0.145, -1.0], [0.1, -1.0], [0.1, -1.5]], 48);
    tube.rotateZ(-Math.PI / 2);
    tube.translate(0, 1.72, 0.17);
    add(g, tube, M(0x3d4a54, 0.5, 0.3), 'coilTube');
    const core = lathe([[0.035, -1.0], [0.145, -1.0], [0.145, -0.94], [0.035, -0.94], [0.035, -1.0]], 48);
    core.rotateZ(-Math.PI / 2);
    core.translate(0, 1.72, 0.17);
    add(g, core, M(0x65798a, 0.4, 0.7), 'fixedCore');
    // 뒤판에서 나온 받침: 코일관 왼쪽 끝 아래, 고정된 쇠의 뒤쪽(코일 철사를 지나지 않는 자리)
    add(g, bx(-1.5, -1.44, 1.45, 1.585, -0.24, 0.2), matWhite, 'coilTubeStand');
    add(g, bx(-1.0, -0.94, 1.6, 1.84, -0.24, 0.03), matWhite, 'fixedCoreStand');
  }
  // 코일 끝 → 바이메탈 윗면
  add(
    g,
    merge([bx(-1.025, -0.975, 1.915, 2.885, 0.16, 0.21), bx(-1.025, -0.775, 2.835, 2.885, 0.16, 0.21), bx(-0.825, -0.775, 2.8, 2.885, 0.16, 0.21)]),
    matCopper,
    'busMiddle'
  );
  add(g, bx(-0.89, -0.71, 2.8, 2.92, -0.24, 0.15), matWhite, 'bimetalHolder');

  // 쇠막대(전자석이 당기는 것): 그룹 x = X + .765
  const ironG = named(new THREE.Group(), 'ironCoreGroup');
  g.add(ironG);
  add(ironG, cylX(0.09, -1.5, -1.28, 1.72, 0.17, 32), M(0x65798a, 0.4, 0.7), 'ironCore');
  {
    const pin = merge([cylX(0.025, -1.28, -0.765, 1.72, 0.17, 12), new THREE.SphereGeometry(0.03, 14, 10).translate(-0.765, 1.72, 0.17)]);
    add(ironG, pin, M(0xd85a4d, 0.45, 0.05), 'pushPin');
  }
  const coreSpr = coilSpring('coreSpring', 3, 0.06, 0.012, 0x2fae5a);
  coreSpr.group.position.set(-1.0, 1.72, 0.17);
  coreSpr.group.rotation.z = Math.PI;
  g.add(coreSpr.group);

  // ───────────── 바이메탈 ─────────────
  interface Strip {
    geo: THREE.BufferGeometry;
    pos: THREE.BufferAttribute;
    base: Float32Array;
  }
  const mkStrip = (x0: number, x1: number, color: number, name: string): Strip => {
    const geo = new THREE.BoxGeometry(x1 - x0, 0.88, 0.18, 1, K.BIM_N, 1);
    geo.translate((x0 + x1) / 2, 2.36, 0.13);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const base = new Float32Array(pos.array as Float32Array);
    add(g, geo, M(color, 0.5, 0.2), name);
    return { geo, pos, base };
  };
  const bimStrips = [mkStrip(-0.825, -0.8, 0xd84b3f, 'bimetalHot'), mkStrip(-0.8, -0.775, 0xaebcc6, 'bimetalCool')];
  const tipG = named(new THREE.Group(), 'bimetalTipGroup');
  g.add(tipG);
  add(tipG, merge([cylX(0.025, -0.775, -0.745, 1.96, 0.17, 12), new THREE.SphereGeometry(0.03, 14, 10).translate(-0.745, 1.96, 0.17)]), M(0x12958f, 0.4, 0.2), 'bimetalTip');
  let lastB = -1;
  const setBimetal = (b: number): void => {
    if (Math.abs(b - lastB) < 1e-9) return;
    lastB = b;
    for (const s of bimStrips) {
      for (let i = 0; i < s.pos.count; i++) {
        const y = s.pos.getY(i);
        const k = (2.8 - y) / 0.84;
        s.pos.setX(i, s.base[i * 3]! + b * k * k);
      }
      s.pos.needsUpdate = true;
      s.geo.computeVertexNormals();
    }
    tipG.position.x = b;
  };

  // ───────────── 고정 접점과 불꽃을 나누는 판 ─────────────
  add(g, bx(-0.38, -0.245, 0.84, 1.04, -0.05, 0.15), matCopper, 'fixedContact');
  add(g, bx(-0.245, -0.23, 0.84, 1.04, -0.05, 0.15), M(0xe8edf0, 0.25, 0.8), 'fixedContactFace');
  add(g, bx(-0.58, -0.52, 0.88, 0.94, -0.24, 0.07), matWhite, 'fixedContactStand');
  {
    const pl: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= 8; i++) pl.push(bx(-0.3 + 0.1 * i - 0.009, -0.3 + 0.1 * i + 0.009, 0.5, 0.78, -0.22, 0.16));
    add(g, merge(pl), M(0x72818c, 0.45, 0.5), 'arcPlates');
    add(g, bx(-0.34, 0.54, 0.48, 0.5, -0.24, 0.16), matWhite, 'arcBase');
  }

  // ───────────── 여는 용수철 ─────────────
  add(g, bx(-0.8, -0.72, 1.08, 1.28, -0.24, 0.15), M(0xb9c4cc, 0.5, 0.2), 'springPost');
  const openSpr = coilSpring('openSpring', 7, 0.065, 0.012, 0x2fae5a);
  openSpr.group.position.set(K.FX, K.FY, 0.05);
  g.add(openSpr.group);
  const discGeo = cylX(0.075, -0.006, 0.006, 0, 0, 24);
  const matDisc = M(0x9aa7b0, 0.4, 0.5);
  const discA = add(openSpr.group, discGeo, matDisc, 'openSpringSeatA');
  discA.position.x = 0.006;
  const discB = add(openSpr.group, discGeo.clone(), matDisc, 'openSpringSeatB');

  // ───────────── 접점 판과 그 위의 것 ─────────────
  const plateG = named(new THREE.Group(), 'plateGroup');
  plateG.position.set(K.OX, K.OY, 0);
  g.add(plateG);
  {
    const pts: V2[] = [[-0.07, -1.78], [0.07, -1.78], [0.07, -0.5], [0.16, 0]];
    for (let i = 1; i <= 16; i++) {
      const a = (Math.PI * i) / 16;
      pts.push([0.16 * Math.cos(a), 0.16 * Math.sin(a)]);
    }
    pts.push([-0.5, -0.32]);
    for (const p of arcPts(-0.62, -0.42, 0.09, 127 * DEG, 280 * DEG, 12)) pts.push(p);
    pts.push([-0.07, -0.72], [-0.07, -1.39], [-0.09, -1.42], [-0.07, -1.45]);
    const sh = shapeFrom(pts);
    sh.holes.push(circlePath(0, 0, 0.063));
    const plate = merge([prism(sh, 0, 0.1), cylZ(0.03, 0.1, 0.24, K.BLX, K.BLY), cylZ(0.03, 0.1, 0.24, K.TLX, K.TLY)]);
    add(plateG, plate, M(0x2f7fd8, 0.45, 0.15), 'contactPlate');
  }
  // 걸쇠(주황): B 를 원점으로 한 윤곽
  const latchG = named(new THREE.Group(), 'latchGroup');
  latchG.position.set(K.BLX, K.BLY, 0);
  plateG.add(latchG);
  {
    const pts: V2[] = [
      ...arcPts(0, 0, 0.66, 48 * DEG, 90 * DEG, 42),
      [0, 0.405],
      ...arcPts(0, 0.33, 0.075, 105 * DEG, 255 * DEG, 12),
      [0, 0.255],
      [-0.09, 0.02],
      ...arcPts(0, 0, 0.09, Math.PI, 2 * Math.PI, 12)
    ];
    const sh = shapeFrom(pts);
    sh.holes.push(circlePath(0, 0, 0.033));
    add(latchG, merge([prism(sh, 0.12, 0.22), cylZ(0.03, 0.12, 0.32, 0, K.DB_R)]), M(0xf08c1e, 0.45, 0.05), 'latch');
  }
  // 트립 막대(빨강): T 를 원점으로 한 윤곽
  const tripG = named(new THREE.Group(), 'tripLeverGroup');
  tripG.position.set(K.TLX, K.TLY, 0);
  plateG.add(tripG);
  {
    const a0 = -Math.asin(0.03 / 0.62);
    const a1 = Math.asin(0.18 / 0.62);
    const pts: V2[] = [
      [-0.08, 0.18], [-0.08, 0], [-0.045, -0.02], [-0.045, -0.5], [0.045, -0.5], [0.045, -0.02], [0.06, 0], [0.06, 0.08], [0.52, 0.08], [0.52, -0.015],
      ...arcPts(0, 0, 0.62, a0, a1, 8)
    ];
    const sh = shapeFrom(pts);
    sh.holes.push(circlePath(0, 0, 0.033));
    add(tripG, prism(sh, 0.12, 0.22), M(0xd85a4d, 0.45, 0.05), 'tripLever');
  }
  // 움직이는 접점과 짧은 용수철
  const padG = named(new THREE.Group(), 'movingPadGroup');
  padG.position.set(-0.2, -1.66, 0.05);
  plateG.add(padG);
  {
    const prof: V2[] = [[0, -0.12]];
    const phi1 = Math.acos(0.0794 / 0.12);
    for (let i = 1; i <= 10; i++) {
      const p = (phi1 * i) / 10;
      prof.push([0.12 * Math.sin(p), -0.12 * Math.cos(p)]);
    }
    prof.push([0.09, -0.05], [0, -0.05]);
    const pg = lathe(prof, 40);
    pg.rotateZ(-Math.PI / 2);
    add(padG, pg, M(0xe8edf0, 0.25, 0.8), 'movingPad');
  }
  const padSpr = coilSpring('padSpring', 2, 0.05, 0.01, 0x2fae5a);
  padSpr.group.position.set(-0.07, -1.66, 0.05);
  padSpr.group.rotation.z = Math.PI;
  plateG.add(padSpr.group);

  // ───────────── 손잡이와 이음 막대 ─────────────
  const handleG = named(new THREE.Group(), 'handleGroup');
  handleG.position.set(K.HX, K.HY, 0);
  g.add(handleG);
  {
    const collar = new THREE.Shape();
    collar.absarc(0, 0, 0.16, 0, Math.PI * 2, false);
    collar.holes.push(circlePath(0, 0, 0.053));
    const dir = -156 * DEG;
    const ux = Math.cos(dir);
    const uy = Math.sin(dir);
    const lp = (d: number, w: number): V2 => [ux * d - uy * w, uy * d + ux * w];
    const longShape = shapeFrom([lp(0.12, -0.07), lp(0.68, -0.07), lp(0.68, 0.07), lp(0.12, 0.07)]);
    const hg = merge([
      prism(collar, 0.34, 0.46, 32),
      prism(stadiumShape(0.1, 0, 0.36, 0, 0.055), 0.34, 0.42),
      prism(longShape, 0.34, 0.46),
      cylZ(0.03, 0.24, 0.42, K.ARM, 0)
    ]);
    add(handleG, hg, plastic(0x35434d, { grain: false, roughness: 0.5 }), 'handle');
  }
  // 되돌림 용수철(고리 셋, 고정): 손잡이 축 둘레, 고리의 아랫면이 축 덮개(z .46)에 닿는다
  for (let i = 0; i < 3; i++) {
    const tg = new THREE.TorusGeometry(0.1, 0.009, 8, 40);
    tg.translate(K.HX, K.HY, 0.469 + 0.02 * i);
    add(g, tg, matGreen, `handleReturn${i}`);
  }
  const rodG = named(new THREE.Group(), 'handleRod');
  g.add(rodG);
  {
    const sh = stadiumShape(0, 0, K.LR, 0, 0.05);
    sh.holes.push(circlePath(0, 0, 0.033), circlePath(K.LR, 0, 0.033));
    add(rodG, prism(sh, 0.24, 0.32), M(0xf2bf32, 0.45, 0.05), 'handleRodBody');
  }

  // ───────────── 구부러지는 전기선 ─────────────
  const FN = K.FLEX_N;
  const FR = 8;
  const flexPos = new Float32Array((FN + 1) * (FR + 1) * 3);
  const flexNor = new Float32Array(flexPos.length);
  const flexGeo = new THREE.BufferGeometry();
  flexGeo.setAttribute('position', new THREE.BufferAttribute(flexPos, 3));
  flexGeo.setAttribute('normal', new THREE.BufferAttribute(flexNor, 3));
  {
    const idx: number[] = [];
    for (let i = 0; i < FN; i++)
      for (let j = 0; j < FR; j++) {
        const a = i * (FR + 1) + j;
        const b = a + FR + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    flexGeo.setIndex(idx);
  }
  const flexWire = add(g, flexGeo, matCopper, 'flexWire');
  flexWire.frustumCulled = false;
  // 전기선의 중심 높이: 바이메탈 아랫면(z .04)과 겹치지 않게 z .02 (설계표 .05 에서 낮춤)
  const FZ = 0.02;

  // ───────────── 전류의 점(길) ─────────────
  const fp = new K.FlowPath();
  const NDOT = Math.ceil(fp.total / K.DOT_GAP) + 1;
  const dotMat = new THREE.MeshStandardMaterial({ color: 0x1769d2, emissive: 0x1769d2, emissiveIntensity: 0.4, roughness: 0.6, metalness: 0 });
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 12, 8), dotMat, NDOT);
  dots.name = 'currentDots';
  dots.castShadow = false;
  dots.receiveShadow = false;
  dots.frustumCulled = false;
  dots.userData.noAO = true;
  setMM(dots, { kind: 'flow' });
  g.add(dots);
  const arcMat = new THREE.MeshStandardMaterial({ color: 0xfff0a3, emissive: 0xfff0a3, emissiveIntensity: 0.8, roughness: 0.5, metalness: 0 });
  const arcBeads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.023, 10, 8), arcMat, 16);
  const arcBits = new THREE.InstancedMesh(cylX(0.01, -0.0275, 0.0275, 0, 0, 8), arcMat, 8);
  for (const [o, n] of [[arcBeads, 'arcBeads'], [arcBits, 'arcBits']] as [THREE.InstancedMesh, string][]) {
    o.name = n;
    o.castShadow = false;
    o.receiveShadow = false;
    o.frustumCulled = false;
    o.userData.noAO = true;
    setMM(o, { kind: 'flow' });
    g.add(o);
  }

  // ───────────── 화살표 ─────────────
  const markLayer = (o: THREE.Object3D): void => {
    o.traverse((c) => {
      c.layers.set(1);
      c.userData.noAO = true;
    });
  };
  const HL = 0.1;
  interface Arrow {
    grp: THREE.Group;
    shaft: THREE.Mesh;
    head: THREE.Mesh;
  }
  const makeArrow = (name: string, color: number): Arrow => {
    const mat = glow(color, 0.9);
    mat.depthTest = false;
    mat.depthWrite = false;
    const grp = named(new THREE.Group(), name);
    const sg = new THREE.CylinderGeometry(0.018, 0.018, 1, 10);
    sg.rotateZ(-Math.PI / 2);
    sg.translate(0.5, 0, 0);
    const shaft = mesh(sg, mat);
    const hg = new THREE.ConeGeometry(0.05, HL, 14);
    hg.rotateZ(-Math.PI / 2);
    hg.translate(HL / 2, 0, 0);
    const head = mesh(hg, mat);
    shaft.castShadow = head.castShadow = false;
    shaft.renderOrder = head.renderOrder = 8;
    grp.add(shaft, head);
    markLayer(grp);
    setMM(grp, { kind: 'arrow' });
    g.add(grp);
    grp.visible = false;
    return { grp, shaft, head };
  };
  /** 시작점 (x, y, z) 에서 방향 (dx, dy)(단위) 로 길이 len, 굵기 배율 k */
  const putArrow = (a: Arrow, x: number, y: number, z: number, dx: number, dy: number, len: number, k: number): void => {
    a.grp.position.set(x, y, z);
    a.grp.rotation.z = Math.atan2(dy, dx);
    a.shaft.scale.set(Math.max(0.001, len - HL * k), k, k);
    a.head.scale.set(k, k, k);
    a.head.position.x = Math.max(len - HL * k, 0);
  };
  const handleForce = makeArrow('handleForce', 0x7a4fd0);
  const openForce = makeArrow('openForce', 0xa8327d);
  const tripForce = makeArrow('tripForce', 0x2fc4e8);
  const rodForce = makeArrow('rodForce', 0xffffff);

  // ───────────── 이름표와 지시선 점(보이지 않는 작은 삼각형) ─────────────
  const tinyGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3));
  const tinyMat = new THREE.MeshBasicMaterial({ visible: false });
  const anchor = (parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh => {
    const m = new THREE.Mesh(tinyGeo, tinyMat);
    m.name = name;
    m.castShadow = false;
    m.receiveShadow = false;
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const hd = -156 * DEG;
  anchor(cover, 'a_cover', 0, 2.7, 0.561);
  anchor(handleG, 'a_handle', 0.61 * Math.cos(hd), 0.61 * Math.sin(hd), 0.461);
  anchor(g, 'a_inwire', -1.31, 3.1, 0.17);
  anchor(g, 'a_outwire', -1.31, 0.3, 0.17);
  anchor(g, 'a_wall', -1.8, 1.15, 0.701);
  anchor(latchG, 'a_latch', 0.58 * Math.cos(66 * DEG), 0.58 * Math.sin(66 * DEG), 0.221);
  anchor(g, 'a_bim', -0.8, 2.65, 0.221);
  // 첫 바퀴의 앞쪽: 나선 위의 점(a = 0° 인 감은 수 0.75)
  {
    const t = [0, 0, 0];
    K.coilPoint(0.75, K.COIL_R_WIRE + 0.025, t);
    anchor(g, 'a_magnet', t[0]!, t[1]!, t[2]! + 0.001);
  }
  anchor(g, 'a_fixedC', -0.33, 0.88, 0.151);
  anchor(padG, 'a_padFace', -0.065, 0, 0.091);
  anchor(g, 'a_arcPlate', 0.5, 0.62, 0.161);
  anchor(g, 'a_inTerm', -1.4, 2.76, 0.201);
  anchor(g, 'a_outTerm', -1.4, 0.64, 0.201);
  anchor(tripG, 'a_trip', 0.25, 0.13, 0.221);
  const bimAnchorG = named(new THREE.Group(), 'bimAnchorGroup');
  g.add(bimAnchorG);
  anchor(bimAnchorG, 'a_bim2', -0.805, 2.25, 0.221);
  anchor(ironG, 'a_pushPin', -0.84, 1.72, 0.195);
  anchor(rodG, 'a_rod', K.LR / 2 + 0.2, 0, 0.321);
  anchor(plateG, 'a_plate', 0.11, -0.05, 0.101);
  anchor(tripG, 'a_tooth', 0.585, 0.02, 0.221);
  const springAnchorG = named(new THREE.Group(), 'springAnchorGroup');
  g.add(springAnchorG);
  anchor(springAnchorG, 'a_springMid', 0, 0, 0);

  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  const wraps: THREE.Group[][] = [[], [], []];
  const addTag = (st: number, text: string, pos: [number, number, number], scale: number, target: string | null): THREE.Group => {
    const w = named(new THREE.Group(), `tagWrap_${st}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? noLeader : target));
    w.position.set(...pos);
    w.scale.set(scale, scale, 1);
    tagRoot.add(w);
    wraps[st]!.push(w);
    return w;
  };
  // 0단계(6)
  addTag(0, '차단기 몸통', [-0.2, 3.22, 0.3], 0.75, 'a_cover');
  addTag(0, '손잡이', [1.3, 3.1, 0.3], 0.75, 'a_handle');
  addTag(0, '들어오는 전선', [-1.72, 3.05, 0.5], 0.65, 'a_inwire');
  addTag(0, '나가는 전선', [-1.0, 0.16, 0.8], 0.65, 'a_outwire');
  addTag(0, '벽', [-1.9, 1.5, 0.6], 0.65, 'a_wall');
  const handForce0 = addTag(0, '손의 힘', [1.85, 1.0, 0.38], 0.6, null);
  // 1단계(11)
  addTag(1, '손잡이', [1.72, 3.08, 0.1], 0.6, 'a_handle');
  addTag(1, '걸쇠', [0.5, 2.55, 0.2], 0.55, 'a_latch');
  addTag(1, '바이메탈', [-0.95, 3.18, 0.2], 0.55, 'a_bim');
  // 벽판(x −1.85~−1.75) 상자 밖으로 조금 비껴 둔다(설계표 −1.85·−1.80 에서 −1.92 로)
  addTag(1, '전자석', [-1.92, 1.72, 0.2], 0.55, 'a_magnet');
  addTag(1, '여는 용수철', [-1.92, 1.2, 0.1], 0.55, 'openSpringEnd');
  addTag(1, '고정 접점', [-0.85, 0.62, 0.1], 0.55, 'a_fixedC');
  addTag(1, '움직이는 접점', [0.98, 1.12, 0.1], 0.55, 'a_padFace');
  addTag(1, '불꽃을 나누는 판', [1.0, 0.62, 0.1], 0.55, 'a_arcPlate');
  addTag(1, '들어오는 단자', [-1.92, 2.75, 0.1], 0.5, 'a_inTerm');
  addTag(1, '나가는 단자', [-1.92, 0.66, 0.1], 0.5, 'a_outTerm');
  const handForce1 = addTag(1, '손의 힘', [1.85, 1.0, 0.38], 0.5, null);
  // 2단계(8)
  addTag(2, '트립 막대', [-0.3, 2.82, 0.2], 0.36, 'a_trip');
  addTag(2, '바이메탈', [-1.05, 2.45, 0.2], 0.36, 'a_bim2');
  addTag(2, '전자석의 미는 핀', [-0.98, 1.45, 0.2], 0.36, 'a_pushPin');
  addTag(2, '걸쇠', [0.62, 2.55, 0.2], 0.36, 'a_latch');
  addTag(2, '이음 막대', [0.75, 1.5, 0.2], 0.36, 'a_rod');
  addTag(2, '접점 판', [0.5, 2.8, 0.2], 0.36, 'a_plate');
  addTag(2, '걸리는 곳', [0.1, 2.82, 0.2], 0.36, 'a_tooth');
  addTag(2, '여는 용수철', [-0.45, 1.37, 0.2], 0.34, 'a_springMid');

  // ───────────── 상태와 장면 ─────────────
  const st = K.newSt();
  let tm = 0;
  let stage = 0;
  let manual = false;
  let Jctl = 1;
  const tmpMat = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  const tmpP = [0, 0, 0];

  const apply = (): void => {
    K.pose(tm, manual ? Jctl : 0, st);
    const th = st.theta;
    plateG.rotation.z = th;
    latchG.rotation.z = st.beta;
    tripG.rotation.z = st.tau;
    handleG.rotation.z = st.psi;
    rodG.position.set(st.Dx, st.Dy, 0);
    rodG.rotation.z = Math.atan2(st.Cy - st.Dy, st.Cx - st.Dx);
    padG.position.x = -0.2 + st.e;
    padSpr.set(0.18 - st.e);

    // 여는 용수철: F → Q
    const qx = K.plateX(K.QLX, K.QLY, th);
    const qy = K.plateY(K.QLX, K.QLY, th);
    const sdx = qx - K.FX;
    const sdy = qy - K.FY;
    const sl = Math.hypot(sdx, sdy);
    openSpr.group.rotation.z = Math.atan2(sdy, sdx);
    openSpr.set(sl);
    discB.position.x = sl - 0.006;
    springAnchorG.position.set((K.FX + qx) / 2 - (sdy / sl) * 0.077, (K.FY + qy) / 2 + (sdx / sl) * 0.077, 0.05);
    springAnchorG.rotation.z = Math.atan2(sdy, sdx);

    // 전자석의 쇠막대
    ironG.position.x = st.X + 0.765;
    coreSpr.set(0.28 - (st.X + 0.765));

    // 바이메탈과 전기선
    setBimetal(st.b);
    bimAnchorG.position.x = st.b * (0.55 / 0.84) * (0.55 / 0.84);
    fp.update(st);
    {
      const s5 = fp.segs[4]!;
      for (let i = 0; i <= FN; i++) {
        const ia = Math.max(0, i - 1);
        const ib = Math.min(FN, i + 1);
        let tx = s5.pts[ib * 3]! - s5.pts[ia * 3]!;
        let ty = s5.pts[ib * 3 + 1]! - s5.pts[ia * 3 + 1]!;
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl;
        ty /= tl;
        const nx = -ty;
        const ny = tx;
        const cx = s5.pts[i * 3]!;
        const cy = s5.pts[i * 3 + 1]!;
        for (let j = 0; j <= FR; j++) {
          const a = (j / FR) * Math.PI * 2;
          const c = Math.cos(a);
          const s = Math.sin(a);
          const o = (i * (FR + 1) + j) * 3;
          const ax = c * nx;
          const ay = c * ny;
          flexNor[o] = ax;
          flexNor[o + 1] = ay;
          flexNor[o + 2] = s;
          flexPos[o] = cx + 0.028 * ax;
          flexPos[o + 1] = cy + 0.028 * ay;
          flexPos[o + 2] = FZ + 0.028 * s;
        }
      }
      (flexGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (flexGeo.getAttribute('normal') as THREE.BufferAttribute).needsUpdate = true;
    }

    // 전류의 점
    {
      const ph = K.mod(st.q, K.DOT_GAP);
      const col = st.dot === 1 ? 0xe03a2e : st.dot === 2 ? 0xf08c1e : 0x1769d2;
      dotMat.color.setHex(col);
      dotMat.emissive.setHex(col);
      for (let k = 0; k < NDOT; k++) {
        const s = K.DOT_GAP * k + ph;
        let sc = 0;
        if (fp.at(s, tmpP)) {
          sc = Math.min(1, s / 0.08, (fp.total - s) / 0.08);
          if (sc < 0) sc = 0;
          tmpV.set(tmpP[0]!, tmpP[1]!, tmpP[2]!);
        }
        tmpMat.compose(sc > 0 ? tmpV : tmpV.set(0, 0, 0), tmpQ, tmpS.setScalar(sc));
        dots.setMatrixAt(k, tmpMat);
      }
      dots.instanceMatrix.needsUpdate = true;
    }

    // 불꽃(트립할 때만)
    {
      const tr = st.plan.kind !== 0 && st.tripped;
      const a = tr ? st.h - st.plan.td : -1;
      const beadsOn = tr && a >= 0 && a <= 0.3;
      const bitsOn = tr && a >= 0.2 && a <= 0.55;
      arcBeads.visible = beadsOn && stage >= 1;
      arcBits.visible = bitsOn && stage >= 1;
      if (beadsOn) {
        const xc = -0.2 + st.e;
        const px = K.plateX(xc - 0.12, -1.66, th);
        const py = K.plateY(xc - 0.12, -1.66, th);
        const sag = Math.min(0.18, 0.6 * a);
        const sc = a < 0.22 ? 1 : Math.max(0, (0.3 - a) / 0.08);
        for (let i = 0; i < 16; i++) {
          const u = i / 15;
          tmpV.set(-0.23 + (px + 0.23) * u, 0.94 + (py - 0.94) * u - 4 * u * (1 - u) * sag, 0.15);
          tmpMat.compose(tmpV, tmpQ, tmpS.setScalar(sc));
          arcBeads.setMatrixAt(i, tmpMat);
        }
        arcBeads.instanceMatrix.needsUpdate = true;
      }
      if (bitsOn) {
        const u = a - 0.2;
        const sc = Math.max(0, Math.min(1, u / 0.08, (0.35 - u) / 0.08));
        for (let i = 0; i < 8; i++) {
          tmpV.set(-0.3 + 0.1 * i + 0.05, 0.68, 0.17);
          tmpMat.compose(tmpV, tmpQ, tmpS.setScalar(sc));
          arcBits.setMatrixAt(i, tmpMat);
        }
        arcBits.instanceMatrix.needsUpdate = true;
      }
    }

    // 화살표
    const k = stage === 2 ? 0.6 : 1;
    const plan = st.plan;
    const ex = K.handleEx(st.psi);
    const ey = K.handleEy(st.psi);
    const raising = st.h >= 0.4 && st.h <= 1.3;
    const lowering = plan.kind === 0 && st.h >= K.HAND_T && st.h <= K.HAND_T + K.HAND_D;
    const hfOn = stage <= 1 && (raising || lowering);
    handleForce.grp.visible = hfOn;
    handForce0.visible = stage === 0 && hfOn;
    handForce1.visible = stage === 1 && hfOn;
    if (hfOn) {
      if (raising) putArrow(handleForce, ex, ey - 0.42, 0.38, 0, 1, 0.34, k);
      else putArrow(handleForce, ex, ey + 0.42, 0.38, 0, -1, 0.34, k);
      const ty = raising ? ey - 0.55 : ey + 0.55;
      handForce0.position.set(ex + 0.05, ty, 0.38);
      handForce1.position.set(ex + 0.05, ty, 0.38);
    }
    openForce.grp.visible = stage >= 1;
    if (stage >= 1) putArrow(openForce, qx, qy, 0.05, sdx / sl, sdy / sl, 0.28, k);
    // 하늘색 화살표: 미는 끝이 꼬리에 닿은 뒤 풀릴 때까지
    let tfOn = false;
    let tfx = 0;
    let tfy = 0;
    if (stage >= 1 && st.h < plan.tt) {
      if (plan.kind === 2 && st.X >= -0.645) {
        tfOn = true;
        tfx = st.X;
        tfy = 1.72;
      } else if (plan.kind === 1 && st.b >= 0.1) {
        tfOn = true;
        tfx = -0.745 + st.b;
        tfy = 1.96;
      }
    }
    tripForce.grp.visible = tfOn;
    if (tfOn) putArrow(tripForce, tfx + 0.03, tfy, 0.17, 1, 0, 0.2, k);
    // 흰 화살표: 막대가 걸쇠를 왼쪽으로 미는 힘(올림 상태에서만)
    const rfOn = stage === 2 && st.h >= 1.3 && st.h < (plan.kind === 0 ? K.HAND_T : plan.tt);
    rodForce.grp.visible = rfOn;
    if (rfOn) {
      const rx = st.Dx - st.Cx;
      const ry = st.Dy - st.Cy;
      const rl = Math.hypot(rx, ry);
      putArrow(rodForce, st.Dx, st.Dy, 0.33, rx / rl, ry / rl, 0.24, k);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    cover.visible = stage === 0;
    for (let s = 0; s < 3; s++) for (const w of wraps[s]!) w.visible = s === stage;
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true || (m as THREE.InstancedMesh).isInstancedMesh === true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.05) m.castShadow = false;
  });
  setStage(0);

  // ───────────── 글 ─────────────
  const pct = (J: number): string => `${Math.round(100 * J)}%`;
  const statusText = (): string => {
    const h = st.h;
    const p = st.plan;
    if (h < 0.4) return '꺼짐';
    if (h < 1.3) return '올리는 중';
    if (p.kind === 0) {
      if (h < K.HAND_T) return '정상으로 흐름';
      if (h < K.HAND_T + K.HAND_D) return '손으로 내리는 중';
      return '꺼짐';
    }
    if (h < 2.6) return '정상으로 흐름';
    if (h < p.tt) return p.kind === 2 ? '전자석이 미는 중' : '바이메탈이 휘는 중';
    if (h < p.tt + 0.6) return '걸쇠가 풀려 접점이 떨어짐';
    if (h < p.tt + 1.4) return '손잡이가 내려가는 중';
    return '꺼짐';
  };
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const J = st.J;
    out.push({ label: '고른 전류(모형)', value: pct(J) });
    out.push({ label: '지금 전류', value: st.closed ? (st.h < 2.6 ? '60%' : pct(J)) : '0' });
    out.push({ label: '접점', value: st.closed ? '맞닿음' : '떨어짐' });
    out.push({ label: '상태', value: statusText() });
    if (stage === 1) {
      out.push({ label: '바이메탈이 휜 정도(풀릴 때 = 100%)', value: `${Math.round((100 * st.b) / K.BR)}%` });
      const waiting = st.h < st.plan.tt;
      out.push({
        label: '이번에 움직인 장치',
        value: waiting && st.plan.kind !== 0 ? '기다리는 중' : J >= 5 ? '전자석(합선 장면은 느리게)' : J * J > K.TH_C ? '바이메탈(시간을 줄여 보임)' : '없음(손으로 내림)'
      });
    }
    if (stage === 2) {
      out.push({ label: '걸쇠', value: st.beta > 0.0001 ? '풀림' : '걸림' });
      out.push({ label: '손잡이', value: st.psi >= 184.9 * DEG ? '위' : st.psi <= 127.1 * DEG ? '아래' : '움직이는 중' });
    }
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '손잡이가 접점을 맞대면 전류가 흐르고 속의 용수철이 눌려요. 걸쇠가 풀리면 용수철의 에너지로 접점이 먼저 떨어져요. 손잡이는 작은 용수철이 내려요.'
          : stage === 1
            ? '전류가 커지면 전자석은 세지고 바이메탈은 더 뜨거워져요. 전자석은 아주 큰 전류에서 바로, 바이메탈은 조금 큰 전류가 오래 흐를 때 빨간 막대를 밀어요. 열은 전류의 제곱에 비례해서 커지므로, 이 모형에서는 2배의 전류가 흐르면 같은 시간에 생기는 열이 4배예요.'
            : '노란 막대는 걸쇠를 통해 접점 판을 눌러 잡아요. 빨간 막대가 걸쇠를 놓으면 용수철은 노란 막대나 손잡이를 기다리지 않고 접점 판을 열어요. 손잡이를 잡고 있어도 떨어지게 한 차단기가 많아요.'
    });
    out.push({
      label: '메모',
      value: '젖은 손으로 차단기를 만지거나 덮개를 열지 마세요. 떨어지면 이유를 모르는 채 다시 올리지 말고 어른에게 알려요. 어른이 원인을 없앤 뒤 다시 올려요. 또 떨어지면 올리지 말고 전기 전문가에게 맡겨요. 손잡이를 잡거나 일부러 합선시켜 시험하면 안 돼요.'
    });
    out.push({
      label: '메모',
      value: '전류와 시간은 모두 모형 값이에요. 바이메탈이 뜨거워지는 과정은 짧게, 전자석의 순간적인 움직임은 길게 보였어요. 두 시간을 직접 비교할 수 없어요. 실제로 아주 큰 전류에서는 전자석이 훨씬 빠르게 풀어요.'
    });
    out.push({
      label: '메모',
      value: '점은 전류의 크기를 나타내요. 더 빨리 움직일수록 전류가 크지만, 정확히 몇 배이거나 전자의 실제 빠르기는 아니에요. 집의 교류는 방향이 되풀이해서 바뀌지만 한 방향으로만 보였어요. 두 번째 전선도 뺐어요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '차단기의 생김새와 장치의 순서는 제품마다 달라요. 누전을 알아채는 차단기는 들어간 전류와 돌아온 전류의 차이를 보는 다른 원리예요. 두 기능을 함께 넣은 제품도 있어요.'
          : stage === 1
            ? '앞 덮개와 작은 되돌림 용수철, 짧은 전기선을 뺐어요. 자주색은 여는 용수철이 미는 힘, 하늘색은 트립 막대를 미는 힘이에요. 실제로 불꽃이 꺼질 때까지 전류가 아주 짧게 더 흐를 수 있어요. 모형은 닿은 접점이 떨어지면 점을 멈추고, 쇠판에서 나뉘며 식는 불꽃을 느리게 보였어요.'
            : '흰색은 막대가 걸쇠를, 하늘색은 트립 막대를, 자주색은 여는 용수철이 접점 판을 미는 힘이에요. 빨간 막대의 작은 용수철, 접점 속 부품은 생략했어요. 걸쇠가 다시 걸린 때에도 차단기는 꺼져 있어요. 원인을 없애기 전에 다시 올리면 안 돼요.'
    });
    return out;
  };

  const views = [
    { pos: [2.9, 2.35, 5.1] as [number, number, number], target: [0, 1.72, 0.05] as [number, number, number] },
    { pos: [0, 1.85, 5.45] as [number, number, number], target: [0.02, 1.72, 0.1] as [number, number, number] },
    { pos: [0.02, 2.08, 3.0] as [number, number, number], target: [0.02, 2.03, 0.17] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '손잡이를 올리면 전류 점이 흘러요. 점들이 모두 멈춘 뒤 손잡이가 내려가는 것을 보세요.', view: views[0]! },
      { id: 'inside', label: '속 보기', hint: '큰 전류에서는 전자석이, 조금 큰 전류에서는 바이메탈이 빨간 막대를 밀어요. 어느 쪽이 움직이나요?', view: views[1]! },
      { id: 'latch', label: '걸쇠가 풀릴 때', hint: '빨간 막대가 주황 걸쇠를 놓으면 접점 판이 바로 움직여요. 노란 막대와 손잡이는 나중에 돌아와요.', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'current', label: '전류 크기(정한 전류 = 100%)', min: 100, max: 800, step: 100, value: 100, unit: '%' }],
    presets: [
      { label: '정상', values: { current: 100 } },
      { label: '과부하', values: { current: 200 } },
      { label: '합선', values: { current: 800 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'current') return;
      manual = true;
      Jctl = Math.max(1, Math.min(8, Math.round(value / 100)));
      apply();
    },
    resetControls(): void {
      manual = false;
      Jctl = 1;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: views[0]!,
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
