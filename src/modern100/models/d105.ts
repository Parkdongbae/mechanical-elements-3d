// 105 캡슐 커피 기계 — 손잡이를 내리면 크랭크와 연결 막대가 캡슐 집을 앞으로 밀어 캡슐을 누르고 칼날이 뒷면을 뚫는다.
// 펌프가 물통의 물을 히터로 보내 뜨거운 물이 캡슐을 지나고, 부푼 은박이 피라미드 판에 찢어져 커피가 나온다.
// 설계표 docs/modern100-sheets/105.md · 식은 kit/k105.ts. 옆에서 본 단면(가까운 옆판·윗덮개를 떼고, 캡슐 집·캡슐·컵·물통·히터·관은 z 0.10 에서 반으로 잘랐다).
// 자동 움직임은 시각 t 만의 닫힌 식(T = 20 초). 조작(손잡이)은 모든 단계에서, 정지 중에도 바로 그려진다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic, rubber } from '../../models/materials';
import { extrude, lathe, merge, mesh, shapeFrom, sweepPlanar, type V2 } from '../../models/parts/geom';
import { boxGeo, boxMesh, cylGeo, named, splitZ } from '../kit/k001b';
import { MdTone } from '../sound';
import type { ModernModel } from '../types';
import * as K from '../kit/k105';

const CUT = 0xf2c79b; // 잘린 면 살구색
const DEG = K.DEG;
const Z0 = 0.1; // 속 부품의 가운데 z (여기서 반으로 자른다)
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────────── 모양 도우미 ─────────────
type Poly = [number, number][];
const rect = (x0: number, x1: number, y0: number, y1: number): Poly => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1]
];

/** 단면을 반시계로 바로잡고 첫 점을 끝에 붙인다 */
function closedSec(sec: V2[]): V2[] {
  let area = 0;
  for (let i = 0; i < sec.length; i++) {
    const a = sec[i]!;
    const b = sec[(i + 1) % sec.length]!;
    area += a[0] * b[1] - b[0] * a[1];
  }
  const s = area < 0 ? [...sec].reverse() : [...sec];
  const f = s[0]!;
  const l = s[s.length - 1]!;
  if (Math.hypot(f[0] - l[0], f[1] - l[1]) > 1e-9) s.push([f[0], f[1]]);
  return s;
}

interface LatheOpts {
  open?: boolean;
  half?: boolean;
  segs?: number;
}
/** 단면 (r, x) → 축이 x 방향(높이 ay, z z0)인 회전체. half 면 z ≤ z0 반쪽 */
function latheX(sec: V2[], ay: number, o: LatheOpts = {}): THREE.BufferGeometry {
  const half = o.half !== false;
  const s = o.open === true ? sec : closedSec(sec);
  const geo = lathe(s, o.segs ?? 40, half ? Math.PI / 2 : 0, half ? Math.PI : Math.PI * 2);
  geo.rotateZ(-Math.PI / 2);
  geo.translate(0, ay, Z0);
  return geo;
}

/** 단면 (r, y) → 축이 y 방향인 반쪽 회전체(컵) */
function latheY(sec: V2[], cx: number, segs = 40): THREE.BufferGeometry {
  const geo = lathe(closedSec(sec), segs, Math.PI / 2, Math.PI);
  geo.translate(cx, 0, Z0);
  return geo;
}

/** 자른 면(z 0.10)에 얹는 얇은 판 모양들 */
function capGeo(polys: Poly[], z = Z0): THREE.BufferGeometry {
  return merge(
    polys.map((p) => {
      const geo = extrude(shapeFrom(p), 0.004, 0, 2);
      geo.translate(0, 0, z + 0.002);
      return geo;
    })
  );
}

function addCut(parent: THREE.Object3D, name: string, polys: Poly[], mat: THREE.Material, z = Z0): THREE.Mesh {
  const m = named(mesh(capGeo(polys, z), mat), name);
  m.castShadow = false;
  parent.add(m);
  return m;
}

