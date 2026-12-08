// 091 캡슐 뽑기 기계 — 동전이 걸쇠를 들어 걸림 턱을 지나가게 하고, 손잡이의 작은 기어가 구멍 난 원판을 한 칸 돌려 캡슐 하나를 출구로 옮긴다.
// 설계표 docs/modern100-sheets/091.md · 식은 kit/k091.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 15 초).
// 조작(2026-12-02): 「동전 넣기」와 「손잡이 돌린 각」. 동전 없이는 26°에서 막히고, 동전이 있어야 한 바퀴에 캡슐 하나가 나온다.
// 좌표: 원판 중심 (0, 0), 위에서 본 각 a 의 점은 (r cos a, −r sin a)(x, z). 동전 장치는 손잡이 중심 M = (0, 1.38875) 에서 잰 (x, y) 와 세계 z.
// 동전은 실제 동전의 무늬가 없는 장난감 동전이다. 동전 없이 작동시키거나 다른 물건을 쓰는 방법은 어디에도 없다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, spurGear, tag } from '../../mm507/kit';
import { glow, paint, plastic, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k091';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = K.DEG;
const CY = K.CY;
const CUT = 0xf2c79b;
const HAND = 0x7a4fd0;
const MAGENTA = 0xa8327d;
const RED = 0xe03a2e;
const S = K.S;

// ───────────── 도우미 ─────────────
/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 의 drivePostTip 과 같은 방법) */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

function arrowMat(color: number): THREE.MeshStandardMaterial {
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  return m;
}
function finishArrow(grp: THREE.Group): THREE.Group {
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
    const me = o as THREE.Mesh;
    if (me.isMesh === true) {
      me.castShadow = false;
      me.receiveShadow = false;
      me.renderOrder = 8;
    }
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}
/** +x 방향 곧은 화살표(밑 0, 끝 len) — 막대 r .015, 원뿔 r .040·길이 .075 */
function straightArrow(name: string, color: number, len: number, k = 1): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = arrowMat(color);
  const hl = 0.075 * k;
  const sl = Math.max(0.01, len - hl);
  const sg = new THREE.CylinderGeometry(0.015 * k, 0.015 * k, sl, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(sl / 2, 0, 0);
  const hg = new THREE.ConeGeometry(0.04 * k, hl, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(len - hl / 2, 0, 0);
  grp.add(mesh(sg, m), mesh(hg, m));
  return finishArrow(grp);
}
/** xy 평면(z 고정)의 호 화살표: 중심 (cx, cy), 반지름 rad, 각 a0 → a1(도). 끝에 원뿔 */
function arcArrow(name: string, color: number, cx: number, cy: number, z: number, rad: number, a0: number, a1: number): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = arrowMat(color);
  const dir = a1 > a0 ? 1 : -1;
  const headA = 0.075 / rad / DEG; // 원뿔이 차지하는 각(도)
  const aEnd = a1 - dir * headA;
  const pts: THREE.Vector3[] = [];
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const a = (a0 + ((aEnd - a0) * i) / N) * DEG;
    pts.push(v3(cx + rad * Math.cos(a), cy + rad * Math.sin(a), z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  grp.add(mesh(new THREE.TubeGeometry(curve, 28, 0.015, 8), m));
  const hg = new THREE.ConeGeometry(0.04, 0.075, 16);
  const tx = -Math.sin(a1 * DEG) * dir;
  const ty = Math.cos(a1 * DEG) * dir;
  hg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3(tx, ty, 0)));
  const tip = v3(cx + rad * Math.cos(aEnd * DEG), cy + rad * Math.sin(aEnd * DEG), z);
  hg.translate(tip.x + tx * 0.0375, tip.y + ty * 0.0375, z);
  grp.add(mesh(hg, m));
  return finishArrow(grp);
}

/** 구멍 난 원판 모양을 r = R 의 원통면에서 자른 윤곽. 구멍(반지름 rh, 중심 반지름 rho)마다 바깥 호가 끊긴다. arcs = 남은 바깥 호(도) */
function cutDiskShape(R: number, holeDegs: number[], rh: number): { shape: THREE.Shape; arcs: [number, number][] } {
  const rho = K.RD;
  const cd = Math.acos((R * R + rho * rho - rh * rh) / (2 * R * rho));
  const beta = Math.atan2(-R * Math.sin(cd), R * Math.cos(cd) - rho);
  const hs = [...holeDegs].sort((a, b) => a - b).map((a) => a * DEG);
  const pts: V2[] = [];
  const arcs: [number, number][] = [];
  const n = hs.length;
  for (let i = 0; i < n; i++) {
    const h = hs[i]!;
    const hn = i + 1 < n ? hs[i + 1]! : hs[0]! + 2 * Math.PI;
    const a0 = h + cd;
    const a1 = hn - cd;
    arcs.push([a0 / DEG, a1 / DEG]);
    const steps = Math.max(2, Math.ceil((a1 - a0) / DEG));
    for (let k = 0; k <= steps; k++) {
      const a = a0 + ((a1 - a0) * k) / steps;
      pts.push([R * Math.cos(a), R * Math.sin(a)]);
    }
    // 다음 구멍의 안쪽 호(시계 방향으로 구멍 중심을 돈다)
    const cx = rho * Math.cos(hn);
    const cy = rho * Math.sin(hn);
    const sweep = 2 * Math.PI + 2 * beta;
    const M = 28;
    for (let k = 1; k < M; k++) {
      const a = hn + beta - (sweep * k) / M;
      pts.push([cx + rh * Math.cos(a), cy + rh * Math.sin(a)]);
    }
  }
  return { shape: shapeFrom(pts), arcs };
}

/** z0 ~ z1 로 압출(윤곽은 xy) */
function zExt(shape: THREE.Shape, z0: number, z1: number, seg = 12): THREE.BufferGeometry {
  const geo = extrude(shape, z1 - z0, 0, seg);
  geo.translate(0, 0, (z0 + z1) / 2);
  return geo;
}
/** y0 ~ y1 로 압출(윤곽의 (x, y)는 세계 (x, −z)) */
function yExt(shape: THREE.Shape, y0: number, y1: number, seg = 12): THREE.BufferGeometry {
  const geo = extrude(shape, y1 - y0, 0, seg);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, (y0 + y1) / 2, 0);
  return geo;
}
/** (z, y) 윤곽을 x 방향으로 xa ~ xb 압출 */
function zyExt(pts: V2[], xa: number, xb: number): THREE.BufferGeometry {
  const geo = extrude(shapeFrom(pts), xb - xa, 0, 1);
  geo.rotateY(-Math.PI / 2);
  geo.translate((xa + xb) / 2, 0, 0);
  return geo;
}
const ptsAt = (list: [number, number][]): V2[] => list.map((p) => [p[0], p[1]] as V2);
const wxz = (r: number, aDeg: number): [number, number] => [r * Math.cos(aDeg * DEG), -r * Math.sin(aDeg * DEG)];

