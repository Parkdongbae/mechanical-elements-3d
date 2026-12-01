// 077 전동 드릴의 힘 조절 고리 — 용수철에 눌린 구슬이 유성 기어의 고리 기어를 잡아 출력축이 돌다가,
// 나사의 저항이 정한 힘을 넘으면 고리 기어의 돌기가 구슬을 밀어 올리며 헛돌고 출력축은 선다. 숫자를 키우면 누름판이 용수철을 더 누른다.
// 설계표 docs/modern100-sheets/077.md · 식은 kit/k077.ts. 모든 움직임은 시각 t 와 숫자 n 만의 닫힌 식(T = 15 초).
// 좌표: 1~3단계는 drive 로컬(+z 가 드릴의 앞, 축은 z). 0단계는 세계 좌표(드릴 축은 y 2.15 의 x 축, 앞은 +x).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic, steel } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import { annularSector, circlePath, extrude, lathe, merge, mesh, pathFrom, shapeFrom, threadedRod, trapezoidThread, tubeProfile, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k077';
import { coilSpring } from '../kit/spring';
import { boxGeo, cylGeo, named } from '../kit/k001b';

const DEG = K.DEG;
const TAU = Math.PI * 2;
const CUT = 0xf2c79b;
const HAND = 0x7a4fd0;
const RED = 0xe03a2e;
const YELLOW = 0xffd23e;
const GREENC = 0x2fae5a;

type P3 = [number, number, number];

// ───────────── 모양 도우미 ─────────────
/** 삼각형을 쌓아 한 덩어리 지오메트리로(납작한 면). 방향은 want 쪽이 앞면이 되게 맞춘다 */
class Soup {
  pos: number[] = [];
  tri(a: P3, b: P3, c: P3, want: P3): void {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const t = nx * want[0] + ny * want[1] + nz * want[2] < 0 ? [a, c, b] : [a, b, c];
    for (const p of t) this.pos.push(p[0], p[1], p[2]);
  }
  quad(a: P3, b: P3, c: P3, d: P3, want: P3): void {
    this.tri(a, b, c, want);
    this.tri(a, c, d, want);
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.computeVertexNormals();
    return g;
  }
}

/** 모양(Shape)을 z0 ~ z1 로 곧게 압출(축 z) */
function slab(shape: THREE.Shape, z0: number, z1: number, seg = 48): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, seg);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}
function ringShape(rIn: number, rOut: number): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(0, 0, rOut, 0, TAU, false);
  if (rIn > 0) s.holes.push(circlePath(0, 0, rIn));
  return s;
}
/** (r, z) 단면을 z 축 둘레로 돌린 입체. phi 0 ~ π 는 로컬 x ≥ 0 인 반쪽 */
function latheZ(profile: V2[], segs = 96, phi0 = 0, phiLen = TAU): THREE.BufferGeometry {
  const g = lathe(profile, segs, phi0, phiLen);
  g.rotateX(Math.PI / 2);
  return g;
}
function gearGeo(teeth: number, ra: number, rf: number, phase: number, hole: number, z0: number, z1: number): THREE.BufferGeometry {
  const sh = shapeFrom(involuteOutline(teeth, ra, rf, phase));
  sh.holes.push(circlePath(0, 0, hole));
  return slab(sh, z0, z1, 32);
}
/** 짧은 흰 점(기어 뒷면 표시) */
function markGeo(r: number, a: number, rad: number, z0: number, z1: number): THREE.BufferGeometry {
  return cylGeo('z', rad, z0, z1, r * Math.cos(a), r * Math.sin(a), 14);
}

const tipGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3));
const tipMat = new THREE.MeshBasicMaterial({ visible: false });
/** 지시선이 닿는 보이지 않는 작은 삼각형 */
function tip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = named(new THREE.Mesh(tipGeo, tipMat), name);
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

/** 돌기 하나(고리 로컬 각 0, 반지름 +x, 접선 +y). 사다리꼴 [v, h] 를 반지름 방향으로 곧게 압출. 밑면은 고리 앞면(z −0.72)에 붙어 그리지 않는다 */
function bumpGeo(): THREE.BufferGeometry {
  const prof: [number, number][] = [
    [-K.BB, 0],
    [-K.WW, K.BH],
    [K.WW, K.BH],
    [K.BB, 0]
  ];
  const r0 = 0.845;
  const r1 = 0.96;
  const Z0 = -0.72;
  const at = (r: number, i: number): P3 => [r, prof[i]![0], Z0 + prof[i]![1]];
  const s = new Soup();
  s.quad(at(r0, 0), at(r1, 0), at(r1, 1), at(r0, 1), [0, -K.BH, K.BB - K.WW]);
  s.quad(at(r0, 1), at(r1, 1), at(r1, 2), at(r0, 2), [0, 0, 1]);
  s.quad(at(r0, 2), at(r1, 2), at(r1, 3), at(r0, 3), [0, K.BH, K.BB - K.WW]);
  s.quad(at(r1, 0), at(r1, 3), at(r1, 2), at(r1, 1), [1, 0, 0]);
  s.quad(at(r0, 0), at(r0, 3), at(r0, 2), at(r0, 1), [-1, 0, 0]);
  return s.geo();
}

/** 나사산 앞뒤 끝의 납작한 고리: 안 r 0.610 에서 그 끝의 나사산 윤곽까지 */
function threadCapGeo(zEnd: number, facePlus: boolean): THREE.BufferGeometry {
  const prof = trapezoidThread(0.5, 0.25).profile;
  const N = 192;
  const s = new Soup();
  const want: P3 = [0, 0, facePlus ? 1 : -1];
  const pt = (r: number, t: number): P3 => [r * Math.sin(t), -r * Math.cos(t), zEnd];
  const rOut = (t: number): number => {
    const x = zEnd / 0.36 - t / TAU;
    const u = x - Math.floor(x);
    return 0.68 - 0.06 * (1 - prof(u));
  };
  for (let i = 0; i < N; i++) {
    const t0 = (i / N) * TAU;
    const t1 = ((i + 1) / N) * TAU;
    s.quad(pt(0.61, t0), pt(rOut(t0), t0), pt(rOut(t1), t1), pt(0.61, t1), want);
  }
  return s.geo();
}