/** 단면 (r, x) 의 위·아래 두 쪽을 (x, y) 판으로(회전축 높이 ay) */
function mirrorPolys(sec: V2[], ay: number): Poly[] {
  return [sec.map(([r, x]) => [x, ay + r] as [number, number]), sec.map(([r, x]) => [x, ay - r] as [number, number])];
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tipMesh(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

// 반쪽 관(z ≤ 0.10 쪽 반원 고리)과 그 잘린 면
function halfPipeProfile(rIn: number, rOut: number, n = 12): V2[] {
  const pts: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI + (Math.PI * i) / n;
    pts.push([rOut * Math.cos(a), rOut * Math.sin(a)]);
  }
  for (let i = n; i >= 0; i--) {
    const a = -Math.PI + (Math.PI * i) / n;
    pts.push([rIn * Math.cos(a), rIn * Math.sin(a)]);
  }
  return pts;
}

/** 경로의 왼쪽으로 o0 ~ o1 떨어진 띠(관의 잘린 면). z 평면에서 +z 를 향한다 */
function ribbonGeo(path: V2[], o0: number, o1: number, z: number): THREE.BufferGeometry {
  const nrm = (i: number): V2 => {
    const p = path[Math.max(0, i - 1)]!;
    const q = path[Math.min(path.length - 1, i + 1)]!;
    const tx = q[0] - p[0];
    const ty = q[1] - p[1];
    const l = Math.hypot(tx, ty) || 1;
    return [-ty / l, tx / l];
  };
  const pos: number[] = [];
  const tri = (a: V2, b: V2, c: V2): void => {
    const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const t = cr >= 0 ? [a, b, c] : [a, c, b];
    for (const p of t) pos.push(p[0], p[1], z);
  };
  const off = (p: V2, n: V2, o: number): V2 => [p[0] + n[0] * o, p[1] + n[1] * o];
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i]!;
    const b = path[i + 1]!;
    const na = nrm(i);
    const nb = nrm(i + 1);
    const a0 = off(a, na, o0);
    const a1 = off(a, na, o1);
    const b0 = off(b, nb, o0);
    const b1 = off(b, nb, o1);
    tri(a0, a1, b1);
    tri(a0, b1, b0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nn: number[] = [];
  for (let i = 0; i < pos.length / 3; i++) nn.push(0, 0, 1);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
  return g;
}

const PIPE_IN = 0.024;
const PIPE_OUT = 0.03;
function addHalfPipe(parent: THREE.Object3D, name: string, path: V2[], mat: THREE.Material, matCut: THREE.Material): void {
  const body = sweepPlanar(path, halfPipeProfile(PIPE_IN, PIPE_OUT), false, true);
  body.translate(0, 0, Z0);
  parent.add(named(mesh(body, mat), name));
  const cap = named(mesh(merge([ribbonGeo(path, PIPE_IN, PIPE_OUT, Z0 + 0.002), ribbonGeo(path, -PIPE_OUT, -PIPE_IN, Z0 + 0.002)]), matCut), `${name}Cut`);
  cap.castShadow = false;
  parent.add(cap);
}

/** 매 프레임 모양이 바뀌는 반쪽 호스(미리 만든 버퍼의 위치만 고친다) */
function makeHose(mat: THREE.Material, matCut: THREE.Material): { body: THREE.Mesh; cut: THREE.Mesh; update(pts: K.P2[]): void } {
  const NS = K.HOSE_N + 1;
  const N = 8;
  const M = 2 * (N + 1);
  const pos = new Float32Array(NS * M * 3);
  const idx: number[] = [];
  for (let i = 0; i + 1 < NS; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * M + j;
      const b = i * M + ((j + 1) % M);
      const c = (i + 1) * M + ((j + 1) % M);
      const d = (i + 1) * M + j;
      idx.push(a, b, c, a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  // 잘린 면: 지나는 자리마다 4점(바깥 −, 안 −, 안 +, 바깥 +)
  const cpos = new Float32Array(NS * 4 * 3);
  const cidx: number[] = [];
  for (let i = 0; i + 1 < NS; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    cidx.push(a, a + 1, b + 1, a, b + 1, b, a + 2, a + 3, b + 3, a + 2, b + 3, b + 2);
  }
  const cgeo = new THREE.BufferGeometry();
  cgeo.setAttribute('position', new THREE.BufferAttribute(cpos, 3));
  cgeo.setIndex(cidx);
  const cn = new Float32Array(NS * 4 * 3);
  for (let i = 0; i < NS * 4; i++) cn[i * 3 + 2] = 1;
  cgeo.setAttribute('normal', new THREE.BufferAttribute(cn, 3));
  const m1 = mat.clone();
  m1.side = THREE.DoubleSide;
  const m2 = matCut.clone();
  m2.side = THREE.DoubleSide;
  const body = named(mesh(geo, m1), 'hose');
  const cut = named(mesh(cgeo, m2), 'hoseCut');
  cut.castShadow = false;
  body.frustumCulled = false;
  cut.frustumCulled = false;
  const update = (pts: K.P2[]): void => {
    for (let i = 0; i < NS; i++) {
      const p = pts[i]!;
      const q0 = pts[Math.max(0, i - 1)]!;
      const q1 = pts[Math.min(NS - 1, i + 1)]!;
      const tx = q1[0] - q0[0];
      const ty = q1[1] - q0[1];
      const l = Math.hypot(tx, ty) || 1;
      const nx = -ty / l;
      const ny = tx / l;
      for (let k = 0; k <= N; k++) {
        const a = -Math.PI + (Math.PI * k) / N;
        const co = Math.cos(a);
        const si = Math.sin(a);
        let o = (i * M + k) * 3;
        pos[o] = p[0] + PIPE_OUT * co * nx;
        pos[o + 1] = p[1] + PIPE_OUT * co * ny;
        pos[o + 2] = Z0 + PIPE_OUT * si;
        o = (i * M + (M - 1 - k)) * 3;
        pos[o] = p[0] + PIPE_IN * co * nx;
        pos[o + 1] = p[1] + PIPE_IN * co * ny;
        pos[o + 2] = Z0 + PIPE_IN * si;
      }
      const c = i * 12;
      const put = (s: number, off: number): void => {
        cpos[c + s * 3] = p[0] + nx * off;
        cpos[c + s * 3 + 1] = p[1] + ny * off;
        cpos[c + s * 3 + 2] = Z0 + 0.002;
      };
      put(0, -PIPE_OUT);
      put(1, -PIPE_IN);
      put(2, PIPE_IN);
      put(3, PIPE_OUT);
    }
    geo.getAttribute('position').needsUpdate = true;
    geo.computeVertexNormals();
    cgeo.getAttribute('position').needsUpdate = true;
  };
  update(K.hosePts(0.5, K.HOSE_N));
  return { body, cut, update };
}

/** 컵 안의 커피: 높이가 바뀌는 반쪽(벽을 따라 반지름이 변한다). 미리 만든 버퍼의 위치만 고친다 */
const CUP_CX = 1.32;
const cupRin = (y: number): number => 0.138 + ((y - 0.372) / (0.8 - 0.372)) * 0.04 - 0.002;
function makeCoffee(mat: THREE.Material): { m: THREE.Mesh; set(yTop: number): void } {
  const NR = 8;
  const NA = 16;
  const ring = NA + 1;
  const nv = (NR + 1) * ring + (ring + 1) + (NR + 1) * 2;
  const pos = new Float32Array(nv * 3);
  const idx: number[] = [];
  // 옆면
  for (let j = 0; j < NR; j++) {
    for (let a = 0; a < NA; a++) {
      const p = j * ring + a;
      idx.push(p, p + 1, p + ring + 1, p, p + ring + 1, p + ring);
    }
  }
  // 윗면(부채)
  const top0 = (NR + 1) * ring;
  for (let a = 0; a < NA; a++) idx.push(top0, top0 + 1 + a, top0 + 2 + a);
  // 자른 면
  const cut0 = top0 + ring + 1;
  for (let j = 0; j < NR; j++) idx.push(cut0 + j * 2, cut0 + j * 2 + 1, cut0 + j * 2 + 3, cut0 + j * 2, cut0 + j * 2 + 3, cut0 + j * 2 + 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const m2 = mat.clone();
  m2.side = THREE.DoubleSide;
  const m = named(mesh(geo, m2), 'coffee');
  m.frustumCulled = false;
  m.castShadow = false;
  const set = (yTop: number): void => {
    const y0 = 0.372;
    const h = Math.max(0.002, yTop - y0);
    for (let j = 0; j <= NR; j++) {
      const y = y0 + (h * j) / NR;
      const r = cupRin(y);
      for (let a = 0; a <= NA; a++) {
        const ph = Math.PI / 2 + (Math.PI * a) / NA;
        const o = (j * ring + a) * 3;
        pos[o] = CUP_CX + r * Math.sin(ph);
        pos[o + 1] = y;
        pos[o + 2] = Z0 + r * Math.cos(ph);
      }
    }
    const rt = cupRin(y0 + h);
    let o = top0 * 3;
    pos[o] = CUP_CX;
    pos[o + 1] = y0 + h;
    pos[o + 2] = Z0;
    for (let a = 0; a <= NA; a++) {
      const ph = Math.PI / 2 + (Math.PI * a) / NA;
      o = (top0 + 1 + a) * 3;
      pos[o] = CUP_CX + rt * Math.sin(ph);
      pos[o + 1] = y0 + h;
      pos[o + 2] = Z0 + rt * Math.cos(ph);
    }
    for (let j = 0; j <= NR; j++) {
      const y = y0 + (h * j) / NR;
      const r = cupRin(y);
      o = (cut0 + j * 2) * 3;
      pos[o] = CUP_CX - r;
      pos[o + 1] = y;
      pos[o + 2] = Z0 + 0.002;
      o += 3;
      pos[o] = CUP_CX + r;
      pos[o + 1] = y;
      pos[o + 2] = Z0 + 0.002;
    }
    geo.getAttribute('position').needsUpdate = true;
    geo.computeVertexNormals();
  };
  set(0.4);
  return { m, set };
}

// ───────────── 화살표 ─────────────
interface Arrow {
  grp: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}
function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.014, 0.014, 1, 12);
  barG.rotateZ(-Math.PI / 2);
  barG.translate(0.5, 0, 0);
  const headG = new THREE.ConeGeometry(0.04, 0.09, 16);
  headG.rotateZ(-Math.PI / 2);
  headG.translate(0.045, 0, 0);
  const bar = named(mesh(barG, m), 'bar');
  const head = named(mesh(headG, m), 'head');
  for (const o of [bar, head]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
  }
  grp.add(bar, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  const a = { grp, bar, head };
  setArrowLen(a, 0.35);
  return a;
}
function setArrowLen(a: { bar: THREE.Mesh; head: THREE.Mesh }, len: number): void {
  const l = Math.max(0.01, len - 0.09);
  a.bar.scale.x = l;
  a.head.position.x = l;
}

// ───────────── 캡슐 한 개(새것·쓴 것 같은 모양) ─────────────
interface Capsule {
  g: THREE.Group;
  mats: THREE.Material[];
  foil: THREE.Mesh;
  torn: THREE.Group;
  holes: THREE.Mesh;
  tipBody: THREE.Mesh;
  tipFoil: THREE.Mesh;
}

const FOIL_X = 0.8599;
const TORN_PRESSED = 0.0133;
const PYR_BASE = 0.8902;
const PYR_TIP = 0.8702;
const PYR_R = 0.09;

function buildCapsule(name: string, tag0: string): Capsule {
  const g = named(new THREE.Group(), name);
  const mats: THREE.Material[] = [];
  const mk = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const matShell = mk(paint(0x2a9d8f, { grain: false }));
  const matPowder = mk(paint(0x5a3a22, { grain: false, roughness: 0.9 }));
  const matFoil = mk(paint(0xd8dde2, { grain: false, metalness: 0.5, roughness: 0.3 }));
  matFoil.side = THREE.DoubleSide;
  const matCutShell = mk(paint(CUT, { roughness: 0.6, grain: false }));
  const matCutPowder = mk(paint(0x4a2f1a, { roughness: 0.95, grain: false }));
  const matHole = mk(paint(0x27313a, { grain: false }));

  // 껍데기(두께 .008) — 단면 (r, x)
  const shellSec: V2[] = [
    [0, K.CAP_BACK],
    [0.105, K.CAP_BACK],
    [0.165, K.CAP_FRONT],
    [0.205, K.CAP_FRONT],
    [0.205, K.CAP_RIM_FRONT],
    [0.157, K.CAP_RIM_FRONT],
    [0.157, K.CAP_FRONT],
    [0.097, K.CAP_BACK + 0.008],
    [0, K.CAP_BACK + 0.008]
  ];
  g.add(named(mesh(latheX(shellSec, 1.8), matShell), `${name}Shell`));
  const powderSec: V2[] = [
    [0, K.CAP_BACK + 0.008],
    [0.097, K.CAP_BACK + 0.008],
    [0.155, 0.845],
    [0, 0.845]
  ];
  g.add(named(mesh(latheX(powderSec, 1.8), matPowder), `${name}Powder`));
  addCut(g, `${name}ShellCut`, mirrorPolys(shellSec, 1.8), matCutShell, Z0 + 0.0005);
  addCut(g, `${name}PowderCut`, mirrorPolys(powderSec, 1.8), matCutPowder, Z0 + 0.0005);

  // 뒷면의 칼날 구멍(뚫린 뒤에만): 위쪽 칼날 자리 y 1.86
  const holes = named(mesh(boxGeo(K.CAP_BACK, K.CAP_BACK + 0.008, 1.845, 1.875, Z0 + 0.0045, Z0 + 0.005), matHole), `${name}Holes`);
  holes.castShadow = false;
  g.add(holes);

  // 앞 은박(압력에 부푼다): 단면 (r, h) 가 x 로 h 만큼 나온다. scale.x = 부푼 높이
  const foil = named(mesh(latheX([[0, 1], [0.125, 1], [0.157, 0]], 1.8, { open: true }), matFoil), `${name}Foil`);
  foil.position.x = FOIL_X;
  foil.castShadow = false;
  g.add(foil);

  // 찢어진 은박: 가운데와 피라미드 자리에 사각 구멍(반쪽이라 보이는 4곳)
  const torn = named(new THREE.Group(), `${name}TornFoil`);
  torn.position.x = FOIL_X;
  {
    const skirt = named(mesh(latheX([[0.125, 1], [0.157, 0]], 1.8, { open: true }), matFoil), `${name}TornSkirt`);
    skirt.castShadow = false;
    torn.add(skirt);
    const sh = new THREE.Shape();
    sh.absarc(0, 0, 0.125, 0, Math.PI * 2, false);
    const sq = (u: number, v: number): THREE.Path => {
      const p = new THREE.Path();
      const h = 0.006;
      p.moveTo(u - h, v - h);
      p.lineTo(u - h, v + h);
      p.lineTo(u + h, v + h);
      p.lineTo(u + h, v - h);
      p.closePath();
      return p;
    };
    sh.holes.push(sq(0, 0));
    for (let k = 0; k < 6; k++) {
      const a = k * 60 * DEG;
      sh.holes.push(sq(-PYR_R * Math.cos(a), PYR_R * Math.sin(a)));
    }
    const t = 0.15;
    const geo = extrude(sh, t, 0, 24);
    geo.rotateY(Math.PI / 2);
    const parts = splitZ(geo);
    const far = parts.far;
    if (far) {
      far.translate(1 - t / 2, 1.8, Z0);
      torn.add(named(mesh(far, matFoil), `${name}TornPlate`));
    }
  }
  g.add(torn);

  // 지시선이 닿을 자리(캡슐을 따라간다)
  const tipBody = tipMesh(`tip_${tag0}Body`, g, 0.7, 1.8, Z0 + 0.0055);
  const tipFoil = tipMesh(`tip_${tag0}Foil`, g, K.CAP_RIM_FRONT, 1.93, Z0);
  // 껍데기 아래쪽 잘린 면(x 0.70 에서 바깥 반지름 0.133 → y 1.667)
  tipMesh(`tip_${tag0}Shell`, g, 0.7, 1.672, Z0 + 0.0055);
  return { g, mats, foil, torn, holes, tipBody, tipFoil };
}

function setOpacity(c: Capsule, op: number): void {
  const t = op < 0.999;
  for (const m of c.mats) {
    m.transparent = t;
    m.opacity = op;
  }
}

export default function buildD105(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matDark = paint(0x3b4248, { grain: false });
  const matGray = paint(0x5d666e, { grain: false });
  const matCut = paint(CUT, { roughness: 0.6, grain: false });
  const matTank = paint(0xdfe5ea, { grain: false });
  const matWater = paint(0x8cc4ef, { grain: false, roughness: 0.25 });
  const matPump = paint(0x6a7480, { grain: false });
  const matHeater = paint(0xa64b2a, { grain: false });
  const matHeaterIn = paint(0x6a2f1a, { grain: false });
  matHeaterIn.side = THREE.FrontSide;
  const matBand = paint(0xe0702a, { grain: false });
  matBand.emissive.set(0xff6a20);
  matBand.emissiveIntensity = 0;
  const matPipe = paint(0xeef2f4, { grain: false });
  const matSilver = paint(0xc9d0d6, { grain: false, metalness: 0.5, roughness: 0.3 });
  const matHub = paint(0x8a96a0, { grain: false, metalness: 0.4 });
  const matLink = paint(0x8a96a0, { grain: false, metalness: 0.4 });
  const matRubber = rubber({ color: 0x27313a });
  const matCage = paint(0xb8c2c8, { grain: false, metalness: 0.5, roughness: 0.35 });
  const matBlade = paint(0x5a646c, { grain: false, metalness: 0.5 });
  const matPlate = paint(0x8a96a0, { grain: false, metalness: 0.4 });
  const matPyr = paint(0x5a646c, { grain: false, metalness: 0.4 });
  const matTab = paint(0xf08c1e, { grain: false });
  const matGreen = plastic(0x3aa55a);
  const matBin = paint(0x6a7480, { grain: false });
  const matTray = paint(0x5d666e, { grain: false });
  const matCup = paint(0xf4f1ea, { grain: false });
  const matCoffee = paint(0x7a4a2a, { grain: false, roughness: 0.2 });
  const matSlot = paint(0x27313a, { grain: false });
  const matColor = (c: number): THREE.MeshStandardMaterial => glow(c, 0.9);

  const staticG = g;

  // ═════════ 몸통 ═════════
  const put = (name: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: THREE.Material, parent: THREE.Object3D = staticG): THREE.Mesh => {
    const b = boxMesh(x0, x1, y0, y1, z0, z1, m, name);
    parent.add(b);
    return b;
  };
  put('bodyBase', -1.9, 1.6, 0.18, 0.3, -0.2, 0.45, matDark);
  // 먼 쪽 옆판은 뒷벽과 앞 기둥 사이에 끼운다(모서리에서 서로 묻히지 않게)
  put('bodyBack', -1.86, 0.95, 0.3, 2.2, -0.2, -0.17, matGray);
  put('bodyRear', -1.9, -1.86, 0.3, 2.2, -0.2, 0.45, matDark);
  put('bodyTop', -1.25, -0.8, 2.1, 2.2, -0.17, 0.45, matDark);
  put('bodyFrontLow', 0.95, 1.1, 0.3, 1.7, -0.2, 0.45, matDark);
  put('bodyFrontBand', 0.95, 1.1, 1.7, 1.78, -0.2, 0.07, matDark); // 꼭지가 지나는 홈(가까운 쪽이 트였다)
  put('bodyFrontHigh', 0.95, 1.1, 1.78, 2.2, -0.2, 0.45, matDark);
  addCut(staticG, 'bodyCut', [rect(-1.9, 1.6, 0.18, 0.3), rect(-1.9, -1.86, 0.3, 2.2), rect(-1.25, -0.8, 2.1, 2.2), rect(0.95, 1.1, 0.3, 1.7), rect(0.95, 1.1, 1.78, 2.2)], matCut, 0.45);

  // ═════════ 물통(반쪽) ═════════
  const tankG = named(new THREE.Group(), 'tank');
  g.add(tankG);
  put('tankBack', -1.85, -1.25, 0.4, 2.3, -0.15, -0.13, matTank, tankG);
  put('tankLeft', -1.85, -1.83, 0.4, 2.3, -0.13, Z0, matTank, tankG);
  put('tankRightLow', -1.27, -1.25, 0.42, 0.68, -0.13, Z0, matTank, tankG);
  put('tankRightHigh', -1.27, -1.25, 0.72, 2.3, -0.13, Z0, matTank, tankG);
  put('tankBottom', -1.83, -1.27, 0.4, 0.42, -0.13, Z0, matTank, tankG);
  put('tankLid', -1.85, -1.25, 2.3, 2.34, -0.15, Z0, matTank, tankG);
  addCut(tankG, 'tankCut', [rect(-1.85, -1.83, 0.4, 2.3), rect(-1.27, -1.25, 0.42, 0.68), rect(-1.27, -1.25, 0.72, 2.3), rect(-1.83, -1.27, 0.4, 0.42), rect(-1.85, -1.25, 2.3, 2.34)], matCut);
  const waterG = named(new THREE.Group(), 'water');
  waterG.position.y = 0.42;
  tankG.add(waterG);
  {
    const wb = named(mesh(boxGeo(-1.83, -1.27, 0, 1, -0.13, Z0), matWater), 'waterBody');
    wb.castShadow = false;
    const wc = named(mesh(boxGeo(-1.83, -1.27, 0, 1, Z0, Z0 + 0.003), matWater), 'waterCut');
    wc.castShadow = false;
    waterG.add(wb, wc);
  }
  tipMesh('tip_tank', tankG, -1.55, 1.6, Z0 + 0.0035);

  // ═════════ 펌프 ═════════
  put('pumpLegA', -1.0, -0.96, 0.3, 0.55, 0.0, 0.2, matPump);
  put('pumpLegB', -0.74, -0.7, 0.3, 0.55, 0.0, 0.2, matPump);
  const pumpG = named(new THREE.Group(), 'pumpBody');
  g.add(pumpG);
  // 집에서 쓰는 캡슐 기계는 흔히 진동 펌프다(도는 날개가 없다). 켜지면 몸통이 떨리는 것으로만 나타낸다.
  put('pump', -1.05, -0.65, 0.55, 0.85, -0.05, 0.25, matPump, pumpG);
  tipMesh('tip_pump', pumpG, -0.85, 0.85, Z0);

  // ═════════ 히터(반쪽) ═════════
  const AYH = 1.125;
  const heaterG = named(new THREE.Group(), 'heater');
  g.add(heaterG);
  const heaterSec: V2[] = [
    [0, -0.45],
    [0.175, -0.45],
    [0.175, 0.05],
    [0, 0.05],
    [0, 0.03],
    [0.145, 0.03],
    [0.145, -0.43],
    [0, -0.43]
  ];
  heaterG.add(named(mesh(latheX(heaterSec, AYH, { segs: 48 }), matHeater), 'heaterShell'));
  {
    const bands: THREE.BufferGeometry[] = [];
    for (const x0 of [-0.4, -0.12, -0.02]) bands.push(latheX([[0.175, x0], [0.181, x0], [0.181, x0 + 0.04], [0.175, x0 + 0.04]], AYH, { segs: 48 }));
    heaterG.add(named(mesh(merge(bands), matBand), 'heaterBands'));
  }
  addCut(
    heaterG,
    'heaterCut',
    [rect(-0.45, -0.225, 1.27, 1.3), rect(-0.175, 0.05, 1.27, 1.3), rect(-0.45, 0.05, 0.95, 0.98), rect(-0.45, -0.43, 0.98, 1.075), rect(-0.45, -0.43, 1.125, 1.27), rect(0.03, 0.05, 0.98, 1.27)],
    matCut
  );
  put('heaterPostA', -0.42, -0.38, 0.3, 0.95, 0.0, 0.2, matGray);
  put('heaterPostB', -0.02, 0.02, 0.3, 0.95, 0.0, 0.2, matGray);
  tipMesh('tip_heater', heaterG, -0.1, 0.965, Z0 + 0.005);

  // ═════════ 관(반쪽) ═════════
  const pipeG = named(new THREE.Group(), 'pipes');
  g.add(pipeG);
  addHalfPipe(pipeG, 'tubeTank', K.TUBE1, matPipe, matCut);
  addHalfPipe(pipeG, 'tubePump', K.TUBE2, matPipe, matCut);
  addHalfPipe(pipeG, 'riser', K.RISER, matPipe, matCut);
  addHalfPipe(pipeG, 'spout', K.SPOUT, matPlate, matCut);
  const hose = makeHose(matPipe, matCut);
  g.add(hose.body, hose.cut);

  // ═════════ 손잡이 받침·멈춤 ═════════
  put('cheek', -0.65, -0.45, 2.1, 2.32, -0.1, -0.06, matGray);
  put('cheekJoint', -0.8, -0.65, 2.1, 2.2, -0.1, -0.06, matGray);
  put('stopArm', -0.42, -0.32, 2.14, 2.26, -0.17, 0.05, matGray);
  g.add(named(mesh(cylGeo('y', 0.02, 2.26, 2.3005, K.STOP_X, 0.02, 16), matRubber), 'stopRubber'));
  tipMesh('tip_stop', g, K.STOP_X, 2.28, 0.04);

  // ═════════ 손잡이와 크랭크(축 O 둘레로 한 몸으로 돈다) ═════════
  const handleG = named(new THREE.Group(), 'handle');
  handleG.position.set(K.O[0], K.O[1], Z0);
  g.add(handleG);
  handleG.add(named(mesh(cylGeo('z', 0.07, -0.12, 0.12, 0, 0, 28), matHub), 'handleHub'));
  handleG.add(named(mesh(cylGeo('z', 0.025, -0.16, 0.14, 0, 0, 16), matHub), 'handleAxle'));
  handleG.add(named(mesh(boxGeo(0.0, 1.0, 0.06, 0.14, -0.12, 0.12), matSilver), 'handleBar'));
  handleG.add(named(mesh(cylGeo('z', 0.04, -0.12, 0.12, 1.0, 0.1, 20), matSilver), 'handleEnd'));
  const crankG = named(new THREE.Group(), 'crank');
  crankG.rotation.z = K.TH0;
  handleG.add(crankG);
  crankG.add(named(mesh(boxGeo(0, K.R_CR, -0.025, 0.025, -0.04, 0.0), matLink), 'crankBar'));
  crankG.add(named(mesh(cylGeo('z', 0.035, -0.04, 0.0, K.R_CR, 0, 20), matLink), 'crankBoss'));
  crankG.add(named(mesh(cylGeo('z', 0.02, -0.045, 0.045, K.R_CR, 0, 14), matHub), 'crankPin'));
  tipMesh('tip_handle', handleG, 0.5, 0.1, 0.12 + 0.0005);
  tipMesh('tip_crank', crankG, 0.13, 0, 0.0005);

  // 연결 막대(양 끝 핀)
  const couplerG = named(new THREE.Group(), 'coupler');
  g.add(couplerG);
  couplerG.add(named(mesh(boxGeo(0, K.L_CP, -0.025, 0.025, 0, 0.04), matLink), 'couplerBar'));
  couplerG.add(named(mesh(cylGeo('z', 0.03, 0, 0.04, 0, 0, 20), matLink), 'couplerBossK'));
  couplerG.add(named(mesh(cylGeo('z', 0.03, 0, 0.04, K.L_CP, 0, 20), matLink), 'couplerBossP'));
  tipMesh('tip_coupler', couplerG, 0.4, 0, 0.0405);

  // ═════════ 레일 ═════════
  put('rail', -0.15, 0.84, 1.78, 1.82, -0.17, -0.15, matHub); // 옆판과 같은 색이면 보이지 않아 밝게

  // ═════════ 캡슐 집(반쪽, 레일을 따라 앞뒤로만) ═════════
  const cageG = named(new THREE.Group(), 'cage');
  g.add(cageG);
  const cageSec: V2[] = [
    [0, 0.1],
    [0.24, 0.1],
    [0.24, 0.45],
    [0.17, 0.45],
    [0.115, 0.15],
    [0, 0.15]
  ];
  cageG.add(named(mesh(latheX(cageSec, 1.8, { segs: 48 }), matCage), 'cageBody'));
  {
    // 잘린 면: 뒤판(물이 지나는 홈 포함) · 통 위아래 벽 · 받침(요크)
    const L: Poly = [[0.1, 1.56], [0.15, 1.56], [0.15, 1.835], [0.14, 1.835], [0.14, 1.6], [0.11, 1.6], [0.11, 1.605], [0.1, 1.605]];
    const U: Poly = [[0.1, 1.635], [0.11, 1.635], [0.11, 1.865], [0.15, 1.865], [0.15, 2.04], [0.1, 2.04]];
    const upper: Poly = [[0.15, 2.04], [0.45, 2.04], [0.45, 1.97], [0.15, 1.915]];
    const lower: Poly = [[0.15, 1.56], [0.45, 1.56], [0.45, 1.63], [0.15, 1.685]];
    addCut(cageG, 'cageCut', [L, U, upper, lower, rect(0, 0.1, 1.775, 1.825)], matCut);
    // 홈 바닥(어두운 면): 자른 면보다 조금 뒤에 둔다
    const slotG = merge([boxGeo(0.11, 0.14, 1.6, 1.865, Z0 - 0.0005, Z0 + 0.0008), boxGeo(0.1, 0.11, 1.605, 1.635, Z0 - 0.0005, Z0 + 0.0008), boxGeo(0.14, 0.15, 1.835, 1.865, Z0 - 0.0005, Z0 + 0.0008)]);
    const slot = named(mesh(slotG, matSlot), 'cageSlot');
    slot.castShadow = false;
    cageG.add(slot);
  }
  cageG.add(named(mesh(boxGeo(0, 0.1, 1.775, 1.825, 0.05, Z0), matCage), 'cageYoke'));
  cageG.add(named(mesh(cylGeo('z', 0.02, 0.055, 0.145, 0, 1.8, 14), matHub), 'cagePin'));
  cageG.add(named(mesh(boxGeo(0.15, 0.4, 1.77, 1.83, -0.15, -0.13), matCage), 'cageFoot'));
  // 물이 들어오는 짧은 관(반쪽)
  cageG.add(named(mesh(latheX([[0.024, 0.05], [0.03, 0.05], [0.03, 0.1], [0.024, 0.1]], 1.62, { segs: 16 }), matPipe), 'waterPort'));
  addCut(cageG, 'waterPortCut', [rect(0.05, 0.1, 1.59, 1.596), rect(0.05, 0.1, 1.644, 1.65)], matCut);
  // 칼날: 위쪽(캡슐 가운데 높이) 하나와 아래 먼 쪽 하나(반쪽이라 이 둘만 보인다)
  {
    const bladeGeo = (): THREE.BufferGeometry => {
      const c = new THREE.ConeGeometry(0.014, 0.045, 3);
      c.rotateZ(-Math.PI / 2);
      return c;
    };
    const a = bladeGeo();
    a.translate(0.15 + 0.0225, 1.86, Z0);
    const b = bladeGeo();
    b.translate(0.15 + 0.0225, 1.77, Z0 - 0.052);
    cageG.add(named(mesh(merge([a, b]), matBlade), 'blades'));
  }
  tipMesh('tip_cage', cageG, 0.3, 2.01, Z0 + 0.0055);
  tipMesh('tip_blade', cageG, 0.185, 1.86, Z0 + 0.012);

  // ═════════ 받침 턱(양쪽으로 벌어진다) ═════════
  // 받침 턱은 판 받침 고리 앞면(x 0.8602)에 붙어 z 로 미끄러진다. 캡슐 아래를 가로지르는 막대는 두지 않는다
  // (떨어지는 캡슐 테 x 0.8482~0.8602 가 지나는 자리라서). 닫힘 z 0.10 ± 0.12, 열림 ± 0.225(테 반지름 0.205 밖).
  const tabN = named(new THREE.Group(), 'tabNear');
  const tabF = named(new THREE.Group(), 'tabFar');
  g.add(tabN, tabF);
  tabN.add(named(mesh(boxGeo(0.8492, 0.8602, 1.592, 1.624, -0.015, 0.015), matTab), 'tabNearBlock'));
  tabF.add(named(mesh(boxGeo(0.8492, 0.8602, 1.592, 1.624, -0.015, 0.015), matTab), 'tabFarBlock'));

  // ═════════ 피라미드 판과 판 받침 고리(반쪽) ═════════
  const plateSec: V2[] = [
    [0, 0.92],
    [0.22, 0.92],
    [0.22, K.CAP_RIM_FRONT],
    [0.17, K.CAP_RIM_FRONT],
    [0.17, PYR_BASE],
    [0, PYR_BASE]
  ];
  g.add(named(mesh(latheX(plateSec, 1.8, { segs: 48 }), matPlate), 'pyramidPlate'));
  addCut(
    g,
    'plateCut',
    [
      [[PYR_BASE, 1.752], [0.92, 1.752], [0.92, 1.8], [PYR_BASE, 1.8]],
      [[PYR_BASE, 1.8], [0.92, 1.8], [0.92, 2.02], [K.CAP_RIM_FRONT, 2.02], [K.CAP_RIM_FRONT, 1.97], [PYR_BASE, 1.97]],
      [[K.CAP_RIM_FRONT, 1.58], [0.92, 1.58], [0.92, 1.728], [PYR_BASE, 1.728], [PYR_BASE, 1.63], [K.CAP_RIM_FRONT, 1.63]],
      [[PYR_TIP, 1.8], [PYR_BASE, 1.775], [PYR_BASE, 1.825]]
    ],
    matCut
  );
  {
    const duct = named(mesh(boxGeo(PYR_BASE, 0.92, 1.728, 1.752, Z0 - 0.0005, Z0 + 0.0008), matSlot), 'plateDuct');
    duct.castShadow = false;
    g.add(duct);
    const pyr = (): THREE.BufferGeometry => {
      const c = new THREE.ConeGeometry(0.0354, 0.02, 4);
      c.rotateY(Math.PI / 4);
      c.rotateZ(Math.PI / 2);
      return c;
    };
    const list: THREE.BufferGeometry[] = [];
    const place = (dz: number, dy: number): void => {
      const c = pyr();
      c.translate(0.8802, dy, dz);
      list.push(c);
    };
    place(0, 0);
    for (let k = 0; k < 6; k++) {
      const a = k * 60 * DEG;
      place(PYR_R * Math.cos(a), PYR_R * Math.sin(a));
    }
    // z = 0 으로 잘라 먼 쪽(z ≤ 0) 반쪽만 쓴다
    const all = merge(list);
    const far = splitZ(all).far;
    if (far) {
      far.translate(0, 1.8, Z0);
      g.add(named(mesh(far, matPyr), 'pyramids'));
    }
  }
  g.add(named(mesh(latheX([[0.22, K.CAP_RIM_FRONT], [0.3, K.CAP_RIM_FRONT], [0.3, 0.95], [0.22, 0.95]], 1.8, { segs: 48 }), matGray), 'plateHolder'));
  addCut(g, 'plateHolderCut', [rect(K.CAP_RIM_FRONT, 0.95, 2.02, 2.1), rect(K.CAP_RIM_FRONT, 0.95, 1.5, 1.58)], matCut);
  tipMesh('tip_plate', g, 0.905, 1.67, Z0 + 0.0055);

  // ═════════ 단추 ═════════
  const btnG = named(new THREE.Group(), 'button');
  g.add(btnG);
  btnG.add(named(mesh(boxGeo(1.0, 1.08, 2.2, 2.24, 0.05, 0.15), matGreen), 'buttonCap'));

  // ═════════ 쓴 캡슐 통 · 받침 · 컵 ═════════
  put('binFar', 0.35, 0.95, 0.9, 1.45, -0.15, -0.13, matBin);
  put('binRear', 0.35, 0.37, 0.9, 1.45, -0.13, 0.35, matBin);
  put('binFront', 0.93, 0.95, 0.9, 1.45, -0.13, 0.35, matBin);
  put('binFloor', 0.37, 0.93, 0.9, 0.92, -0.13, 0.35, matBin);
  put('binPostA', 0.38, 0.42, 0.3, 0.9, -0.12, -0.06, matGray);
  put('binPostB', 0.88, 0.92, 0.3, 0.9, -0.12, -0.06, matGray);
  tipMesh('tip_bin', g, 0.5, 1.1, -0.1295);

  // 받침은 앞 기둥(x 0.95~1.10) 바로 앞에서 시작한다(기둥 속에 묻히지 않게)
  put('trayBase', 1.1, 1.6, 0.3, 0.33, -0.15, 0.4, matTray);
  for (let k = 0; k < 6; k++) put(`trayBar${k}`, 1.125 + k * 0.08, 1.165 + k * 0.08, 0.33, 0.36, -0.15, 0.4, matTray);

  const cupG = named(new THREE.Group(), 'cup');
  g.add(cupG);
  const cupSec: V2[] = [
    [0, 0.36],
    [0.15, 0.36],
    [0.19, 0.8],
    [0.178, 0.8],
    [0.138, 0.372],
    [0, 0.372]
  ];
  cupG.add(named(mesh(latheY(cupSec.map(([r, y]) => [r, y] as V2), CUP_CX), matCup), 'cupBody'));
  addCut(
    cupG,
    'cupCut',
    [
      [[CUP_CX - 0.15, 0.36], [CUP_CX + 0.15, 0.36], [CUP_CX + 0.138, 0.372], [CUP_CX - 0.138, 0.372]],
      [[CUP_CX - 0.15, 0.36], [CUP_CX - 0.138, 0.372], [CUP_CX - 0.178, 0.8], [CUP_CX - 0.19, 0.8]],
      [[CUP_CX + 0.15, 0.36], [CUP_CX + 0.19, 0.8], [CUP_CX + 0.178, 0.8], [CUP_CX + 0.138, 0.372]]
    ],
    matCut
  );
  tipMesh('tip_cup', cupG, 1.486, 0.6, Z0 + 0.0055);
  const coffee = makeCoffee(matCoffee);
  g.add(coffee.m);
  const streamG = named(new THREE.Group(), 'stream');
  streamG.position.set(K.SPOUT_END[0], K.SPOUT_END[1], Z0);
  g.add(streamG);
  {
    const sg = new THREE.CylinderGeometry(0.012, 0.012, 1, 10);
    sg.translate(0, -0.5, 0);
    const sm = named(mesh(sg, matColor(0x7a4a2a)), 'streamBody');
    sm.castShadow = false;
    streamG.add(sm);
    setMM(streamG, { kind: 'flow' });
    streamG.traverse((o) => {
      o.userData.noAO = true;
    });
  }

  // ═════════ 캡슐 둘(들어오는·누르는 것과 통 속의 쓴 것) ═════════
  const capA = buildCapsule('capsule', 'cap');
  const capB = buildCapsule('capsuleSpent', 'bin');
  g.add(capA.g, capB.g);
  for (const c of [capA, capB]) setMM(c.g, {});

  // ═════════ 흐름의 점 ═════════
  const waterPath = new K.VPath();
  const coffeePath = new K.VPath();
  K.buildCoffeePath(coffeePath);
  let pathXb = -9;
  const N_W = 52;
  const N_C = 34;
  const mkDots = (name: string, color: number, n: number): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 10, 8), glow(color, 0.9), n);
    im.name = name;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    im.userData.noAO = true;
    setMM(im, { kind: 'flow' });
    g.add(im);
    return im;
  };
  const coldDots = mkDots('coldDots', 0x2f7fd8, N_W);
  const hotDots = mkDots('hotDots', 0xe8603c, N_W);
  const coffeeDots = mkDots('coffeeDots', 0x7a4a2a, N_C);
  const M4 = new THREE.Matrix4();
  const p2: K.P2 = [0, 0];

  // ═════════ 손 화살표(보라) ═════════
  const handArrow = makeArrow('handArrow', 0x7a4fd0);
  g.add(handArrow.grp);

  // ═════════ 이름표 ═════════
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader105');
  g.add(noLeader);
  interface TagDef {
    stage: number;
    text: string;
    k: number;
    pos: [number, number, number];
    target: string | null;
    dyn?: 'handle' | 'crank' | 'coupler' | 'cage' | 'cap' | 'blade' | 'hot' | 'coffee';
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '물통', k: 0.66, pos: [-1.55, 2.75, 0.5], target: 'tip_tank' },
    { stage: 0, text: '펌프', k: 0.64, pos: [-0.95, 1.15, 0.6], target: 'tip_pump' },
    { stage: 0, text: '히터', k: 0.64, pos: [-0.55, 0.55, 0.6], target: 'tip_heater' },
    { stage: 0, text: '손잡이', k: 0.66, pos: [0, 0, 0.6], target: 'tip_handle', dyn: 'handle' },
    { stage: 0, text: '캡슐', k: 0.64, pos: [0.7, 2.8, 0.6], target: 'tip_capBody', dyn: 'cap' },
    { stage: 0, text: '쓴 캡슐 통', k: 0.62, pos: [0.1, 0.62, 0.6], target: 'tip_bin' },
    { stage: 0, text: '컵', k: 0.64, pos: [1.85, 0.95, 0.6], target: 'tip_cup' },
    { stage: 1, text: '손잡이', k: 0.56, pos: [0, 0, 0.4], target: 'tip_handle', dyn: 'handle' },
    { stage: 1, text: '크랭크', k: 0.54, pos: [-0.95, 2.65, 0.4], target: 'tip_crank', dyn: 'crank' },
    { stage: 1, text: '연결 막대', k: 0.54, pos: [-0.1, 2.55, 0.4], target: 'tip_coupler', dyn: 'coupler' },
    { stage: 1, text: '캡슐 집', k: 0.54, pos: [0, 2.25, 0.4], target: 'tip_cage', dyn: 'cage' },
    { stage: 1, text: '멈춤', k: 0.5, pos: [-0.95, 2.05, 0.4], target: 'tip_stop' },
    { stage: 2, text: '칼날', k: 0.44, pos: [0.42, 2.15, 0.35], target: 'tip_blade', dyn: 'blade' },
    { stage: 2, text: '캡슐', k: 0.44, pos: [0.62, 1.45, 0.35], target: 'tip_capShell' },
    { stage: 2, text: '은박', k: 0.44, pos: [0.98, 2.15, 0.35], target: 'tip_capFoil' },
    { stage: 2, text: '피라미드 판', k: 0.44, pos: [1.08, 1.5, 0.35], target: 'tip_plate' },
    { stage: 2, text: '뜨거운 물', k: 0.42, pos: [0.22, 1.47, 0.35], target: null, dyn: 'hot' }, // 호스 속 뜨거운 물 바로 아래(칼날 지시선과 엇갈리지 않게)
    { stage: 2, text: '커피', k: 0.42, pos: [1.05, 1.98, 0.35], target: null, dyn: 'coffee' }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    w.add(def.target === null ? leaderTo(t, noLeader) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.pos[0], def.pos[1], def.pos[2]);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태 ─────────────
  let tm = 0;
  let base = 0; // 자동 식의 시작 시각(조작을 끝내면 c = 0 으로 돌아간다)
  let stage = 0;
  let lastSpeed = -1; // update 를 아직 못 받았거나 멈춘 상태면 조작이 바로 목표 자세로 간다
  let lastUpd = -1e9; // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 시각으로 정지를 알아챈다
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let manual = false;
  let lever = 100;
  let brewer: K.Brewer | null = null;
  let returning = false;
  let retT = 0;
  let retA0 = 0;
  let snL = 0;
  const tone = new MdTone('brass');
  let st: K.St = K.autoAt(0);
  let lastXb = -9;

  const currentSt = (): K.St => {
    if (!manual || brewer === null) return K.autoAt(tm - base);
    const s = brewer.snapshot();
    if (returning) s.alpha = retA0 + (K.A_OPEN - retA0) * K.S(retT / 1.0);
    return s;
  };

  const setCapsule = (c: Capsule, on: boolean, y: number, op: number, pierced: boolean, torn: boolean, relax: number, bf: number): void => {
    c.g.visible = on;
    if (!on) return;
    c.g.position.y = y - 1.8;
    setOpacity(c, op);
    c.holes.visible = pierced;
    c.foil.visible = !torn;
    c.torn.visible = torn;
    c.foil.scale.x = Math.max(0.0003, bf + 0.0003);
    c.torn.scale.x = TORN_PRESSED * (1 - relax) + 0.0004;
  };

  const placeDots = (): void => {
    const wOn = st.wScale > 0.001;
    if (wOn) {
      const fg = K.frac(st.wD / K.GAP) * K.GAP;
      let nc = 0;
      let nh = 0;
      for (let i = 0; i < N_W * 2; i++) {
        const d = fg + K.GAP * i;
        if (d > waterPath.vlen) break;
        waterPath.at(d, p2);
        const ramp = Math.min(1, d / 0.05, (waterPath.vlen - d) / 0.05) * st.wScale;
        const s = ramp <= 0.002 ? 0.0001 : Math.min(1, ramp);
        M4.makeScale(s, s, s);
        M4.setPosition(p2[0], p2[1], Z0);
        if (d < waterPath.vHot) {
          if (nc < N_W) coldDots.setMatrixAt(nc++, M4);
        } else if (nh < N_W) hotDots.setMatrixAt(nh++, M4);
      }
      coldDots.count = nc;
      hotDots.count = nh;
      coldDots.instanceMatrix.needsUpdate = true;
      hotDots.instanceMatrix.needsUpdate = true;
    }
    coldDots.visible = wOn;
    hotDots.visible = wOn;
    // 커피 점: 앞쪽 끝(cFront)과 뒤쪽 끝(cTail) 사이만
    coffeeDots.visible = st.cOn;
    if (st.cOn) {
      const fg = K.frac(st.cFront / K.GAP) * K.GAP;
      let n = 0;
      for (let i = 0; i < N_C * 2 && n < N_C; i++) {
        const d = fg + K.GAP * i;
        if (d > coffeePath.vlen) break;
        if (d > st.cFront || d < st.cTail) continue;
        coffeePath.at(d, p2);
        const ramp = Math.min(1, d / 0.04, (coffeePath.vlen - d) / 0.04);
        const s = ramp <= 0.002 ? 0.0001 : Math.min(1, ramp);
        M4.makeScale(s, s, s);
        M4.setPosition(p2[0], p2[1], Z0);
        coffeeDots.setMatrixAt(n++, M4);
      }
      coffeeDots.count = n;
      coffeeDots.instanceMatrix.needsUpdate = true;
    }
  };

  const rotV = (a: number, x: number, y: number): [number, number] => {
    const c = Math.cos(a * DEG);
    const s = Math.sin(a * DEG);
    return [K.O[0] + c * x - s * y, K.O[1] + s * x + c * y];
  };

  const apply = (): void => {
    st = currentSt();
    const a = st.alpha;
    // 손잡이·크랭크·연결 막대·캡슐 집
    handleG.rotation.z = a * DEG;
    const kk = K.crankK(a);
    const xp = K.xP(a);
    couplerG.position.set(kk[0], kk[1], Z0);
    couplerG.rotation.z = Math.atan2(K.Y_P - kk[1], xp - kk[0]);
    cageG.position.x = xp;
    if (Math.abs(xp - lastXb) > 1e-7) {
      lastXb = xp;
      hose.update(K.hosePts(xp + 0.1, K.HOSE_N));
    }
    if (Math.abs(xp + 0.1 - pathXb) > 1e-7) {
      pathXb = xp + 0.1;
      K.buildWaterPath(waterPath, pathXb);
    }
    // 받침 턱
    tabN.position.z = Z0 + 0.12 + 0.105 * st.tabs;
    tabF.position.z = Z0 - (0.12 + 0.105 * st.tabs);
    // 단추
    btnG.position.y = -0.02 * st.btn;
    // 펌프
    pumpG.position.y = st.pump ? 0.003 * Math.sin(2 * Math.PI * 25 * tm) : 0;
    matBand.emissiveIntensity = st.pump ? 1 : 0;
    // 물통·컵
    waterG.scale.y = Math.max(0.001, st.tankY - 0.42);
    coffee.m.visible = st.cupOn;
    if (st.cupOn) coffee.set(st.cupY);
    const flowOut = st.cOn && st.cFront >= K.V_NOZZLE && st.cTail < K.V_NOZZLE;
    streamG.visible = flowOut;
    if (flowOut) streamG.scale.y = Math.max(0.01, K.SPOUT_END[1] - (st.cupOn ? st.cupY : 0.372));
    // 캡슐
    setCapsule(capA, st.capOn, st.capY, st.capOp, st.capPierced, st.capTorn, st.tornRelax, st.bf);
    setCapsule(capB, st.binOn, K.Y_BIN, st.binOp, true, st.binTorn, 1, 0);
    // 흐름 점
    placeDots();

    // 손 화살표
    const ha = handArrow;
    ha.grp.visible = st.hand > 0;
    if (st.hand === 1) {
      const p = rotV(a, 0.95, 0.55);
      ha.grp.position.set(p[0], p[1], Z0);
      ha.grp.rotation.z = (a - 90) * DEG;
    } else if (st.hand === 2) {
      const p = rotV(a, 0.95, -0.29);
      ha.grp.position.set(p[0], p[1], Z0);
      ha.grp.rotation.z = (a + 90) * DEG;
    } else if (st.hand === 3) {
      ha.grp.position.set(0.71, st.capY + 0.35, Z0);
      ha.grp.rotation.z = -Math.PI / 2;
    } else if (st.hand === 4) {
      ha.grp.position.set(1.04, 2.55, Z0);
      ha.grp.rotation.z = -Math.PI / 2;
    }

    // 이름표
    const endP = rotV(a, 1.0, 0.1);
    const lay = K.S(K.clamp((a - 20) / 50, 0, 1));
    const km = rotV(a + K.TH0 / DEG, 0.125, 0);
    const cm = [kk[0] * 0.5 + xp * 0.5, kk[1] * 0.5 + K.Y_P * 0.5];
    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      switch (def.dyn) {
        case 'handle':
          // 1단계(손잡이와 꺾임 고리)는 크랭크 이름표와 지시선이 엇갈리지 않게 손잡이 끝 오른쪽 위 한 높이에 둔다
          if (def.stage === 1) w.position.set(endP[0] + 0.3, 2.95, def.pos[2]);
          else w.position.set(endP[0] + 0.15 + (-0.7) * lay, endP[1] + 0.3 * (1 - lay) - 0.1 * lay, def.pos[2]);
          break;
        case 'crank':
          w.position.set(km[0] - 0.4, km[1] + 0.4 + 0.2 * lay, def.pos[2]);
          break;
        case 'coupler':
          // 막대 아래쪽에 둔다(위쪽은 닫힌 손잡이 막대와 겹친다)
          w.position.set(cm[0]! - 0.15, cm[1]! - 0.3, def.pos[2]);
          break;
        case 'cage':
          w.position.set(xp + 0.3, 2.3, def.pos[2]);
          break;
        case 'cap':
          w.position.set(1.0, Math.max(2.95, st.capY + 0.95), def.pos[2]);
          vis = vis && st.capOn;
          break;
        case 'blade':
          break;
        case 'hot':
          vis = vis && st.wScale > 0.5;
          break;
        case 'coffee':
          vis = vis && st.cOn;
          break;
        default:
          break;
      }
      w.visible = vis;
    }
    for (const { def, w } of wraps) {
      if (def.dyn === 'cap' || def.stage !== 2) continue;
      if (def.text === '캡슐') w.visible = w.visible && st.capOn;
      if (def.text === '은박') w.visible = w.visible && st.capOn;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 조작 ─────────────
  const enterManual = (): void => {
    if (manual && brewer) return;
    brewer = K.Brewer.from(tm - base, lever);
    manual = true;
    returning = false;
  };
  const setControl = (id: string, v: number): void => {
    if (id !== 'lever') return;
    lever = K.clamp(v, 0, 100);
    enterManual();
    returning = false;
    brewer!.setTarget(lever, stopped());
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const a = st.alpha;
    const xp = K.xP(a);
    out.push({ label: '손잡이', value: `${Math.round(a)}°` });
    out.push({ label: '캡슐 집', value: a <= -2.5 ? '캡슐을 누름' : `앞으로 ${Math.round((100 * (xp + 0.0148)) / 0.413)}%` });
    out.push({ label: '펌프', value: st.pump ? '켜짐' : '꺼짐' });
    out.push({ label: '캡슐', value: st.capLabel });
    out.push({ label: '지금', value: st.now });
    const principle = [
      '손잡이로 캡슐을 누르고 뚫은 뒤, 펌프가 뜨거운 물을 캡슐 속으로 밀어 넣어 커피를 뽑아요.',
      '손잡이와 한 몸인 크랭크가 연결 막대로 캡슐 집을 밀어요. 끝까지 내리면 크랭크와 막대가 한 줄을 살짝 넘어가서, 물의 압력이 캡슐 집을 뒤로 밀어도 손잡이는 오히려 멈춤 쪽으로 눌려 열리지 않아요.',
      '뒤의 칼날 두 개(반쪽이라 둘만 보여요. 실제로는 셋)가 캡슐 뒷면을 뚫어 물이 들어가요. 압력이 오르면 앞의 은박이 부풀어 피라미드 끝에 눌려 찢어지고, 커피가 그 구멍으로 나와요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '색', value: '파랑 = 찬물, 주황빨강 = 뜨거운 물, 갈색 = 커피예요.' });
    out.push({ label: '메모', value: '가까운 옆판과 윗덮개를 떼고, 캡슐 집·캡슐·컵·물통·히터·관은 가운데에서 반으로 잘라 속을 보였어요(잘린 면은 살구색). 칼날과 피라미드도 먼 쪽 반만 그렸어요.' });
    out.push({ label: '메모', value: '고리와 칼날, 받침 턱의 모양과 치수는 보기용 값이에요. 쓴 캡슐을 빼는 장치는 받침 턱이 벌어지는 것으로 간단히 그렸어요.' });
    out.push({ label: '메모', value: '손은 보라 화살표예요. 물통의 물은 보기용으로 다시 차요. 캡슐이 들어오거나 떨어지는 동안에는 손잡이를 잠시 내릴 수 없어요.' });
    if (stage === 0) out.push({ label: '메모', value: '펌프는 켜지면 부르르 떨면서 물을 세게 밀어 보내요(그림에서는 몸통이 살짝 떨려요). 히터 띠가 빛나면 물을 데우는 중이에요.' });
    return out;
  };

  const sound = (dt: number, speed: number): void => {
    const target = st.pump && speed > 0 ? 0.35 : 0;
    const step = 3.5 * Math.max(dt, 0.001);
    snL += K.clamp(target - snL, -step, step);
    if (snL > 0.001) tone.set(100, snL);
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '한 잔 내리기', hint: '캡슐을 넣고 손잡이를 내린 뒤 단추를 누르면, 펌프가 뜨거운 물을 캡슐에 밀어 넣어요.', view: { pos: [-0.3, 1.75, 5.9], target: [-0.35, 1.7, 0.1] } },
      { id: 'lever', label: '손잡이와 꺾임 고리', hint: '손잡이를 끝까지 내리면 크랭크와 연결 막대가 한 줄을 살짝 넘어가 잠겨요.', view: { pos: [-0.05, 2.35, 3.6], target: [-0.05, 2.25, 0.1] } },
      { id: 'brew', label: '뚫고 찢기', hint: '뒤에서는 칼날이 뚫고, 앞에서는 부푼 은박이 피라미드에 찢어져요.', view: { pos: [0.72, 1.82, 1.55], target: [0.72, 1.78, 0.1] } }
    ],
    setStage,
    hasSound: true,
    controls: [{ id: 'lever', label: '손잡이 열림', min: 0, max: 100, step: 1, value: 100, unit: '%' }],
    presets: [
      { label: '열기', values: { lever: 100 } },
      { label: '반쪽', values: { lever: 50 } },
      { label: '닫기', values: { lever: 0 } }
    ],
    setControl,
    resetControls(): void {
      if (!manual || returning) return;
      lever = 100;
      if (stopped() || brewer === null) {
        manual = false;
        brewer = null;
        base = tm;
      } else {
        returning = true;
        retT = 0;
        retA0 = brewer.alpha;
      }
      apply();
    },
    isManual: () => manual && !returning,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const sim = dt * speed;
      tm += sim;
      if (manual && brewer) {
        if (returning) {
          retT += sim;
          // 올라가는 손잡이를 상태 기계에도 넣는다(α > 0 이면 펌프가 멈추고, 끝자리에서는 쓴 캡슐이 떨어진다)
          const a = retA0 + (K.A_OPEN - retA0) * K.S(Math.min(1, retT));
          brewer.alpha = a;
          brewer.target = a;
          brewer.step(Math.max(0, sim));
          brewer.handDir = 2;
          brewer.handT = 0.2;
          if (retT >= 1) {
            manual = false;
            returning = false;
            brewer = null;
            base = tm;
          }
        } else brewer.step(Math.max(0, sim));
      }
      apply();
      sound(dt, speed);
    },
    view: { pos: [-0.3, 1.75, 5.9], target: [-0.35, 1.7, 0.1] },
    dispose(): void {
      tone.dispose();
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
