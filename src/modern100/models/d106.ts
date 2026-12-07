// 106 가스레인지의 불꽃 지킴 장치 — 손잡이를 눌러 밸브를 열고, 불꽃이 데운 열 감지 막대의 전기로 전자석이 밸브를 붙잡는다.
// 설계표 docs/modern100-sheets/106.md · 식은 kit/k106.ts. 0단계는 닫힌 레인지, 1·2단계는 z ≤ 0 반쪽(열린 쪽이 +z, 카메라 쪽).
// 자동 움직임은 시각 t 만의 닫힌 식(T = 16 초). 조작(누르기·돌리기·바람)은 모든 단계에서, 정지 중에도 바로 그려진다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { brass, copper, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { extrude, lathe, merge, mesh, sweepPlanar, type V2 } from '../../models/parts/geom';
import { boxGeo, boxMesh, cylGeo, named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import { mdPluck } from '../sound';
import type { ModernModel } from '../types';
import * as K from '../kit/k106';

const CUT = 0xf2c79b; // 잘린 면 살구색
const AXY = 1.2; // 밸브 축의 높이
const DEG = K.DEG;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────────── 모양 도우미 ─────────────

/** 지시선 끝의 보이지 않는 아주 작은 삼각형(d019 drivePostTip 과 같은 방법) */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): void {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
}

/** 단면을 반시계로 바로잡는다(첫 점을 되풀이하지 않는다) */
function orient(sec: V2[]): V2[] {
  let area = 0;
  for (let i = 0; i < sec.length; i++) {
    const a = sec[i]!;
    const b = sec[(i + 1) % sec.length]!;
    area += a[0] * b[1] - b[0] * a[1];
  }
  return area < 0 ? [...sec].reverse() : [...sec];
}
/** 닫힌 단면: 반시계로 바로잡고 첫 점을 맨 끝에 다시 붙여 라테를 닫는다 */
function closedSec(sec: V2[]): V2[] {
  const s = orient(sec);
  const f = s[0]!;
  const l = s[s.length - 1]!;
  if (Math.hypot(f[0] - l[0], f[1] - l[1]) > 1e-9) s.push([f[0], f[1]]);
  return s;
}

interface LatheOpts {
  half?: boolean;
  /** true 면 단면을 닫지 않고 그대로(열린 선) 돌린다 */
  open?: boolean;
  phi0?: number;
  phiLen?: number;
  segs?: number;
  /** 축의 높이(기본 AXY) */
  ay?: number;
}
/** 단면 (r, x) → 축이 x 방향인 회전체. half 면 z ≤ 0 반쪽(φ0 = π/2, φLen = π) */
function latheX(sec: V2[], o: LatheOpts = {}): THREE.BufferGeometry {
  const half = o.half === true;
  const s = o.open === true ? sec : closedSec(sec);
  const g = lathe(s, o.segs ?? 48, o.phi0 ?? (half ? Math.PI / 2 : 0), o.phiLen ?? (half ? Math.PI : Math.PI * 2));
  g.rotateZ(-Math.PI / 2);
  g.translate(0, o.ay ?? AXY, 0);
  return g;
}

/** 반쪽 회전체의 잘린 면: 직사각형 조각 [x0, x1, y0, y1](세계 y)을 z 0 ~ 0.004 로 */
type Rect = [number, number, number, number];
function cutGeo(rects: Rect[]): THREE.BufferGeometry {
  return merge(rects.map(([x0, x1, y0, y1]) => boxGeo(x0, x1, y0, y1, 0, 0.004)));
}

/** 반쪽 회전체 + 잘린 면. 잘린 면 재질은 capMat */
function addHalf(parent: THREE.Object3D, name: string, sec: V2[], mat: THREE.Material, capMat: THREE.Material, rects: Rect[], segs = 48): THREE.Mesh {
  const body = named(mesh(latheX(sec, { half: true, segs }), mat), name);
  const cap = named(mesh(cutGeo(rects), capMat), `${name}Cut`);
  cap.castShadow = false;
  parent.add(body, cap);
  return body;
}

/** x 방향 판(앞판·뒷벽): 모양은 (z, y) 평면. 구멍은 [y, r](중심 z 0). half 면 z −1 ~ 0 에 반원 홈 */
function panelXGeo(x0: number, x1: number, y0: number, y1: number, holes: [number, number][], half: boolean): THREE.BufferGeometry {
  const s = new THREE.Shape();
  if (half) {
    s.moveTo(-1, y0);
    s.lineTo(0, y0);
    for (const [hy, r] of [...holes].sort((a, b) => a[0] - b[0])) {
      s.lineTo(0, hy - r);
      s.absarc(0, hy, r, -Math.PI / 2, (-3 * Math.PI) / 2, true);
    }
    s.lineTo(0, y1);
    s.lineTo(-1, y1);
    s.closePath();
  } else {
    s.moveTo(-1, y0);
    s.lineTo(1, y0);
    s.lineTo(1, y1);
    s.lineTo(-1, y1);
    s.closePath();
    for (const [hy, r] of holes) {
      const p = new THREE.Path();
      p.absarc(0, hy, r, 0, Math.PI * 2, true);
      s.holes.push(p);
    }
  }
  const g = extrude(s, x1 - x0, 0, 32);
  g.rotateY(-Math.PI / 2); // 모양 → z·y 평면, 두께 → x
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** y 방향 판(윗판): 모양은 (x, z) 평면. 구멍은 [x, r](중심 z 0). half 면 z −1 ~ 0 에 반원 홈 */
function plateYGeo(x0: number, x1: number, y0: number, y1: number, holes: [number, number][], half: boolean): THREE.BufferGeometry {
  const s = new THREE.Shape();
  if (half) {
    s.moveTo(x0, -1);
    s.lineTo(x1, -1);
    s.lineTo(x1, 0);
    for (const [hx, r] of [...holes].sort((a, b) => b[0] - a[0])) {
      s.lineTo(hx + r, 0);
      s.absarc(hx, 0, r, 0, -Math.PI, true);
    }
    s.lineTo(x0, 0);
    s.closePath();
  } else {
    s.moveTo(x0, -1);
    s.lineTo(x1, -1);
    s.lineTo(x1, 1);
    s.lineTo(x0, 1);
    s.closePath();
    for (const [hx, r] of holes) {
      const p = new THREE.Path();
      p.absarc(hx, 0, r, 0, Math.PI * 2, true);
      s.holes.push(p);
    }
  }
  const g = extrude(s, y1 - y0, 0, 32);
  g.rotateX(Math.PI / 2); // 모양 y → 세계 z, 두께 → y
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 막대 하나: a → b, 반지름 r */
function segGeo(a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.BufferGeometry {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r, r, len, 8);
  const dir = b.clone().sub(a).normalize();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir));
  const mid = a.clone().add(b).multiplyScalar(0.5);
  g.translate(mid.x, mid.y, mid.z);
  return g;
}