/** 구슬을 잡는 벽의 모양. cut=true 는 a 90~270° 의 r 0.91 바깥을 자른 것(그 쪽 세 구멍은 안쪽 절반이 남는다) */
const GR_R1 = 1.05;
const GR_RC = 0.91;
const GR_HOLE = 0.122;
const BALL_A = [45, 105, 165, 225, 285, 345];
function guideShape(cut: boolean): { shape: THREE.Shape; arcs: [number, number][] } {
  const arcs: [number, number][] = [];
  if (!cut) {
    const s = new THREE.Shape();
    s.absarc(0, 0, GR_R1, 0, TAU, false);
    s.holes.push(circlePath(0, 0, 0.5));
    for (const a of BALL_A) s.holes.push(circlePath(GR_RC * Math.cos(a * DEG), GR_RC * Math.sin(a * DEG), GR_HOLE));
    return { shape: s, arcs };
  }
  const pts: V2[] = [];
  for (let a = -90; a <= 90.0001; a += 3) pts.push([GR_R1 * Math.cos(a * DEG), GR_R1 * Math.sin(a * DEG)]);
  pts.push([0, GR_RC]);
  const dl = Math.asin(GR_HOLE / (2 * GR_RC));
  const holePt = (ac: number, t: number): V2 => {
    const er: V2 = [Math.cos(ac * DEG), Math.sin(ac * DEG)];
    const et: V2 = [-Math.sin(ac * DEG), Math.cos(ac * DEG)];
    return [GR_RC * er[0] + GR_HOLE * (Math.cos(t) * er[0] + Math.sin(t) * et[0]), GR_RC * er[1] + GR_HOLE * (Math.cos(t) * er[1] + Math.sin(t) * et[1])];
  };
  const angOf = (p: V2): number => (Math.atan2(p[1], p[0]) / DEG + 360) % 360;
  let aCur = 90;
  for (const ac of [105, 165, 225]) {
    const p1 = holePt(ac, -(Math.PI / 2 + dl));
    const a1 = angOf(p1);
    for (let a = aCur + 3; a < a1 - 0.5; a += 3) pts.push([GR_RC * Math.cos(a * DEG), GR_RC * Math.sin(a * DEG)]);
    arcs.push([aCur, a1]);
    pts.push(p1);
    const t0 = -(Math.PI / 2 + dl);
    const t1 = -(1.5 * Math.PI - dl);
    const M = 18;
    for (let k = 1; k < M; k++) pts.push(holePt(ac, t0 + ((t1 - t0) * k) / M));
    const p2 = holePt(ac, t1);
    pts.push(p2);
    aCur = angOf(p2);
  }
  for (let a = aCur + 3; a < 270 - 0.5; a += 3) pts.push([GR_RC * Math.cos(a * DEG), GR_RC * Math.sin(a * DEG)]);
  arcs.push([aCur, 270]);
  pts.push([0, -GR_RC]);
  const s = shapeFrom(pts);
  s.holes.push(circlePath(0, 0, 0.5));
  for (const a of [45, 285, 345]) s.holes.push(circlePath(GR_RC * Math.cos(a * DEG), GR_RC * Math.sin(a * DEG), GR_HOLE));
  return { shape: s, arcs };
}

/** 누름판 모양: 바깥 r 1.08, 안 r 0.685, 60·180·300° 에 바깥으로 열린 홈(반폭 0.042, r 0.995~) */
function nutShape(): THREE.Shape {
  const Ro = 1.08;
  const d0 = 0.995;
  const hw = 0.042;
  const dOut = Math.sqrt(Ro * Ro - hw * hw);
  const aHalf = Math.asin(hw / Ro) / DEG;
  const pts: V2[] = [];
  const notch = (a0: number): void => {
    const c = Math.cos(a0 * DEG);
    const s = Math.sin(a0 * DEG);
    for (const [d, l] of [[dOut, -hw], [d0, -hw], [d0, hw], [dOut, hw]] as [number, number][]) pts.push([d * c - l * s, d * s + l * c]);
  };
  const arc = (a0: number, a1: number): void => {
    const n = Math.max(2, Math.ceil((a1 - a0) / 3));
    for (let i = 1; i < n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push([Ro * Math.cos(a * DEG), Ro * Math.sin(a * DEG)]);
    }
  };
  notch(60);
  arc(60 + aHalf, 180 - aHalf);
  notch(180);
  arc(180 + aHalf, 300 - aHalf);
  notch(300);
  arc(300 + aHalf, 420 - aHalf);
  const sh = shapeFrom(pts);
  sh.holes.push(circlePath(0, 0, 0.685));
  return sh;
}

