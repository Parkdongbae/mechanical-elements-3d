// 008 한 손잡이 수도꼭지 — 손잡이를 올리면 위판이 앞으로 밀려 구멍과 홈이 겹치는 넓이(물의 양)가 커지고,
// 좌우로 돌리면 위판이 돌아 찬물·더운물 구멍이 겹치는 비율이 바뀐다. 설계표 docs/modern100-sheets/008.md · 식은 kit/k008.ts.
// 세로축 O = (0, ·, −0.55). 사용하는 사람은 +z 쪽, 왼쪽 = −x(더운물), 오른쪽 = +x(찬물). 자동 움직임은 시각만의 닫힌 식(주기 14초).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, markAnchor, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, pathFrom, rodProfile, shapeFrom, sweep, tint, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k008';

const { DEG, ZA, LB } = K;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const CUT = 0xf2c79b;
const ORANGE = 0xf08c1e;
const DOT_STEP = 0.11;

const named = <T extends THREE.Object3D>(o: T, n: string): T => {
  o.name = n;
  return o;
};
function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
function cylY(r: number, y0: number, y1: number, x: number, z: number, segs = 24): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, segs);
  g.translate(x, (y0 + y1) / 2, z);
  return g;
}
function cylX(r: number, x0: number, x1: number, y: number, z: number, segs = 24): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, segs);
  g.rotateZ(-Math.PI / 2);
  g.translate((x0 + x1) / 2, y, z);
  return g;
}
/** 앞뒤가 좁아지는 막대(손잡이 팔): (f0, y0)에서 각 ang 로 길이 len */
function taperBar(f0: number, y0: number, ang: number, len: number, w0: number, w1: number, t0: number, t1: number): THREE.BufferGeometry {
  const dF = Math.cos(ang);
  const dY = Math.sin(ang);
  const nF = -dY;
  const nY = dF;
  const P: number[][] = [];
  for (const s of [0, 1]) {
    const cf = f0 + dF * len * s;
    const cy = y0 + dY * len * s;
    const w = w0 + (w1 - w0) * s;
    const t = t0 + (t1 - t0) * s;
    for (const sl of [-1, 1]) for (const st of [-1, 1]) P.push([(sl * w) / 2, cy + (nY * st * t) / 2, cf + (nF * st * t) / 2]);
  }
  const idx = (s: number, sl: number, st: number): number => s * 4 + sl * 2 + st;
  const faces: number[][] = [
    [idx(0, 0, 0), idx(0, 1, 0), idx(0, 1, 1), idx(0, 0, 1)],
    [idx(1, 0, 0), idx(1, 0, 1), idx(1, 1, 1), idx(1, 1, 0)],
    [idx(0, 0, 0), idx(0, 0, 1), idx(1, 0, 1), idx(1, 0, 0)],
    [idx(0, 1, 0), idx(1, 1, 0), idx(1, 1, 1), idx(0, 1, 1)],
    [idx(0, 0, 0), idx(1, 0, 0), idx(1, 1, 0), idx(0, 1, 0)],
    [idx(0, 0, 1), idx(0, 1, 1), idx(1, 1, 1), idx(1, 0, 1)]
  ];
  const cx = P.reduce((a, p) => a + p[0]!, 0) / 8;
  const cy = P.reduce((a, p) => a + p[1]!, 0) / 8;
  const cz = P.reduce((a, p) => a + p[2]!, 0) / 8;
  const pos: number[] = [];
  const nor: number[] = [];
  for (const f of faces) {
    for (const tri of [[f[0]!, f[1]!, f[2]!], [f[0]!, f[2]!, f[3]!]]) {
      const a = P[tri[0]!]!;
      const b = P[tri[1]!]!;
      const c = P[tri[2]!]!;
      const ux = b[0]! - a[0]!, uy = b[1]! - a[1]!, uz = b[2]! - a[2]!;
      const vx = c[0]! - a[0]!, vy = c[1]! - a[1]!, vz = c[2]! - a[2]!;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      const out = (a[0]! - cx) * nx + (a[1]! - cy) * ny + (a[2]! - cz) * nz;
      const order = out < 0 ? [tri[0]!, tri[2]!, tri[1]!] : tri;
      if (out < 0) { nx = -nx; ny = -ny; nz = -nz; }
      for (const k of order) {
        const p = P[k]!;
        pos.push(p[0]!, p[1]!, p[2]!);
        nor.push(nx, ny, nz);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return g;
}

/** 점선: 닫힌 선(세계 x, z)을 따라 짧은 띠 조각 */
function dashGeo(poly: [number, number][], y: number, dash = 0.02, gap = 0.012, w = 0.006): THREE.BufferGeometry {
  const pos: number[] = [];
  const step = 0.004;
  let dist = 0;
  const per = dash + gap;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.ceil(L / step));
    const dx = (b[0] - a[0]) / L;
    const dz = (b[1] - a[1]) / L;
    const nx = -dz * (w / 2);
    const nz = dx * (w / 2);
    for (let k = 0; k < n; k++) {
      const d0 = (L * k) / n;
      const d1 = (L * (k + 1)) / n;
      if ((dist + d0) % per < dash) {
        const x0 = a[0] + dx * d0, z0 = a[1] + dz * d0, x1 = a[0] + dx * d1, z1 = a[1] + dz * d1;
        pos.push(x0 + nx, y, z0 + nz, x1 + nx, y, z1 + nz, x1 - nx, y, z1 - nz, x0 + nx, y, z0 + nz, x1 - nx, y, z1 - nz, x0 - nx, y, z0 - nz);
      }
    }
    dist += L;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
const sectorWorld = (pts: V2[]): [number, number][] => pts.map(([x, ys]) => [x, ZA - ys]);

export default function buildD008(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.4, 3.2));

  // ───────────── 재질 ─────────────
  const P = (c: number, o: { roughness?: number; metalness?: number } = {}): THREE.MeshStandardMaterial => plastic(c, { grain: false, ...o });
  const matCounter = P(0x7f9cae, { roughness: 0.6 });
  const matBowl = paint(0xc3d3dc, { roughness: 0.3, metalness: 0 });
  const matDrain = P(0x5b6b76);
  const matBody = paint(0xb8c4cc, { roughness: 0.4, metalness: 0.15 });
  const matRing = P(0x93a5b0);
  const matFixed = P(0xdfe6ea, { roughness: 0.4 });
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });
  matCut.side = THREE.DoubleSide;
  const waterMat = (c: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0 });

  // 단계별로 켜고 끄는 것
  const byStage: { o: THREE.Object3D; st: number[] }[] = [];
  const reg = <T extends THREE.Object3D>(o: T, st: number[]): T => {
    byStage.push({ o, st });
    return o;
  };
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string, st: number[] | null = null): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    if (st) reg(m, st);
    return m;
  };
  const flowMat = (m: THREE.Mesh): THREE.Mesh => {
    m.castShadow = false;
    m.receiveShadow = false;
    setMM(m, { kind: 'flow' });
    return m;
  };

  // ───────────── 세면대·물받이·배수관 ─────────────
  {
    const cs = shapeFrom([[-0.8, -1.25], [0.8, -1.25], [0.8, 1.25], [-0.8, 1.25]]);
    cs.holes.push(circlePath(0, -0.7, 0.46));
    for (const sx of [-1, 1]) cs.holes.push(circlePath(sx * 0.185, 0.325, 0.08));
    add(g, K.plateGeo(cs, 0.66, 0.74), matCounter, 'counter');
    add(g, merge([boxGeo(-0.8, -0.72, 0.178, 0.662, -1.1, 1.1), boxGeo(0.72, 0.8, 0.178, 0.662, -1.1, 1.1)]), matCounter, 'counterLegs');
    const bowl: V2[] = [[0.09, 0.4], [0.2291, 0.4417], [0.4174, 0.5882], [0.46, 0.74], [0.44, 0.74], [0.4, 0.6], [0.22, 0.46], [0.07, 0.42], [0.07, 0.4], [0.09, 0.4]];
    const bg = lathe(bowl, 72);
    bg.translate(0, 0, 0.7);
    add(g, bg, matBowl, 'bowl');
    const dg = lathe(K.tubeLoop(0.07, 0.09, 0.18, 0.4), 32);
    dg.translate(0, 0, 0.7);
    add(g, dg, matDrain, 'drain');
    const fl = lathe(K.tubeLoop(0.5, 0.62, 0.738, 0.79), 96);
    fl.translate(0, 0, ZA);
    add(g, fl, matBody, 'flange');
  }

  // ───────────── 몸통과 고리(온전한 것 · 자른 것) ─────────────
  const lat = (loop: V2[], phi0: number, len: number): THREE.BufferGeometry => {
    const gg = lathe(loop, Math.max(8, Math.ceil(len / 4)), phi0 * DEG, len * DEG);
    gg.translate(0, 0, ZA);
    return gg;
  };
  const cutCaps = (ri: number, ro: number, y0: number, y1: number): THREE.BufferGeometry =>
    merge([K.quadRadial(ri, ro, y0, y1, 154 * DEG, -1), K.quadRadial(ri, ro, y0, y1, 350 * DEG, 1)]);
  const capMesh = (geo: THREE.BufferGeometry, name: string): THREE.Mesh => {
    const m = named(mesh(geo, matCut), name);
    m.castShadow = false;
    return m;
  };
  /** 온전한 것은 0단계, 자른 것은 cutStages 에서 보인다 */
  const ringPart = (name: string, ri: number, ro: number, y0: number, y1: number, mat: THREE.Material, wholeGeo: THREE.BufferGeometry, cutStages: number[]): void => {
    add(g, wholeGeo, mat, name, [0]);
    // 자른 몸과 잘린 면(살구색)을 정점색으로 한 메시에 합쳐 속이 닫힌 덩어리로 만든다
    const grp = named(new THREE.Group(), `${name}Cut`);
    const cm = (mat as THREE.MeshStandardMaterial).clone();
    const base = cm.color.getHex();
    cm.color.set(0xffffff);
    cm.vertexColors = true;
    const body = tint(lat(K.tubeLoop(ri, ro, y0, y1), 154, 196), base);
    const caps = tint(cutCaps(ri, ro, y0, y1), CUT);
    add(grp, merge([body, caps]), cm, `${name}CutBody`);
    g.add(grp);
    reg(grp, cutStages);
  };
  {
    // 아래 몸통 앞쪽(+z) 조각: 나오는 관이 지나는 구멍(중심 y 1.08, r 0.088)을 낸 판을 원통에 감는다
    const Rm = 0.535;
    const U = 12 * DEG * Rm;
    const pts: V2[] = [];
    const n = 12;
    for (let i = 0; i < n; i++) pts.push([-U + (2 * U * i) / n, 0.79]);
    for (let i = 0; i < n; i++) pts.push([U, 0.79 + (0.65 * i) / n]);
    for (let i = 0; i < n; i++) pts.push([U - (2 * U * i) / n, 1.44]);
    for (let i = 0; i < n; i++) pts.push([-U, 1.44 - (0.65 * i) / n]);
    const sh = shapeFrom(pts);
    const hole = new THREE.Path();
    hole.absarc(0, 1.08, 0.088, 0, Math.PI * 2, true);
    sh.holes.push(hole);
    const fg = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false, curveSegments: 24 });
    const pp = fg.getAttribute('position') as THREE.BufferAttribute;
    const nn = fg.getAttribute('normal') as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) {
      const phi = pp.getX(i) / Rm;
      const r = 0.51 + pp.getZ(i);
      const nx = nn.getX(i);
      const nz = nn.getZ(i);
      pp.setXYZ(i, r * Math.sin(phi), pp.getY(i), ZA + r * Math.cos(phi));
      nn.setXYZ(i, nx * Math.cos(phi) + nz * Math.sin(phi), nn.getY(i), -nx * Math.sin(phi) + nz * Math.cos(phi));
    }
    const lowWhole = merge([lat(K.tubeLoop(0.51, 0.56, 0.79, 1.44), 12, 336), fg]);
    ringPart('shellLow', 0.51, 0.56, 0.79, 1.44, matBody, lowWhole, [1, 2]);
    ringPart('shellUp', 0.51, 0.56, 1.44, 1.86, matBody, lat(K.tubeLoop(0.51, 0.56, 1.44, 1.86), 0, 360), [1]);
    // 고리는 몸통 안쪽 벽(0.51)에 맞닿게 한다(묻으면 잘린 면끼리 겹쳐 박힘으로 잡힌다)
    ringPart('seatRing', 0.42, 0.51, 1.28, 1.36, matRing, lat(K.tubeLoop(0.42, 0.51, 1.28, 1.36), 0, 360), [1, 2]);
    ringPart('shelfRing', 0.27, 0.51, 1.66, 1.74, matRing, lat(K.tubeLoop(0.27, 0.51, 1.66, 1.74), 0, 360), [1]);
    ringPart('capRing', 0.325, 0.51, 1.74, 1.86, matRing, lat(K.tubeLoop(0.325, 0.51, 1.74, 1.86), 0, 360), [1]);
    // 몸통 앞면의 더운물(빨강)·찬물(파랑) 점(0단계)
    for (const [b, c, nm] of [[-12, 0xe0392b, 'bodyMarkHot'], [12, 0x2f7fd8, 'bodyMarkCold']] as [number, number, string][]) {
      const dg = new THREE.CylinderGeometry(0.02, 0.02, 0.008, 20);
      dg.rotateX(Math.PI / 2);
      dg.translate(0, 0, 0.5605);
      dg.rotateY(b * DEG);
      dg.translate(0, 1.73, ZA);
      add(g, dg, paint(c, { roughness: 0.4 }), nm, [0]);
    }
  }

  // ───────────── 고정 판 ─────────────
  const holeCold = K.sectorPoly(K.R0, K.R1, K.B0, K.B1);
  const holeHot = K.sectorPoly(K.R0, K.R1, -K.B1, -K.B0);
  {
    const fp = new THREE.Shape();
    fp.absarc(0, 0, 0.51, 0, Math.PI * 2, false);
    fp.holes.push(pathFrom(holeCold), pathFrom(holeHot), circlePath(0, 0, 0.1));
    add(g, K.plateGeo(fp, 1.36, 1.44, ZA, 0, 96), matFixed, 'fixedPlate');
  }

  // ───────────── 수도관·방·나오는 관·속의 물 ─────────────
  const pipeZ = -0.325;
  const waters: THREE.Mesh[] = [];
  const sideInfo = [
    { sx: 1, key: 'cold', hole: holeCold, pipeC: 0x2f7fd8, cupC: 0x6fa9dc, waterC: 0x9ccbf5, b0: K.B0, b1: K.B1 },
    { sx: -1, key: 'hot', hole: holeHot, pipeC: 0xe0392b, cupC: 0xe08a80, waterC: 0xf5aaa2, b0: K.B0, b1: K.B1 }
  ];
  for (const s of sideInfo) {
    const xc = s.sx * 0.185;
    const cap = (zc: number, hw0: number, hw1: number, y0: number, y1: number): THREE.BufferGeometry[] => [K.quadX(xc, zc - hw1, zc - hw0, y0, y1), K.quadX(xc, zc + hw0, zc + hw1, y0, y1)];
    // 관
    const pm = paint(s.pipeC, { roughness: 0.4 });
    const pw = lathe(K.tubeLoop(0.055, 0.07, 0.18, 1.285), 40);
    pw.translate(xc, 0, pipeZ);
    add(g, pw, pm, `${s.key}Pipe`, [0]);
    const pc = lathe(K.tubeLoop(0.055, 0.07, 0.18, 1.285), 24, Math.PI, Math.PI);
    pc.translate(xc, 0, pipeZ);
    const pgrp = named(new THREE.Group(), `${s.key}PipeCut`);
    add(pgrp, pc, pm, `${s.key}PipeCutBody`);
    pgrp.add(capMesh(merge(cap(pipeZ, 0.055, 0.07, 0.18, 1.285)), `${s.key}PipeCutFace`));
    g.add(pgrp);
    reg(pgrp, [1, 2]);
    // 방(구멍 밑): 벽 + 바닥, x 가 관 중심보다 큰 쪽을 뺀 것
    const d6 = 0.01 / 0.29;
    const d76 = 0.012 / 0.29;
    const outer = s.sx > 0 ? K.sectorPoly(K.R0 - 0.012, K.R1 + 0.012, K.B0 - d6, K.B1 + d76) : K.sectorPoly(K.R0 - 0.012, K.R1 + 0.012, -(K.B1 + d76), -(K.B0 - d6));
    const wallShape = shapeFrom(outer);
    wallShape.holes.push(pathFrom(s.hole));
    const pipeHole = K.circlePoly(xc, -(pipeZ - ZA), 0.055);
    const floorShape = shapeFrom(outer);
    floorShape.holes.push(pathFrom(pipeHole));
    const cupGeo = merge([K.plateGeo(wallShape, 1.292, 1.362, ZA), K.plateGeo(floorShape, 1.28, 1.292, ZA)]);
    const cupCut = K.clipX(cupGeo, xc, true);
    cupGeo.dispose();
    const cgrp = named(new THREE.Group(), `${s.key}Cup`);
    add(cgrp, cupCut, P(s.cupC, { roughness: 0.5 }), `${s.key}CupBody`);
    const capList: THREE.BufferGeometry[] = [];
    for (const [a, b] of K.sectionY([outer, s.hole], xc)) capList.push(K.quadX(xc, ZA - b, ZA - a, 1.292, 1.362));
    for (const [a, b] of K.sectionY([outer, pipeHole], xc)) capList.push(K.quadX(xc, ZA - b, ZA - a, 1.28, 1.292));
    cgrp.add(capMesh(merge(capList), `${s.key}CupFace`));
    g.add(cgrp);
    reg(cgrp, [1]);
    // 속의 물(관 안 + 방 안, 자른 면까지 채운 반쪽)
    const wp = lathe(K.discLoop(0.055, 0.18, 1.292), 24, Math.PI, Math.PI);
    wp.translate(xc, 0, pipeZ);
    const wq = K.quadX(xc, pipeZ - 0.055, pipeZ + 0.055, 0.18, 1.292);
    const cw = K.clipX(K.plateGeo(shapeFrom(s.hole), 1.292, 1.36, ZA), xc, true);
    const wf: THREE.BufferGeometry[] = [wp, wq, cw];
    for (const [a, b] of K.sectionY([s.hole], xc)) wf.push(K.quadX(xc, ZA - b, ZA - a, 1.292, 1.36));
    const wm = flowMat(add(g, merge(wf), waterMat(s.waterC), `${s.key}Water`, [1]));
    waters.push(wm);
  }

  // 나오는 관(자른 것은 x ≤ 0 반쪽)
  const line = K.spoutLine();
  const spoutPts = line.map(([z, y]) => v3(0, y, z));
  const sweepFrame = (pts: THREE.Vector3[]): { ns: THREE.Vector3[]; bs: THREE.Vector3[] } => {
    const ns: THREE.Vector3[] = [];
    const bs: THREE.Vector3[] = [];
    const B = v3(-1, 0, 0);
    for (let i = 0; i < pts.length; i++) {
      const T = pts[Math.min(pts.length - 1, i + 1)]!.clone().sub(pts[Math.max(0, i - 1)]!).normalize();
      ns.push(B.clone().cross(T).normalize());
      bs.push(B.clone());
    }
    return { ns, bs };
  };
  const spoutFrame = sweepFrame(spoutPts);
  {
    const sm = paint(0xb8c4cc, { roughness: 0.4, metalness: 0.15 });
    add(g, sweep(spoutPts, spoutFrame.ns, spoutFrame.bs, K.profileAnnulusSlit(0.07, 0.085), false, true, 40), sm, 'spout', [0]);
    const sg = named(new THREE.Group(), 'spoutCut');
    add(sg, sweep(spoutPts, spoutFrame.ns, spoutFrame.bs, K.profileHalfAnnulus(0.07, 0.085), false, true, 40), sm, 'spoutCutBody');
    // 자른 면: 안 0.07 ~ 바깥 0.085 의 띠 둘
    const strips: THREE.BufferGeometry[] = [];
    // b ∈ [−0.004, 0] 은 x ∈ [0, 0.004] — 몸(x ≤ 0)의 바로 바깥쪽에 닿는 닫힌 판
    for (const [a0, a1] of [[0.07, 0.085], [-0.085, -0.07]] as [number, number][]) {
      strips.push(sweep(spoutPts, spoutFrame.ns, spoutFrame.bs, [[a0, -0.004], [a1, -0.004], [a1, 0], [a0, 0]], false, true, 40));
    }
    sg.add(capMesh(merge(strips), 'spoutCutFace'));
    g.add(sg);
    reg(sg, [1, 2]);
    // 나오는 관 속의 물(중심선 x ≤ 0 반쪽, (0.60, 1.08)까지)
    const upto = line.findIndex(([z, y]) => z === 0.6 && y === 1.08);
    const wpts = spoutPts.slice(0, upto + 1);
    const wf = sweepFrame(wpts);
    var outWater = flowMat(add(g, sweep(wpts, wf.ns, wf.bs, K.profileHalfDisc(0.07), false, true, 40), waterMat(0xb89de0), 'outWater', [1]));
  }

  // ───────────── 돌림 통과 위판(turnGroup 안) ─────────────
  const turnGroup = named(new THREE.Group(), 'turnGroup');
  turnGroup.position.set(0, 0, ZA);
  g.add(turnGroup);
  const slideGroup = named(new THREE.Group(), 'slideGroup');
  turnGroup.add(slideGroup);
  const leverGroup = named(new THREE.Group(), 'leverGroup');
  leverGroup.position.set(0, 1.9, 0);
  turnGroup.add(leverGroup);

  // 위판: 바깥 원 중심 (0, f −0.065) r 0.43, 홈은 slideGroup 원점을 중심으로
  const groovePoly = (): V2[] => {
    const a0 = Math.asin(K.WG / K.RG);
    const p: V2[] = [];
    for (let i = 0; i <= 16; i++) {
      const a = -a0 + (2 * a0 * i) / 16;
      p.push([K.RG * Math.sin(a), -K.RG * Math.cos(a)]);
    }
    p.push([K.WG, 0.12], [0.1, 0.25], [-0.1, 0.25], [-K.WG, 0.12]);
    return p;
  };
  const moverShape = (groove: boolean): THREE.Shape => {
    const s = new THREE.Shape();
    s.absarc(0, 0.065, 0.43, 0, Math.PI * 2, false);
    if (groove) s.holes.push(pathFrom(groovePoly()));
    return s;
  };
  add(slideGroup, K.plateGeo(moverShape(true), 1.44, 1.5, 0, 0, 96), P(0xf2c230, { roughness: 0.45 }), 'moverLow', [0, 1, 2]);
  add(slideGroup, K.plateGeo(moverShape(false), 1.5, 1.54, 0, 0, 96), P(0xd9a514, { roughness: 0.45 }), 'moverTop', [0, 1]);
  // 슬롯 벽: 0단계는 온전한 것, 1단계는 x ≤ 0 쪽 절반(잘린 면은 자기 색)만 — 구슬이 벽을 미는 곳이 보이게
  const carrierGeo = (): THREE.BufferGeometry => merge([boxGeo(-0.1, 0.1, 1.538, 1.63, -0.15, -0.11), boxGeo(-0.1, 0.1, 1.538, 1.63, -0.02, 0.02)]);
  const matCarrier = P(0xd9a514, { roughness: 0.45 });
  add(slideGroup, carrierGeo(), matCarrier, 'carrier', [0]);
  add(
    slideGroup,
    merge([K.clipX(carrierGeo(), 0, true), K.quadX(0, -0.15, -0.11, 1.538, 1.63), K.quadX(0, -0.02, 0.02, 1.538, 1.63)]),
    matCarrier,
    'carrierCut',
    [1]
  );
  add(slideGroup, K.plateGeo(moverShape(true), 1.5, 1.503, 0, 0, 96), matCut, 'cutFace', [2]).castShadow = false;

  // 돌림 통
  {
    const slot: V2[] = [[-0.045, -0.08], [0.045, -0.08], [0.045, 0.08], [-0.045, 0.08]];
    const turretGeo = (): THREE.BufferGeometry => {
      const ts = new THREE.Shape();
      ts.absarc(0, 0, 0.32, 0, Math.PI * 2, false);
      ts.holes.push(pathFrom(slot));
      const parts: THREE.BufferGeometry[] = [K.plateGeo(ts, 1.738, 1.82, 0, 0, 72)];
      for (const sx of [-1, 1]) {
        const l0 = sx > 0 ? 0.105 : -0.145;
        parts.push(boxGeo(l0, l0 + 0.04, 1.555, 1.742, -0.16, 0.16));
        const s0 = sx > 0 ? 0.055 : -0.095;
        parts.push(boxGeo(s0, s0 + 0.04, 1.818, 1.96, -0.06, 0.06));
      }
      return merge(parts);
    };
    const matTurret = P(0x7a5fc0, { roughness: 0.45 });
    add(turnGroup, turretGeo(), matTurret, 'turret', [0]);
    // 1단계: 돌림 통과 함께 도는 x ≤ 0 쪽 절반만(카메라 쪽 다리와 받침을 치운다). 잘린 면은 자기 색
    const tcaps: THREE.BufferGeometry[] = [];
    for (const [a, b] of K.sectionY([K.circlePoly(0, 0, 0.32, 72), slot], 0)) tcaps.push(K.quadX(0, -b, -a, 1.738, 1.82));
    add(turnGroup, merge([K.clipX(turretGeo(), 0, true), ...tcaps]), matTurret, 'turretCut', [1]);
    add(turnGroup, cylX(0.022, -0.105, 0.105, 1.9, 0), steel({ grain: false }), 'leverPin', [0, 1]);

    // 핀을 중심으로 하는 둥근 덮개: 고정된 구면 띠(hood, 몸통에 붙음) + 지렛대와 함께 기우는 지붕(dome). 둘은 같은 중심이라 틈이 늘 0.012
    const PY = 1.9;
    const sph = (R: number, a: number): V2 => [R * Math.sin(a * DEG), R * Math.cos(a * DEG)];
    const arcPts = (R: number, a0: number, a1: number, n = 16): V2[] => {
      const p: V2[] = [];
      for (let i = 0; i <= n; i++) p.push(sph(R, a0 + ((a1 - a0) * i) / n));
      return p;
    };
    // 지붕: 바깥 0.345 · 안 0.333, 극각 5.8°(손잡이 팔이 지나는 구멍) ~ 70°. (r, y) 는 핀 기준
    const domeLoop: V2[] = [...arcPts(0.333, 5.8, 70), ...arcPts(0.345, 70, 5.8)];
    domeLoop.push(domeLoop[0]!);
    // 띠: 몸통 쪽 관(0.29~0.315, y 1.818~) + 바깥 0.321 · 안 0.309, 극각 50° ~ 95°
    const hoodLoop: V2[] = [[0.29, 1.818 - PY], [0.315, 1.818 - PY], [0.315, 0.321 * Math.cos(95 * DEG)], ...arcPts(0.321, 95, 50), ...arcPts(0.309, 50, 95), [0.29, 0.309 * Math.cos(95 * DEG)]];
    hoodLoop.push(hoodLoop[0]!);
    const absLoop = hoodLoop.map(([r, y]): V2 => [r, y + PY]);
    const bandCaps = (loop: V2[], yOff: number): THREE.BufferGeometry => {
      // x = 0 의 단면(앞뒤 두 조각): 모양 X = −f, 깊이를 x 로 돌려 [0, 0.004]
      const list: THREE.BufferGeometry[] = [];
      for (const sg of [-1, 1]) {
        const gg = extrude(shapeFrom(loop.slice(0, -1).map(([r, y]): V2 => [sg * r, y])), 0.004, 0, 8);
        gg.rotateY(Math.PI / 2);
        gg.translate(0.002, yOff, 0);
        list.push(gg);
      }
      return merge(list);
    };
    const matDome = paint(0xc9d3da, { roughness: 0.3, metalness: 0.3 });
    const matHood = P(0x93a5b0);
    const hoodG = (): THREE.BufferGeometry => lathe(absLoop, 96);
    const domeG = (): THREE.BufferGeometry => lathe(domeLoop, 96);
    add(turnGroup, hoodG(), matHood, 'hood', [0]);
    add(turnGroup, merge([K.clipX(hoodG(), 0, true), bandCaps(absLoop, 0)]), matHood, 'hoodCut', [1]);
    add(leverGroup, domeG(), matDome, 'dome', [0]);
    add(leverGroup, merge([K.clipX(domeG(), 0, true), bandCaps(domeLoop, 0)]), matDome, 'domeCut', [1]);
  }

  // 지렛대와 손잡이(leverGroup 로컬, 원점 = 핀)
  {
    const lv = merge([cylX(0.045, -0.048, 0.048, 0, 0), cylY(0.028, -LB + 0.037, -0.02, 0, 0), cylY(0.035, 0.03, 0.4, 0, 0)]);
    add(leverGroup, lv, paint(ORANGE, { roughness: 0.4 }), 'lever', [0, 1]);
    add(leverGroup, new THREE.SphereGeometry(0.045, 24, 16).translate(0, -LB, 0), paint(ORANGE, { roughness: 0.4 }), 'leverBall', [0, 1]);
    // 손잡이 머리는 둥근 덮개(dome) 위에 얹는다
    const head = lathe(rodProfile(0.33, 0.38, 0.46, 0.02, 0.02), 64);
    const arm = taperBar(0.15, 0.43, 20 * DEG, 0.8, 0.18, 0.12, 0.07, 0.05);
    add(leverGroup, merge([head, arm]), paint(0xd5dde2, { roughness: 0.3, metalness: 0.3 }), 'handle', [0, 1]);
    add(leverGroup, boxGeo(-0.16, -0.04, 0.46, 0.464, 0.1, 0.14), paint(0xe0392b, { roughness: 0.4 }), 'heatMarkHot', [0, 1]);
    add(leverGroup, boxGeo(0.04, 0.16, 0.46, 0.464, 0.1, 0.14), paint(0x2f7fd8, { roughness: 0.4 }), 'heatMarkCold', [0, 1]);
  }

  // ───────────── 겹친 자리(빛나는 띠)와 가려진 구멍의 점선 ─────────────
  interface Strip {
    mesh: THREE.Mesh;
    pos: Float32Array;
    attr: THREE.BufferAttribute;
    side: 1 | -1;
  }
  const rayBuf = new Float64Array(K.NBIN + 1);
  const makeStrip = (side: 1 | -1, color: number, name: string): Strip => {
    const pos = new Float32Array((K.NBIN + 1) * 2 * 3);
    const geo = new THREE.BufferGeometry();
    const attr = new THREE.BufferAttribute(pos, 3);
    geo.setAttribute('position', attr);
    const nrm = new Float32Array(pos.length);
    for (let i = 0; i < nrm.length; i += 3) nrm[i + 1] = 1;
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    const idx: number[] = [];
    for (let k = 0; k < K.NBIN; k++) idx.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
    geo.setIndex(idx);
    // 겹친 자리는 톤 매핑 없이 또렷한 단색으로(살구색 자른 면보다 눈에 띄게)
    const m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const me = flowMat(named(new THREE.Mesh(geo, m), name));
    me.frustumCulled = false;
    g.add(me);
    reg(me, [1, 2]);
    return { mesh: me, pos, attr, side };
  };
  const stripC = makeStrip(1, 0x1e90ff, 'overlapCold');
  const stripH = makeStrip(-1, 0xff3322, 'overlapHot');
  const writeStrip = (st: Strip, th: number, s: number): void => {
    K.rays(st.side, th, s, rayBuf);
    for (let i = 0; i <= K.NBIN; i++) {
      const b = st.side * (K.B0 + i * K.DB);
      const sn = Math.sin(b);
      const cs = Math.cos(b);
      const r = rayBuf[i]!;
      const o = i * 6;
      st.pos[o] = K.R0 * sn;
      st.pos[o + 1] = 1.443;
      st.pos[o + 2] = ZA + K.R0 * cs;
      st.pos[o + 3] = r * sn;
      st.pos[o + 4] = 1.443;
      st.pos[o + 5] = ZA + r * cs;
    }
    st.attr.needsUpdate = true;
  };
  {
    const dm = new THREE.MeshBasicMaterial({ color: 0x14245c, side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false });
    const circ: V2[] = K.circlePoly(0, 0, 0.1, 64);
    for (const [pts, nm] of [[holeCold, 'holeLineCold'], [holeHot, 'holeLineHot'], [circ, 'holeLineOut']] as [V2[], string][]) {
      // 점선은 실제 구멍이 있는 고정 판 윗면(1.44)에 그리고, 깊이 검사를 꺼 위판 너머로 보이게 한다. 지시선이 닿는 표식(anchor)
      const m = markAnchor(named(new THREE.Mesh(dashGeo(sectorWorld(pts), 1.442), dm), nm), [0, 1.442, ZA]);
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = 5;
      g.add(m);
      reg(m, [2]);
    }
  }
  // 구멍 속을 채운 얇은 판(2단계) — 나가는 구멍은 섞인 색
  const matHoleOut = waterMat(0x9a5fd0);
  {
    for (const [pts, c, nm] of [[holeCold, 0x1f5fc0, 'holeCold'], [holeHot, 0xb82a1e, 'holeHot']] as [V2[], number, string][]) {
      flowMat(add(g, K.plateGeo(shapeFrom(pts), 1.434, 1.438, ZA), waterMat(c), nm, [2]));
    }
    const os = new THREE.Shape();
    os.absarc(0, 0, 0.099, 0, Math.PI * 2, false);
    flowMat(add(g, K.plateGeo(os, 1.434, 1.438, ZA, 0, 48), matHoleOut, 'holeOut', [2]));
  }

  // ───────────── 물줄기와 물의 점 ─────────────
  const matMix = waterMat(0x9a5fd0);
  const streamMat = new THREE.MeshStandardMaterial({ color: 0x9a5fd0, roughness: 1, metalness: 0, transparent: true, opacity: 0.75, depthWrite: false });
  const stream = (() => {
    const sg = lathe([[0, 0], [0.7, 0], [1, 1], [0, 1], [0, 0]], 32);
    const m = flowMat(named(new THREE.Mesh(sg, streamMat), 'stream'));
    m.position.set(0, 0.36, 0.7);
    g.add(m);
    return m;
  })();
  const dotGeo = new THREE.SphereGeometry(0.016, 10, 8);
  const NDOT = 24;
  const mkDots = (mat: THREE.Material, n: number, name: string, st: number[]): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(dotGeo, mat, n);
    im.name = name;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    setMM(im, { kind: 'flow' });
    g.add(im);
    reg(im, st);
    return im;
  };
  const dotsC = mkDots(waterMat(0x1f5fc0), NDOT, 'coldDots', [1]);
  const dotsH = mkDots(waterMat(0xc8281c), NDOT, 'hotDots', [1]);
  const dotsM = mkDots(matMix, NDOT, 'outDots', [1]);
  const NDROP = 10;
  const dotsD = mkDots(matMix, NDROP, 'dropDots', [0, 1, 2]);
  const supC = new K.PolyPath(4);
  const supH = new K.PolyPath(4);
  const grvC = new K.PolyPath(3);
  const grvH = new K.PolyPath(3);
  const outPath = new K.PolyPath(48);
  {
    outPath.set(0, 0, 1.42, ZA);
    line.forEach(([z, y], i) => outPath.set(i + 1, 0, y, z));
    outPath.finish(line.length + 1);
  }

  // ───────────── 화살표 ─────────────
  const markLayer = (o: THREE.Object3D): void => {
    o.traverse((c) => {
      c.layers.set(1);
      c.userData.noAO = true;
    });
  };
  const arrowMat = glow(ORANGE, 0.9);
  arrowMat.depthTest = false;
  arrowMat.depthWrite = false;
  interface Arrow {
    grp: THREE.Group;
    shaft: THREE.Mesh;
    head: THREE.Mesh;
  }
  const HL = 0.09;
  const makeArrow = (name: string, parent: THREE.Object3D): Arrow => {
    const grp = named(new THREE.Group(), name);
    const sg = new THREE.CylinderGeometry(0.02, 0.02, 1, 12);
    sg.rotateZ(-Math.PI / 2);
    sg.translate(0.5, 0, 0);
    const shaft = mesh(sg, arrowMat);
    const hg = new THREE.ConeGeometry(0.055, HL, 16);
    hg.rotateZ(-Math.PI / 2);
    hg.translate(HL / 2, 0, 0);
    const head = mesh(hg, arrowMat);
    shaft.castShadow = head.castShadow = false;
    shaft.renderOrder = head.renderOrder = 20;
    grp.add(shaft, head);
    markLayer(grp);
    setMM(grp, { kind: 'arrow' });
    parent.add(grp);
    return { grp, shaft, head };
  };
  const qTmp = new THREE.Quaternion();
  const X1 = v3(1, 0, 0);
  /** 시작점 p 에서 방향 d(단위)로 길이 len — 부모 로컬 좌표 */
  const putArrow = (a: Arrow, p: THREE.Vector3, d: THREE.Vector3, len: number): void => {
    a.grp.position.copy(p);
    a.grp.quaternion.copy(qTmp.setFromUnitVectors(X1, d));
    a.shaft.scale.x = Math.max(0.001, len - HL);
    a.head.position.x = Math.max(len - HL, 0);
  };
  const liftArrow = makeArrow('liftArrow', g);
  const turnArrow = makeArrow('turnArrow', g);
  const pushArrow = makeArrow('pushArrow', turnGroup);
  const pushArrow2 = makeArrow('pushArrow2', slideGroup);
  const curveArrow = (() => {
    const grp = named(new THREE.Group(), 'curveArrow');
    const a1 = 12.5 * DEG;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = -a1 + (2 * a1 * i) / 12;
      pts.push(v3(0.4 * Math.sin(a), 0, 0.4 * Math.cos(a)));
    }
    const shaft = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.016, 8, false), arrowMat);
    const hg = new THREE.ConeGeometry(0.05, 0.08, 16);
    hg.rotateZ(-Math.PI / 2); // +x 로 향함
    const head = mesh(hg, arrowMat);
    head.position.copy(pts[12]!);
    head.rotation.y = a1; // 끝점 접선 (cos a, 0, −sin a)
    shaft.castShadow = head.castShadow = false;
    shaft.renderOrder = head.renderOrder = 20;
    grp.add(shaft, head);
    grp.position.set(0, 1.53, 0);
    markLayer(grp);
    setMM(grp, { kind: 'arrow' });
    turnGroup.add(grp);
    return grp;
  })();

  // ───────────── 따라가는 표식(빈 물체) ─────────────
  const marker = (parent: THREE.Object3D, x: number, y: number, z: number): THREE.Object3D => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const tipLocal = v3(0, 0.43 + 0.8 * Math.sin(20 * DEG), 0.15 + 0.8 * Math.cos(20 * DEG));
  const mTip = marker(leverGroup, tipLocal.x, tipLocal.y, tipLocal.z);
  const mBall = marker(leverGroup, 0, -LB, 0);
  const mPin = marker(turnGroup, 0.105, 1.9, 0);
  const mTurret = marker(turnGroup, 0.3, 1.78, 0);
  const mMover = marker(slideGroup, 0.43, 1.47, -0.065);

  // ───────────── 상태와 장면 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  const CTL0 = { lift: 60, temp: 0 };
  const ctl = { lift: CTL0.lift, temp: CTL0.temp };
  let corrC = 0;
  let corrH = 0;
  let n0c = 0;
  let n0h = 0;
  let tau0 = 0;
  let rLast = 0.5;
  const spans: { t0: number; t1: number; v: number }[] = [];
  const pc = { c: 0, h: 0 };
  const cur = { L: 0, T: 0, th: 0, ps: 0, s: 0, pc: 0, ph: 0, sum: 0, r: 0.5, dL: 0, dT: 0, nc: 0, nh: 0 };
  const colTmp = new THREE.Color();
  const WHITE = new THREE.Color(0xffffff);

  const poseApply = (L: number, T: number): void => {
    cur.L = L;
    cur.T = T;
    cur.th = K.thetaOf(T);
    cur.ps = K.psiOf(L);
    cur.s = K.slideOf(L);
    turnGroup.rotation.y = cur.th;
    slideGroup.position.z = cur.s;
    leverGroup.rotation.x = -cur.ps;
    turnGroup.updateMatrixWorld(true);
  };
  poseApply(0.5, 0);
  const wp = (o: THREE.Object3D): THREE.Vector3 => o.getWorldPosition(v3(0, 0, 0));
  const ref = { tip: wp(mTip), ball: wp(mBall), pin: wp(mPin), turret: wp(mTurret), mover: wp(mMover) };

  const sumAtTime = (t: number): number => {
    for (let i = spans.length - 1; i >= 0; i--) {
      const sp = spans[i]!;
      if (t >= sp.t0 && t < sp.t1) return sp.v;
    }
    return K.sumAuto(t);
  };
  const sumFor = (lift: number, temp: number): number => {
    K.pctAt(lift / 100, temp / 100, pc);
    return pc.c + pc.h;
  };
  const closeSpan = (): void => {
    const last = spans[spans.length - 1];
    if (last && last.t1 === Infinity) last.t1 = tm;
    while (spans.length > 8 || (spans.length > 0 && spans[0]!.t1 < tm - 3)) spans.shift();
  };

  // 지금 시각의 흐른 점 수(Nc, Nh)
  const nowN = (): void => {
    if (manual) {
      cur.nc = n0c + K.KC * (cur.pc / 100) * (tm - tau0);
      cur.nh = n0h + K.KC * (cur.ph / 100) * (tm - tau0);
    } else {
      cur.nc = K.nColdAuto(tm) + corrC;
      cur.nh = K.nHotAuto(tm) + corrH;
    }
  };

  const hgC: K.HG = { hx: 0, hz: 0, gx: 0, gz: 0 };
  const hgH: K.HG = { hx: 0, hz: 0, gx: 0, gz: 0 };
  const tmpMat = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  const tmpW = new THREE.Vector3();
  const tmpW2 = new THREE.Vector3();

  const setSup = (p: K.PolyPath, sx: number, hg: K.HG): void => {
    p.set(0, sx * 0.185, 0.2, pipeZ);
    p.set(1, sx * 0.185, 1.31, pipeZ);
    p.set(2, hg.hx, 1.345, hg.hz);
    p.set(3, hg.hx, 1.42, hg.hz);
    p.finish(4);
  };
  const setGrv = (p: K.PolyPath, hg: K.HG): void => {
    p.set(0, hg.gx, 1.47, hg.gz);
    p.set(1, 0, 1.47, ZA);
    p.set(2, 0, 1.43, ZA);
    p.finish(3);
  };
  const fillSupply = (im: THREE.InstancedMesh, N: number, sup: K.PolyPath, grv: K.PolyPath, factor: number): void => {
    const fr = N - Math.floor(N);
    const Ls = sup.length;
    const Lg = grv.length;
    for (let j = 0; j < NDOT; j++) {
      const d = (j + fr) * DOT_STEP;
      let sc = 0;
      if (d <= Ls) {
        sup.at(d, tmpV);
        sc = Math.min(1, d / 0.08);
      } else if (d <= Ls + Lg) {
        grv.at(d - Ls, tmpV);
        sc = factor;
      }
      tmpMat.compose(tmpV, tmpQ, tmpS.setScalar(sc));
      im.setMatrixAt(j, tmpMat);
    }
    im.instanceMatrix.needsUpdate = true;
  };

  const notesCache = { tag: '' };
  void notesCache;

  const apply = (): void => {
    const man = manual;
    const L = man ? ctl.lift / 100 : K.autoL(tm);
    const T = man ? ctl.temp / 100 : K.autoT(tm);
    poseApply(L, T);
    const th = cur.th;
    const s = cur.s;
    const aC = K.areaSide(1, th, s);
    const aH = K.areaSide(-1, th, s);
    cur.pc = (aC / K.AM) * 100;
    cur.ph = (aH / K.AM) * 100;
    cur.sum = cur.pc + cur.ph;
    if (cur.sum > 1e-9) {
      cur.r = aH / (aC + aH);
      rLast = cur.r;
    } else cur.r = man ? rLast : 0.5;
    if (!man) {
      cur.dL = (K.autoL(tm + 0.01) - K.autoL(tm - 0.01)) / 0.02;
      cur.dT = (K.autoT(tm + 0.01) - K.autoT(tm - 0.01)) / 0.02;
    } else {
      cur.dL = 0;
      cur.dT = 0;
    }
    nowN();

    // 섞인 색
    K.mixColor(cur.r, colTmp);
    matMix.color.copy(colTmp);
    streamMat.color.copy(colTmp);
    matHoleOut.color.copy(colTmp);
    (outWater.material as THREE.MeshStandardMaterial).color.copy(colTmp).lerp(WHITE, 0.5);

    // 물줄기
    const flowing = cur.sum >= 0.3;
    stream.visible = flowing;
    if (flowing) {
      const k = 0.058 * Math.sqrt(cur.sum / 100);
      stream.scale.set(k, 0.575, k);
    }
    // 떨어지는 점(던져진 때의 양으로 크기를 정한다 — 닫혀도 이미 떨어지던 물은 끝까지 떨어진다)
    for (let j = 0; j < NDROP; j++) {
      const u = (j / NDROP + tm / 0.4) % 1;
      const uu = u < 0 ? u + 1 : u;
      const sz = Math.sqrt(Math.max(0, sumAtTime(tm - uu * 0.4)) / 100);
      tmpV.set(0, 0.93 - 0.57 * uu * uu, 0.7);
      tmpMat.compose(tmpV, tmpQ, tmpS.setScalar(sz));
      dotsD.setMatrixAt(j, tmpMat);
    }
    dotsD.instanceMatrix.needsUpdate = true;

    if (stage >= 1) {
      writeStrip(stripC, th, s);
      writeStrip(stripH, th, s);
    }
    if (stage === 1) {
      K.hgPoint(1, th, s, hgC);
      K.hgPoint(-1, th, s, hgH);
      setSup(supC, 1, hgC);
      setSup(supH, -1, hgH);
      setGrv(grvC, hgC);
      setGrv(grvH, hgH);
      fillSupply(dotsC, cur.nc, supC, grvC, Math.min(1, Math.max(0, (1 - cur.r) / 0.06)));
      fillSupply(dotsH, cur.nh, supH, grvH, Math.min(1, Math.max(0, cur.r / 0.06)));
      const fr = cur.nc + cur.nh - Math.floor(cur.nc + cur.nh);
      const Lo = outPath.length;
      for (let j = 0; j < NDOT; j++) {
        const d = (j + fr) * DOT_STEP;
        let sc = 0;
        if (d <= Lo) {
          outPath.at(d, tmpV);
          sc = Math.min(1, d / 0.08) * Math.min(1, (Lo - d) / 0.03);
        }
        tmpMat.compose(tmpV, tmpQ, tmpS.setScalar(sc));
        dotsM.setMatrixAt(j, tmpMat);
      }
      dotsM.instanceMatrix.needsUpdate = true;
    }

    // 화살표(자동에서 움직이는 동안만)
    const lifting = Math.abs(cur.dL) > 0.02;
    const turning = Math.abs(cur.dT) > 0.02;
    liftArrow.grp.visible = stage <= 1 && lifting;
    turnArrow.grp.visible = stage <= 1 && turning;
    pushArrow.grp.visible = stage === 1 && lifting;
    pushArrow2.grp.visible = stage === 2 && lifting;
    curveArrow.visible = stage === 2 && turning;
    if (lifting && stage <= 1) {
      mTip.getWorldPosition(tmpW);
      const sg = Math.sign(cur.dL);
      putArrow(liftArrow, tmpW.set(tmpW.x, tmpW.y - sg * (0.05 + 0.22), tmpW.z), tmpV.set(0, sg, 0), 0.22);
    }
    if (turning && stage <= 1) {
      mTip.getWorldPosition(tmpW);
      const sg = Math.sign(cur.dT);
      tmpV.set(Math.cos(th) * sg, 0, -Math.sin(th) * sg);
      putArrow(turnArrow, tmpW2.copy(tmpW).addScaledVector(tmpV, -(0.05 + 0.22)), tmpV, 0.22);
    }
    if (lifting && stage === 1) {
      const sg = Math.sign(cur.dL);
      putArrow(pushArrow, tmpW.set(0, 1.6, LB * Math.sin(cur.ps) - sg * 0.02), tmpV.set(0, 0, sg), 0.18);
    }
    if (lifting && stage === 2) {
      const sg = Math.sign(cur.dL);
      putArrow(pushArrow2, tmpW.set(0, 1.53, sg > 0 ? 0.27 : 0.36), tmpV.set(0, 0, sg), 0.09);
    }
    if (turning && stage === 2) curveArrow.scale.x = Math.sign(cur.dT);

    // 이름표는 움직이는 부품을 따라간다(기준 자세에서 옮겨 간 만큼의 절반)
    for (const f of followers) {
      if (f.stage !== stage) continue;
      f.marker.getWorldPosition(tmpW);
      f.wrap.position.set(
        f.base[0] + 0.5 * (tmpW.x - f.ref.x),
        f.base[1] + 0.5 * (tmpW.y - f.ref.y),
        f.base[2] + 0.5 * (tmpW.z - f.ref.z)
      );
    }
    // 물줄기 이름표는 물이 나올 때만
    streamTag.visible = stage === 0 && flowing;
  };

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  interface Follow {
    wrap: THREE.Group;
    base: [number, number, number];
    marker: THREE.Object3D;
    ref: THREE.Vector3;
    stage: number;
  }
  const followers: Follow[] = [];
  const wrapsByStage: THREE.Group[][] = [[], [], []];
  const TAGSCALE = [1.0, 0.8, 0.4];
  let streamTag!: THREE.Group;
  const addTag = (st: number, text: string, base: [number, number, number], target: string | null, follow?: { m: THREE.Object3D; ref: THREE.Vector3 }): THREE.Group => {
    const w = named(new THREE.Group(), `tagWrap_${st}_${text}`);
    const sp = tag(text, v3(0, 0, 0));
    w.add(leaderTo(sp, target === null ? noLeader : target));
    w.position.set(...base);
    w.scale.set(TAGSCALE[st]!, TAGSCALE[st]!, 1);
    tagRoot.add(w);
    wrapsByStage[st]!.push(w);
    if (follow) followers.push({ wrap: w, base, marker: follow.m, ref: follow.ref, stage: st });
    return w;
  };
  // 0단계
  addTag(0, '손잡이', [-1.38, 2.33, 0.54], 'handle', { m: mTip, ref: ref.tip });
  addTag(0, '나오는 관', [-1.34, 1.59, 0.86], 'spout');
  streamTag = addTag(0, '물줄기', [-0.55, 0.8, 1.1], null);
  // 두 수도관은 세면대 상판 밑·몸통 속이라 0단계 카메라에서 가려진다 → 이름표는 1단계에서만 단다
  // 1단계
  addTag(1, '손잡이', [-0.47, 2.61, 0.64], 'handle', { m: mTip, ref: ref.tip });
  addTag(1, '지렛대 핀', [0.32, 2.38, -1.11], 'leverPin', { m: mPin, ref: ref.pin });
  addTag(1, '돌림 통', [0.43, 2.13, -1.28], 'turretCut', { m: mTurret, ref: ref.turret });
  addTag(1, '지렛대 아래 끝', [0.41, 1.86, -1.17], 'leverBall', { m: mBall, ref: ref.ball });
  addTag(1, '움직이는 판', [0.46, 1.55, -1.21], 'moverLow', { m: mMover, ref: ref.mover });
  addTag(1, '고정 판', [0.48, 1.28, -1.2], 'fixedPlate');
  addTag(1, '찬물 관', [-0.32, 0.95, 0.71], 'coldPipeCut');
  addTag(1, '더운물 관', [-0.25, 1.15, 0.7], 'hotPipeCut');
  addTag(1, '나오는 관', [-0.47, 1.53, 0.91], 'spoutCut');
  // 2단계
  addTag(2, '움직이는 판', [0.5, 1.65, -0.95], 'cutFace', { m: mMover, ref: ref.mover });
  addTag(2, '고정 판', [0.52, 1.4, -0.62], 'fixedPlate');
  // 구멍 가장자리의 점선(anchor 표식)에 지시선을 잇는다
  addTag(2, '찬물 구멍', [0.42, 1.5, -0.1], 'holeLineCold');
  addTag(2, '더운물 구멍', [-0.42, 1.5, -0.1], 'holeLineHot');
  addTag(2, '나가는 구멍', [-0.3, 1.6, -0.95], 'holeLineOut');
  // 겹친 자리를 가리지 않게 위판 위(홈 바로 뒤)에 얹어 판과 함께 움직인다. 홈에 붙어 있어 지시선은 두지 않는다
  slideGroup.add(addTag(2, '이어 주는 홈', [0, 1.52, -0.36], null));

  const views = [
    { pos: [3.15, 2.95, 3.65] as [number, number, number], target: [-0.04, 1.2, -0.02] as [number, number, number] },
    { pos: [2.9, 1.98, 1.08] as [number, number, number], target: [0, 1.665, -0.2] as [number, number, number] },
    { pos: [0, 2.46, 0.08] as [number, number, number], target: [0, 1.44, -0.62] as [number, number, number] }
  ];

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    for (const b of byStage) b.o.visible = b.st.includes(stage);
    for (let k = 0; k < 3; k++) for (const w of wrapsByStage[k]!) w.visible = k === stage;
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

  // ───────────── 조작 ─────────────
  const startManual = (): void => {
    if (manual) return;
    nowN();
    n0c = cur.nc;
    n0h = cur.nh;
    tau0 = tm;
    manual = true;
    ctl.lift = CTL0.lift;
    ctl.temp = CTL0.temp;
  };
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '손잡이 올림', value: `${Math.round(cur.L * 100)}%` });
    const tt = Math.round(Math.abs(cur.T) * 100);
    out.push({ label: '온도 쪽', value: tt === 0 ? '가운데' : cur.T > 0 ? `찬물 쪽 ${tt}` : `더운물 쪽 ${tt}` });
    out.push({ label: '찬물 구멍이 겹친 넓이', value: `${Math.round(cur.pc)}%` });
    out.push({ label: '더운물 구멍이 겹친 넓이', value: `${Math.round(cur.ph)}%` });
    out.push({ label: '더운물 비율', value: cur.sum < 0.3 ? '물이 나오지 않음' : `${Math.round(cur.r * 100)}%` });
    out.push({
      label: '원리',
      value:
        stage === 2
          ? '위판을 밀면 겹치는 넓이가 커지고, 돌리면 한쪽은 넓어지고 다른 쪽은 좁아져요. 두 판이 딱 붙어 있어서 겹치지 않으면 물이 새지 않아요.'
          : '물은 수압에 밀려 늘 판의 구멍까지 올라와 있어요. 손잡이가 위판을 밀어 홈과 구멍이 겹치면 그때 물이 지나가요.'
    });
    out.push({ label: '메모', value: '두 판은 보기 쉽게 실제보다 훨씬 크게 그렸어요. 100%는 구멍 하나가 가장 넓게 겹쳤을 때예요. 가운데에서는 두 구멍 사이의 벽 때문에 85%까지 겹쳐요.' });
    out.push({ label: '메모', value: '찬물이 어느 쪽인지, 구멍의 모양과 판이 밀리는 방향은 제품마다 달라요. 손잡이의 파랑·빨강 표시를 꼭 보세요. 더운물은 아주 뜨거울 수 있어요.' });
    out.push({ label: '메모', value: '물의 양은 겹친 넓이에 비례한다고 보았어요. 고무 고리와 거름망은 그리지 않았어요. 판 두 장 단계에서는 위판을 가로로 잘라 보여 줘요. 점선은 위판에 가려진 구멍이에요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '손잡이를 올리면 물줄기가 굵어지고, 좌우로 돌리면 물의 색이 바뀌어요. 왼쪽이 더운물이에요.', view: views[0]! },
      { id: 'inside', label: '속 보기', hint: '손잡이를 올리면 핀 아래쪽 끝은 앞으로 가며 위판을 밀어요. 물은 늘 판의 구멍까지 올라와 있어요.', view: views[1]! },
      { id: 'plates', label: '판 두 장', hint: '밝게 빛나는 곳이 구멍과 홈이 겹친 자리예요. 올림은 넓이를, 돌림은 파랑과 빨강의 비율을 바꿔요.', view: views[2]! }
    ],
    setStage,
    controls: [
      { id: 'lift', label: '손잡이 올림', min: 0, max: 100, step: 5, value: CTL0.lift, unit: '%' },
      { id: 'temp', label: '온도 쪽(왼쪽 − 더운물, 오른쪽 + 찬물)', min: -100, max: 100, step: 10, value: CTL0.temp }
    ],
    presets: [
      { label: '잠그기', values: { lift: 0, temp: 0 } },
      { label: '찬물만', values: { lift: 100, temp: 100 } },
      { label: '미지근하게', values: { lift: 60, temp: 0 } },
      { label: '더운물만', values: { lift: 100, temp: -100 } },
      { label: '약하게', values: { lift: 25, temp: 0 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'lift' && id !== 'temp') return;
      // 값이 바뀌는 순간에 지금까지 흐른 양을 N₀ 에 넣고 기준 시각을 옮긴다
      if (!manual) startManual();
      else {
        nowN();
        n0c = cur.nc;
        n0h = cur.nh;
        tau0 = tm;
      }
      if (id === 'lift') ctl.lift = value;
      else ctl.temp = value;
      closeSpan();
      spans.push({ t0: tm, t1: Infinity, v: sumFor(ctl.lift, ctl.temp) });
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      nowN();
      const nc = cur.nc;
      const nh = cur.nh;
      manual = false;
      ctl.lift = CTL0.lift;
      ctl.temp = CTL0.temp;
      corrC = nc - K.nColdAuto(tm);
      corrH = nh - K.nHotAuto(tm);
      closeSpan();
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