/** 반쪽 관의 단면(n, b): 바깥 r, 안 r. z ≤ 0 쪽 반원 고리 */
function halfPipeProfile(rIn: number, rOut: number, n = 14): V2[] {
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
function circleProfile(r: number, n = 12): V2[] {
  const pts: V2[] = [];
  for (let i = 0; i < n; i++) pts.push([r * Math.cos((2 * Math.PI * i) / n), r * Math.sin((2 * Math.PI * i) / n)]);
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

/** 평면 화살표(+y 방향 막대 r .014 · 머리 원뿔 r .04). 길이는 매 프레임 scale 로 */
interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
}
function arrowMat(color: number): THREE.MeshStandardMaterial {
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  return m;
}
function finishArrow(grp: THREE.Group): void {
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
    const m = o as THREE.Mesh;
    if (m.isMesh === true) {
      m.castShadow = false;
      m.receiveShadow = false;
      m.renderOrder = 8;
    }
  });
  setMM(grp, { kind: 'arrow' });
}
function makeArrow(name: string, color: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = arrowMat(color);
  const sg = new THREE.CylinderGeometry(0.014, 0.014, 1, 12);
  sg.translate(0, 0.5, 0);
  const shaft = mesh(sg, m);
  const head = mesh(new THREE.ConeGeometry(0.04, 1, 16).translate(0, 0.5, 0), m);
  grp.add(shaft, head);
  finishArrow(grp);
  return { grp, shaft, head };
}
/** 화살표를 (x, y, z) 에서 rot(z 축 둘레, −π/2 = +x · +π/2 = −x) 방향으로 길이 len 만큼 */
function setArrow(a: Arrow, x: number, y: number, z: number, rot: number, len: number): void {
  a.grp.position.set(x, y, z);
  a.grp.rotation.z = rot;
  const hl = Math.min(0.08, 0.5 * len);
  a.shaft.scale.y = Math.max(0.01, len - hl);
  a.head.scale.y = hl;
  a.head.position.y = Math.max(0.01, len - hl);
}

/** 손잡이를 돌리는 힘: 손잡이 앞 x −2.00 에서 r 0.28 · 호 70°. ccw = 앞에서 보아 시계 반대 방향(켜는 쪽) */
function makeTurnArrow(name: string, ccw: boolean): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = arrowMat(0x7a4fd0);
  const R = 0.28;
  const a0 = 15 * DEG;
  const a1 = 85 * DEG;
  const pts: THREE.Vector3[] = [];
  const N = 16;
  for (let i = 0; i <= N; i++) {
    const psi = ccw ? a0 + ((a1 - a0) * i) / N : a1 - ((a1 - a0) * i) / N;
    pts.push(v3(-2.0, AXY + R * Math.cos(psi), -R * Math.sin(psi)));
  }
  grp.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.014, 8), m));
  const last = pts[N]!;
  const t = last.clone().sub(pts[N - 1]!).normalize();
  const head = mesh(new THREE.ConeGeometry(0.04, 0.08, 16).translate(0, 0.04, 0), m);
  head.position.copy(last);
  head.quaternion.setFromUnitVectors(v3(0, 1, 0), t);
  grp.add(head);
  finishArrow(grp);
  return grp;
}

// ───────────── 돌림 마개(자르지 않는다) ─────────────
// 마개 구멍은 θ = 0 에서 +z(앞)를 향하고, 반폭 22.5° 의 부채꼴로 x −0.66 ~ −0.54 가 뚫려 있다. 축 방향 구멍은 r 0.08(x −0.60 ~ −0.20).
const WIN = 22.5 * DEG;
function capQuad(phi: number, e: 1 | -1): THREE.BufferGeometry {
  const P = (r: number, x: number): THREE.Vector3 => v3(x, -r * Math.sin(phi), r * Math.cos(phi));
  const a = P(0.08, -0.66);
  const b = P(0.2, -0.66);
  const c = P(0.2, -0.54);
  const d = P(0.08, -0.54);
  const n = v3(0, e * Math.cos(phi), e * Math.sin(phi)); // 구멍 안쪽을 향한다
  const pos: number[] = [];
  const tri = (p: THREE.Vector3, q: THREE.Vector3, r: THREE.Vector3): void => {
    const cr = q.clone().sub(p).cross(r.clone().sub(p));
    const t = cr.dot(n) >= 0 ? [p, q, r] : [p, r, q];
    for (const v of t) pos.push(v.x, v.y, v.z);
  };
  tri(a, b, c);
  tri(a, c, d);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nn: number[] = [];
  for (let i = 0; i < 6; i++) nn.push(n.x, n.y, n.z);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
  return g;
}
function plugGeos(): { body: THREE.BufferGeometry; dark: THREE.BufferGeometry } {
  const L = (sec: V2[], phi0: number, phiLen: number, segs: number): THREE.BufferGeometry => latheX(sec, { open: true, ay: 0, phi0, phiLen, segs });
  const body = merge([
    L([[0.04, -1.0], [0.2, -1.0], [0.2, -0.66]], 0, Math.PI * 2, 48),
    L([[0.2, -0.66], [0.2, -0.54]], WIN, Math.PI * 2 - 2 * WIN, 42),
    L([[0.2, -0.54], [0.2, -0.2], [0.08, -0.2]], 0, Math.PI * 2, 48)
  ]);
  const dark = merge([
    L([[0.08, -0.2], [0.08, -0.54]], 0, Math.PI * 2, 48), // 축 방향 구멍의 벽
    L([[0.08, -0.54], [0.08, -0.6]], WIN, Math.PI * 2 - 2 * WIN, 42), // 구멍 입구 둘레(옆 구멍 밖)
    L([[0.08, -0.6], [0.04, -0.6], [0.04, -1.0]], 0, Math.PI * 2, 48), // 구멍 바닥과 가운데 구멍
    L([[0.2, -0.66], [0.08, -0.66], [0.08, -0.6]], -WIN, 2 * WIN, 6), // 옆 구멍의 왼벽과 바닥
    L([[0.08, -0.54], [0.2, -0.54]], -WIN, 2 * WIN, 6), // 옆 구멍의 오른벽
    capQuad(WIN, 1),
    capQuad(-WIN, -1)
  ]);
  return { body, dark };
}

// ───────────── 버너 테(홈 16개) ─────────────
function rimGeo(): THREE.BufferGeometry {
  const R = 0.4;
  const Rg = 0.38;
  const hw = 0.015;
  const dA = hw / R;
  const dB = hw / Rg;
  const s = new THREE.Shape();
  const P = (r: number, a: number): V2 => [r * Math.cos(a), r * Math.sin(a)];
  for (let k = 0; k < 16; k++) {
    const a = k * 22.5 * DEG;
    const p0 = P(R, a - dA);
    if (k === 0) s.moveTo(p0[0], p0[1]);
    else s.lineTo(p0[0], p0[1]);
    const p1 = P(Rg, a - dB);
    const p2 = P(Rg, a + dB);
    s.lineTo(p1[0], p1[1]);
    s.lineTo(p2[0], p2[1]);
    const p3 = P(R, a + dA);
    s.lineTo(p3[0], p3[1]);
    s.absarc(0, 0, R, a + dA, a + 22.5 * DEG - dA, false);
  }
  s.closePath();
  const g = extrude(s, 0.08, 0, 8);
  g.rotateX(Math.PI / 2); // 모양 y → 세계 z
  g.translate(-0.6, 2.36, 0);
  return g;
}