/** 숫자 1~10 을 적은 그림(가로 5 × 세로 2 칸, 한 칸 160×192) */
function digitAtlas(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 800;
  c.height = 384;
  const x = c.getContext('2d')!;
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, 800, 384);
  x.fillStyle = '#111111';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  for (let j = 1; j <= 10; j++) {
    const col = (j - 1) % 5;
    const row = Math.floor((j - 1) / 5);
    x.font = `bold ${j === 10 ? 104 : 150}px sans-serif`;
    x.fillText(String(j), col * 160 + 80, row * 192 + 100);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ───────────── 화살표 ─────────────
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
  hl: number;
}
const X1 = new THREE.Vector3(1, 0, 0);
const qTmp = new THREE.Quaternion();
const dTmp = new THREE.Vector3();
function makeArrow(parent: THREE.Object3D, name: string, color: number, rod: number, headR: number, headLen: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const sg = new THREE.CylinderGeometry(rod, rod, 1, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(headR, 1, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(0.5, 0, 0);
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  for (const m of [shaft, head]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  parent.add(grp);
  return { grp, shaft, head, hl: headLen };
}
/** 시작점 (px,py,pz) 에서 단위 방향 (dx,dy,dz) 로 길이 len. 0.02 보다 짧으면 숨긴다 */
function putArrow(a: Arrow, px: number, py: number, pz: number, dx: number, dy: number, dz: number, len: number): void {
  if (!(len >= 0.02)) {
    a.grp.visible = false;
    return;
  }
  a.grp.visible = true;
  a.grp.position.set(px, py, pz);
  a.grp.quaternion.copy(qTmp.setFromUnitVectors(X1, dTmp.set(dx, dy, dz)));
  const hl = Math.min(a.hl, len / 2);
  a.shaft.scale.x = len - hl;
  a.head.position.x = len - hl;
  a.head.scale.x = hl;
}

const fold = (a: number): number => K.mod(a + 180, 360) - 180;

export default function buildD077(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.5, 3.4));

  // ───────────── 재질 ─────────────
  const P = (c: number, o: { roughness?: number; metalness?: number } = {}): THREE.MeshStandardMaterial => plastic(c, { grain: false, ...o });
  const matSteel = steel({ grain: false });
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });
  const matWhite = paint(0xf4f6f8, { roughness: 0.4, metalness: 0 });
  const matBall = new THREE.MeshStandardMaterial({ color: 0xdfe6ea, roughness: 0.28, metalness: 0.55 });
  const matCase = P(0x7894a5, { roughness: 0.5 });
  const matThread = P(0x7f919d, { roughness: 0.5 });
  const matThreadCap = P(0x7f919d, { roughness: 0.5 });
  matThreadCap.side = THREE.DoubleSide;

  // 단계별로 켜고 끄는 것
  const byStage: { o: THREE.Object3D; st: number[] }[] = [];
  const reg = <T extends THREE.Object3D>(o: T, st: number[]): T => {
    byStage.push({ o, st });
    return o;
  };
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string, st: number[] | null = null, shadow = true): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    m.castShadow = shadow;
    parent.add(m);
    if (st) reg(m, st);
    return m;
  };
  const geos: THREE.BufferGeometry[] = [];
  let digitTex: THREE.CanvasTexture | null = null;

  // ═════════════ 0단계: 드릴과 나사, 나무 ═════════════
  const drill = named(new THREE.Group(), 'drill');
  g.add(drill);
  reg(drill, [0]);
  const matBody = P(0x3d9b67, { roughness: 0.45 });
  const matDark = P(0x35434d, { roughness: 0.5 });
  const matGrey = P(0x8d98a1, { roughness: 0.45 });
  const matBit = P(0xf08c1e, { roughness: 0.4 });
  const matTrig = P(RED, { roughness: 0.45 });
  const AX = 2.15; // 드릴 축의 높이
  add(drill, merge([cylGeo('x', 0.4, -1.55, -0.35, AX, 0, 56), cylGeo('x', 0.36, -0.35, -0.15, AX, 0, 56)]), matBody, 'drillBody');
  // 숫자 고리(겉모습): 앞쪽 둘레에 작은 흰 줄 열 개(첫 줄만 길다). 숫자에 따라 돈다
  const lookRing = named(new THREE.Group(), 'lookNumberRing');
  lookRing.position.set(0, AX, 0);
  drill.add(lookRing);
  add(lookRing, cylGeo('x', 0.39, -0.15, 0.1, 0, 0, 56), matDark, 'lookRingBody');
  {
    const marks: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 10; i++) {
      const L = i === 0 ? 0.12 : 0.07;
      marks.push(boxGeo(0.1 - L, 0.1, -0.012, 0.012, 0.385, 0.394).rotateX(i * 30 * DEG));
    }
    add(lookRing, merge(marks), matWhite, 'lookRingMarks', null, false);
  }
  // 척과 비트(φ 로 돈다)
  const spin0 = named(new THREE.Group(), 'chuckSpin');
  spin0.position.set(0, AX, 0);
  drill.add(spin0);
  add(spin0, cylGeo('x', 0.3, 0.1, 0.5, 0, 0, 40, 0.16), matGrey, 'lookChuck');
  add(spin0, cylGeo('x', 0.045, 0.5, 0.905, 0, 0, 16), matBit, 'driverBit');
  add(drill, boxGeo(-1.15, -0.75, 0.75, 1.8, -0.17, 0.17), matDark, 'drillHandle');
  add(drill, boxGeo(-1.35, -0.5, 0.42, 0.75, -0.3, 0.3), matDark, 'batteryPack');
  add(drill, boxGeo(-0.75, -0.65, 1.45, 1.68, -0.1, 0.1), matTrig, 'trigger');
  // 나사(φ 로 돈다)
  const screwG = named(new THREE.Group(), 'woodScrewG');
  screwG.position.set(0, AX, 0);
  drill.add(screwG);
  {
    const head = cylGeo('x', 0.16, 0.905, 1.005, 0, 0, 40, 0.07);
    const body = threadedRod({ rMajor: 0.07, depth: 0.015, pitch: 0.13, y0: 1.005, y1: 1.655, segs: 28, capBottom: true, capTop: true, chamfer1: true });
    body.rotateZ(-Math.PI / 2);
    add(screwG, head, matSteel, 'screwHead');
    add(screwG, body, matSteel, 'woodScrew');
  }
  // 나무(앞쪽 반을 잘라 속을 봄)와 받침: 고정
  const woodG = named(new THREE.Group(), 'wood');
  g.add(woodG);
  reg(woodG, [0]);
  {
    const matWood = P(0xb98552, { roughness: 0.75 });
    const WZ0 = -0.35;
    const wx0 = 1.1;
    const wx1 = 2.06;
    const wy0 = 1.8;
    const wy1 = 2.5;
    const s = new Soup();
    s.quad([wx1, wy0, WZ0], [wx1, wy1, WZ0], [wx1, wy1, 0], [wx1, wy0, 0], [1, 0, 0]);
    s.quad([wx0, wy1, WZ0], [wx1, wy1, WZ0], [wx1, wy1, 0], [wx0, wy1, 0], [0, 1, 0]);
    s.quad([wx0, wy0, WZ0], [wx1, wy0, WZ0], [wx1, wy0, 0], [wx0, wy0, 0], [0, -1, 0]);
    s.quad([wx0, wy0, WZ0], [wx1, wy0, WZ0], [wx1, wy1, WZ0], [wx0, wy1, WZ0], [0, 0, -1]);
    // 앞면(x = 1.10): 반원 구멍(r 0.162)이 뚫린 판
    const rc = 0.162;
    const front: V2[] = [[WZ0, wy0], [0, wy0], [0, AX - rc]];
    for (let k = 1; k < 16; k++) {
      const th = (-90 + (180 * k) / 16) * DEG;
      front.push([-rc * Math.cos(th), AX + rc * Math.sin(th)]);
    }
    front.push([0, AX + rc], [0, wy1], [WZ0, wy1]);
    const fg = new THREE.ShapeGeometry(shapeFrom(front), 8);
    {
      const fp = fg.getAttribute('position') as THREE.BufferAttribute;
      const fi = fg.getIndex()!;
      for (let t = 0; t < fi.count; t += 3) {
        const pp = [0, 1, 2].map((k) => [wx0, fp.getY(fi.getX(t + k)), fp.getX(fi.getX(t + k))] as P3);
        s.tri(pp[0]!, pp[1]!, pp[2]!, [-1, 0, 0]);
      }
      fg.dispose();
    }
    // 속 구멍(원뿔 입구 + 곧은 구멍 + 바닥): 반쪽(z ≤ 0)의 오목한 면. 나무 덩어리와 한 몸(바깥 면이 앞면, 구멍 안쪽을 향함)
    const cav = lathe([[0, 1.9], [0.071, 1.9], [0.071, 1.2], [0.162, 1.1]], 40, Math.PI / 2, Math.PI, 90);
    cav.rotateZ(-Math.PI / 2);
    cav.translate(0, AX, 0);
    add(woodG, merge([s.geo(), cav]), matWood, 'woodBlock');
    // 잘린 면(z = 0): 구멍 모양이 파인 살구색 판
    const notch = shapeFrom([[wx0, wy0], [wx1, wy0], [wx1, wy1], [wx0, wy1], [wx0, AX + rc], [1.2, AX + 0.071], [1.9, AX + 0.071], [1.9, AX - 0.071], [1.2, AX - 0.071], [wx0, AX - rc]]);
    const cg = extrude(notch, 0.004, 0, 4);
    cg.translate(0, 0, 0.002);
    add(woodG, cg, matCut, 'woodCutFace', null, false);
    add(woodG, boxGeo(1.3, 1.85, 0.18, 1.8, -0.3, -0.004), P(0x667d8a, { roughness: 0.6 }), 'woodStand');
    add(woodG, boxGeo(1.3, 1.85, 0.18, 1.8, -0.004, 0), matCut, 'woodStandCut', null, false);
  }

  // ═════════════ 1~3단계: drive ═════════════
  const drive = named(new THREE.Group(), 'drive');
  g.add(drive);
  reg(drive, [1, 2, 3]);
  const A12 = [1, 2];
  const A3 = [3];

  // 몸통: 1·2단계는 뒤쪽 반(로컬 x ≥ 0)만. 3단계는 온 둘레
  const caseProfile: V2[] = [[0.985, -1.1], [1.13, -1.1], [1.13, -0.49], [1.05, -0.49], [1.05, -0.76], [0.985, -0.76], [0.985, -1.1]];
  add(drive, latheZ(caseProfile, 96, 0, Math.PI), matCase, 'gearCase', A12);
  add(drive, latheZ(caseProfile, 96), matCase, 'gearCaseFull', A3);
  add(drive, latheZ(tubeProfile(1.1, 1.16, -0.49, 0.9, 0), 96, 0, Math.PI), matCase, 'frontShell', A12);
  add(drive, latheZ(tubeProfile(0.85, 0.985, -1.1, -1.02, 0), 96), matCase, 'rearWall', A12);
  add(drive, latheZ(tubeProfile(0.13, 1.13, -1.18, -1.1, 0), 96), P(0x8f9aa3, { roughness: 0.5 }), 'motorPlate', A12);
  add(drive, latheZ(tubeProfile(0.13, 0.7, -1.85, -1.18, 0), 72), P(0x4a5761, { roughness: 0.5 }), 'motor', A12);
  // 받침(바닥에서 몸통 아래까지)
  {
    /** x0 ~ 0.5 의 받침. 윗면은 몸통 바깥(r 1.13)을 따른다 */
    const sad = (x0: number, yFloor: number): THREE.BufferGeometry => {
      const pts: V2[] = [[x0, yFloor], [0.5, yFloor]];
      const N = 12;
      for (let i = 0; i <= N; i++) {
        const x = 0.5 - ((0.5 - x0) * i) / N;
        pts.push([x, -Math.sqrt(1.13 * 1.13 - x * x)]);
      }
      const ex = extrude(shapeFrom(pts), 0.26, 0, 4);
      ex.translate(0, 0, -0.93);
      return ex;
    };
    const matSaddle = P(0x566b79, { roughness: 0.6 });
    add(drive, sad(0, -1.52), matSaddle, 'driveSaddle', A12);
    // 3단계: 좌우 모두(x −0.5 ~ 0.5)
    add(drive, sad(-0.5, -1.44), matSaddle, 'driveSaddleFull', A3);
  }
  // 잘린 면(살구색, x = 0 평면 바깥쪽의 얇은 판)
  {
    const faces: THREE.BufferGeometry[] = [];
    for (const sg of [-1, 1]) {
      const y = (a: number, b: number): [number, number] => (sg > 0 ? [a, b] : [-b, -a]);
      const f = (r0: number, r1: number, z0: number, z1: number): void => {
        const [y0, y1] = y(r0, r1);
        faces.push(boxGeo(-0.004, 0, y0, y1, z0, z1));
      };
      f(0.985, 1.13, -1.1, -0.76);
      f(1.05, 1.13, -0.76, -0.49);
      f(1.1, 1.16, -0.49, 0.9);
      f(GR_RC, GR_R1, -0.62, -0.49);
    }
    faces.push(boxGeo(-0.004, 0, -1.52, -1.13, -1.06, -0.8));
    add(drive, merge(faces), matCut, 'cutFaces', A12, false);
  }

  // 구슬을 잡는 벽(고정)
  const matGuide = P(0x40627a, { roughness: 0.55 });
  {
    const full = guideShape(false);
    add(drive, slab(full.shape, -0.62, -0.49), matGuide, 'ballGuideFull', A3);
    const cutG = guideShape(true);
    add(drive, slab(cutG.shape, -0.62, -0.49), matGuide, 'ballGuide', A12);
    // 새로 드러난 r 0.91 의 둥근 면에 댄 얇은 살구색 면(구멍 자리에는 대지 않음)
    const bands: THREE.BufferGeometry[] = [];
    for (const [a0, a1] of cutG.arcs) bands.push(slab(annularSector(GR_RC, GR_RC + 0.0015, a0 * DEG, a1 * DEG), -0.62, -0.49, 24));
    add(drive, merge(bands), matCut, 'ballGuideCutFace', A12, false);
  }

  // 태양 기어와 축(θs 로 돈다)
  const sunG = named(new THREE.Group(), 'sunG');
  drive.add(sunG);
  {
    add(sunG, gearGeo(18, 0.3, 0.2325, Math.PI / 18, 0.12, -1.02, -0.74), P(0xf08c1e, { roughness: 0.45 }), 'sunGear');
    const dots = merge([markGeo(0.185, 0, 0.018, -1.024, -1.02), markGeo(0.185, Math.PI, 0.018, -1.024, -1.02)]);
    add(sunG, dots, matWhite, 'sunMarks', null, false);
    add(sunG, cylGeo('z', 0.12, -1.2, -0.74, 0, 0, 24), matSteel, 'sunShaft', A12);
    add(sunG, cylGeo('z', 0.12, -1.03, -0.74, 0, 0, 24), matSteel, 'sunShaftShort', A3);
    add(sunG, cylGeo('z', 0.12, -1.034, -1.03, 0, 0, 24), matCut, 'sunShaftCut', A3, false);
  }
  // 행성 기어 셋
  const planetG: THREE.Group[] = [];
  {
    const pg = gearGeo(18, 0.3, 0.2325, 0, 0.082, -1.02, -0.74);
    geos.push(pg);
    const pm = merge([markGeo(0.155, 0, 0.018, -1.024, -1.02), markGeo(0.155, Math.PI, 0.018, -1.024, -1.02)]);
    geos.push(pm);
    const mat = P(0xe8c25a, { roughness: 0.45 });
    for (let k = 0; k < 3; k++) {
      const grp = named(new THREE.Group(), `planetG${k}`);
      drive.add(grp);
      const m = named(mesh(pg, mat), `planetGear${k}`);
      const mk = named(mesh(pm, matWhite), `planetMarks${k}`);
      mk.castShadow = false;
      grp.add(m, mk);
      planetG.push(grp);
    }
  }
  // 캐리어 그룹(φ): 핀 셋, 원판, 출력축과 척
  const carrierG = named(new THREE.Group(), 'carrierG');
  drive.add(carrierG);
  {
    const matCar = P(GREENC, { roughness: 0.45 });
    for (let k = 0; k < 3; k++) add(carrierG, cylGeo('z', 0.08, -1.04, -0.73, 0.54 * Math.cos(k * 120 * DEG), 0.54 * Math.sin(k * 120 * DEG), 20), matSteel, `planetPin${k}`);
    add(carrierG, cylGeo('z', 0.68, -0.73, -0.64, 0, 0, 72), matCar, 'carrier');
    const stripes: THREE.BufferGeometry[] = [];
    for (let j = 0; j < 6; j++) stripes.push(boxGeo(0.36, 0.64, -0.03, 0.03, -0.734, -0.73).rotateZ(j * 60 * DEG));
    add(carrierG, merge(stripes), matWhite, 'carrierMarks', null, false);
    add(carrierG, cylGeo('z', 0.16, -0.64, 1.75, 0, 0, 36), matCar, 'outputShaft');
    add(carrierG, latheZ(tubeProfile(0.16, 0.36, 1.36, 1.75, 0), 48), matCar, 'outputChuck');
    add(carrierG, boxGeo(0.355, 0.364, -0.02, 0.02, 1.36, 1.75), matWhite, 'outputChuckMark', null, false);
  }
  // 고리 기어(−q)와 돌기 열둘
  const ringG = named(new THREE.Group(), 'ringG');
  drive.add(ringG);
  {
    const sh = new THREE.Shape();
    sh.absarc(0, 0, 0.98, 0, TAU, false);
    sh.holes.push(pathFrom(involuteOutline(54, 0.843, 0.7755, 0)));
    add(ringG, slab(sh, -1.02, -0.72, 48), P(0x2f7fd8, { roughness: 0.45 }), 'ringGear');
    const bg = bumpGeo();
    const list: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 12; i++) list.push(bg.clone().rotateZ(30 * i * DEG));
    bg.dispose();
    add(ringG, merge(list), P(0x1859a8, { roughness: 0.45 }), 'ringBumps');
    const ds: THREE.BufferGeometry[] = [];
    const st: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      ds.push(markGeo(0.91, i * 60 * DEG, 0.03, -1.024, -1.02));
      st.push(boxGeo(0.976, 0.984, -0.015, 0.015, -1.02, -0.72).rotateZ(i * 60 * DEG));
    }
    add(ringG, merge(ds), matWhite, 'ringMarks', A3, false);
    add(ringG, merge(st), matWhite, 'ringStripes', null, false);
  }
  // 구슬 여섯
  const balls: THREE.Mesh[] = [];
  {
    const bgeo = new THREE.SphereGeometry(K.BR, 32, 20);
    geos.push(bgeo);
    BALL_A.forEach((a, j) => {
      const m = named(mesh(bgeo, matBall), `clutchBall${j}`);
      m.position.set(K.RB * Math.cos(a * DEG), K.RB * Math.sin(a * DEG), -0.6);
      drive.add(m);
      balls.push(m);
    });
  }
  // 누름 와셔(그룹 z = y)와 누름 용수철
  const washerG = named(new THREE.Group(), 'pressWasherG');
  drive.add(washerG);
  add(washerG, slab(ringShape(0.74, 1.03), -0.48, -0.42), P(0x536f82, { roughness: 0.5 }), 'pressWasher');
  const spring = (() => {
    const grp = named(new THREE.Group(), 'pressSpringG');
    drive.add(grp);
    return grp;
  })();
  const coil = coilSpring('pressSpring', 6, 0.83, 0.035, 0xd14fa0);
  coil.group.rotation.y = -Math.PI / 2;
  spring.add(coil.group);
  // 앞 관과 나사산, 앞 축받이
  add(drive, latheZ([[0.5, -0.49], [0.62, -0.49], [0.62, 0.36], [0.61, 0.36], [0.61, 1.06], [0.62, 1.06], [0.62, 1.24], [0.5, 1.24], [0.5, -0.49]], 96), matThread, 'noseSleeve');
  {
    const th = threadedRod({ rMajor: 0.68, depth: 0.06, pitch: 0.36, y0: 0.36, y1: 1.06, segs: 96, capBottom: false, capTop: false, ...trapezoidThread(0.5, 0.25) });
    th.rotateX(Math.PI / 2);
    add(drive, th, matThread, 'sleeveThread');
    add(drive, merge([threadCapGeo(0.36, false), threadCapGeo(1.06, true)]), matThreadCap, 'sleeveThreadCaps');
  }
  add(drive, latheZ(tubeProfile(0.162, 0.5, 0.6, 0.75, 0), 72), matSteel, 'frontBearing');
  // 누름판(z = Zn, −30(n−1)°)
  const nutG = named(new THREE.Group(), 'pressNutG');
  drive.add(nutG);
  add(nutG, slab(nutShape(), 0, 0.2), P(0xe89434, { roughness: 0.45 }), 'pressNut');
  // 숫자 고리(−30(n−1)°): 앞판과 바깥 띠, 막대 셋, 숫자판 열
  const ringNum = named(new THREE.Group(), 'numberRing');
  drive.add(ringNum);
  {
    add(ringNum, latheZ([[0.623, 1.12], [1.06, 1.12], [1.06, 0.94], [1.18, 0.94], [1.18, 1.22], [0.623, 1.22], [0.623, 1.12]], 96), P(0x35434d, { roughness: 0.5 }), 'numberRingBody');
    const bars: THREE.BufferGeometry[] = [];
    for (const a of [60, 180, 300]) bars.push(boxGeo(1.0, 1.06, -0.04, 0.04, 0.4, 1.12).rotateZ(a * DEG));
    add(ringNum, merge(bars), P(0x4d5f6c, { roughness: 0.5 }), 'drivingBars');
    const backs: THREE.BufferGeometry[] = [];
    const faces: THREE.BufferGeometry[] = [];
    const M = new THREE.Matrix4();
    for (let j = 1; j <= 10; j++) {
      const a = (165 + 30 * (j - 1)) * DEG;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // 기저: 오른쪽 = +z, 위 = 각이 작아지는 쪽(−접선), 바깥 = 반지름 방향
      const mk = (rc: number): THREE.Matrix4 => M.makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(sa, -ca, 0), new THREE.Vector3(ca, sa, 0)).setPosition(rc * ca, rc * sa, 1.08);
      backs.push(new THREE.BoxGeometry(0.2, 0.24, 0.0065).applyMatrix4(mk(1.18325)));
      const pl = new THREE.PlaneGeometry(0.2, 0.24);
      const col = (j - 1) % 5;
      const row = Math.floor((j - 1) / 5);
      const uv = pl.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (col + uv.getX(i)) / 5, 1 - (row + 1 - uv.getY(i)) / 2);
      faces.push(pl.applyMatrix4(mk(1.1867)));
    }
    add(ringNum, merge(backs), matWhite, 'numberPlates', null, false);
    const atlas = digitAtlas();
    const fm = named(mesh(merge(faces), new THREE.MeshBasicMaterial({ map: atlas })), 'numberDigits');
    fm.castShadow = false;
    fm.receiveShadow = false;
    ringNum.add(fm);
    digitTex = atlas;
  }
  // 앞 뚜껑과 가리키는 표시(고정)
  add(drive, slab(ringShape(0.3, 0.72), 1.24, 1.3), P(0x8d98a1, { roughness: 0.5 }), 'noseCap');
  add(drive, boxGeo(0.72, 1.2, -0.05, 0.05, 1.24, 1.3).rotateZ(165 * DEG), P(RED, { roughness: 0.45 }), 'numberPointer');

  // ═════════════ 힘 막대판(1단계) ═════════════
  const board = named(new THREE.Group(), 'torqueBoardG');
  g.add(board);
  reg(board, [1]);
  add(board, boxGeo(-1.02, 1.02, 0.18, 0.5, 1.35, 1.39), matWhite, 'torqueBoard');
  add(board, boxGeo(-0.9, 0.9, 0.285, 0.3, 1.39, 1.394), P(0x35434d, { roughness: 0.5 }), 'torqueBase', null, false);
  const barGeo = boxGeo(0, 1, 0.3, 0.42, 1.394, 1.399);
  const barMesh = add(board, barGeo, P(GREENC, { roughness: 0.4 }), 'torqueBar', null, false);
  setMM(barMesh, { kind: 'flow' });
  barMesh.userData.noAO = true;
  const lineMesh = add(board, boxGeo(-0.01, 0.01, 0.25, 0.47, 1.4, 1.405), P(RED, { roughness: 0.4 }), 'torqueLine', null, false);
  setMM(lineMesh, { kind: 'flow' });
  lineMesh.userData.noAO = true;

  // ═════════════ 화살표 ═════════════
  const arrPush = makeArrow(g, 'pushArrow', HAND, 0.02, 0.055, 0.11);
  const arrTrig = makeArrow(g, 'triggerPull', HAND, 0.02, 0.055, 0.11);
  reg(arrPush.grp, [0]);
  reg(arrTrig.grp, [0]);
  const arrSpring = makeArrow(g, 'springForce', YELLOW, 0.01, 0.028, 0.06);
  const arrRamp = makeArrow(g, 'rampForce', RED, 0.01, 0.028, 0.06);
  const arrWall = makeArrow(g, 'wallForce', 0xffffff, 0.01, 0.028, 0.06);
  reg(arrSpring.grp, [2]);
  reg(arrRamp.grp, [2]);
  reg(arrWall.grp, [2]);
  // 3단계: 고리 기어가 헛도는 쪽(뒷면 r 0.915·z −1.06, a 110° → 70°)
  const slipG = named(new THREE.Group(), 'ringSlipArrow');
  drive.add(slipG);
  reg(slipG, [3]);
  {
    const mat = glow(RED, 0.9);
    mat.depthTest = false;
    mat.depthWrite = false;
    const rr = 0.915;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const a = (110 - (32 * i) / 16) * DEG;
      pts.push(new THREE.Vector3(rr * Math.cos(a), rr * Math.sin(a), -1.06));
    }
    const shaft = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.022, 8, false), mat);
    const aEnd = 78 * DEG;
    const tdir = new THREE.Vector3(Math.sin(aEnd), -Math.cos(aEnd), 0);
    const hg = new THREE.ConeGeometry(0.06, 0.13, 16);
    const hd = mesh(hg, mat);
    hd.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tdir);
    hd.position.set(rr * Math.cos(aEnd), rr * Math.sin(aEnd), -1.06).addScaledVector(tdir, 0.065);
    for (const m of [shaft, hd]) {
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = 8;
    }
    slipG.add(shaft, hd);
    slipG.traverse((o) => {
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(slipG, { kind: 'arrow' });
  }

  // ═════════════ 지시선이 닿는 보이지 않는 점 ═════════════
  const dots = named(new THREE.Group(), 'leaderDots');
  drive.add(dots);
  const pol = (r: number, a: number): [number, number] => [r * Math.cos(a * DEG), r * Math.sin(a * DEG)];
  // 0단계
  tip(drill, 'ld0_motor', -1.0, 2.43, 0.285);
  tip(drill, 'ld0_ring', -0.03, 2.43, 0.271);
  tip(drill, 'ld0_bit', 0.66, 2.15, 0.046);
  tip(drill, 'ld0_screw', 1.28, 2.18, 0.047);
  tip(woodG, 'ld0_wood', 1.66, 1.92, 0.002);
  // 1·2단계(drive 로컬)
  {
    const p = pol(0.7, 135);
    tip(dots, 'ld1_motor', p[0], p[1], -1.5);
    const q = pol(0.98, 135);
    tip(dots, 'ld1_ring', q[0], q[1], -0.88);
  }
  const dBall = (() => {
    const p = pol(1.03, 165);
    return tip(dots, 'ld1_ball', p[0], p[1], -0.6);
  })();
  const dWasher = (() => {
    const p = pol(1.03, 135);
    return tip(dots, 'ld1_washer', p[0], p[1], -0.45);
  })();
  const dSpring = (() => {
    const p = pol(0.865, 205);
    return tip(dots, 'ld1_spring', p[0], p[1], -0.385);
  })();
  const dNut = (() => {
    const p = pol(1.08, 135);
    return tip(dots, 'ld1_nut', p[0], p[1], 0.6);
  })();
  {
    const p = pol(1.18, 120);
    tip(dots, 'ld1_numring', p[0], p[1], 0.955);
    const q = pol(0.36, 205);
    tip(dots, 'ld1_out', q[0], q[1], 1.5);
  }
  const dBump = tip(dots, 'ld2_bump', 0, 0, -0.675);
  {
    const p = pol(0.91, 180);
    tip(dots, 'ld2_guide', p[0], p[1], -0.555);
  }
  const dWasher2 = (() => {
    const p = pol(1.03, 150);
    return tip(dots, 'ld2_washer', p[0], p[1], -0.45);
  })();
  // 3단계
  {
    const p = pol(0.91, 45);
    tip(dots, 'ld3_ring', p[0], p[1], -1.021);
    const q = pol(0.205, 180);
    tip(dots, 'ld3_sun', q[0], q[1], -1.021);
    const r = pol(1.06, 135);
    tip(dots, 'ld3_case', r[0], r[1], -1.101);
  }
  const dPlanet = tip(dots, 'ld3_planet', 0, 0, -1.021);
  const dCarrier = tip(dots, 'ld3_carrier', 0, 0, -0.731);

  // ═════════════ 이름표 ═════════════
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  interface TagDef {
    st: number;
    key: string;
    text: string;
    pos: [number, number, number];
    scale: number;
    dot: string | null;
  }
  const wraps: Record<string, THREE.Group> = {};
  const wrapsByStage: THREE.Group[][] = [[], [], [], []];
  const baseOf: Record<string, [number, number, number]> = {};
  const addTag = (d: TagDef): void => {
    const w = named(new THREE.Group(), `tagWrap_${d.st}_${d.key}`);
    w.add(leaderTo(tag(d.text, new THREE.Vector3(0, 0, 0)), d.dot === null ? noLeader : d.dot));
    w.position.set(...d.pos);
    w.scale.set(d.scale, d.scale, 1);
    tagRoot.add(w);
    wraps[d.key] = w;
    baseOf[d.key] = d.pos;
    wrapsByStage[d.st]!.push(w);
  };
  const T0 = 0.72;
  const T1 = 0.68;
  const T2 = 0.36;
  const T3 = 0.5;
  addTag({ st: 0, key: 'motor0', text: '모터와 기어', pos: [-1.12, 2.76, 0], scale: T0, dot: 'ld0_motor' });
  addTag({ st: 0, key: 'ring0', text: '숫자 고리', pos: [-0.1, 2.8, 0], scale: T0, dot: 'ld0_ring' });
  addTag({ st: 0, key: 'bit0', text: '비트', pos: [0.66, 1.82, 0.2], scale: T0, dot: 'ld0_bit' });
  addTag({ st: 0, key: 'screw0', text: '나사', pos: [1.28, 2.72, 0], scale: T0, dot: 'ld0_screw' });
  addTag({ st: 0, key: 'wood0', text: '나무(자른 면)', pos: [1.66, 1.62, 0.2], scale: T0, dot: 'ld0_wood' });
  addTag({ st: 0, key: 'finger0', text: '손가락이 당기는 힘', pos: [0.02, 1.4, 0.3], scale: 0.62, dot: null });
  addTag({ st: 0, key: 'hand0', text: '손이 미는 힘', pos: [-1.66, 2.31, 0.5], scale: 0.62, dot: null });
  addTag({ st: 1, key: 'motor1', text: '모터', pos: [-1.52, 2.7, 0], scale: T1, dot: 'ld1_motor' });
  addTag({ st: 1, key: 'ring1', text: '고리 기어', pos: [-0.82, 3.06, 0], scale: T1, dot: 'ld1_ring' });
  addTag({ st: 1, key: 'ball1', text: '구슬', pos: [-1.15, 0.62, 1.1], scale: T1, dot: 'ld1_ball' });
  addTag({ st: 1, key: 'washer1', text: '누름 와셔', pos: [-0.3, 2.86, 0.3], scale: T1, dot: 'ld1_washer' });
  addTag({ st: 1, key: 'spring1', text: '누름 용수철', pos: [0.18, 0.72, 0.9], scale: T1, dot: 'ld1_spring' });
  addTag({ st: 1, key: 'nut1', text: '누름판', pos: [0.55, 3.06, 0.2], scale: T1, dot: 'ld1_nut' });
  addTag({ st: 1, key: 'numring1', text: '숫자 고리', pos: [1.28, 3.03, 0], scale: T1, dot: 'ld1_numring' });
  addTag({ st: 1, key: 'out1', text: '출력축', pos: [1.72, 1.2, 0.4], scale: T1, dot: 'ld1_out' });
  addTag({ st: 1, key: 'maxforce1', text: '가장 크게 조인 힘', pos: [-1.55, 0.36, 1.42], scale: 0.6, dot: null });
  addTag({ st: 1, key: 'setforce1', text: '정한 힘', pos: [-0.9 + 1.8 * 0.68, 0.62, 1.42], scale: 0.6, dot: null });
  addTag({ st: 2, key: 'bump2', text: '고리 기어의 돌기', pos: [-1.0, 2.436, 0.879], scale: T2, dot: 'ld2_bump' });
  addTag({ st: 2, key: 'ball2', text: '구슬', pos: [-0.63, 1.436, 0.879], scale: T2, dot: 'ld1_ball' });
  addTag({ st: 2, key: 'guide2', text: '구슬을 잡는 벽', pos: [-0.08, 1.436, 0.879], scale: T2, dot: 'ld2_guide' });
  addTag({ st: 2, key: 'washer2', text: '누름 와셔', pos: [-0.06, 2.436, 0.879], scale: T2, dot: 'ld2_washer' });
  addTag({ st: 2, key: 'springF2', text: '용수철이 누르는 힘', pos: [-0.4, 1.826, 1.029], scale: 0.32, dot: null });
  addTag({ st: 2, key: 'rampF2', text: '비탈이 미는 힘', pos: [-0.9, 1.9, 1.029], scale: 0.32, dot: null });
  addTag({ st: 2, key: 'wallF2', text: '벽이 막는 힘', pos: [-0.38, 2.1, 1.029], scale: 0.32, dot: null });
  addTag({ st: 3, key: 'ring3', text: '고리 기어', pos: [-1.34, 2.4, 1.1], scale: T3, dot: 'ld3_ring' });
  addTag({ st: 3, key: 'planet3', text: '행성 기어', pos: [-1.38, 0.86, 1.1], scale: T3, dot: 'ld3_planet' });
  addTag({ st: 3, key: 'sun3', text: '태양 기어', pos: [1.4, 1.62, 1.1], scale: T3, dot: 'ld3_sun' });
  addTag({ st: 3, key: 'carrier3', text: '캐리어(출력축)', pos: [1.32, 0.8, 1.1], scale: T3, dot: 'ld3_carrier' });
  addTag({ st: 3, key: 'case3', text: '몸통(고정)', pos: [1.36, 2.4, 1.1], scale: T3, dot: 'ld3_case' });
  addTag({ st: 3, key: 'slip3', text: '고리 기어가 헛도는 쪽', pos: [0, 2.8, 1.1], scale: T3, dot: null });

  // ═════════════ 상태와 한 장면 ═════════════
  let tm = 0;
  let stage = 0;
  let manual = false;
  let level = 5;
  const st = K.newState();
  let pr = K.paramsOf(level);

  const applyLevel = (): void => {
    pr = K.paramsOf(level);
    nutG.position.z = pr.zn;
    const a = -30 * (level - 1) * DEG;
    nutG.rotation.z = a;
    ringNum.rotation.z = a;
    lookRing.rotation.x = a;
  };

  const apply = (): void => {
    K.state(tm, level, st);
    const { c, phi, q, y, thetaS: th, phase } = st;
    // 0단계: 드릴과 나사
    const s = (0.13 * phi) / 360;
    drill.position.x = s;
    screwG.rotation.x = phi * DEG;
    spin0.rotation.x = phi * DEG;
    // drive
    sunG.rotation.z = K.mod(th, 180) * DEG;
    carrierG.rotation.z = K.mod(phi, 360) * DEG;
    ringG.rotation.z = -K.mod(q, 60) * DEG;
    for (let k = 0; k < 3; k++) {
      const gam = phi + 120 * k;
      planetG[k]!.position.set(0.54 * Math.cos(gam * DEG), 0.54 * Math.sin(gam * DEG), 0);
      planetG[k]!.rotation.z = K.mod(2 * gam - th, 180) * DEG;
    }
    for (const b of balls) b.position.z = -0.6 + y;
    washerG.position.z = y;
    spring.position.z = -0.42 + y;
    coil.set(pr.zn + 0.42 - y);
    // 보이지 않는 점
    dBall.position.z = -0.6 + y;
    dWasher.position.z = -0.45 + y;
    dWasher2.position.z = -0.45 + y;
    dSpring.position.z = -0.385 + y;
    dNut.position.z = pr.zn + 0.1;
    {
      const A = K.nearestBumpAngle(q, 150);
      dBump.position.set(0.961 * Math.cos(A * DEG), 0.961 * Math.sin(A * DEG), -0.675);
      let best = 0;
      let bd = 1e9;
      let bc = 0;
      let bcd = 1e9;
      for (let k = 0; k < 3; k++) {
        const d = Math.abs(fold(phi + 120 * k + 45));
        if (d < bd) {
          bd = d;
          best = phi + 120 * k;
        }
        const d2 = Math.abs(fold(phi + 60 + 120 * k - 225));
        if (d2 < bcd) {
          bcd = d2;
          bc = phi + 60 + 120 * k;
        }
      }
      dPlanet.position.set(0.68 * Math.cos(best * DEG), 0.68 * Math.sin(best * DEG), -1.021);
      dCarrier.position.set(0.45 * Math.cos(bc * DEG), 0.45 * Math.sin(bc * DEG), -0.731);
    }
    // 힘 막대판
    barMesh.position.x = -0.9;
    barMesh.scale.x = Math.max(1e-4, 1.8 * st.B);
    barMesh.visible = stage === 1 && st.B > 0.002;
    lineMesh.position.x = -0.9 + 1.8 * pr.P;

    // 화살표(0단계)
    const pushOn = c >= 0.4 && c <= 7.6;
    const trigOn = pushOn || (c >= 8.6 && c <= 14.2);
    arrPush.grp.visible = stage === 0 && pushOn;
    arrTrig.grp.visible = stage === 0 && trigOn;
    if (stage === 0) {
      if (pushOn) putArrow(arrPush, -2.0 + s, AX, 0, 1, 0, 0, 0.44);
      if (trigOn) putArrow(arrTrig, -0.28 + s, 1.56, 0.25, -1, 0, 0, 0.36);
    }
    // 2단계: 구슬 하나가 받는 힘
    const X = -0.58 + y;
    const F = K.forceF(level, y);
    let N = 0;
    let td = 0;
    const pre = c >= 0.5 && (phase === 1 || phase === 2);
    if (stage === 2) {
      putArrow(arrSpring, X + 0.12 + 0.9 * F, 1.936, 1.029, -1, 0, 0, 0.9 * F);
      td = (0.9 * st.W * K.TR) / (0.91 * Math.cos((15 - q) * DEG));
      N = td / Math.sin(K.ALPHA);
      if (pre) {
        const ex = X - 0.12 * Math.cos(K.ALPHA);
        const ey = 1.936 - 0.12 * Math.sin(K.ALPHA);
        putArrow(arrRamp, ex - Math.cos(K.ALPHA) * N, ey - Math.sin(K.ALPHA) * N, 1.029, Math.cos(K.ALPHA), Math.sin(K.ALPHA), 0, N);
        putArrow(arrWall, X, 2.056 + td, 1.029, 0, -1, 0, td);
      } else {
        arrRamp.grp.visible = false;
        arrWall.grp.visible = false;
      }
    }
    // 이름표 자리(움직이는 것)
    for (const k of ['motor0', 'ring0', 'bit0', 'finger0', 'hand0']) {
      const b = baseOf[k]!;
      wraps[k]!.position.x = b[0] + s;
    }
    wraps.setforce1!.position.x = -0.9 + 1.8 * pr.P;
    wraps.springF2!.position.set(X + 0.22 + 0.45 * F, 1.826, 1.029);
    wraps.rampF2!.position.set(-0.88 - N * Math.cos(K.ALPHA), 1.946 - N * Math.sin(K.ALPHA), 1.029);
    wraps.wallF2!.position.set(X + 0.2, 2.056 + td, 1.029);
    wraps.rampF2!.visible = stage === 2 && pre && N >= 0.02;
    wraps.wallF2!.visible = stage === 2 && pre && td >= 0.02;
    wraps.finger0!.visible = stage === 0 && trigOn;
    wraps.hand0!.visible = stage === 0 && pushOn;
    const slipOn = phase === 3;
    slipG.visible = stage === 3 && slipOn;
    wraps.slip3!.visible = stage === 3 && slipOn;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    for (const b of byStage) b.o.visible = b.st.includes(stage);
    for (let k = 0; k < 4; k++) for (const w of wrapsByStage[k]!) w.visible = k === stage;
    if (stage <= 2) {
      drive.position.set(0.02, 1.7, 0);
      drive.rotation.set(0, Math.PI / 2, 0);
    } else {
      drive.position.set(0, 1.62, 0);
      drive.rotation.set(0, Math.PI, 0);
    }
    applyLevel();
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.05) m.castShadow = false;
  });
  setStage(0);

  // ═════════════ 화면 글 ═════════════
  const phaseText = (): string => {
    switch (st.phase) {
      case 0:
        return '준비';
      case 1:
        return '나사를 조임';
      case 2:
        return '구슬이 비탈을 오르기 시작';
      case 3:
        return '고리 기어가 헛돎, 출력축은 멈춤';
      case 4:
        return '모터를 끔';
      case 5:
        return '방향을 바꾸어 나사를 풂';
      default:
        return '다시 조일 준비';
    }
  };
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '숫자', value: `${level}` });
    out.push({ label: '정한 힘(숫자 10 = 100%)', value: `${Math.round(100 * pr.P)}%` });
    out.push({ label: '지금', value: phaseText() });
    if (stage === 0) {
      out.push({ label: '나사가 돈 각', value: `${Math.round(st.phi)}°` });
      out.push({ label: '나사 머리', value: st.phi >= 540 ? '나무에 닿음' : '아직 떠 있음' });
    } else if (stage === 1) {
      out.push({ label: '용수철이 눌린 정도(숫자 10 = 100%)', value: `${Math.round((100 * pr.e) / K.eOf(10))}%` });
      out.push({ label: '가장 크게 조인 힘', value: `${Math.round(100 * st.B)}%` });
    } else if (stage === 2) {
      out.push({ label: '구슬이 움직인 거리(가장 클 때 = 100%)', value: `${Math.round((100 * st.y) / K.BH)}%` });
      out.push({ label: '밀려나기 시작하는 힘', value: `${Math.round(100 * pr.S)}%` });
    } else {
      out.push({ label: '태양 기어가 돈 각', value: `${Math.round(st.thetaS)}°` });
      out.push({ label: '캐리어와 출력축이 돈 각', value: `${Math.round(st.phi)}°` });
      out.push({ label: '고리 기어가 반대로 돈 각', value: `${Math.round(st.q)}°` });
      const still = st.c < 0.5 || (st.c >= 7.7 && st.c < 8.7) || st.c >= 14.3;
      if (!still) out.push({ label: '빠르기 태양 : 캐리어 : 고리', value: st.phase === 3 ? '3 : 0 : −1' : st.phase === 2 ? '바뀌는 중' : '4 : 1 : 0' });
    }
    const principle = [
      '나사가 깊이 들어가거나 머리가 닿으면 저항이 커져요. 저항이 정한 힘에 닿으면 출력축과 나사가 서고, 속의 고리 기어가 헛돌며 드르륵 소리가 나요. 숫자가 작으면 나사가 다 들어가기 전에 설 수 있어요.',
      '숫자 고리를 돌리면 누름판이 나사산을 따라 구슬 쪽으로 움직여 용수철을 더 눌러요. 구슬이 고리 기어를 더 세게 잡아, 헛돌기 전까지 나사를 더 세게 조일 수 있어요.',
      '비탈이 구슬을 옆으로만 미는 것이 아니라 용수철 쪽으로도 밀어요. 구슬이 막 밀리기 시작하는 돌림힘은 용수철 힘 × 비탈의 기울기 × 반지름이에요(마찰을 뺀 모형). 구슬이 올라갈수록 용수철이 더 눌리므로, 완전히 넘으려면 조금 더 큰 힘이 필요해요.',
      '고리 기어가 멈춰 있으면 태양 기어가 네 바퀴 돌 때 캐리어가 한 바퀴 돌아요. 저항 때문에 캐리어가 서면 행성 기어가 고리 기어를 반대로 돌려요. 이때 태양 기어가 세 바퀴 돌면 고리 기어는 한 바퀴 돌아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '드릴로 구멍을 뚫는 드릴 표시에서는 고리 기어가 헛돌지 않게 잠그는 제품이 많아요. 날이 끼이면 드릴이 갑자기 돌아 손목을 다칠 수 있어요. 설명서를 지키고, 어른과 함께 써요. 날을 세게 밀어붙이지 마세요.' });
    out.push({ label: '메모', value: '크기와 빠르기를 바꾸고 유성 기어를 한 단만 그렸어요. 실제로는 여러 단을 쓰는 것이 많아요. 전자 장치로 모터를 끄는 드릴도 있어요. 백분율은 이 모형에서 비교한 값이며 실제 돌림힘이 아니에요.' });
    out.push({ label: '메모', value: '마찰을 빼고 구슬이 늘 비탈이나 바닥에 닿아 있다고 보았어요. 실제 구슬은 빠르게 부딪히며 튈 수 있어요. 헛돌 때도 나사를 조금 더 돌릴 수 있어요. 같은 나사를 다시 쓰려고 방향을 바꾸어 풀고, 이때의 저항은 조일 때의 절반으로 정했어요.' });
    const m4 = [
      '나무를 반으로 잘랐어요. 손은 그리지 않았고, 미리 뚫은 구멍을 나사만큼 크게 그렸어요. 나무에 생긴 나사 자국은 뺐어요.',
      '앞쪽 몸통과 숫자 고리의 일부, 구슬을 잡는 벽의 바깥쪽을 잘랐어요. 누름판 속 나사산은 뺐어요. 초록 막대는 나사를 조인 가장 큰 힘이며, 풀 때의 힘이 아니에요.',
      '고리 기어의 바닥이 구슬을 미는 힘은 화살표에서 뺐어요. 구슬이 바닥에서 떨어지면 그 힘은 0이 돼요. 헛돌 때는 순간마다 바뀌는 비탈과 벽의 힘을 숨겼어요.',
      '뒤쪽의 모터와 벽을 빼고 봤어요. 정상적으로 돌 때 고리 기어는 구슬에 잡혀 있어요.'
    ];
    out.push({ label: '메모', value: m4[stage]! });
    return out;
  };

  const views = [
    { pos: [0.02, 2.15, 4.75] as [number, number, number], target: [0.06, 1.48, 0] as [number, number, number] },
    { pos: [0.15, 2.45, 5.85] as [number, number, number], target: [0, 1.52, 0.1] as [number, number, number] },
    { pos: [-0.46, 2.616, 2.829] as [number, number, number], target: [-0.46, 1.936, 0.879] as [number, number, number] },
    { pos: [0.1, 1.95, 4.75] as [number, number, number], target: [0, 1.6, 1.0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '나사 조이기', hint: '나사가 멈춘 뒤에는 드릴 속이 헛돌아요. 숫자를 낮추면 나사가 덜 들어간 채 서는지 보세요.', view: views[0]! },
      { id: 'spring', label: '용수철과 숫자', hint: '숫자를 바꾸면 주황 누름판이 움직여요. 초록 막대가 빨간 선에 닿을 때 고리 기어를 보세요.', view: views[1]! },
      { id: 'ball', label: '구슬과 비탈', hint: '비탈이 구슬을 오른쪽으로 밀어요. 구슬이 넘어갈 때 돌기에 닿은 채 오르내리는 것을 보세요.', view: views[2]! },
      { id: 'gear', label: '기어가 헛도는 까닭', hint: '처음에는 파란 고리가 멈춰 있어요. 헛돌 때 초록 캐리어와 파란 고리를 비교해 보세요.', view: views[3]! }
    ],
    setStage,
    controls: [{ id: 'level', label: '숫자 고리', min: 1, max: 10, step: 1, value: 5 }],
    presets: [
      { label: '낮게', values: { level: 2 } },
      { label: '가운데', values: { level: 5 } },
      { label: '높게', values: { level: 10 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'level') return;
      manual = true;
      level = Math.max(1, Math.min(10, Math.round(v)));
      applyLevel();
      apply();
    },
    resetControls(): void {
      manual = false;
      level = 5;
      applyLevel();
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
      digitTex?.dispose();
      for (const gg of geos) gg.dispose();
      tagRoot.traverse((o) => {
        const sp = o as THREE.Sprite;
        if (sp.isSprite === true) sp.material.map?.dispose();
      });
    }
  };
}