/** 캡슐: 반지름 .20 의 공. 가운데 두께 .012 의 이음선은 같은 공 메시에 정점색으로 칠한다(바탕은 흰색, 이음선은 어둡게) */
function capsuleGeo(): THREE.BufferGeometry {
  const R = K.RC;
  const fs = Math.asin(0.006 / R) / DEG;
  const rows = [-90, -78, -66, -54, -42, -30, -18, -9, -fs, fs, 9, 18, 30, 42, 54, 66, 78, 90];
  const SEG = 64;
  type P3 = [number, number, number];
  const P = (phi: number, lam: number): P3 => [R * Math.cos(phi * DEG) * Math.cos(lam), R * Math.sin(phi * DEG), R * Math.cos(phi * DEG) * Math.sin(lam)];
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const dark = new THREE.Color(0x3a3a3a);
  const light = new THREE.Color(0xffffff);
  const push = (p: P3, c: THREE.Color): void => {
    pos.push(p[0], p[1], p[2]);
    nor.push(p[0] / R, p[1] / R, p[2] / R);
    col.push(c.r, c.g, c.b);
  };
  for (let i = 0; i + 1 < rows.length; i++) {
    const seam = rows[i]! >= -fs - 1e-9 && rows[i + 1]! <= fs + 1e-9;
    const c = seam ? dark : light;
    for (let j = 0; j < SEG; j++) {
      const l0 = (2 * Math.PI * j) / SEG;
      const l1 = (2 * Math.PI * (j + 1)) / SEG;
      const A = P(rows[i]!, l0);
      const B = P(rows[i]!, l1);
      const C = P(rows[i + 1]!, l1);
      const D = P(rows[i + 1]!, l0);
      const tris: [P3, P3, P3][] = [
        [A, D, C],
        [A, C, B]
      ];
      for (const [a, b, d] of tris) {
        const ux = b[0] - a[0];
        const uy = b[1] - a[1];
        const uz = b[2] - a[2];
        const wx = d[0] - a[0];
        const wy = d[1] - a[1];
        const wz = d[2] - a[2];
        const nx = uy * wz - uz * wy;
        const ny = uz * wx - ux * wz;
        const nz = ux * wy - uy * wx;
        const cxm = a[0] + b[0] + d[0];
        const cym = a[1] + b[1] + d[1];
        const czm = a[2] + b[2] + d[2];
        if (nx * cxm + ny * cym + nz * czm < 0) {
          push(a, c);
          push(d, c);
          push(b, c);
        } else {
          push(a, c);
          push(b, c);
          push(d, c);
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

/** 장난감 동전(반지름 .11, 두께 .030): 양면에 같은 반지름의 동그라미 두 개와 작은 세모를 겉면에 색으로 칠한다 */
function coinGeo(): THREE.BufferGeometry {
  const R = K.COIN_R;
  const T2 = 0.015;
  const base = new THREE.Color(0xe5bd42);
  const mark = new THREE.Color(0xa87c12);
  const inRing = (x: number, y: number, cx: number, cy: number): boolean => {
    const d = Math.hypot(x - cx, y - cy);
    return d >= 0.014 && d <= 0.027;
  };
  const inTri = (x: number, y: number): boolean => {
    const ty0 = -0.01;
    const ty1 = -0.066;
    if (y > ty0 || y < ty1) return false;
    const half = (0.03 * (ty0 - y)) / (ty0 - ty1);
    return Math.abs(x) <= half;
  };
  const isMark = (x: number, y: number): boolean => inRing(x, y, -0.043, 0.032) || inRing(x, y, 0.043, 0.032) || inTri(x, y);
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const NR = 30;
  const NS = 96;
  for (const side of [1, -1]) {
    for (let i = 0; i < NR; i++) {
      for (let j = 0; j < NS; j++) {
        const r0 = (R * i) / NR;
        const r1 = (R * (i + 1)) / NR;
        const a0 = (2 * Math.PI * j) / NS;
        const a1 = (2 * Math.PI * (j + 1)) / NS;
        const rm = (r0 + r1) / 2;
        const am = (a0 + a1) / 2;
        const c = isMark(rm * Math.cos(am), rm * Math.sin(am)) ? mark : base;
        const p00: [number, number] = [r0 * Math.cos(a0), r0 * Math.sin(a0)];
        const p10: [number, number] = [r1 * Math.cos(a0), r1 * Math.sin(a0)];
        const p11: [number, number] = [r1 * Math.cos(a1), r1 * Math.sin(a1)];
        const p01: [number, number] = [r0 * Math.cos(a1), r0 * Math.sin(a1)];
        const tris = side > 0 ? [[p00, p10, p11], [p00, p11, p01]] : [[p00, p11, p10], [p00, p01, p11]];
        for (const t of tris) {
          for (const p of t as [number, number][]) {
            pos.push(p[0], p[1], side * T2);
            nor.push(0, 0, side);
            col.push(c.r, c.g, c.b);
          }
        }
      }
    }
  }
  // 옆면
  for (let j = 0; j < NS; j++) {
    const a0 = (2 * Math.PI * j) / NS;
    const a1 = (2 * Math.PI * (j + 1)) / NS;
    const q: [number, number, number][] = [
      [R * Math.cos(a0), R * Math.sin(a0), -T2],
      [R * Math.cos(a1), R * Math.sin(a1), -T2],
      [R * Math.cos(a1), R * Math.sin(a1), T2],
      [R * Math.cos(a0), R * Math.sin(a0), T2]
    ];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const p = q[k]!;
      pos.push(p[0], p[1], p[2]);
      nor.push(p[0] / R, p[1] / R, 0);
      col.push(base.r, base.g, base.b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

/** 원판 둘레의 이 50개(크라운): 이뿌리 y 1.625, 이끝은 아래로 .06615. 쐐기 하나는 8점, 50개를 merge */
function diskTeethGeo(): THREE.BufferGeometry {
  const N = 50;
  const step = 360 / N;
  const hr = 0.28 * step;
  const ht = 0.1 * step;
  const r1 = 0.885;
  const r2 = 1.005;
  const yr = 1.625;
  const yt = 1.625 - 0.06615;
  const geos: THREE.BufferGeometry[] = [];
  const P = (r: number, a: number, y: number): [number, number, number] => [r * Math.cos(a * DEG), y, -r * Math.sin(a * DEG)];
  for (let j = 0; j < N; j++) {
    const a = j * step;
    const v = [P(r1, a - hr, yr), P(r2, a - hr, yr), P(r2, a + hr, yr), P(r1, a + hr, yr), P(r1, a - ht, yt), P(r2, a - ht, yt), P(r2, a + ht, yt), P(r1, a + ht, yt)];
    const cen: [number, number, number] = [0, 0, 0];
    for (const p of v) {
      cen[0] += p[0] / 8;
      cen[1] += p[1] / 8;
      cen[2] += p[2] / 8;
    }
    const pos: number[] = [];
    const quads: [number, number, number, number][] = [
      [0, 1, 5, 4],
      [1, 2, 6, 5],
      [2, 3, 7, 6],
      [3, 0, 4, 7],
      [4, 5, 6, 7]
    ];
    for (const q of quads) {
      const p0 = v[q[0]]!;
      const p1 = v[q[1]]!;
      const p2 = v[q[2]]!;
      const fc = [0, 1, 2, 3].map((k) => v[q[k]!]!).reduce((s, p) => [s[0]! + p[0] / 4, s[1]! + p[1] / 4, s[2]! + p[2] / 4], [0, 0, 0]);
      const ux = p1[0] - p0[0];
      const uy = p1[1] - p0[1];
      const uz = p1[2] - p0[2];
      const wx = p2[0] - p0[0];
      const wy = p2[1] - p0[1];
      const wz = p2[2] - p0[2];
      const n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
      const out = n[0]! * (fc[0]! - cen[0]) + n[1]! * (fc[1]! - cen[1]) + n[2]! * (fc[2]! - cen[2]) >= 0;
      const order = out ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const k of order) pos.push(...v[q[k]!]!);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    geos.push(g);
  }
  return merge(geos);
}

export default function buildD091(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.2, 4.0));
  const tabs = K.getTables();

  // ───────────── 재질 ─────────────
  const matBody = paint(0xc64f46, { roughness: 0.5, metalness: 0 });
  const matWhite = paint(0xf4f6f8, { roughness: 0.4, metalness: 0 });
  const matOrange = plastic(0xf09a45, { grain: false });
  const matTeeth = plastic(0xf2c230, { grain: false });
  const matSky = plastic(0x55a4c5, { grain: false });
  const matPlate = plastic(0x718c9c, { grain: false });
  const matPost = plastic(0x5d707d, { grain: false });
  const matAxle = steel();
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });
  const matSlide = plastic(0x64a998, { grain: false });
  const matTray = plastic(0x455c69, { grain: false });
  const matPostB = plastic(0x667985, { grain: false });
  const matGear = plastic(0x3f82c2, { grain: false });
  const matHandle = plastic(0x3477ad, { grain: false });
  const matRatchet = plastic(0xb05684, { grain: false });
  const matRPawl = plastic(0x35a093, { grain: false });
  const matStep = plastic(0x508fc3, { grain: false });
  const matHolder = plastic(0x41678f, { grain: false });
  const matCoinPawl = plastic(0xf08c1e, { grain: false });
  const matCoinGuide = plastic(0x688491, { grain: false });
  const matHousing = plastic(0x82a0ae, { grain: false });
  const matBack = plastic(0x718c9d, { grain: false });
  const matCoin = paint(0xffffff, { roughness: 0.32, metalness: 0.25 });
  matCoin.vertexColors = true;
  const matLine = glow(0xffffff, 0.5);
  const shade = (m: THREE.Mesh): THREE.Mesh => {
    m.castShadow = false;
    return m;
  };

  // ───────────── 단계별 보임 ─────────────
  const staged: { o: THREE.Object3D; mask: number }[] = [];
  const reg = <T extends THREE.Object3D>(o: T, mask: number): T => {
    staged.push({ o, mask });
    return o;
  };
  const S0 = 1;
  const S1 = 2;
  const S2 = 4;
  const S3 = 8;

  // ───────────── 기계 몸통(0단계) ─────────────
  {
    const parts: THREE.BufferGeometry[] = [];
    parts.push(boxGeo(-1.12, -1.06, 0.18, 1.5, -1.12, 1.28), boxGeo(1.06, 1.12, 0.18, 1.5, -1.12, 1.28));
    parts.push(boxGeo(-1.06, 1.06, 0.18, 1.5, -1.12, -1.06));
    // 앞벽: 축 구멍 r .053 과 출구 x .204~.684, y .53~1.005
    // 출구의 위쪽은 설계표의 1.005 보다 .04 높인 1.045: 경사를 내려오는 공의 윗점이 z 1.1355 에서 1.0286 까지 올라가 벽에 박히기 때문
    const fw = shapeFrom([[-1.06, 0.18], [1.06, 0.18], [1.06, 1.5], [-1.06, 1.5]]);
    fw.holes.push(circlePath(0, CY, 0.053));
    const ex = new THREE.Path();
    ex.moveTo(0.204, 0.53);
    ex.lineTo(0.684, 0.53);
    ex.lineTo(0.684, 1.045);
    ex.lineTo(0.204, 1.045);
    ex.closePath();
    fw.holes.push(ex);
    parts.push(zExt(fw, 1.22, 1.28, 16));
    // 윗판: 중심 r 1.03 의 구멍
    const tp = shapeFrom([[-1.06, -1.22], [1.06, -1.22], [1.06, 1.06], [-1.06, 1.06]]);
    tp.holes.push(circlePath(0, 0, 1.03));
    parts.push(yExt(tp, 1.44, 1.5, 96));
    g.add(reg(named(mesh(merge(parts), matBody), 'baseBody'), S0));
  }

  // ───────────── 캡슐 통(0단계) ─────────────
  {
    const tubG = reg(named(new THREE.Group(), 'tubG'), S0);
    tubG.add(named(mesh(lathe(tubeProfile(1.04, 1.08, 1.5, 2.1, 0), 96), matBody), 'tubWall'));
    const frame: THREE.BufferGeometry[] = [lathe(tubeProfile(1.02, 1.08, 3.19, 3.23, 0), 96)];
    for (let n = 0; n < 6; n++) {
      const [bx, bz] = wxz(1.06, 30 + 60 * n);
      frame.push(cylGeo('y', 0.018, 2.1, 3.23, bx, bz, 12));
    }
    tubG.add(named(mesh(merge(frame), matBody), 'tubFrame'));
    tubG.add(named(mesh(cylGeo('y', 1.1, 3.23, 3.29, 0, 0, 96), matWhite), 'tubCap'));
    g.add(tubG);
    // 왼쪽 앞 살(210°): 앞면의 한 점
    const [rx, rz] = wxz(1.06, 210);
    addTip('tip_tubRod', g, rx, 2.75, rz + 0.018 + 0.001);
  }

  // ───────────── 고정 축·바닥판·기둥 ─────────────
  g.add(reg(named(mesh(cylGeo('y', 0.05, 0.18, 2.09, 0, 0, 32), matAxle), 'centerAxle'), S0 | S1 | S2));
  {
    const posts: THREE.BufferGeometry[] = [];
    for (const a of [90, 170, 250]) {
      const [px, pz] = wxz(0.45, a);
      posts.push(cylGeo('y', 0.035, 0.18, 1.56, px, pz, 16));
    }
    g.add(reg(named(mesh(merge(posts), matPost), 'floorPosts'), S0 | S1 | S2));
  }
  // 바닥판(출구 r .24)
  {
    const sh = new THREE.Shape();
    sh.absarc(0, 0, 0.86, 0, 2 * Math.PI, false);
    sh.holes.push(circlePath(0, 0, 0.053));
    const [ehx, ehy] = [K.RD * Math.cos(K.E_DEG * DEG), K.RD * Math.sin(K.E_DEG * DEG)];
    sh.holes.push(circlePath(ehx, ehy, K.RE));
    g.add(reg(named(mesh(yExt(sh, 1.56, 1.62, 96), matPlate), 'floorPlate'), S0 | S2));
    const cutG = reg(named(new THREE.Group(), 'floorPlateCutG'), S1);
    const cs = cutDiskShape(0.6, [K.E_DEG], K.RE);
    const cshape = cs.shape;
    cshape.holes.push(circlePath(0, 0, 0.053));
    cutG.add(named(mesh(yExt(cshape, 1.56, 1.62, 16), matPlate), 'floorPlateCut'));
    cutG.add(shade(named(mesh(merge(cs.arcs.map((a) => yExt(annularSector(0.6, 0.604, a[0] * DEG, a[1] * DEG), 1.56, 1.62, 40))), matCut), 'floorPlateCutFace')));
    g.add(cutG);
  }

  // ───────────── 구멍 난 원판 ─────────────
  const diskG = new THREE.Group();
  diskG.name = 'disk';
  g.add(diskG);
  {
    const sh = new THREE.Shape();
    sh.absarc(0, 0, 1.015, 0, 2 * Math.PI, false);
    sh.holes.push(circlePath(0, 0, 0.053));
    for (const a of K.HOLE_DEG) sh.holes.push(circlePath(K.RD * Math.cos(a * DEG), K.RD * Math.sin(a * DEG), K.RH));
    diskG.add(reg(named(mesh(yExt(sh, 1.625, 2.02, 96), matOrange), 'diskFull'), S0 | S2));
    diskG.add(reg(named(mesh(diskTeethGeo(), matTeeth), 'diskTeeth'), S0 | S2));
    const cs = cutDiskShape(0.6, K.HOLE_DEG, K.RH);
    cs.shape.holes.push(circlePath(0, 0, 0.053));
    const cutG = reg(named(new THREE.Group(), 'diskCutG'), S1);
    cutG.add(named(mesh(yExt(cs.shape, 1.625, 2.02, 16), matOrange), 'diskCut'));
    cutG.add(shade(named(mesh(merge(cs.arcs.map((a) => yExt(annularSector(0.6, 0.604, a[0] * DEG, a[1] * DEG), 1.625, 2.02, 24))), matCut), 'diskCutFace')));
    diskG.add(cutG);
  }

  // ───────────── 막는 판(고정) ─────────────
  {
    const hubRing = new THREE.Shape();
    hubRing.absarc(0, 0, 0.13, 0, 2 * Math.PI, false);
    hubRing.holes.push(circlePath(0, 0, 0.05));
    const parts = (rOut: number): THREE.BufferGeometry[] => [
      yExt(annularSector(0.13, rOut, -90 * DEG, 10 * DEG), 2.05, 2.09, 48),
      yExt(hubRing, 2.05, 2.09, 32),
      yExt(annularSector(0.13, 0.15, 10 * DEG, 270 * DEG), 2.05, 2.09, 32)
    ];
    g.add(reg(named(mesh(merge(parts(1.04)), matSky), 'guard'), S0));
    const cutG = reg(named(new THREE.Group(), 'guardCutG'), S1);
    cutG.add(named(mesh(merge(parts(0.6)), matSky), 'guardCut'));
    cutG.add(shade(named(mesh(yExt(annularSector(0.6, 0.604, -90 * DEG, 10 * DEG), 2.05, 2.09, 32), matCut), 'guardCutFace')));
    g.add(cutG);
  }

  // ───────────── 캡슐 ─────────────
  const capGeo = capsuleGeo();
  const capMat = (color: number): THREE.MeshPhysicalMaterial => {
    const m = paint(color, { roughness: 0.3, metalness: 0.05 });
    m.vertexColors = true;
    return m;
  };
  const mY = capMat(0xf2c230);
  const stackMats = [capMat(0x4896d1), capMat(0xd75b54), capMat(0x73bd77), capMat(0xdd82ba)];
  const stackG = reg(named(new THREE.Group(), 'stackG'), S0);
  g.add(stackG);
  const stackMeshes: THREE.Mesh[] = [];
  K.STACK.forEach((s, i) => {
    const m = named(mesh(capGeo, stackMats[i % 4]!), `stackCap${i}`);
    m.position.set(s[0], s[1], s[2]);
    m.scale.setScalar(0.199 / K.RC);
    stackG.add(m);
    stackMeshes.push(m);
  });
  addTip('tip_stack', g, -0.441, 2.54578, 0.381 + 0.199 + 0.001);
  const movG = reg(named(new THREE.Group(), 'movingCaps'), S0 | S1);
  g.add(movG);
  const mkCap = (name: string): THREE.Mesh => {
    const m = named(mesh(capGeo, mY), name);
    movG.add(m);
    return m;
  };
  const capX = mkCap('capExit');
  // 조작: 앞 바퀴에서 나온 캡슐이 아직 가는 중에 다음 바퀴의 캡슐이 구멍에서 나올 수 있어 둘을 번갈아 쓴다(자동 움직임에서는 늘 숨김)
  const capX2 = mkCap('capExit2');
  capX2.visible = false;
  const capH = [mkCap('capHole1'), mkCap('capHole2'), mkCap('capHole3')];
  const capW = [mkCap('capWait1'), mkCap('capWait2'), mkCap('capWait3')];
  const capNew = mkCap('capNew');

  // ───────────── 안내 살(설명용) ─────────────
  const guideBaseG = reg(named(new THREE.Group(), 'guidesBase'), S0 | S1);
  const guideOutG = reg(named(new THREE.Group(), 'guidesOuter'), S0);
  const guideEndG = reg(named(new THREE.Group(), 'guidesCutEnd'), S1);
  g.add(guideBaseG, guideOutG, guideEndG);
  {
    const parts: THREE.BufferGeometry[] = [];
    for (const a of [5, 95, 185, 275]) {
      const [dx, dz] = wxz(0.224, a);
      parts.push(cylGeo('y', 0.012, 2.13, 3.18, K.W_X + dx, K.W_Z + dz, 10));
    }
    for (const [y0, y1] of [
      [2.54, 2.56],
      [3.08, 3.1]
    ] as [number, number][]) {
      const ring = lathe(tubeProfile(0.216, 0.24, y0, y1, 0), 48);
      ring.translate(K.W_X, 0, K.W_Z);
      parts.push(ring);
    }
    // 팔: 고리에서 30° 살(통에 이어진 살)로 곧게
    const [rodX, rodZ] = wxz(1.06, 30);
    const dxv = rodX - K.W_X;
    const dzv = rodZ - K.W_Z;
    const L = Math.hypot(dxv, dzv);
    const ux = dxv / L;
    const uz = dzv / L;
    const t0 = 0.226;
    const t1 = L - 0.018 + 0.001;
    // 원판 중심에서 .92 가 되는 점까지(1단계의 잘린 끝)
    let tc = t0;
    for (let t = t0; t < t1; t += 0.0005) {
      if (Math.hypot(K.W_X + ux * t, K.W_Z + uz * t) < 0.92) tc = t;
    }
    const arm = (ta: number, tb: number, y0: number, y1: number): THREE.BufferGeometry => {
      const bg = boxGeo(ta, tb, y0, y1, -0.0125, 0.0125);
      bg.rotateY(Math.atan2(-uz, ux));
      bg.translate(K.W_X, 0, K.W_Z);
      return bg;
    };
    const inner: THREE.BufferGeometry[] = [...parts];
    const outer: THREE.BufferGeometry[] = [];
    for (const [y0, y1] of [
      [2.54, 2.56],
      [3.08, 3.1]
    ] as [number, number][]) {
      inner.push(arm(t0, tc, y0, y1));
      outer.push(arm(tc, t1, y0, y1));
    }
    guideBaseG.add(named(mesh(merge(inner), matWhite), 'guides'));
    guideOutG.add(named(mesh(merge(outer), matWhite), 'guidesOuterArm'));
    const caps: THREE.BufferGeometry[] = [];
    for (const [y0, y1] of [
      [2.54, 2.56],
      [3.08, 3.1]
    ] as [number, number][]) {
      const cg = boxGeo(tc, tc + 0.004, y0, y1, -0.0125, 0.0125);
      cg.rotateY(Math.atan2(-uz, ux));
      cg.translate(K.W_X, 0, K.W_Z);
      caps.push(cg);
    }
    guideEndG.add(shade(named(mesh(merge(caps), matCut), 'guidesCutEndFace')));
    addTip('tip_guide', g, K.W_X + 0.0195, 2.45, K.W_Z + 0.224 + 0.012 - 0.001);
  }

  // ───────────── 미끄럼길·받침 ─────────────
  const tanS = Math.tan(25 * DEG);
  const slideTop = (z: number): number => 0.55 + tanS * (1.3 - z);
  const slideGeo = (zEnd: number, rightWall: boolean): THREE.BufferGeometry => {
    const z0 = 0.05;
    const plate = ptsAt([[z0, slideTop(z0)], [zEnd, slideTop(zEnd)], [zEnd, slideTop(zEnd) - 0.04], [z0, slideTop(z0) - 0.04]]);
    const wall = ptsAt([[z0, slideTop(z0)], [zEnd, slideTop(zEnd)], [zEnd, slideTop(zEnd) + 0.1], [z0, slideTop(z0) + 0.1]]);
    const list = [zyExt(plate, 0.204, 0.684), zyExt(wall, 0.204, 0.224)];
    if (rightWall) list.push(zyExt(wall, 0.664, 0.684));
    return merge(list);
  };
  const legGeo = (): THREE.BufferGeometry => {
    const leg = (za: number, zb: number): THREE.BufferGeometry => zyExt(ptsAt([[za, 0.18], [zb, 0.18], [zb, slideTop(zb) - 0.04], [za, slideTop(za) - 0.04]]), 0.42, 0.47);
    return merge([leg(0.13, 0.17), leg(0.68, 0.72)]);
  };
  g.add(reg(named(mesh(slideGeo(1.3, true), matSlide), 'slideway'), S0));
  g.add(reg(named(mesh(legGeo(), matSlide), 'slideLegs'), S0 | S1));
  {
    const cutG = reg(named(new THREE.Group(), 'slideCutG'), S1);
    cutG.add(named(mesh(slideGeo(0.75, false), matSlide), 'slidewayCut'));
    const yt = slideTop(0.75);
    cutG.add(shade(named(mesh(merge([boxGeo(0.204, 0.684, yt - 0.04, yt, 0.75, 0.754), boxGeo(0.204, 0.224, yt, yt + 0.1, 0.75, 0.754)]), matCut), 'slidewayCutFace')));
    g.add(cutG);
    addTip('tip_slide', g, 0.5, slideTop(0.6) + 0.001, 0.6);
  }
  {
    const parts = [
      boxGeo(0.184, 0.704, 0.18, 0.51, 1.28, 1.95),
      boxGeo(0.184, 0.704, 0.51, 0.55, 1.3, 1.95),
      boxGeo(0.184, 0.204, 0.55, 0.7, 1.28, 1.95),
      boxGeo(0.684, 0.704, 0.55, 0.7, 1.28, 1.95),
      boxGeo(0.204, 0.684, 0.55, 0.7, 1.91, 1.95)
    ];
    g.add(reg(named(mesh(merge(parts), matTray), 'outletTray'), S0));
    addTip('tip_tray', g, 0.58, 0.64, 1.951);
  }

  // ───────────── 축 받침(2단계) ─────────────
  {
    const ip = shapeFrom([[-0.07, 0.18], [0.07, 0.18], [0.07, 1.47], [-0.07, 1.47]]);
    ip.holes.push(circlePath(0, CY, 0.029));
    g.add(reg(named(mesh(zExt(ip, 0.8, 0.87, 24), matPostB), 'innerPost'), S2));
    const fp = shapeFrom([[-0.09, 0.18], [0.09, 0.18], [0.09, 1.47], [-0.09, 1.47]]);
    fp.holes.push(circlePath(0, CY, 0.053));
    g.add(reg(named(mesh(zExt(fp, 1.22, 1.28, 24), matPostB), 'frontPost'), S2));
    // 왼쪽 걸쇠를 받치는 폭 .06 인 팔(앞쪽 받침에서)
    // 받침 윗부분의 왼쪽 모서리(−.09, 1.40)에서 걸쇠 축 자리까지 비스듬히 뻗는 팔(폭 .06)
    const sx = -0.09;
    const sy = 1.4;
    const ex2 = K.RP_AX;
    const ey2 = CY + K.RP_AY;
    const dl = Math.hypot(ex2 - sx, ey2 - sy);
    const nx = ((-(ey2 - sy)) / dl) * 0.03;
    const ny = ((ex2 - sx) / dl) * 0.03;
    const armShape = shapeFrom([[sx + nx, sy + ny], [ex2 + nx, ey2 + ny], [ex2 - nx, ey2 - ny], [sx - nx, sy - ny]]);
    g.add(reg(named(mesh(zExt(armShape, 1.22, 1.28, 4), matPostB), 'pawlArm'), S2));
  }

  // ───────────── 기계 속(손잡이 중심 M) ─────────────
  const mech = new THREE.Group();
  mech.name = 'mech';
  mech.position.set(0, CY, 0);
  g.add(mech);
  const spin = new THREE.Group();
  spin.name = 'spin';
  mech.add(spin);

  // 축(손잡이 축)
  {
    spin.add(reg(named(mesh(cylGeo('z', 0.0264, 0.8, 1.0, 0, 0, 24), matAxle), 'mainShaftThin'), S0 | S2));
    spin.add(reg(named(mesh(cylGeo('z', 0.05, 1.0, 1.7, 0, 0, 32), matAxle), 'mainShaft'), S0 | S2 | S3));
    addTip('tip_shaft', g, 0.03, CY + 0.041, 1.14);
  }
  // 작은 기어(2단계)
  const pinionG = reg(new THREE.Group(), S2);
  {
    const gear = spurGear(10, 0.0378, { width: 0.08, spokes: 0 });
    const body = gear.children[0] as THREE.Mesh;
    body.material = matGear;
    gear.position.set(0, 0, 0.945);
    pinionG.add(gear);
    pinionG.name = 'pinionG';
    spin.add(pinionG);
    addTip('tip_pinion', g, 0.08, CY - 0.07, 0.986);
  }
  // 손잡이(0·2단계)
  const handleG = reg(named(new THREE.Group(), 'handleG'), S0 | S2);
  {
    const hub = lathe(tubeProfile(0.05, 0.11, 1.62, 1.72, 0), 48);
    hub.rotateX(Math.PI / 2);
    handleG.add(named(mesh(merge([hub, boxGeo(-0.32, -0.1, -0.055, 0.055, 1.66, 1.75), boxGeo(0.1, 0.32, -0.055, 0.055, 1.66, 1.75), boxGeo(-0.11, 0.11, -0.055, 0.055, 1.72, 1.75)]), matHandle), 'handle'));
    addTip('tip_handleL', handleG, -0.24, 0, 1.7515);
    addTip('tip_handleR', handleG, 0.24, 0, 1.7515);
    spin.add(handleG);
  }
  // 축의 끝(3단계): 살구색 원판과 흰 짧은 선
  {
    const capG = reg(named(new THREE.Group(), 'shaftEnd'), S3);
    capG.add(shade(named(mesh(cylGeo('z', 0.049, 1.7, 1.704, 0, 0, 32), matCut), 'shaftEndFace')));
    const ln = shade(named(mesh(boxGeo(0.004, 0.04, -0.005, 0.005, 1.704, 1.706), matWhite), 'shaftEndLine'));
    setMM(ln, { kind: 'flow' });
    capG.add(ln);
    spin.add(capG);
  }
  // 톱니바퀴(래칫)
  {
    const sh = shapeFrom(K.ratchOutline);
    sh.holes.push(circlePath(0, 0, 0.05));
    const rg = reg(named(new THREE.Group(), 'ratchetG'), S2 | S3);
    rg.add(named(mesh(zExt(sh, 1.32, 1.37, 8), matRatchet), 'ratchet'));
    spin.add(rg);
    addTip('tip_ratchet', g, 0.15, CY - 0.19, 1.371);
  }
  // 걸림 턱 원판(3단계)
  const stepG = reg(named(new THREE.Group(), 'stepG'), S3);
  spin.add(stepG);
  {
    const sh = shapeFrom(K.stepOutline);
    sh.holes.push(circlePath(0, 0, 0.05));
    stepG.add(named(mesh(zExt(sh, 1.38, 1.43, 8), matStep), 'stepDisc'));
    // 벽의 테두리 흰 선(흐름 표시)
    const p0: V2 = [-0.1003, 0.1372];
    const p1: V2 = [0.26 * Math.cos(122.63 * DEG), 0.26 * Math.sin(122.63 * DEG)];
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const lg = boxGeo(0, len, -0.004, 0.004, 1.43, 1.432);
    lg.rotateZ(Math.atan2(p1[1] - p0[1], p1[0] - p0[0]));
    lg.translate(p0[0], p0[1], 0);
    const ln = shade(named(mesh(lg, matLine), 'stepWallLine'));
    setMM(ln, { kind: 'flow' });
    stepG.add(ln);
    // 동전 자리
    const ca = K.COIN_ANG * DEG;
    const cx = K.COIN_RAD * Math.cos(ca);
    const cy = K.COIN_RAD * Math.sin(ca);
    const ux = Math.cos(ca);
    const uy = Math.sin(ca);
    const a1 = (K.COIN_ANG + 90) * DEG; // 225.5° = 원판 각이 커지는 쪽의 끝
    const a2 = (K.COIN_ANG + 180 + 62) * DEG; // 377.5°
    const pts: V2[] = [];
    const NA = 40;
    for (let i = 0; i <= NA; i++) {
      const a = a1 + ((a2 - a1) * i) / NA;
      pts.push([cx + 0.135 * Math.cos(a), cy + 0.135 * Math.sin(a)]);
    }
    for (let i = NA; i >= 0; i--) {
      const a = a1 + ((a2 - a1) * i) / NA;
      pts.push([cx + 0.112 * Math.cos(a), cy + 0.112 * Math.sin(a)]);
    }
    pts.push([cx + 0.112 * Math.cos(a1) + 0.03 * ux, cy + 0.112 * Math.sin(a1) + 0.03 * uy]);
    pts.push([cx + 0.135 * Math.cos(a1) + 0.03 * ux, cy + 0.135 * Math.sin(a1) + 0.03 * uy]);
    const holder = named(mesh(zExt(shapeFrom(pts), 1.43, 1.475, 8), matHolder), 'coinHolder');
    stepG.add(holder);
    // 처음의 왼쪽 옆벽 앞면(동전 중심에서 u .015, v .124)
    addTip('tip_holder', holder, cx + 0.015 * ux + 0.124 * Math.cos(a1), cy + 0.015 * uy + 0.124 * Math.sin(a1), 1.476 + 0.001);
    addTip('tip_stepDisc', mech, 0.15 * Math.cos(230 * DEG), 0.15 * Math.sin(230 * DEG), 1.431);
  }

  // 거꾸로 못 돌게 막는 걸쇠(고정 축 + 움직이는 막대)
  const rPawlG = reg(new THREE.Group(), S2 | S3);
  const rPawlRot = new THREE.Group();
  {
    rPawlG.name = 'ratchetPawlG';
    const axle = named(mesh(cylGeo('z', 0.022, 1.28, 1.4, K.RP_AX, K.RP_AY, 20), matRPawl), 'ratchetPawlAxle');
    rPawlG.add(axle);
    rPawlRot.name = 'ratchetPawlRot';
    rPawlRot.position.set(K.RP_AX, K.RP_AY, 0);
    const dirG = new THREE.Group();
    dirG.rotation.z = K.RP_BASE;
    rPawlRot.add(dirG);
    const L = K.RP_L;
    const bar = shapeFrom([[0, -0.014], [L - 0.08, -0.014], [L - 0.012, -0.006], [L - 0.012, 0.006], [L - 0.08, 0.014], [0, 0.014]]);
    dirG.add(named(mesh(zExt(bar, 1.32, 1.37, 4), matRPawl), 'ratchetPawl'));
    const ball = cylGeo('z', 0.012, 1.32, 1.37, L, 0, 16);
    dirG.add(named(mesh(ball, matRPawl), 'ratchetPawlTipBall'));
    addTip('tip_ratchetPawl', dirG, L / 2, 0, 1.371);
    rPawlG.add(rPawlRot);
    mech.add(rPawlG);
  }

  // 동전 장치의 고정 부분
  {
    // 뒤판
    const bk = shapeFrom([[-0.64, -0.385], [0.52, -0.385], [0.52, 0.44], [-0.64, 0.44]]);
    bk.holes.push(circlePath(0, 0, 0.053));
    mech.add(reg(named(mesh(zExt(bk, 1.26, 1.28, 12), matBack), 'mechBack'), S3));
    // 네 둘레 벽(z 1.28~1.58, 두께 .02)
    const w: THREE.BufferGeometry[] = [
      boxGeo(-0.64, -0.62, -0.385, 0.44, 1.28, 1.58),
      boxGeo(0.5, 0.52, -0.385, 0.44, 1.28, 1.58),
      boxGeo(-0.62, 0.5, 0.42, 0.44, 1.28, 1.432),
      boxGeo(-0.62, 0.5, 0.42, 0.44, 1.478, 1.58),
      boxGeo(-0.62, -0.13, -0.385, -0.365, 1.28, 1.58),
      boxGeo(0.13, 0.5, -0.385, -0.365, 1.28, 1.58)
    ];
    // 윗벽의 동전 구멍: x −.605~−.275 에서는 z 1.432~1.478 을 비운다 → 위 두 상자를 그 폭만 다시 나눈다
    w.splice(2, 2);
    w.push(
      boxGeo(-0.62, -0.605, 0.42, 0.44, 1.28, 1.58),
      boxGeo(-0.605, -0.275, 0.42, 0.44, 1.28, 1.432),
      boxGeo(-0.605, -0.275, 0.42, 0.44, 1.478, 1.58),
      boxGeo(-0.275, 0.5, 0.42, 0.44, 1.28, 1.58)
    );
    mech.add(reg(named(mesh(merge(w), matHousing), 'mechHousing'), S0 | S3));
    // 앞판(0단계) / 앞 테두리(3단계, 살구색)
    const fr = shapeFrom([[-0.64, -0.385], [0.52, -0.385], [0.52, 0.44], [-0.64, 0.44]]);
    fr.holes.push(circlePath(0, 0, 0.053));
    mech.add(reg(named(mesh(zExt(fr, 1.58, 1.6, 12), matHousing), 'housingFront'), S0));
    const lip: THREE.BufferGeometry[] = [
      boxGeo(-0.64, -0.62, -0.385, 0.44, 1.58, 1.6),
      boxGeo(0.5, 0.52, -0.385, 0.44, 1.58, 1.6),
      boxGeo(-0.62, 0.5, 0.42, 0.44, 1.58, 1.6),
      boxGeo(-0.62, -0.13, -0.385, -0.365, 1.58, 1.6),
      boxGeo(0.13, 0.5, -0.385, -0.365, 1.58, 1.6)
    ];
    mech.add(reg(shade(named(mesh(merge(lip), matCut), 'housingLip')), S3));
    addTip('tip_slot', mech, -0.44, 0.442, 1.486);
  }
  // 동전 걸쇠 고정 축과 걸쇠
  const coinPawlG = reg(named(new THREE.Group(), 'coinPawlG'), S3);
  coinPawlG.position.set(K.Q_X, K.Q_Y, 0);
  {
    const mechPawl = reg(new THREE.Group(), S3);
    mechPawl.name = 'coinPawlAxle';
    mechPawl.add(named(mesh(cylGeo('z', 0.022, 1.28, 1.56, K.Q_X, K.Q_Y, 20), matCoinPawl), 'coinPawlAxis'));
    mech.add(mechPawl);
    const bar = zExt(shapeFrom([[-0.022, -0.025], [-0.4, -0.025], [-0.4, 0.025], [-0.022, 0.025]]), 1.5, 1.54, 4);
    const pin = cylGeo('z', 0.03, 1.38, 1.5, -0.4, 0, 20);
    const bump = cylGeo('z', 0.03, 1.5, 1.54, -0.22, 0.045, 20);
    coinPawlG.add(named(mesh(merge([bar, pin, bump]), matCoinPawl), 'coinPawl'));
    addTip('tip_coinPawl', coinPawlG, -0.3, 0, 1.541);
    mech.add(coinPawlG);
  }
  // 걸쇠 용수철
  const spring = coilSpring('coinSpring', 3, 0.035, 0.007, 0x2fae5a);
  const springHolder = reg(new THREE.Group(), S3);
  const plateMesh = named(mesh(cylGeo('y', 0.045, -0.006, 0.006, 0, 0, 24), matCoinPawl), 'coinSpringPlate');
  {
    springHolder.name = 'coinSpringG';
    spring.group.position.set(0.18, 0.42, 1.52);
    spring.group.rotation.z = -Math.PI / 2;
    springHolder.add(spring.group);
    plateMesh.position.set(0.18, 0.28, 1.52);
    springHolder.add(plateMesh);
    mech.add(springHolder);
  }
  // 동전이 빠지지 않게 막는 테두리
  {
    const parts: THREE.BufferGeometry[] = [zExt(annularSector(0.29, 0.32, -67 * DEG, 60 * DEG), 1.434, 1.476, 32)];
    for (const a of [0, -60]) {
      const ea = a * DEG;
      const ear = boxGeo(0.31, 0.395, -0.025, 0.025, 1.434, 1.476);
      ear.rotateZ(ea);
      parts.push(ear);
      parts.push(cylGeo('z', 0.012, 1.28, 1.476, 0.385 * Math.cos(ea), 0.385 * Math.sin(ea), 12));
    }
    mech.add(reg(named(mesh(merge(parts), matCoinGuide), 'coinGuide'), S3));
  }
  // 동전 통(세계 좌표)
  {
    const yL = 0.6;
    const yH = 1.004;
    const walls: THREE.BufferGeometry[] = [
      boxGeo(-0.19, 0.19, yL, 0.62, 1.36, 1.56),
      boxGeo(-0.19, -0.17, 0.62, yH, 1.36, 1.56),
      boxGeo(0.17, 0.19, 0.62, yH, 1.36, 1.56),
      boxGeo(-0.17, 0.17, 0.62, yH, 1.36, 1.38),
      boxGeo(-0.1, 0.1, 0.75, 0.85, 1.28, 1.36)
    ];
    g.add(reg(named(mesh(merge(walls), matWhite), 'coinBox'), S0 | S3));
    g.add(reg(named(mesh(boxGeo(-0.17, 0.17, 0.62, yH, 1.54, 1.56), matWhite), 'coinBoxFront'), S0));
    g.add(reg(shade(named(mesh(merge([boxGeo(-0.19, 0.19, yL, 0.62, 1.56, 1.564), boxGeo(-0.19, -0.17, 0.62, yH, 1.56, 1.564), boxGeo(0.17, 0.19, 0.62, yH, 1.56, 1.564)]), matCut), 'coinBoxCut')), S3));
    addTip('tip_coinBox', g, 0.18, 0.75, 1.561);
  }
  // 동전
  const coinG = reg(named(new THREE.Group(), 'coinG'), S0 | S3);
  mech.add(coinG);
  {
    coinG.add(named(mesh(coinGeo(), matCoin), 'coin'));
    addTip('tip_coin', coinG, 0, 0, 0.0155);
    coinG.position.z = 1.455;
  }

  // ───────────── 화살표 ─────────────
  const handTurn = reg(arcArrow('handTurn', HAND, 0, CY, 1.83, 0.42, 120, 40), S0 | S2);
  const handBack = reg(arcArrow('handTurnBack', HAND, 0, CY, 1.83, 0.42, 40, 120), S0 | S2);
  const handSmall = reg(arcArrow('handTurnSmall', HAND, 0, CY, 1.65, 0.47, 12, -30), S3);
  const handSmallBack = reg(arcArrow('handTurnSmallBack', HAND, 0, CY, 1.65, 0.47, -30, 12), S3);
  const diskPush = reg(straightArrow('diskPush', MAGENTA, 0.26, 1.4), S1);
  const blocked = reg(straightArrow('blockedForce', RED, 0.22), S3);
  blocked.position.set(-0.25, CY + 0.2, 1.6);
  const takeCap = reg(straightArrow('takeCapsule', HAND, 0.28), S0);
  takeCap.rotation.z = Math.PI / 2;
  g.add(handTurn, handBack, handSmall, handSmallBack, diskPush, blocked, takeCap);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: number;
    text: string;
    pos: [number, number, number];
    target?: string;
    scale: number;
    /** 보이는 시각 조건(없으면 늘) */
    when?: (c: number) => boolean;
  }
  const handOn = (c: number): boolean => (c >= 0.5 && c < 1.8) || (c >= 4.2 && c < 6.8) || (c >= 7.8 && c < 10);
  const TAGS: TagDef[] = [
    { stage: 0, text: '캡슐 통', pos: [-1.75, 2.85, 0], target: 'tip_tubRod', scale: 0.74 },
    { stage: 0, text: '쌓인 캡슐', pos: [-1.62, 2.35, 0.3], target: 'tip_stack', scale: 0.7 },
    { stage: 0, text: '손잡이', pos: [-1.28, 1.38, 1.7], target: 'tip_handleL', scale: 0.74 },
    { stage: 0, text: '동전 넣는 곳', pos: [-1.3, 1.92, 1.5], target: 'tip_slot', scale: 0.7 },
    { stage: 0, text: '나오는 곳', pos: [1.28, 0.42, 1.7], target: 'tip_tray', scale: 0.74 },
    { stage: 0, text: '손으로 돌리는 힘', pos: [0.72, 1.88, 1.75], scale: 0.6, when: handOn },
    { stage: 0, text: '손으로 꺼냄', pos: [1.3, 1.02, 1.8], scale: 0.6, when: (c) => c >= 11.4 && c < 12.2 },
    { stage: 1, text: '구멍 난 원판', pos: [-0.3, 1.45, 0.84], target: 'tip_disk', scale: 0.46, when: (c) => c < 4.2 || c > 10 },
    { stage: 1, text: '막는 판', pos: [-0.05, 2.5, 0.6], target: 'tip_guard', scale: 0.46 },
    { stage: 1, text: '출구 구멍', pos: [0.12, 1.3, 0.8], target: 'tip_exit', scale: 0.46 },
    { stage: 1, text: '바닥판', pos: [0.8, 1.44, -0.3], target: 'tip_floor', scale: 0.46 },
    { stage: 1, text: '기다리는 캡슐', pos: [0.9, 2.12, -0.34], target: 'tip_wait', scale: 0.46 },
    { stage: 1, text: '안내 살', pos: [0.28, 2.33, 0.05], target: 'tip_guide', scale: 0.46 },
    { stage: 1, text: '미끄럼길', pos: [0.72, 1.26, 0.2], target: 'tip_slide', scale: 0.46 },
    { stage: 1, text: '원판이 미는 힘', pos: [0, 1.96, 0], scale: 0.42, when: (c) => (c >= 4.2 && c < 6.8) || (c >= 7.8 && c < 9.5) },
    { stage: 2, text: '구멍 난 원판', pos: [-0.95, 2.38, 0.2], target: 'tip_disk2', scale: 0.56 },
    { stage: 2, text: '원판 둘레의 이', pos: [1.28, 1.72, 0.5], target: 'tip_teeth', scale: 0.56 },
    { stage: 2, text: '작은 기어', pos: [0.85, 1.05, 1.0], target: 'tip_pinion', scale: 0.56 },
    { stage: 2, text: '손잡이 축', pos: [0.62, 0.95, 1.5], target: 'tip_shaft', scale: 0.52 },
    { stage: 2, text: '톱니바퀴', pos: [-0.72, 0.92, 1.5], target: 'tip_ratchet', scale: 0.56 },
    { stage: 2, text: '거꾸로 못 돌게 막는 걸쇠', pos: [-1.02, 1.98, 1.4], target: 'tip_ratchetPawl', scale: 0.5 },
    { stage: 2, text: '손잡이', pos: [0.35, 1.02, 2.1], target: 'tip_handleR', scale: 0.56 },
    { stage: 2, text: '손으로 돌리는 힘', pos: [-0.62, 1.75, 1.83], scale: 0.48, when: handOn },
    { stage: 3, text: '장난감 동전', pos: [-0.98, 2.07, 1.6], target: 'tip_coin', scale: 0.34, when: (c) => c >= 2.5 && c < 6.8 },
    { stage: 3, text: '장난감 동전', pos: [-0.52, 0.8, 1.6], target: 'tip_coin', scale: 0.34, when: (c) => c >= 7.204 && c < 13.6 },
    { stage: 3, text: '동전 걸쇠', pos: [0.72, 1.78, 1.6], target: 'tip_coinPawl', scale: 0.36 },
    { stage: 3, text: '걸쇠 용수철', pos: [0.42, 1.99, 1.6], target: 'coinSpringEnd', scale: 0.34 },
    { stage: 3, text: '걸림 턱 원판', pos: [-0.88, 1.18, 1.5], target: 'tip_stepDisc', scale: 0.36 },
    { stage: 3, text: '동전 자리', pos: [-0.96, 1.62, 1.5], target: 'tip_holder', scale: 0.34, when: (c) => c < 4.2 || c > 10 },
    { stage: 3, text: '동전 통', pos: [0.5, 0.8, 1.6], target: 'tip_coinBox', scale: 0.36 },
    { stage: 3, text: '거꾸로 못 돌게 막는 걸쇠', pos: [-1.02, 1.42, 1.5], target: 'tip_ratchetPawl', scale: 0.3 },
    { stage: 3, text: '턱이 걸쇠에 막힘', pos: [-0.24, 1.72, 1.65], scale: 0.3, when: (c) => c >= 0.9 && c < 1.8 },
    { stage: 3, text: '손으로 돌리는 쪽', pos: [0.7, 1.1, 1.65], scale: 0.3, when: handOn }
  ];
  // 기다리는 캡슐의 지시점: 맨 아래 기다리는 캡슐의 카메라 쪽 겉면(공의 중심 + (.146, .060, .127)) — 움직이는 점
  const tipWait = addTip('tip_wait', g, 0, 0, 0);
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const tagWraps: THREE.Group[] = [];
  // 힘 이름표는 지시선을 달지 않는다(대상이 비어 있는 그룹을 가리키게 한다)
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${d.stage}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    w.add(leaderTo(sp, d.target ?? noLeader));
    w.position.set(...d.pos);
    w.scale.set(d.scale, d.scale, 1);
    tagRoot.add(w);
    tagWraps.push(w);
  }
  // 1단계의 앞 구멍·바닥·막는 판 지시점(고정, 자른 면 r .606)
  {
    const put = (name: string, a: number, y: number): void => {
      const [x, z] = wxz(0.606, a);
      addTip(name, g, x, y, z);
    };
    put('tip_disk', -76, 1.82);
    put('tip_guard', -75, 2.07);
    put('tip_exit', -65, 1.59);
    put('tip_floor', 0, 1.59);
    const [dx, dz] = wxz(0.28, 150);
    addTip('tip_disk2', g, dx, 2.021, dz);
    const [tx, tz] = wxz(1.016, -20);
    addTip('tip_teeth', g, tx, 1.63, tz);
  }

  // ───────────── 상태와 한 장면 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let cNow = 0;
  let thNow = 0;
  let lamNow = 0;
  const ball = K.newBall();
  const coin = K.newCoin();
  const hxz = { x: 0, z: 0 };

  const setStageVis = (): void => {
    const bit = 1 << stage;
    for (const s of staged) s.o.visible = (s.mask & bit) !== 0;
    for (let i = 0; i < TAGS.length; i++) tagWraps[i]!.visible = TAGS[i]!.stage === stage;
  };

  const setCap = (m: THREE.Mesh, x: number, y: number, z: number, size: number): void => {
    m.position.set(x, y, z);
    m.scale.setScalar(size);
    m.visible = size > 1e-4;
  };

  // ───────────── 조작: 동전 넣기 · 손잡이 돌리기 (2026-12-02) ─────────────
  // 자동 움직임과 같은 부품·같은 식(손잡이 −θ, 원판 +θ/5, 두 걸쇠의 표, 공의 두 접촉과 중력 6의 떨어짐)을 쓰되,
  // 시각 c 대신 「이 한 바퀴에서 손잡이가 돈 각 φ」와 「사건이 일어난 뒤의 시간」으로 정한다.
  //  · 동전이 없으면 φ 는 26°에서 막힌다(걸림 턱의 벽이 주황 걸쇠에 막힘). 동전이 있으면 225.5°까지 가서 동전이 통으로 떨어지고 360°까지 돈다.
  //  · 거꾸로는 처음 43°(톱니바퀴가 매끈한 구간) 안에서만 돌아온다. 그 뒤에는 톱니와 걸쇠가 막아 앞으로만 돈다.
  //  · 한 바퀴를 마치면(φ = 360°, 모습은 0°와 같다) 원판이 한 칸 돌아 캡슐 하나가 나온다. 다음 바퀴에는 다시 동전이 있어야 한다.
  const RATE = 270; // 손잡이가 돌아가는 가장 빠른 속도(도/초)
  const JUMP = 12; // 막대를 끌 때 한 번에 바로 따라가는 각(도)
  const REFILL_DELAY = 0.3;
  const REFILL_T = 0.8;
  const SEAT_T = 1.3; // 동전이 자리에 들어앉기까지(자동: c 2.5 → 3.8)
  let manual = false;
  let mt = 0;
  let blendT = 0.35;
  const BLEND = 0.35;
  const M = {
    phi: 0,
    hi: 0,
    tgt: 0,
    again: false,
    pendingCoin: false,
    coinRefused: false,
    turns: 0,
    done: false,
    tEnd: 0,
    /** 0 동전 없음, 1 들어가는 중, 2 들어앉음 */
    seat: 0,
    insT0: 0,
    /** 동전이 통에 누워 있는 시작 시각(없으면 null) */
    fallT0: null as number | null,
    /** 이 바퀴에서 동전이 떨어지기 시작한 시각 */
    outT0: null as number | null,
    tW0: null as number | null,
    tR0: null as number | null,
    dropped: 0
  };
  const balls: { mesh: THREE.Mesh; tE0: number | null }[] = [
    { mesh: capX, tE0: null },
    { mesh: capX2, tE0: null }
  ];
  const mf = { handOn: false, back: false, push: false, take: false, blocked: false, coinSeat: false, coinLie: false };
  const seatReady = (): boolean => M.seat === 2 || (M.seat === 1 && mt - M.insT0 >= SEAT_T);
  const limitNow = (): number => {
    if (M.outT0 !== null) return mt - M.outT0 >= K.U_COIN_FALL + 0.05 ? 360 : K.TH_COIN_OUT;
    return seatReady() ? K.TH_COIN_OUT : K.TH_BLOCK;
  };
  const floorNow = (): number => (M.hi <= K.TH_FREE ? 0 : M.hi);
  const wrapOk = (): boolean => M.tW0 !== null && mt - M.tW0 >= K.U_ARR && M.tR0 !== null && mt - M.tR0 >= REFILL_T;
  const insertCoin = (): void => {
    M.seat = 1;
    M.insT0 = mt;
    M.fallT0 = null; // 통에 누운 동전은 비워진다
    M.coinRefused = false;
  };
  const tryWrap = (): void => {
    if (!M.done) return;
    if (!(M.tgt < 360 || M.again || M.pendingCoin)) return;
    if (!wrapOk()) return;
    M.turns += 1;
    M.phi = 0;
    M.hi = 0;
    M.done = false;
    M.tW0 = null;
    M.tR0 = null;
    M.outT0 = null;
    // 앞 바퀴를 마치려던 목표(360°)는 새 바퀴로 넘기지 않는다(동전만 넣으려고 기다렸다면 손잡이는 처음 자리에서 기다림)
    if (!M.again && M.tgt >= 360) M.tgt = 0;
    M.again = false;
    balls[M.turns % 2]!.tE0 = null;
    if (M.pendingCoin) {
      M.pendingCoin = false;
      insertCoin();
    }
  };
  const advance = (maxStep: number): void => {
    tryWrap();
    if (M.done) return;
    const lim = Math.max(M.phi, limitNow());
    const fl = Math.min(M.phi, floorNow());
    const want = Math.max(fl, Math.min(M.tgt, lim));
    const d = want - M.phi;
    M.phi += Math.max(-maxStep, Math.min(maxStep, d));
    if (M.phi > M.hi) M.hi = M.phi;
    if (M.seat >= 1 && M.outT0 === null && M.phi >= K.TH_COIN_OUT - 1e-9) {
      M.seat = 0;
      M.fallT0 = mt;
      M.outT0 = mt;
    }
    const cb = balls[M.turns % 2]!;
    if (cb.tE0 === null && M.phi >= K.TH_E) {
      cb.tE0 = mt;
      M.dropped += 1;
    }
    if (M.tW0 === null && M.phi >= K.TH_W) M.tW0 = mt;
    // 「동전 넣기」를 눌렀을 때 손잡이가 처음 구간 안에 있었다면 손잡이가 처음 자리로 돌아온 뒤 동전이 들어간다
    if (M.pendingCoin && M.seat === 0 && M.phi <= 2) {
      M.pendingCoin = false;
      insertCoin();
    }
    if (M.phi >= 360 - 1e-9) {
      M.phi = 360;
      M.hi = 360;
      M.done = true;
      M.tEnd = mt;
      M.tR0 = mt + REFILL_DELAY;
    }
  };
  /** 자동 움직임의 지금 장면에서 이어서 시작한다(캡슐·동전·손잡이가 튀지 않게) */
  const enterManual = (): void => {
    const c = K.mod(tm, K.T);
    mt = 0;
    M.turns = 0;
    M.done = c >= 10;
    M.phi = M.done ? 360 : K.theta(c);
    M.hi = M.phi;
    M.tgt = M.phi;
    M.again = false;
    M.pendingCoin = false;
    M.coinRefused = false;
    M.seat = c < 2.5 ? 0 : c < 4.2 ? 1 : c < 6.8 ? 2 : 0;
    M.insT0 = mt - (c - 2.5);
    M.fallT0 = c >= 6.8 && c < 13.6 ? mt - (c - 6.8) : null;
    M.outT0 = c >= 6.8 ? mt - (c - 6.8) : null;
    balls[0]!.tE0 = c >= K.TE ? mt - (c - K.TE) : null;
    balls[1]!.tE0 = null;
    M.dropped = c >= K.TE ? 1 : 0;
    M.tW0 = c >= K.TW ? mt - (c - K.TW) : null;
    M.tEnd = mt - (c - 10);
    if (M.done) {
      const f = K.refillSize(c);
      M.tR0 = c >= 12.6 ? mt - REFILL_T * K.invS(f) : mt + (12.6 - c);
    } else M.tR0 = null;
    manual = true;
  };
  /** 지금 상태와 가장 가까운 자동 시각 c */
  const autoTimeNow = (): number => {
    if (M.done) {
      const cb = balls[M.turns % 2]!;
      const cc = cb.tE0 === null ? 10 + (mt - M.tEnd) : K.TE + (mt - cb.tE0);
      return Math.max(10, Math.min(14.99, cc));
    }
    if (M.seat === 1 && mt - M.insT0 < SEAT_T) return 2.5 + (mt - M.insT0);
    if (M.seat >= 1) return 4.2 + 2.6 * K.invS(M.phi / K.TH_COIN_OUT);
    if (M.outT0 !== null) {
      if (M.phi <= K.TH_COIN_OUT + 1e-6) return 6.8 + Math.min(1, mt - M.outT0);
      return 7.8 + 2.2 * K.invS((M.phi - K.TH_COIN_OUT) / (360 - K.TH_COIN_OUT));
    }
    if (M.phi > 0.01) return 0.5 + 0.7 * K.invS(M.phi / K.TH_BLOCK);
    return 0;
  };
  // 자동으로 돌아갈 때 캡슐·동전이 짧게(0.35초) 부드럽게 이어지게 하려고 그 순간의 모습을 적어 둔다
  const blendMeshes: THREE.Object3D[] = [capX, capX2, ...capH, ...capW, capNew, coinG];
  const snap: { p: THREE.Vector3; s: number; v: boolean }[] = blendMeshes.map(() => ({ p: v3(0, 0, 0), s: 0, v: false }));
  let snapCoinRot = 0;
  const tmpP = v3(0, 0, 0);
  const leaveManual = (): void => {
    if (!manual) return;
    blendMeshes.forEach((m, i) => {
      const sn = snap[i]!;
      sn.p.copy(m.position);
      sn.s = m.visible ? m.scale.x : 0;
      sn.v = m.visible && sn.s > 1e-4;
    });
    snapCoinRot = coinG.rotation.z;
    tm = autoTimeNow();
    manual = false;
    blendT = 0;
  };
  const blendOne = (m: THREE.Object3D, sn: { p: THREE.Vector3; s: number; v: boolean }, k: number): void => {
    const tv = m.visible && m.scale.x > 1e-4;
    const s1 = tv ? m.scale.x : 0;
    const s0 = sn.v ? sn.s : 0;
    if (sn.v && tv) tmpP.lerpVectors(sn.p, m.position, k);
    else if (sn.v) tmpP.copy(sn.p);
    else tmpP.copy(m.position);
    const s = s0 + (s1 - s0) * k;
    m.position.copy(tmpP);
    m.scale.setScalar(Math.max(s, 1e-4));
    m.visible = s > 1e-4;
  };
  const ctlSetPhiNote = (): string => {
    // 학생에게 보이는 「손잡이」 줄(막힘·거꾸로·동전 순서의 까닭)
    if (M.coinRefused) return '손잡이를 이미 많이 돌렸어요. 이 바퀴를 끝낸 다음에 새 동전을 넣어요.';
    if (!M.done && M.tgt > M.phi + 0.5 && M.phi >= K.TH_BLOCK - 0.05 && !seatReady() && M.outT0 === null) {
      return '동전이 없어요. 걸림 턱의 벽이 주황 걸쇠에 막혀 26°보다 더 돌지 않아요.';
    }
    if (!M.done && M.tgt < M.phi - 0.5 && M.hi > K.TH_FREE) return '거꾸로는 돌지 않아요. 톱니바퀴와 청록색 걸쇠가 막아요.';
    if (!M.done && M.tgt > M.phi + 0.5 && M.outT0 !== null && M.phi <= K.TH_COIN_OUT + 1e-6) return '동전이 통으로 떨어진 다음에 손잡이가 계속 돌아요.';
    if (M.done && M.tgt < 360 && !wrapOk()) return '캡슐이 나오고 기다리던 캡슐이 내려앉은 다음에 다시 돌려요.';
    return '';
  };
  const nowTextM = (): string => {
    const moving = M.tgt > M.phi + 0.01;
    if (M.done) {
      const cb = balls[M.turns % 2]!;
      const cB = cb.tE0 === null ? 0 : K.TE + (mt - cb.tE0);
      if (cB >= 11.5 && cB < 12.3) return '손이 캡슐을 꺼냄';
      if (cB >= K.TG && cB < 11.5) return '캡슐이 미끄럼길을 지나감';
      if (cB < K.TG) return '캡슐이 떨어짐';
      return '한 바퀴를 마침. 다시 동전을 넣어요';
    }
    if (M.seat === 1 && mt - M.insT0 < SEAT_T) return '동전이 동전 자리로 들어감';
    if (M.outT0 !== null && M.phi <= K.TH_COIN_OUT + 1e-6 && mt - M.outT0 < K.U_COIN_FALL + 0.05) return '동전이 통으로 떨어짐';
    if (moving && M.phi >= K.TH_BLOCK - 0.05 && !seatReady() && M.outT0 === null) return '동전 없이 손잡이가 막힘';
    if (moving) return M.outT0 !== null ? '원판이 돌아 캡슐이 출구로 감' : '손잡이를 돌려 동전이 걸쇠를 듦';
    if (M.seat >= 1 && M.phi < 0.01) return '동전이 들어 있어요. 손잡이를 돌려요';
    if (M.phi > 0.01) return '손잡이가 멈춰 있음';
    return M.seat === 0 ? '쉬고 있음. 동전이 필요해요' : '쉬고 있음';
  };
  const placeBall = (b: { mesh: THREE.Mesh; tE0: number | null }, th: number): void => {
    if (b.tE0 === null && th >= 360) return;
    const uE = b.tE0 === null ? -1 : mt - b.tE0;
    K.exitBallM(th, uE, ball);
    let esz = ball.show ? ball.size : 0;
    if (stage === 1 && uE >= K.U_G) {
      if (ball.z > 0.7) esz = 0;
      else if (ball.z > 0.5) esz *= 1 - S((ball.z - 0.5) / 0.2);
    }
    setCap(b.mesh, ball.x, ball.y, ball.z, esz);
    b.mesh.rotation.set(ball.rx, 0, 0);
    const cB = uE >= 0 ? K.TE + uE : 0;
    if (stage === 0 && uE >= 0 && cB >= 11.5 && cB < 12.2) {
      mf.take = true;
      takeCap.position.set(ball.x, ball.y + K.RC + 0.03, ball.z);
    }
  };
  const applyManual = (): void => {
    const th = M.phi;
    cNow = th;
    thNow = th;
    spin.rotation.z = -th * DEG;
    diskG.rotation.y = (th / 5) * DEG;
    mf.take = false;
    // 이 바퀴의 캡슐과 앞 바퀴의 캡슐
    const cur = balls[M.turns % 2]!;
    const prev = balls[(M.turns + 1) % 2]!;
    cur.mesh.visible = false;
    prev.mesh.visible = false;
    placeBall(cur, th);
    if (prev.tE0 !== null) placeBall(prev, 360);
    for (let k = 0; k < 3; k++) {
      K.holeXZTh(th, k, hxz);
      setCap(capH[k]!, hxz.x, 1.82, hxz.z, 1);
    }
    const uW = M.tW0 === null ? -1 : mt - M.tW0;
    const wy = K.waitYM(th, uW);
    setCap(capW[0]!, K.W_X, wy, K.W_Z, 1);
    setCap(capW[1]!, K.W_X, wy + 0.4, K.W_Z, 1);
    setCap(capW[2]!, K.W_X, wy + 0.8, K.W_Z, 1);
    const f = M.tR0 === null ? 0 : K.S((mt - M.tR0) / REFILL_T);
    setCap(capNew, K.W_X, 2.82 + 0.2 * f, K.W_Z, f);

    // 두 걸쇠
    const lam = K.lambdaAtTh(th, seatReady(), tabs);
    lamNow = lam;
    coinPawlG.rotation.z = -lam;
    spring.set(K.springLen(lam));
    plateMesh.position.y = K.springTop(lam) + 0.006;
    rPawlRot.rotation.z = K.ratchetAtTh(th, tabs);

    // 동전
    if (M.seat >= 1) {
      if (M.seat === 1 && mt - M.insT0 < SEAT_T) K.coinState(2.5 + (mt - M.insT0), coin);
      else K.coinTurnM(th, coin);
    } else if (M.fallT0 !== null) K.coinFallM(mt - M.fallT0, coin);
    else {
      coin.show = false;
      coin.size = 0;
      coin.x = 0;
      coin.y = 0;
      coin.rotZ = 0;
    }
    coinG.visible = coin.show && (stage === 0 || stage === 3);
    coinG.position.set(coin.x, coin.y, 1.455);
    coinG.rotation.z = coin.rotZ;
    coinG.scale.setScalar(Math.max(coin.size, 1e-4));
    mf.coinSeat = M.seat >= 1;
    mf.coinLie = M.seat === 0 && M.fallT0 !== null && coin.show;

    // 화살표: 손이 앞으로 돌리려는 힘(막혀 있어도 힘은 든다)과 돌려놓는 힘
    const pulling = M.tgt > M.phi + 0.01 && !M.done;
    mf.blocked = pulling && M.phi >= K.TH_BLOCK - 0.05 && !seatReady() && M.outT0 === null;
    mf.handOn = pulling;
    mf.back = !M.done && M.tgt < M.phi - 0.01 && M.hi <= K.TH_FREE;
    mf.push = stage === 1 && pulling && !mf.blocked && cur.tE0 === null;
    handTurn.visible = mf.handOn && (stage === 0 || stage === 2);
    handBack.visible = mf.back && (stage === 0 || stage === 2);
    handSmall.visible = mf.handOn && stage === 3;
    handSmallBack.visible = mf.back && stage === 3;
    blocked.visible = stage === 3 && mf.blocked;
    const A = (K.E_DEG + (-72 + th / 5)) * DEG;
    diskPush.visible = mf.push;
    {
      const a0 = A - 20.6 * DEG;
      diskPush.position.set(0.62 * Math.cos(a0), 1.84, -0.62 * Math.sin(a0));
      diskPush.rotation.set(0, A + Math.PI / 2, 0);
    }
    takeCap.visible = stage === 0 && mf.take;

    // 지시점: 맨 아래 기다리는 캡슐(내려앉은 뒤에는 그 위의 캡슐)
    const wb = uW >= K.U_ARR ? wy + 0.4 : wy;
    tipWait.position.set(K.W_X + 0.146, wb + 0.06, K.W_Z + 0.127);

    // 이름표
    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      const w = tagWraps[i]!;
      if (d.text === '원판이 미는 힘' && d.stage === 1) w.position.set(diskPush.position.x - 0.11 * Math.sin(A), 1.84 + 0.3, diskPush.position.z - 0.11 * Math.cos(A));
      let on = true;
      switch (d.text) {
        case '손으로 돌리는 힘':
        case '손으로 돌리는 쪽':
          on = mf.handOn;
          break;
        case '손으로 꺼냄':
          on = mf.take;
          break;
        case '구멍 난 원판':
          on = d.stage === 1 ? !mf.push : true;
          break;
        case '원판이 미는 힘':
          on = mf.push;
          break;
        case '장난감 동전':
          on = d.pos[1] > 1 ? mf.coinSeat : mf.coinLie;
          break;
        case '동전 자리':
          on = M.done || M.phi < 0.5;
          break;
        case '턱이 걸쇠에 막힘':
          on = mf.blocked;
          break;
        default:
          on = true;
      }
      w.visible = d.stage === stage && on;
    }
  };

  const apply = (): void => {
    if (manual) {
      applyManual();
      return;
    }
    capX2.visible = false;
    const c = K.mod(tm, K.T);
    cNow = c;
    const th = K.theta(c);
    thNow = th;
    spin.rotation.z = -th * DEG;
    diskG.rotation.y = (th / 5) * DEG;

    // 캡슐
    K.exitBall(c, ball);
    let esz = ball.show ? ball.size : 0;
    if (stage === 1 && c >= K.TG) {
      if (ball.z > 0.7) esz = 0;
      else if (ball.z > 0.5) esz *= 1 - S((ball.z - 0.5) / 0.2);
    }
    setCap(capX, ball.x, ball.y, ball.z, esz);
    capX.rotation.set(ball.rx, 0, 0);
    for (let k = 0; k < 3; k++) {
      K.holeXZ(c, k, hxz);
      setCap(capH[k]!, hxz.x, 1.82, hxz.z, 1);
    }
    const wy = K.waitY(c);
    setCap(capW[0]!, K.W_X, wy, K.W_Z, 1);
    setCap(capW[1]!, K.W_X, wy + 0.4, K.W_Z, 1);
    setCap(capW[2]!, K.W_X, wy + 0.8, K.W_Z, 1);
    const f = K.refillSize(c);
    setCap(capNew, K.W_X, 2.82 + 0.2 * f, K.W_Z, f);

    // 동전 걸쇠
    const lam = K.lambdaAt(c, tabs);
    lamNow = lam;
    coinPawlG.rotation.z = -lam;
    const top = K.springTop(lam);
    spring.set(K.springLen(lam));
    plateMesh.position.y = top + 0.006;

    // 톱니 걸쇠
    rPawlRot.rotation.z = K.ratchetAt(c, tabs);

    // 동전
    K.coinState(c, coin);
    coinG.visible = coin.show && (stage === 0 || stage === 3);
    coinG.position.set(coin.x, coin.y, 1.455);
    coinG.rotation.z = coin.rotZ;
    coinG.scale.setScalar(Math.max(coin.size, 1e-4));

    // 화살표
    const on = handOn(c);
    const back = c >= 1.8 && c < 2.4;
    handTurn.visible = on && (stage === 0 || stage === 2);
    handBack.visible = back && (stage === 0 || stage === 2);
    handSmall.visible = on && stage === 3;
    handSmallBack.visible = back && stage === 3;
    blocked.visible = stage === 3 && c >= 0.9 && c < 1.8;
    // 원판이 캡슐을 미는 힘
    const q = K.qDeg(c);
    const A = (K.E_DEG + q) * DEG;
    const pushOn = stage === 1 && ((c >= 4.2 && c < 6.8) || (c >= 7.8 && c < 9.5));
    diskPush.visible = pushOn;
    {
      const a0 = A - 20.6 * DEG;
      diskPush.position.set(0.62 * Math.cos(a0), 1.84, -0.62 * Math.sin(a0));
      diskPush.rotation.set(0, A + Math.PI / 2, 0);
    }
    // 캡슐을 꺼내는 손
    const takeOn = stage === 0 && c >= 11.5 && c < 12.2;
    takeCap.visible = takeOn;
    takeCap.position.set(ball.x, ball.y + K.RC + 0.03, ball.z);

    // 지시점: 맨 아래 기다리는 캡슐(내려앉은 뒤에는 그 위의 캡슐)
    const wb = c < K.TARR ? wy : wy + 0.4;
    tipWait.position.set(K.W_X + 0.146, wb + 0.06, K.W_Z + 0.127);

    // 이름표
    for (let i = 0; i < TAGS.length; i++) {
      const d = TAGS[i]!;
      const w = tagWraps[i]!;
      if (d.text === '원판이 미는 힘' && d.stage === 1) {
        // 화살표 바로 위(화살표와 겹치지 않게 .30 위)
        w.position.set(diskPush.position.x - 0.11 * Math.sin(A), 1.84 + 0.3, diskPush.position.z - 0.11 * Math.cos(A));
      }
      w.visible = d.stage === stage && (d.when === undefined || d.when(c));
    }

    // 조작에서 자동으로 돌아온 직후 0.35초 동안 캡슐·동전을 직전의 모습에서 부드럽게 잇는다
    if (blendT < BLEND) {
      const k = K.S(blendT / BLEND);
      blendMeshes.forEach((m, i) => blendOne(m, snap[i]!, k));
      coinG.rotation.z = snapCoinRot + (coinG.rotation.z - snapCoinRot) * k;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(3, Math.round(i)));
    setStageVis();
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const nowText = (c: number): string => {
    if (c < 0.5) return '쉬고 있음';
    if (c < 1.2) return '동전 없이 손잡이를 조금 돌림';
    if (c < 1.8) return '막힌 채 힘을 줌';
    if (c < 2.4) return '처음 자리로 돌려놓음';
    if (c < 2.5) return '쉬고 있음';
    if (c < 3.8) return '동전이 나타나 들어감';
    if (c < 4.2) return '동전이 제자리에서 쉼';
    if (c < 6.8) return '손잡이를 돌려 동전이 걸쇠를 듦';
    if (c < 7.204) return '잠깐 멈추고 동전이 통으로 떨어짐';
    if (c < 7.8) return '잠깐 쉼';
    if (c < 9.736) return '원판이 돌아 캡슐이 출구로 감';
    if (c < 11.185) return '캡슐이 미끄럼길을 지나감';
    if (c < 11.5) return '캡슐이 앞에서 멈춤';
    if (c < 12.3) return '손이 캡슐을 꺼냄';
    if (c < 12.6) return '쉬고 있음';
    if (c < 13) return '다른 캡슐을 채움';
    if (c < 13.4) return '다른 캡슐을 채우고 동전 통을 비움';
    if (c < 13.6) return '동전 통을 비움';
    return '쉬고 있음';
  };
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const c = cNow;
    out.push({ label: '손잡이를 돌린 각', value: `${Math.round(thNow)}°` });
    out.push({ label: '원판이 돈 각', value: `${(thNow / 5).toFixed(1)}°` });
    if (manual) {
      // 조작 중: 같은 줄에 조작 값으로 정해진 값을 보인다
      const msg = ctlSetPhiNote();
      out.push({ label: '돌린 바퀴', value: `${M.turns + (M.done ? 1 : 0)}번(한 바퀴에 캡슐 1개)` });
      if (stage === 2) out.push({ label: '기어의 잇수', value: '작은 기어 10개, 원판 50개' });
      if (stage === 1) {
        out.push({ label: '떨어진 캡슐', value: `${M.dropped}개` });
        out.push({ label: '빈 구멍', value: M.tW0 === null ? '다음 캡슐을 기다림' : '새 캡슐이 들어감' });
      }
      if (stage === 3) {
        out.push({ label: '동전 걸쇠를 든 각', value: `${((lamNow * 180) / Math.PI).toFixed(1)}°` });
        out.push({ label: '동전', value: M.seat === 1 && mt - M.insT0 < SEAT_T ? '들어가는 중' : M.seat >= 1 ? '걸쇠를 지나게 하는 중' : M.fallT0 !== null ? '동전 통으로 떨어졌어요' : '없음. 동전을 넣어야 해요' });
        out.push({ label: '거꾸로 막기', value: M.hi <= K.TH_FREE ? '처음 구간이라 풀림' : '톱니와 걸쇠가 막음' });
      }
      if (msg !== '') out.push({ label: '손잡이', value: msg });
      out.push({ label: '지금', value: nowTextM() });
    } else {
    if (stage === 2) out.push({ label: '기어의 잇수', value: '작은 기어 10개, 원판 50개' });
    if (stage === 1) {
      out.push({ label: '떨어진 캡슐', value: c < K.TE ? '0개' : '1개' });
      out.push({ label: '빈 구멍', value: c < K.TARR ? '다음 캡슐을 기다림' : '새 캡슐이 들어감' });
    }
    if (stage === 3) {
      out.push({ label: '동전 걸쇠를 든 각', value: `${((lamNow * 180) / Math.PI).toFixed(1)}°` });
      out.push({ label: '동전', value: c < 3.8 ? '없음 또는 넣는 중' : c < 6.8 ? '걸쇠를 지나게 하는 중' : c < 7.204 ? '동전 통으로 떨어지는 중' : '들어가지 않음' });
      out.push({ label: '거꾸로 막기', value: c >= 1.8 && c < 2.4 ? '처음 자리로 돌리는 중' : thNow < 43 ? '처음 구간이라 풀림' : '톱니와 걸쇠가 막음' });
    }
    out.push({ label: '지금', value: nowText(c) });
    }
    const principle = [
      '손잡이를 한 바퀴 돌리면 원판은 한 칸 돌아요. 원판의 다음 캡슐만 출구로 가요. 막는 판은 쌓인 캡슐을 남겨요.',
      '원판의 벽이 캡슐을 밀어요. 캡슐의 중심이 출구 모서리를 넘어야 떨어지기 시작해요. 출구에 조금 닿았다고 갑자기 빠지는 것이 아니에요. 빈 구멍은 막는 판을 지나 기다리던 캡슐을 하나 받아요.',
      '작은 기어의 이 10개가 원판의 이 50개와 맞물려요. 작은 기어가 한 바퀴 돌면 원판은 5분의 1바퀴 돌아요. 톱니바퀴와 청록색 걸쇠는 작동한 다음 손잡이가 거꾸로 도는 것을 막아요.',
      '동전이 없으면 걸림 턱의 벽이 주황 걸쇠에 막혀요. 동전이 있으면 동전의 둥근 가장자리가 걸쇠를 들어 벽이 지나가게 해요. 동전은 아래의 통으로 떨어지고, 걸쇠는 한 바퀴의 끝에 다시 제자리로 와요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '캡슐 안의 작은 물건은 어린아이가 삼키면 위험해요. 어린아이의 손이 닿지 않게 하세요. 기계 안이나 나오는 곳에 손을 깊이 넣지 마세요. 걸리면 관리하는 사람에게 말하세요.' });
    out.push({ label: '메모', value: '돈을 쓰기 전에는 어른과 이야기해요. 이 장면은 기계 속을 설명하며, 실제로 어떤 캡슐이 나오는지나 뽑는 방법을 나타내지 않아요.' });
    out.push({ label: '메모', value: '실제 기계는 솔을 쓰거나 원판과 걸쇠의 모양이 다를 수 있어요. 이 모형은 손잡이 한 바퀴에 원판이 한 칸 돌게 했어요. 동전의 크기를 확인하는 자세한 장치는 뺐어요.' });
    const memo4 = [
      '뽑은 캡슐과 동전을 꺼내고 다른 캡슐을 채우는 장면을 짧게 보였어요. 쌓인 13개는 움직이지 않게 줄였어요. 투명한 통은 테두리만 그렸어요. 보라색은 손이 손잡이를 돌리는 힘이고, 나오는 곳에서는 손이 캡슐을 꺼내는 힘이에요.',
      '원판과 바닥, 막는 판을 같은 원통 모양으로 자르고 캡슐은 자르지 않았어요. 쌓인 캡슐과 먼 길을 뺐어요. 세로 안내 살은 설명용이고, 살을 붙잡는 통은 뺐어요. 자주색 화살표는 원판 벽이 캡슐을 미는 힘이에요. 공의 흔들림과 튐을 뺐어요.',
      '캡슐과 덮개를 뺐어요. 보라색 화살표가 손의 힘이에요. 기어가 한 바퀴 도는 수는 제품마다 달라요. 손잡이를 처음 43° 동안은 톱니바퀴가 매끈해서 거꾸로 돌릴 수 있고, 작동한 뒤에도 걸쇠가 걸리기 전까지 작게 되돌아올 수 있어요.',
      '앞판과 손잡이를 뺐어요. 동전에는 실제 나라의 무늬를 쓰지 않았어요. 빨간 화살표는 턱이 걸쇠를 미는 힘이에요. 처음에는 아직 톱니에 걸리지 않아 손잡이를 처음 자리로 되돌려요. 동전을 쓰는 장치의 치수는 실제와 달라요.'
    ];
    out.push({ label: '메모', value: memo4[stage]! });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '기계 전체', hint: '동전을 넣은 다음 손잡이가 한 바퀴 돌아요. 그때 캡슐은 몇 개 나오나요?', view: { pos: [1.55, 2.75, 5.95], target: [0.02, 1.64, 0.2] } },
      { id: 'capsule', label: '하나씩 떨어지기', hint: '캡슐의 가운데가 출구 모서리를 넘는 순간을 보세요. 빈 구멍에는 어느 캡슐이 들어가나요?', view: { pos: [3.12, 3.13, 2.74], target: [0.45, 2.0, 0.3] } },
      { id: 'gear', label: '손잡이와 기어', hint: '손잡이가 한 바퀴 돌 때 원판은 얼마나 도나요? 톱니에 닿은 청록색 걸쇠도 보세요.', view: { pos: [2.6, 2.6, 3.55], target: [0.05, 1.46, 0.72] } },
      { id: 'coin', label: '동전과 걸쇠', hint: '처음에는 턱이 걸쇠에 막혀요. 동전이 돌면 동전의 가장자리가 걸쇠를 어떻게 움직이나요?', view: { pos: [0.05, 1.58, 3.95], target: [-0.08, 1.33, 1.45] } }
    ],
    setStage,
    notes,
    // 조작: 사람이 하는 두 동작 — 동전을 동전 자리에 넣는 것, 손잡이를 돌리는 것. 모든 단계에서 쓴다(그림이 보이지 않는 부품은 그 단계에서 그대로 숨는다).
    controls: [
      { id: 'handle', label: '손잡이 돌린 각', min: 0, max: 360, step: 1, value: 0, unit: '°' },
      { id: 'coin', label: '동전 넣기', min: 0, max: 1, step: 1, value: 0, unit: '개' }
    ],
    presets: [
      { label: '동전 넣기', values: { coin: 1 } },
      { label: '한 바퀴 돌리기', values: { handle: 360 } },
      { label: '조금 돌려 보기', values: { handle: 60 } }
    ],
    setControl(id: string, v: number): void {
      if (id === 'handle') {
        if (!manual) enterManual();
        const nv = Math.max(0, Math.min(360, v));
        if (M.done) {
          if (nv >= 360) M.again = true;
          M.tgt = nv;
        } else {
          M.tgt = nv;
          M.pendingCoin = false;
        }
        M.coinRefused = false;
        advance(JUMP);
        apply();
      } else if (id === 'coin' && v >= 0.5) {
        if (!manual) enterManual();
        if (M.seat === 0) {
          if (M.done) M.pendingCoin = true;
          else if (M.phi <= 2) insertCoin();
          else if (M.hi <= K.TH_FREE) {
            M.pendingCoin = true;
            M.tgt = 0;
          } else M.coinRefused = true;
        }
        advance(JUMP);
        apply();
      }
    },
    resetControls(): void {
      leaveManual();
      apply();
    },
    isManual: () => manual,
    update(dt: number, speed: number): void {
      if (manual) {
        mt += dt * speed;
        advance(RATE * dt * speed);
      } else {
        tm += dt * speed;
        if (blendT < BLEND) blendT = Math.min(BLEND, blendT + dt);
      }
      apply();
    },
    view: { pos: [1.55, 2.75, 5.95], target: [0.02, 1.64, 0.2] },
    dispose(): void {
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