const HIDE_Y = -10;
const BX = -0.6; // 버너 중심 x

export default function buildD106(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.0));

  // ───────────── 재질 ─────────────
  const matBody = paint(0xdfe4e8, { grain: false });
  const matTop = paint(0x4a5157, { grain: false });
  const matCut = paint(CUT, { roughness: 0.6, grain: false });
  const matBrass = brass({ color: 0xc9a24a });
  const matPlug = brass({ color: 0xb08a3a });
  const matPlugIn = paint(0x5a4520, { grain: false });
  const matSteel = steel({ color: 0x9aa3ab });
  const matDark = steel({ color: 0x55606a });
  const matWhite = paint(0xf2f2f2, { grain: false });
  const matKnob = plastic(0x2b2f33);
  const matBurner = paint(0x5a5f66, { grain: false });
  const matCap = paint(0x2b2f33, { grain: false });
  const matRubber = rubber({ color: 0x2a2a2a });
  const matDiscSteel = steel({ color: 0x8e979f });
  const matGuide = brass({ color: 0xb08a3a });
  const matCoil = copper({ color: 0xc8743a });
  matCoil.emissive.set(0xff9a30);
  matCoil.emissiveIntensity = 0;
  const matTip = steel({ color: 0x9aa3ab });
  matTip.emissive.set(0xe03a2e);
  matTip.emissiveIntensity = 0;
  const matWireA = copper({ color: 0xc8743a });
  const matWireB = steel({ color: 0xb9c0c6 });
  const matYellow = paint(0xf2b619, { grain: false });
  const matPorcelain = paint(0xf4f1ea, { grain: false });

  const g0 = named(new THREE.Group(), 'stage0Body'); // 0단계 온전한 몸통
  const g12 = named(new THREE.Group(), 'stage12Inside'); // 1·2단계 자른 몸통과 속 부품
  g.add(g0, g12);

  // ═════════ 레인지 몸통 ═════════
  // 늘 보이는 뒤쪽 옆벽
  g.add(boxMesh(-1.5, 1.3, 0.18, 2.14, -1.0, -0.95, matBody, 'sideWallBack'));
  // 0단계: 온전한 판들 + 앞쪽 옆벽
  g0.add(named(mesh(panelXGeo(-1.55, -1.5, 0.18, 2.2, [[AXY, 0.05]], false), matBody), 'frontPanel0'));
  g0.add(named(mesh(plateYGeo(-1.55, 1.35, 2.14, 2.2, [[-0.6, 0.12], [-0.08, 0.03], [-1.1, 0.035]], false), matTop), 'topPlate0'));
  g0.add(named(mesh(panelXGeo(1.3, 1.35, 0.18, 2.14, [[0.45, 0.075]], false), matBody), 'backWall0'));
  g0.add(boxMesh(-1.5, 1.3, 0.18, 2.14, 0.95, 1.0, matBody, 'sideWallFront'));
  // 1·2단계: z ≤ 0 반쪽 판들과 잘린 면(살구색)
  g12.add(named(mesh(panelXGeo(-1.55, -1.5, 0.18, 2.2, [[AXY, 0.05]], true), matBody), 'frontPanel'));
  g12.add(named(mesh(plateYGeo(-1.55, 1.35, 2.14, 2.2, [[-0.6, 0.12], [-0.08, 0.03], [-1.1, 0.035]], true), matTop), 'topPlate'));
  g12.add(named(mesh(panelXGeo(1.3, 1.35, 0.18, 2.14, [[0.45, 0.075]], true), matBody), 'backWall'));
  const bodyCut = named(
    mesh(
      merge([
        boxGeo(-1.55, -1.5, 0.18, 1.15, 0, 0.004),
        boxGeo(-1.55, -1.5, 1.25, 2.2, 0, 0.004),
        boxGeo(-1.55, -1.135, 2.14, 2.2, 0, 0.004),
        boxGeo(-1.065, -0.72, 2.14, 2.2, 0, 0.004),
        boxGeo(-0.48, -0.11, 2.14, 2.2, 0, 0.004),
        boxGeo(-0.05, 1.35, 2.14, 2.2, 0, 0.004),
        boxGeo(1.3, 1.35, 0.18, 0.375, 0, 0.004),
        boxGeo(1.3, 1.35, 0.525, 2.14, 0, 0.004)
      ]),
      matCut
    ),
    'bodyCut'
  );
  bodyCut.castShadow = false;
  g12.add(bodyCut);
  // 앞판의 흰 점(「꺼짐」「켬」 자리 표시, 글은 없다). 「꺼짐」은 z = 0 이라 1·2단계에서는 반쪽
  g.add(named(mesh(cylGeo('x', 0.02, -1.552, -1.55, 1.2, -0.28, 20), matWhite), 'markOn'));
  g0.add(named(mesh(cylGeo('x', 0.02, -1.552, -1.55, 1.48, 0, 20), matWhite), 'markOff0'));
  g12.add(named(mesh(lathe(closedSec([[0, -1.552], [0.02, -1.552], [0.02, -1.55], [0, -1.55]]), 20, Math.PI / 2, Math.PI).rotateZ(-Math.PI / 2).translate(0, 1.48, 0), matWhite), 'markOff'));

  // ═════════ 손잡이와 가운데 축(누르면 x 로 밀리고, 돌리면 x 축 둘레로 돈다) ═════════
  const knobMove = named(new THREE.Group(), 'knobMove');
  g.add(knobMove);
  const knobTurn = named(new THREE.Group(), 'knobTurn');
  knobTurn.position.y = AXY;
  knobMove.add(knobTurn);
  knobTurn.add(named(mesh(cylGeo('x', 0.22, -1.92, -1.68, 0, 0, 48), matKnob), 'knob'));
  knobTurn.add(named(mesh(boxGeo(-1.96, -1.92, -0.18, 0.18, -0.04, 0.04), matKnob), 'knobBand'));
  knobTurn.add(named(mesh(cylGeo('x', 0.02, -1.9615, -1.96, 0.14, 0, 20), matWhite), 'knobDot'));
  knobTurn.add(named(mesh(cylGeo('x', 0.035, -1.7, -0.1, 0, 0, 24), matSteel), 'spindle'));

  // ═════════ 속 부품(1·2단계) ═════════
  // 밸브 몸통(반쪽): 왼쪽 두꺼운 덩이, 마개 방, 가는 통로
  const TAP: V2[] = [[0.04, -1.5], [0.3, -1.5], [0.3, 0.2], [0.09, 0.2], [0.09, -0.2], [0.205, -0.2], [0.205, -1.0], [0.04, -1.0]];
  addHalf(g12, 'tapBody', TAP, matBrass, matCut, [
    // 위쪽(출구 구멍 x −0.65 ~ −0.55 는 잘린 면에 틈을 낸다)
    [-1.5, -1.0, 1.24, 1.5],
    [-1.0, -0.65, 1.405, 1.5],
    [-0.55, -0.2, 1.405, 1.5],
    [-0.2, 0.2, 1.29, 1.5],
    // 아래쪽
    [-1.5, -1.0, 0.9, 1.16],
    [-1.0, -0.2, 0.9, 0.995],
    [-0.2, 0.2, 0.9, 1.11]
  ]);
  // 안전 밸브 통(반쪽): 아래 x 0.31 ~ 0.41 에 가스가 들어오는 구멍
  const CHAMBER: V2[] = [[0.3, 0.16], [0.32, 0.16], [0.32, 1.1], [0, 1.1], [0, 1.06], [0.28, 1.06], [0.28, 0.2], [0.3, 0.2]];
  addHalf(g12, 'chamber', CHAMBER, matBrass, matCut, [
    [0.2, 1.1, 1.48, 1.52],
    [0.16, 0.2, 1.5, 1.52],
    [1.06, 1.1, 0.92, 1.48],
    [0.2, 0.31, 0.88, 0.92],
    [0.41, 1.1, 0.88, 0.92],
    [0.16, 0.2, 0.88, 0.9]
  ]);
  // 안내판(반쪽): 가운데 구멍으로 밸브 막대가 지난다
  addHalf(g12, 'guidePlate', [[0.032, 0.48], [0.28, 0.48], [0.28, 0.5], [0.032, 0.5]], matGuide, matGuide, [
    [0.48, 0.5, 1.232, 1.48],
    [0.48, 0.5, 0.92, 1.168]
  ]);
  // 전자석(반쪽): 껍데기·가운데 쇠기둥·코일
  addHalf(g12, 'magnetShell', [[0.17, 0.76], [0.2, 0.76], [0.2, 1.06], [0.17, 1.06]], matDark, matCut, [
    [0.76, 1.06, 1.37, 1.4],
    [0.76, 1.06, 1.0, 1.03]
  ]);
  addHalf(g12, 'magnetCore', [[0, 0.76], [0.06, 0.76], [0.06, 1.06], [0, 1.06]], matDark, matDark, [[0.76, 1.06, 1.14, 1.26]]);
  addHalf(g12, 'magnetCoil', [[0.06, 0.78], [0.155, 0.78], [0.155, 1.04], [0.06, 1.04]], matCoil, matCoil, [
    [0.78, 1.04, 1.26, 1.355],
    [0.78, 1.04, 1.045, 1.14]
  ]);
  g12.add(named(mesh(cylGeo('x', 0.07, 1.1, 1.18, AXY, 0, 24), matBrass), 'tcNut'));

  // 돌림 마개(통째로 — 자르지 않는다). 축 y 1.20 둘레로 돈다
  const plugG = named(new THREE.Group(), 'plugTurn');
  plugG.position.y = AXY;
  g12.add(plugG);
  const pg = plugGeos();
  plugG.add(named(mesh(pg.body, matPlug), 'plug'), named(mesh(pg.dark, matPlugIn), 'plugHole'));

  // 밸브 막대 묶음(x = s): 안전 밸브 마개 · 막대 · 쇠 붙임판
  const valveMove = named(new THREE.Group(), 'valveMove');
  g12.add(valveMove);
  addHalf(valveMove, 'discRubber', [[0, 0.2], [0.15, 0.2], [0.15, 0.215], [0, 0.215]], matRubber, matRubber, [[0.2, 0.215, 1.05, 1.35]], 36);
  addHalf(valveMove, 'disc', [[0, 0.215], [0.15, 0.215], [0.15, 0.24], [0, 0.24]], matDiscSteel, matDiscSteel, [[0.215, 0.24, 1.05, 1.35]], 36);
  valveMove.add(named(mesh(cylGeo('x', 0.025, -0.1, 0.62, AXY, 0, 16), matSteel), 'stem'));
  addHalf(valveMove, 'armature', [[0, 0.62], [0.2, 0.62], [0.2, 0.66], [0, 0.66]], matDark, matDark, [[0.62, 0.66, 1.0, 1.4]], 36);

  // 되돌림 용수철(막대를 감는다). 시작 x 0.24 + s, 길이 0.24 − s
  const spring = coilSpring('returnSpring', 4, 0.065, 0.012, 0xd14fa0);
  spring.group.position.set(0.24, AXY, 0);
  g12.add(spring.group);

  // 세움 관(반쪽): 밸브 몸통 출구에서 버너 밑까지
  g12.add(named(mesh(lathe(closedSec([[0.05, 1.5], [0.07, 1.5], [0.07, 2.2], [0.05, 2.2]]), 24, Math.PI / 2, Math.PI).translate(BX, 0, 0), matBrass), 'riser'));
  const riserCut = named(mesh(merge([boxGeo(BX - 0.07, BX - 0.05, 1.5, 2.2, 0, 0.004), boxGeo(BX + 0.05, BX + 0.07, 1.5, 2.2, 0, 0.004)]), matCut), 'riserCut');
  riserCut.castShadow = false;
  g12.add(riserCut);

  // 공급관(반쪽, 중간 밸브 앞뒤 두 토막) + 중간 밸브
  const pipeProf = halfPipeProfile(0.05, 0.07);
  const pipe1 = K.roundedPath([[0.36, 0.89], [0.36, 0.45], [1.48, 0.45]], [0, 0.1, 0], 10);
  const pipe2 = K.roundedPath([[1.62, 0.45], [1.75, 0.45], [1.75, 0.18]], [0, 0.1, 0], 10);
  g12.add(named(mesh(merge([sweepPlanar(pipe1, pipeProf, false, true), sweepPlanar(pipe2, pipeProf, false, true)]), matBrass), 'inletPipe'));
  const pipeCut = named(
    mesh(
      merge([ribbonGeo(pipe1, 0.05, 0.07, 0.002), ribbonGeo(pipe1, -0.07, -0.05, 0.002), ribbonGeo(pipe2, 0.05, 0.07, 0.002), ribbonGeo(pipe2, -0.07, -0.05, 0.002)]),
      matCut
    ),
    'inletPipeCut'
  );
  pipeCut.castShadow = false;
  g12.add(pipeCut);
  g12.add(boxMesh(1.48, 1.62, 0.38, 0.52, -0.07, 0.07, matBrass, 'midValve'));
  g12.add(boxMesh(1.4, 1.7, 0.53, 0.57, -0.025, 0.025, matYellow, 'midHandle'));
  g12.add(named(mesh(cylGeo('y', 0.02, 0.52, 0.53, 1.55, 0, 16), matYellow), 'midStem'));

  // 금속 선 둘(관 r 0.012, z 0)
  g12.add(named(mesh(sweepPlanar(K.wireAPath(), circleProfile(0.012), false, true), matWireA), 'wireA'));
  g12.add(named(mesh(sweepPlanar(K.wireBPath(), circleProfile(0.012), false, true), matWireB), 'wireB'));

  // ═════════ 버너·열 감지 막대·점화 전극(늘 보임) ═════════
  g.add(named(mesh(cylGeo('y', 0.3, 2.2, 2.32, BX, 0, 48), matBurner), 'burnerBase'));
  g.add(named(mesh(rimGeo(), matBurner), 'burnerRim'));
  g.add(named(mesh(cylGeo('y', 0.42, 2.4, 2.44, BX, 0, 48), matCap), 'burnerCap'));
  g.add(named(mesh(cylGeo('y', 0.025, 1.88, 2.4, -0.08, 0, 20), matSteel), 'thermoRod'));
  g.add(named(mesh(cylGeo('y', 0.025, 2.4, 2.48, -0.08, 0, 20), matTip), 'thermoTip'));
  g.add(named(mesh(lathe(closedSec([[0.025, 2.2], [0.05, 2.2], [0.05, 2.24], [0.025, 2.24]]), 24), matBrass), 'rodNut'));
  g.add(named(mesh(cylGeo('y', 0.03, 2.2, 2.38, -1.1, 0, 20), matPorcelain), 'igniter'));
  g.add(named(mesh(cylGeo('y', 0.055, 2.2, 2.235, -1.1, 0, 24), matPorcelain), 'igniterMount'));
  g.add(named(mesh(segGeo(v3(-1.1, 2.38, 0), v3(-1.05, 2.42, 0), 0.008), matSteel), 'igniterTip'));
  // 점화 불꽃(전극 끝에서 버너 가장자리로 튀는 짧은 선)
  const sparkPts = [v3(-1.05, 2.42, 0), v3(-1.043, 2.412, 0), v3(-1.037, 2.423, 0), v3(-1.03, 2.408, 0), v3(-1.02, 2.4, 0)];
  const spark = named(mesh(merge(sparkPts.slice(1).map((p, i) => segGeo(sparkPts[i]!, p, 0.005))), glow(0xffffff, 2)), 'spark');
  spark.castShadow = false;
  spark.userData.noAO = true;
  setMM(spark, { kind: 'flow' });
  g.add(spark);

  // ═════════ 불꽃 16개(홈마다 바깥 위 30°로 뻗는 원뿔) ═════════
  const flameGeo = new THREE.ConeGeometry(0.035, 0.14, 14).translate(0, 0.07, 0);
  const mkInst = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material, n: number): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(geo, mat, n);
    im.name = name;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    setMM(im, { kind: 'flow' });
    im.userData.noAO = true;
    g.add(im);
    return im;
  };
  const flamesOut = mkInst('flamesOut', flameGeo, glow(0x3d7bff, 0.6), 16);
  const flamesIn = mkInst('flamesIn', flameGeo, glow(0x9fd0ff, 1.2), 16);
  const flamePos: THREE.Vector3[] = [];
  const flameQ: THREE.Quaternion[] = [];
  for (let k = 0; k < 16; k++) {
    const a = k * 22.5 * DEG;
    flamePos.push(v3(BX + 0.41 * Math.cos(a), 2.36, 0.41 * Math.sin(a)));
    const axis = v3(Math.cos(a) * Math.cos(30 * DEG), Math.sin(30 * DEG), Math.sin(a) * Math.cos(30 * DEG));
    flameQ.push(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), axis));
  }
  const dummy = new THREE.Object3D();
  const tmpM = new THREE.Matrix4();

  // 타지 않은 가스(홈마다 둘)
  const unburned = mkInst('unburned', new THREE.SphereGeometry(0.02, 10, 8), paint(0x9ccc3c, { grain: false }), 32);

  // ═════════ 흐름의 점(1·2단계) ═════════
  const gasPath = K.makeGasPath();
  const curPath = K.makeCurrentPath();
  const N_GAS = 56;
  const N_CUR = 67;
  const mkDots = (name: string, mat: THREE.Material, r: number, n: number): THREE.InstancedMesh => {
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 10, 8), mat, n);
    im.name = name;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    setMM(im, { kind: 'flow' });
    im.userData.noAO = true;
    g12.add(im);
    return im;
  };
  const gasDots = mkDots('gasDots', paint(0x9ccc3c, { grain: false }), 0.018, N_GAS);
  const currentDots = mkDots('currentDots', glow(0xffd23e, 1), 0.016, N_CUR);

  // ═════════ 화살표 ═════════
  const pushArrow = makeArrow('pushArrow', 0x7a4fd0);
  const turnOn = makeTurnArrow('turnArrowOn', true);
  const turnOff = makeTurnArrow('turnArrowOff', false);
  const windArrow = makeArrow('windArrow', 0x8fb3c9);
  const springArrow = makeArrow('springArrow', 0xd14fa0);
  const magnetArrow = makeArrow('magnetArrow', 0x2f7fd8);
  g.add(pushArrow.grp, turnOn, turnOff, windArrow.grp, springArrow.grp, magnetArrow.grp);

  // ═════════ 이름표 ═════════
  // 지시선 끝: 그 단계에서 보이는 면에 놓은 보이지 않는 작은 삼각형(가려지면 숨은 부모를 따라 지시선도 숨는다)
  addTip('tip_knob0', knobMove, -1.9605, AXY, 0);
  addTip('tip_knob1', knobMove, -1.8, AXY - 0.219, 0);
  addTip('tip_spindle', knobMove, -1.25, AXY + 0.035, 0);
  addTip('tip_plug', g12, -0.8, 1.05, 0.132);
  addTip('tip_disc', valveMove, 0.22, 1.08, 0.0045);
  addTip('tip_arm', valveMove, 0.64, 1.04, 0.0045);
  addTip('tip_shell', g12, 0.95, 1.385, 0.0045);
  addTip('tip_coil', g12, 0.91, 1.05, 0.0045);
  addTip('tip_rod0', g, -0.08, 2.3, 0.025);
  addTip('tip_rod1', g, -0.055, 2.1, 0);
  addTip('tip_burner', g, BX, 2.4405, -0.25);
  addTip('tip_igniter', g, -1.1, 2.3, 0.03);
  addTip('tip_therm', g, -0.055, 2.44, 0);
  addTip('tip_mid', g12, 1.55, 0.52, 0);
  addTip('tip_wireA', g12, 0.7, 1.83, 0.0125);
  addTip('tip_wireB', g12, 1.0, 1.77, 0.0125);
  // 「전류」 이름표: 첫째 금속 선의 오른쪽 세로줄을 타고 흐르는 노란 점(z 0.03)
  addTip('tip_current', g12, 1.27, 1.55, 0.03);

  type Follow = 'knob' | 'valve' | 'wind' | undefined;
  interface TagDef {
    st: number;
    text: string;
    target: string | null;
    k: number;
    px: number;
    py: number;
    pz: number;
    follow?: Follow;
    still?: boolean;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '점화 손잡이', target: 'tip_knob0', k: 0.66, px: -2.15, py: 1.75, pz: 0.6, follow: 'knob' },
    { st: 0, text: '버너', target: 'tip_burner', k: 0.66, px: -0.95, py: 2.95, pz: -0.3 },
    { st: 0, text: '열 감지 막대', target: 'tip_rod0', k: 0.66, px: 0.55, py: 2.85, pz: 0.3 },
    { st: 0, text: '점화 전극', target: 'tip_igniter', k: 0.62, px: -1.7, py: 2.8, pz: 0.2 },
    { st: 0, text: '바람', target: null, k: 0.58, px: -1.75, py: 2.62, pz: 0.5, follow: 'wind' },
    { st: 1, text: '점화 손잡이', target: 'tip_knob1', k: 0.58, px: -1.8, py: 0.6, pz: 0.3, follow: 'knob' },
    { st: 1, text: '가운데 축', target: 'tip_spindle', k: 0.58, px: -1.3, py: 1.78, pz: 0.3, follow: 'knob' },
    { st: 1, text: '돌림 마개', target: 'tip_plug', k: 0.58, px: -0.95, py: 0.6, pz: 0.3, still: true },
    { st: 1, text: '안전 밸브 마개', target: 'tip_disc', k: 0.58, px: 0.05, py: 0.6, pz: 0.3, follow: 'valve' },
    { st: 1, text: '되돌림 용수철', target: 'returnSpringEnd', k: 0.58, px: 0.7, py: 2.12, pz: 0.3 },
    { st: 1, text: '쇠 붙임판', target: 'tip_arm', k: 0.58, px: 0.95, py: 0.6, pz: 0.3, follow: 'valve' },
    { st: 1, text: '전자석', target: 'tip_shell', k: 0.58, px: 1.62, py: 1.42, pz: 0.3 },
    { st: 1, text: '열 감지 막대', target: 'tip_rod1', k: 0.58, px: 0.4, py: 2.62, pz: 0.3 },
    { st: 1, text: '중간 밸브', target: 'tip_mid', k: 0.58, px: 1.75, py: 0.95, pz: 0.3 },
    { st: 2, text: '전자석 코일', target: 'tip_coil', k: 0.5, px: 1.22, py: 1.0, pz: 0.3 },
    { st: 2, text: '쇠 붙임판', target: 'tip_arm', k: 0.5, px: 0.5, py: 1.0, pz: 0.3, follow: 'valve' },
    { st: 2, text: '되돌림 용수철', target: 'returnSpringEnd', k: 0.5, px: 0.12, py: 1.65, pz: 0.3 },
    { st: 2, text: '두 금속이 붙은 끝', target: 'tip_therm', k: 0.5, px: 0.42, py: 2.4, pz: 0.3 },
    { st: 2, text: '첫째 금속 선', target: 'tip_wireA', k: 0.5, px: 0.7, py: 2.0, pz: 0.3 },
    { st: 2, text: '둘째 금속 선', target: 'tip_wireB', k: 0.5, px: 0.95, py: 1.6, pz: 0.3 },
    { st: 2, text: '전류(노란 점)', target: 'tip_current', k: 0.48, px: 1.5, py: 1.62, pz: 0.3 }
  ];
  const noLeader = named(new THREE.Group(), 'noLeader106');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = named(new THREE.Group(), `label_${td.st}_${td.text}`);
    const sp = tag(td.text, v3(0, 0, 0));
    if (td.still === true) sp.userData.leaderStill = true;
    w.add(leaderTo(sp, td.target === null ? noLeader : td.target));
    w.scale.set(td.k, td.k, 1);
    w.position.set(td.px, td.py, td.pz);
    g.add(w);
    wraps.push(w);
  }

  // ───────────── 상태 ─────────────
  interface St {
    pd: number; // 누른 깊이
    th: number; // 돌린 각(도)
    s: number; // 밸브 막대 열림
    h: number; // 막대가 만든 전기
    q: number; // 가스 흐름
    fsz: number; // 불꽃 크기
    pulse: boolean; // 점화 불꽃이 켜진 순간
    cloud: number; // 타지 않은 가스
    wind: boolean;
    held: boolean; // 전자석이 붙잡음
    dg: number; // 가스 점이 간 거리
    dc: number; // 전류 점이 간 거리
    turn: number; // 돌리는 힘 화살표 방향(+1 켜는 쪽, −1 끄는 쪽, 0 없음)
  }
  const st: St = { pd: 0, th: 0, s: 0, h: 0, q: 0, fsz: 0, pulse: false, cloud: 0, wind: false, held: false, dg: 0, dc: 0, turn: 0 };
  let tm = 0;
  let stage = 0;

  // 조작 상태(manual 일 때만 쓴다)
  let manual = false;
  let pushV = 0;
  let turnV = 0;
  let mH = 0;
  let mHeld = false;
  let mLit = false;
  let mFsz = 0;
  let mS = 0;
  let mClosing = false;
  let mClose0 = 0;
  let mCloseX = 0;
  let mCloud = 0;
  let mBlown = false;
  let mDg = 0;
  let mDc = 0;
  let mWindT = 0;
  let mTurnT = 0;
  let mTurnDir = 1;
  let mSparkT = 0;
  let mPulse = false;
  let prevPulse = false;
  let prevS = 0;

  const mPd = (): number => (K.PD_MAX * pushV) / 100;
  /** 붙잡음과 밸브 열림을 다시 정한다. snap = true 면 손이 물러날 때 용수철이 닫는 시간을 기다리지 않고 바로(정지 중에도 화면이 바로 바뀌게) */
  const derive = (snap: boolean): void => {
    const pd = mPd();
    mHeld = mH >= K.HT && (mHeld || pd >= 0.0999);
    const sT = Math.max(pd, mHeld ? K.S_MAX : 0);
    if (sT >= mS - 1e-9 || snap) {
      mS = sT;
      mClosing = false;
    }
  };
  const enterManual = (): void => {
    if (manual) return;
    manual = true;
    const c = K.mod16(tm);
    mH = K.hOf(c);
    mHeld = K.heldAuto(c);
    mS = K.sOf(c);
    mClosing = false;
    mLit = K.flOf(c) > 0.5;
    mFsz = K.flOf(c) * (0.3 + 0.7 * K.qOf(c));
    mCloud = K.cloudOf(c);
    mBlown = false;
    mDg = K.dgOf(c);
    mDc = K.dcOf(c);
    mWindT = 0;
    mTurnT = 0;
    mSparkT = 0;
    mPulse = false;
  };
  /** 조작 중 시간이 sim 초 흐른다(0.02초씩 쪼개서) */
  const stepManual = (sim: number): void => {
    let left = sim;
    while (left > 1e-9) {
      const sub = Math.min(0.02, left);
      left -= sub;
      const pd = mPd();
      const q0 = K.vOpenOf(mS) * K.aOf(turnV);
      const spark = pd >= 0.09 && turnV >= 80;
      if (spark) mSparkT += sub;
      else mSparkT = 0;
      mPulse = spark && K.frac(mSparkT / 0.25) < 0.24;
      if (q0 >= 0.2 && mPulse) mLit = true;
      if (q0 < 0.05) mLit = false;
      if (mLit) mH += (1 - mH) * (1 - Math.exp(-sub / K.TH));
      else mH *= Math.exp(-sub / K.TC);
      derive(false);
      const sT = Math.max(pd, mHeld ? K.S_MAX : 0);
      if (mS > sT + 1e-9) {
        if (!mClosing) {
          mClosing = true;
          mClose0 = mS;
          mCloseX = 0;
        }
        mCloseX += sub / K.SNAP;
        const x = Math.min(1, mCloseX);
        mS = sT + (mClose0 - sT) * (1 - x * x);
        if (x >= 1) {
          mClosing = false;
          mS = sT;
        }
      }
      const q = K.vOpenOf(mS) * K.aOf(turnV);
      if (q < 0.05) mLit = false;
      mFsz += ((mLit ? 0.3 + 0.7 * q : 0) - mFsz) * (1 - Math.exp(-sub / 0.1));
      if (mLit || q <= 0.05) mBlown = false;
      const cT = !mLit && q > 0.05 ? (mBlown ? 1 : 0.4) : 0;
      mCloud += (cT - mCloud) * (1 - Math.exp(-sub / (cT > mCloud ? 0.15 : 0.5)));
      mDg += K.KG * q * sub;
      mDc += K.KC * mH * sub;
      mWindT = Math.max(0, mWindT - sub);
      mTurnT = Math.max(0, mTurnT - sub);
    }
  };
  const fill = (): void => {
    if (!manual) {
      const c = K.mod16(tm);
      st.pd = K.pdOf(c);
      st.th = K.thOf(c);
      st.s = K.sOf(c);
      st.h = K.hOf(c);
      st.q = K.qOf(c);
      st.fsz = K.flOf(c) * (0.3 + 0.7 * st.q);
      st.pulse = K.sparkOf(c);
      st.cloud = K.cloudOf(c);
      st.wind = K.windOf(c);
      st.held = K.heldAuto(c);
      st.dg = K.dgOf(c);
      st.dc = K.dcOf(c);
      st.turn = K.turnDirOf(c);
    } else {
      st.pd = mPd();
      st.th = turnV;
      st.s = mS;
      st.h = mH;
      st.q = K.vOpenOf(mS) * K.aOf(turnV);
      st.fsz = mFsz;
      st.pulse = mPulse;
      st.cloud = mCloud;
      st.wind = mWindT > 0;
      st.held = mHeld;
      st.dg = mDg;
      st.dc = mDc;
      st.turn = mTurnT > 0 ? mTurnDir : 0;
    }
  };

  // ───────────── 그리기 ─────────────
  const p2: K.P2 = [0, 0];
  /** 점 하나를 놓는다. 길의 처음과 끝 .06 에서 크기를 줄인다 */
  const putDot = (im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, d: number, len: number): void => {
    const ramp = Math.min(1, d / 0.06, (len - d) / 0.06);
    const s = ramp <= 0.002 ? 0 : Math.min(1, ramp);
    tmpM.makeScale(s, s, s);
    tmpM.setPosition(x, s > 0 ? y : HIDE_Y, z);
    im.setMatrixAt(i, tmpM);
  };
  let lastS = -1;
  const placeDots = (): void => {
    if (Math.abs(st.s - lastS) > 1e-9) {
      K.setGasS(gasPath, st.s);
      lastS = st.s;
    }
    const fg = K.frac(st.dg / K.GAP) * K.GAP;
    for (let i = 0; i < N_GAS; i++) {
      const d = fg + K.GAP * i;
      if (d <= gasPath.len) {
        gasPath.at(d, p2);
        putDot(gasDots, i, p2[0], p2[1], 0.01, d, gasPath.len);
      } else putDot(gasDots, i, 0, 0, 0, d, gasPath.len);
    }
    gasDots.instanceMatrix.needsUpdate = true;
    const fc = K.frac(st.dc / K.GAP) * K.GAP;
    for (let i = 0; i < N_CUR; i++) {
      const d = fc + K.GAP * i;
      if (d <= curPath.len) {
        curPath.at(d, p2);
        putDot(currentDots, i, p2[0], p2[1], 0.03, d, curPath.len);
      } else putDot(currentDots, i, 0, 0, 0, d, curPath.len);
    }
    currentDots.instanceMatrix.needsUpdate = true;
  };
  const placeFlames = (): void => {
    const f = st.fsz < 0.02 ? 0 : st.fsz;
    for (let k = 0; k < 16; k++) {
      dummy.position.copy(flamePos[k]!);
      dummy.quaternion.copy(flameQ[k]!);
      dummy.scale.setScalar(Math.max(1e-4, f));
      dummy.updateMatrix();
      flamesOut.setMatrixAt(k, dummy.matrix);
      dummy.scale.setScalar(Math.max(1e-4, 0.6 * f));
      dummy.updateMatrix();
      flamesIn.setMatrixAt(k, dummy.matrix);
    }
    flamesOut.instanceMatrix.needsUpdate = true;
    flamesIn.instanceMatrix.needsUpdate = true;
    flamesOut.visible = f > 0;
    flamesIn.visible = f > 0;
    // 타지 않은 가스: 홈마다 둘, 위로 퍼지며 작아져 사라진다
    // 자동은 주기 안의 시각 c 로(어느 시각으로 건너뛰어도 같은 그림), 조작 중에는 흐른 시간으로
    const ph = manual ? tm : K.mod16(tm);
    for (let k = 0; k < 16; k++) {
      const a = k * 22.5 * DEG;
      for (let j = 0; j < 2; j++) {
        const w = K.frac(0.8 * ph + j / 2);
        const sc = (1 - w) * st.cloud;
        const rho = 0.41 + 0.12 + 0.38 * w;
        tmpM.makeScale(sc, sc, sc);
        tmpM.setPosition(BX + rho * Math.cos(a), sc > 0.01 ? 2.36 + 0.45 * w : HIDE_Y, rho * Math.sin(a));
        unburned.setMatrixAt(k * 2 + j, tmpM);
      }
    }
    unburned.instanceMatrix.needsUpdate = true;
  };

  const apply = (): void => {
    fill();
    g0.visible = stage === 0;
    g12.visible = stage >= 1;
    knobMove.position.x = st.pd;
    knobTurn.rotation.x = -st.th * DEG;
    plugG.rotation.x = -st.th * DEG;
    valveMove.position.x = st.s;
    spring.group.position.x = 0.24 + st.s;
    spring.set(0.24 - st.s);
    matCoil.emissiveIntensity = 0.8 * st.h;
    matTip.emissiveIntensity = 0.9 * st.h;
    spark.visible = st.pulse;
    placeFlames();
    if (g12.visible) placeDots();
    // 화살표
    const show01 = stage <= 1;
    pushArrow.grp.visible = show01 && st.pd > 0.005;
    setArrow(pushArrow, -2.3, AXY, 0, -Math.PI / 2, 0.28);
    turnOn.visible = show01 && st.turn > 0;
    turnOff.visible = show01 && st.turn < 0;
    windArrow.grp.visible = show01 && st.wind;
    setArrow(windArrow, -1.45, 2.48, 0.3, -Math.PI / 2, 0.45);
    springArrow.grp.visible = stage === 2;
    setArrow(springArrow, 0.3 + st.s, 1.47, 0.05, Math.PI / 2, 0.18);
    magnetArrow.grp.visible = stage === 2 && st.s >= 0.0999 && st.h > 0.02;
    setArrow(magnetArrow, 0.66 + st.s, 1.47, 0.05, -Math.PI / 2, 0.18 * Math.min(st.h / K.HT, 2.2));
    // 이름표
    for (let i = 0; i < TAGS.length; i++) {
      const td = TAGS[i]!;
      const w = wraps[i]!;
      let vis = td.st === stage;
      if (td.follow === 'wind') vis = vis && st.wind;
      w.position.x = td.px + (td.follow === 'knob' ? st.pd : td.follow === 'valve' ? st.s : 0);
      w.visible = vis;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };

  // ───────────── 화면 문구 ─────────────
  const 지금 = (c: number): string =>
    c < 1
      ? '꺼져 있음'
      : c < 2
        ? '손잡이를 눌러 돌림'
        : c < 6.3
          ? '불이 붙음 — 막대가 데워지는 동안 누르고 있음'
          : c < 9.5
            ? '손을 뗐지만 전자석이 밸브를 붙잡음'
            : c < 10
              ? '바람이 붊'
              : c < K.T_REL
                ? '불이 꺼짐 — 막대가 식는 동안 가스가 조금 나옴'
                : c < K.T_REL + K.SNAP
                  ? '전기가 모자라 용수철이 밸브를 닫음'
                  : c < 12.6
                    ? '가스가 막힘'
                    : c < 13.4
                      ? '사람이 손잡이를 끈 자리로 돌림'
                      : '꺼져 있음';
  const 원리 = [
    '손잡이를 눌러야 밸브가 열려요. 불꽃이 막대를 데우면 생긴 전기로 전자석이 밸브를 붙잡아요. 불이 꺼져 막대가 식으면 용수철이 밸브를 닫아요.',
    '손잡이를 눌러야 밸브가 열려요. 불꽃이 막대를 데우면 생긴 전기로 전자석이 밸브를 붙잡아요. 불이 꺼져 막대가 식으면 용수철이 밸브를 닫아요.',
    '서로 다른 두 금속을 붙인 끝을 데우면 아주 작은 전기가 생겨요. 이 전기로 전자석은 닿아 있는 쇠판을 붙잡을 수 있지만, 떨어진 쇠판을 끌어당길 만큼 세지는 않아요.'
  ];
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '가스', value: st.q < 0.01 ? '흐르지 않음' : `흐름 ${Math.round(100 * st.q)}%` });
    out.push({ label: '불꽃', value: st.fsz > 0.05 ? '탐' : '없음' });
    out.push({ label: '막대가 만든 전기(가장 클 때 = 100%)', value: `${Math.round(100 * st.h)}%` });
    out.push({
      label: '안전 밸브',
      value: st.s < 0.001 ? '닫힘' : st.held ? '열림 — 전자석이 붙잡음' : st.pd >= st.s - 0.001 ? '열림 — 손으로 누름' : '닫히는 중'
    });
    if (!manual) out.push({ label: '지금', value: 지금(K.mod16(tm)) });
    out.push({ label: '원리', value: 원리[stage]! });
    out.push({
      label: '메모',
      value: '가스 냄새가 나면 불을 켜거나 전기 스위치·전자 제품을 만지지 마세요. 가스 밸브를 잠그고 창문을 열어 환기한 뒤, 밖으로 나가 어른과 가스 회사나 119에 알리세요.'
    });
    out.push({
      label: '메모',
      value: '이 장치가 있어도 불을 켠 채 자리를 비우지 마세요. 손잡이를 묶거나 눌러 고정하지 말고, 고장 같으면 직접 고치지 말고 서비스 센터에 맡기세요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '파란 원뿔은 불꽃, 불이 꺼진 뒤 버너 위로 떠오르는 연두 점은 타지 않고 나온 가스예요. 꺼진 뒤 닫히기까지의 시간은 실제보다 짧게 그렸어요. 실제로는 몇 초쯤 가스가 더 나올 수 있어요. 냄비 바닥 온도 센서는 다른 장치라 그리지 않았어요.'
          : stage === 1
            ? '밸브와 안전 밸브 통은 약 3배로 크게 그렸어요. 가스와 공기를 섞는 관, 점화 회로와 전지는 뺐어요. 연두 점은 가스, 노란 점은 전류예요.'
            : '노란 점은 전류예요. 막대 끝의 빨간빛은 뜨거운 정도이고, 코일의 주황빛은 흐르는 전류의 세기예요. 화살표 길이는 크기를 대강 비교한 것이에요.'
    });
    return out;
  };

  apply();
  prevS = st.s;
  prevPulse = st.pulse;

  return {
    group: g,
    stages: [
      {
        id: 'look',
        label: '켜고 꺼지기',
        hint: '손잡이를 눌러 돌리면 불이 붙어요. 바람에 불이 꺼진 뒤 가스가 언제 멈추는지 보세요.',
        view: { pos: [-3.4, 3.3, 3.2], target: [-0.1, 1.55, 0] }
      },
      {
        id: 'inside',
        label: '가스의 길',
        hint: '연두 점은 가스, 노란 점은 막대가 만든 전류예요. 돌림 마개 속을 지나는 가스는 잠깐 가려져요.',
        view: { pos: [0, 1.7, 5.0], target: [-0.05, 1.35, 0] }
      },
      {
        id: 'hold',
        label: '전기로 붙잡기',
        hint: '전자석은 닿아 있는 쇠 붙임판만 붙잡아요. 전기가 줄면 분홍 용수철이 밸브를 닫아요.',
        view: { pos: [0.62, 1.86, 3.05], target: [0.62, 1.72, 0] }
      }
    ],
    setStage,
    hasSound: true,
    controls: [
      { id: 'push', label: '누르기', min: 0, max: 100, step: 10, value: 0, unit: '%' },
      { id: 'turn', label: '돌리기', min: 0, max: 90, step: 10, value: 0, unit: '°' }
    ],
    presets: [
      { label: '켜기: 눌러 돌림', values: { push: 100, turn: 90 } },
      { label: '손 떼기', values: { push: 0, turn: 90 } },
      { label: '바람에 꺼짐', values: { gust: 1 } },
      { label: '끄기', values: { push: 0, turn: 0 } }
    ],
    setControl(id: string, v: number): void {
      if (id === 'gust') {
        // 조작 칸에 없는 숨은 키: 부를 때마다 한 번 불을 끈다
        enterManual();
        mLit = false;
        mFsz = 0;
        mBlown = true;
        mWindT = 0.8;
      } else if (id === 'push' || id === 'turn') {
        enterManual();
        if (id === 'push') pushV = K.clamp(v, 0, 100);
        else {
          const nv = K.clamp(v, 0, 90);
          if (nv !== turnV) {
            mTurnT = 0.6;
            mTurnDir = nv > turnV ? 1 : -1;
          }
          turnV = nv;
        }
      } else return;
      derive(true);
      apply();
      prevS = st.s; // 조작으로 바로 바뀐 열림은 딸깍 소리를 내지 않는다
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      pushV = 0;
      turnV = 0;
      tm = 0;
      apply();
      prevS = st.s;
      prevPulse = st.pulse;
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      const sim = dt * speed;
      tm += sim;
      if (manual) stepManual(Math.max(0, sim));
      fill();
      // 소리: 시간이 이어서 흐를 때만(정지·건너뛰기에서는 내지 않는다)
      if (sim > 0 && sim < 0.3) {
        if (st.pulse && !prevPulse) mdPluck(3200, 0.25);
        if (prevS > 0.001 && st.s <= 0.001) mdPluck(1100, 0.6);
      }
      prevPulse = st.pulse;
      prevS = st.s;
      apply();
    },
    view: { pos: [-3.4, 3.3, 3.2], target: [-0.1, 1.55, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
