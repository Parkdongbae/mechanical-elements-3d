// 119 꺾여도 고르게 도는 이음(등속 이음) — 앞(z +0.75)은 구슬 6개 등속 이음, 뒤(z −0.75)는 비교용 유니버설 조인트.
// 두 이음을 같은 모터 각 θ1 로 돌리고, 출력 쪽은 흔들 팔(pivot, rotation.z = β)이 꺾는다.
// 설계표 docs/modern100-sheets/119.md · 식은 kit/k119.ts. 모든 움직임은 시각 t 와 꺾인 각 β 만의 닫힌 식(T = 4 초).
// 틀: inSpin*(rotation.x = θ1) · pivot(rotation.z = β) → out*(돌지 않는 출력 틀) → outSpin*(rotation.x = θ1 또는 θ2) · cageTilt(rotation.z = β/2).
// 1·2단계는 속을 보이려고 바깥 통과 새장의 앞쪽 절반(z > 0)을 잘라 낸다: 돌아도 잘린 자리가 그대로이도록 돌지 않는 틀에 둔 버퍼를 매 프레임 다시 쓴다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { plastic, steel } from '../../models/materials';
import { circlePath, extrude, merge, mesh, shapeFrom } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k119';
import { DEG, boxGeo, cylGeo, named } from '../kit/k001b';

const CUT = 0xf2c79b;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
type V3 = [number, number, number];

// ───────────── 회전 조각(축 x) 버퍼 쓰기 ─────────────
/** 조각 하나의 삼각형 수 */
const triCount = (nx: number, na: number): number => 4 * nx * na + 4 * na + 4 * nx;

interface Buf {
  pos: Float32Array;
  nrm: Float32Array;
  col: Float32Array;
  o: number; // 다음에 쓸 꼭짓점 번호
}

const _fa = new THREE.Vector3();
const _fb = new THREE.Vector3();
const _fn = new THREE.Vector3();

/** 사각형 하나(삼각형 둘). want 쪽을 향하도록 감는 방향을 고른다. 꼭짓점 법선 nA..nD */
function quad(b: Buf, A: V3, B: V3, Cc: V3, D: V3, nA: V3, nB: V3, nC: V3, nD: V3, want: V3, c: THREE.Color): void {
  _fa.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
  _fb.set(Cc[0] - A[0], Cc[1] - A[1], Cc[2] - A[2]);
  _fn.crossVectors(_fa, _fb);
  const flip = _fn.x * want[0] + _fn.y * want[1] + _fn.z * want[2] < 0;
  const put = (p: V3, n: V3): void => {
    const i = b.o * 3;
    b.pos[i] = p[0];
    b.pos[i + 1] = p[1];
    b.pos[i + 2] = p[2];
    b.nrm[i] = n[0];
    b.nrm[i + 1] = n[1];
    b.nrm[i + 2] = n[2];
    b.col[i] = c.r;
    b.col[i + 1] = c.g;
    b.col[i + 2] = c.b;
    b.o++;
  };
  if (!flip) {
    put(A, nA); put(B, nB); put(Cc, nC);
    put(A, nA); put(Cc, nC); put(D, nD);
  } else {
    put(A, nA); put(Cc, nC); put(B, nB);
    put(A, nA); put(D, nD); put(Cc, nC);
  }
}

/** 면 s 위 (x, φ) 의 점과 바깥 법선(sign = +1 바깥 면, −1 안쪽 면) */
function surfPt(s: K.Surf, x: number, phi: number): V3 {
  const r = K.rOf(s, x);
  return [x, r * Math.cos(phi), r * Math.sin(phi)];
}
function surfN(s: K.Surf, x: number, phi: number, sign: number): V3 {
  if (s.kind === 'c') return [0, sign * Math.cos(phi), sign * Math.sin(phi)];
  const r = K.rOf(s, x);
  return [(sign * (x - s.c)) / s.R, (sign * r * Math.cos(phi)) / s.R, (sign * r * Math.sin(phi)) / s.R];
}

/**
 * 조각 p 를 각 lo ~ hi 로 쓴다(닫힌 입체: 바깥·안·두 끝면·두 옆면). cut0·cut1 이면 그 옆면은 잘린 면 색.
 * 쓰는 꼭짓점 수는 늘 triCount(nx, na)·3 이다.
 */
function writePiece(b: Buf, p: K.Piece, lo: number, hi: number, nx: number, na: number, cut0: boolean, cut1: boolean, cMain: THREE.Color, cCut: THREE.Color): void {
  const X = (i: number): number => p.x0 + ((p.x1 - p.x0) * i) / nx;
  const A = (j: number): number => lo + ((hi - lo) * j) / na;
  for (let i = 0; i < nx; i++) {
    const x0 = X(i);
    const x1 = X(i + 1);
    for (let j = 0; j < na; j++) {
      const a0 = A(j);
      const a1 = A(j + 1);
      // 바깥 면
      const am = (a0 + a1) / 2;
      const xm = (x0 + x1) / 2;
      quad(b, surfPt(p.sOut, x0, a0), surfPt(p.sOut, x1, a0), surfPt(p.sOut, x1, a1), surfPt(p.sOut, x0, a1),
        surfN(p.sOut, x0, a0, 1), surfN(p.sOut, x1, a0, 1), surfN(p.sOut, x1, a1, 1), surfN(p.sOut, x0, a1, 1), surfN(p.sOut, xm, am, 1), cMain);
      // 안쪽 면
      quad(b, surfPt(p.sIn, x0, a0), surfPt(p.sIn, x1, a0), surfPt(p.sIn, x1, a1), surfPt(p.sIn, x0, a1),
        surfN(p.sIn, x0, a0, -1), surfN(p.sIn, x1, a0, -1), surfN(p.sIn, x1, a1, -1), surfN(p.sIn, x0, a1, -1), surfN(p.sIn, xm, am, -1), cMain);
    }
  }
  // 두 끝면(x0: −x, x1: +x)
  for (const [x, sx] of [[p.x0, -1], [p.x1, 1]] as const) {
    const n: V3 = [sx, 0, 0];
    for (let j = 0; j < na; j++) {
      const a0 = A(j);
      const a1 = A(j + 1);
      quad(b, surfPt(p.sIn, x, a0), surfPt(p.sOut, x, a0), surfPt(p.sOut, x, a1), surfPt(p.sIn, x, a1), n, n, n, n, n, cMain);
    }
  }
  // 두 옆면(lo: 접선의 반대, hi: 접선 쪽)
  for (const [a, sg, cut] of [[lo, -1, cut0], [hi, 1, cut1]] as const) {
    const n: V3 = [0, -sg * Math.sin(a), sg * Math.cos(a)];
    const c = cut ? cCut : cMain;
    for (let i = 0; i < nx; i++) {
      const x0 = X(i);
      const x1 = X(i + 1);
      quad(b, surfPt(p.sIn, x0, a), surfPt(p.sOut, x0, a), surfPt(p.sOut, x1, a), surfPt(p.sIn, x1, a), n, n, n, n, n, c);
    }
  }
}

/** 조각 p 를 아주 작은 한 점으로 모은다(보이지 않음 — 그 조각의 원래 재료 자리 안) */
function collapsePiece(b: Buf, p: K.Piece, nx: number, na: number, at: number): void {
  const xm = (p.x0 + p.x1) / 2;
  const rm = (K.rOf(p.sIn, xm) + K.rOf(p.sOut, xm)) / 2;
  const P: V3 = [xm, rm * Math.cos(at), rm * Math.sin(at)];
  const n = triCount(nx, na) * 3;
  for (let k = 0; k < n; k++) {
    const i = b.o * 3;
    b.pos[i] = P[0];
    b.pos[i + 1] = P[1];
    b.pos[i + 2] = P[2];
    b.nrm[i] = 1;
    b.nrm[i + 1] = 0;
    b.nrm[i + 2] = 0;
    b.o++;
  }
}

interface PieceDef {
  p: K.Piece;
  nx: number;
  na: number;
  color: number;
}

function newBuf(defs: PieceDef[]): Buf {
  let n = 0;
  for (const d of defs) n += triCount(d.nx, d.na) * 3;
  return { pos: new Float32Array(n * 3), nrm: new Float32Array(n * 3), col: new Float32Array(n * 3), o: 0 };
}

function bufGeo(b: Buf): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(b.nrm, 3));
  g.setAttribute('color', new THREE.BufferAttribute(b.col, 3));
  return g;
}

/** 돌지 않는 조각 묶음(한 번 쓴다) */
function staticPieces(defs: PieceDef[]): THREE.BufferGeometry {
  const b = newBuf(defs);
  const cut = new THREE.Color(CUT);
  for (const d of defs) writePiece(b, d.p, d.p.a0, d.p.a1, d.nx, d.na, false, false, new THREE.Color(d.color), cut);
  const g = bufGeo(b);
  g.computeBoundingSphere();
  return g;
}

/** 도는 조각 묶음 — 돌지 않는 틀에 두고 매번 각 θ 로 다시 쓴다. clip 이면 앞쪽 절반(z > 0)을 잘라 낸다 */
class ClipSet {
  readonly mesh: THREE.Mesh;
  private readonly b: Buf;
  private readonly geo: THREE.BufferGeometry;
  private readonly cols: THREE.Color[];
  private readonly cut = new THREE.Color(CUT);
  constructor(name: string, private readonly defs: PieceDef[], mat: THREE.Material) {
    this.b = newBuf(defs);
    this.geo = bufGeo(this.b);
    this.cols = defs.map((d) => new THREE.Color(d.color));
    this.mesh = named(mesh(this.geo, mat), name);
    this.mesh.frustumCulled = false;
  }
  write(th: number, clip: boolean): void {
    const b = this.b;
    b.o = 0;
    this.defs.forEach((d, k) => {
      const p = d.p;
      if (!clip) {
        writePiece(b, p, p.a0 + th, p.a1 + th, d.nx, d.na, false, false, this.cols[k]!, this.cut);
        return;
      }
      const w = K.clipBack(p.a0, p.a1, th);
      if (w === null) collapsePiece(b, p, d.nx, d.na, p.a0 + th);
      else writePiece(b, p, w[0], w[1], d.nx, d.na, w[2], w[3], this.cols[k]!, this.cut);
    });
    (this.geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.getAttribute('normal') as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    this.geo.computeBoundingSphere();
  }
}

// ───────────── 작은 모양 도우미 ─────────────
/** 고리(r0 ~ r1)를 축 x 방향으로 x0 ~ x1, 가운데 (0, cy, cz) */
function ringX(r0: number, r1: number, x0: number, x1: number, cy = 0, cz = 0, segs = 48): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, 0, K.TAU, false);
  s.holes.push(circlePath(0, 0, r0));
  const g = extrude(s, x1 - x0, 0, segs);
  g.rotateY(Math.PI / 2); // 압출 z → x
  g.translate((x0 + x1) / 2, cy, cz);
  return g;
}
/** 고리(r0 ~ r1)를 축 z 방향으로 z0 ~ z1, 가운데 (cx, cy) */
function ringZ(r0: number, r1: number, z0: number, z1: number, cx = 0, cy = 0, segs = 40): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, 0, K.TAU, false);
  s.holes.push(circlePath(0, 0, r0));
  const g = extrude(s, z1 - z0, 0, segs);
  g.translate(cx, cy, (z0 + z1) / 2);
  return g;
}

/** 유니버설 조인트 갈래(입력: 허브 x −0.42~−0.30, 팔 ±y / 출력: 허브 x 0.30~0.42, 팔 ±z) */
function yokeGeo(out: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const sx = out ? -1 : 1; // 입력 기준 x 를 뒤집는다
  const hx0 = out ? 0.3 : -0.42;
  const hx1 = out ? 0.42 : -0.3;
  parts.push(cylGeo('x', 0.13, hx0, hx1, 0, 0, 40));
  for (const sg of [-1, 1]) {
    // 세로 부분 x −0.36~−0.30(입력) · 반지름 .10~.32 · 폭 .10
    const vx0 = out ? 0.3 : -0.36;
    const vx1 = out ? 0.36 : -0.3;
    if (!out) parts.push(boxGeo(vx0, vx1, sg > 0 ? 0.1 : -0.32, sg > 0 ? 0.32 : -0.1, -0.05, 0.05));
    else parts.push(boxGeo(vx0, vx1, -0.05, 0.05, sg > 0 ? 0.1 : -0.32, sg > 0 ? 0.32 : -0.1));
    // 가로 부분 x −0.36~0.05(입력) · 반지름 .26~.32, 끝의 눈(구멍 r .036, 가운데 x = 0)
    const ax0 = sx > 0 ? -0.36 : -0.05;
    const ax1 = sx > 0 ? 0.05 : 0.36;
    const sh = shapeFrom([[ax0, -0.05], [ax1, -0.05], [ax1, 0.05], [ax0, 0.05]]);
    sh.holes.push(circlePath(0, 0, 0.036));
    const g = extrude(sh, 0.06, 0, 24);
    if (!out) {
      g.rotateX(-Math.PI / 2); // (X, Y, Z) → (X, Z, −Y): 압출 방향 → y
      g.translate(0, sg * 0.29, 0);
    } else {
      g.translate(0, 0, sg * 0.29); // 모양 (x, y), 압출 방향 z
    }
    parts.push(g);
  }
  return merge(parts);
}

/** 흔들 팔(pivot 로컬): 핀 고리 · 띠 · z 막대 · 출력 받침 고리. zs = +1(등속) / −1(유니버설) */
function swingArmGeo(zs: number): THREE.BufferGeometry {
  const zc = 0.2 * zs;
  const parts: THREE.BufferGeometry[] = [
    ringZ(0.05, 0.1, zc - 0.025, zc + 0.025),
    boxGeo(0.08, 1.25, -0.05, 0.05, zc - 0.025, zc + 0.025), // 핀 구멍(r .05)을 막지 않게 고리 살(0.05~0.10) 안에서 시작
    zs > 0 ? boxGeo(1.15, 1.25, -0.05, 0.05, zc - 0.025, 0.64) : boxGeo(1.15, 1.25, -0.05, 0.05, -0.64, zc + 0.025),
    ringX(0.07, 0.13, 1.19, 1.31, 0, 0.75 * zs)
  ];
  return merge(parts);
}

/** 보이지 않는 작은 삼각형 — 이름표 지시선이 닿는 자리(drivePostTip 방식) */
function probeMesh(name: string, parent: THREE.Object3D, p: V3): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(p[0], p[1], p[2]);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

export default function buildD119(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.6));

  // ───────────── 재질 ─────────────
  const P = (c: number, o: { roughness?: number; metalness?: number } = {}): THREE.MeshStandardMaterial => plastic(c, { grain: false, ...o });
  const matMotor = P(0x4d5a64, { roughness: 0.5 });
  const matSteel = steel({ grain: false });
  const matBear = P(0x647f90);
  const matFlange = P(0x8fa2af);
  const matWhite = P(0xffffff, { roughness: 0.4 });
  const matYoke = P(0x2f7fd8);
  const matCross = P(0xe8c25a);
  const matBall = P(0xc9d1d8, { metalness: 0.8, roughness: 0.28 });
  const matVC = P(0xffffff, { roughness: 0.5 });
  matVC.vertexColors = true;
  const matPlate = P(0xf4f6f7, { roughness: 0.6 });
  const matFrame = P(0x4d5a64);
  const basic = (c: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, toneMapped: false });

  const byStage: { o: THREE.Object3D; st: number[] }[] = [];
  const show = <T extends THREE.Object3D>(o: T, st: number[]): T => {
    byStage.push({ o, st });
    return o;
  };
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string, st: number[]): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return show(m, st);
  };
  /** 흐름(표시) 묶음: 그림자·AO 끔, 검사·지시선에서 뺀다 */
  const flowish = (o: THREE.Object3D, noDepth = false, order = 6): void => {
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh !== true) return;
      m.castShadow = false;
      m.receiveShadow = false;
      c.userData.noAO = true;
      if (noDepth) {
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.depthTest = false;
        mat.depthWrite = false;
        m.renderOrder = order;
      }
    });
    setMM(o, { kind: 'flow' });
  };
  const ALL = [0, 1, 2];
  const ST0 = [0];

  // ═════════ 두 이음에 같은 것(모터·받침·입력 축·입력 원판) ═════════
  const OC = K.OC;
  const OH = K.OH;
  const inSpinC = named(new THREE.Group(), 'inSpinC');
  const inSpinH = named(new THREE.Group(), 'inSpinH');
  inSpinC.position.set(OC[0], OC[1], OC[2]);
  inSpinH.position.set(OH[0], OH[1], OH[2]);
  g.add(inSpinC, inSpinH);
  show(inSpinH, ST0);
  for (const [zc, sfx, st] of [[OC[2], 'C', ALL], [OH[2], 'H', ST0]] as const) {
    const sp = sfx === 'C' ? inSpinC : inSpinH;
    add(g, merge([boxGeo(-2.0, -1.55, 1.17, 1.73, zc - 0.28, zc + 0.28), boxGeo(-1.95, -1.6, 0.18, 1.17, zc - 0.22, zc + 0.22)]), matMotor, `motor${sfx}`, [...st]);
    add(g, merge([ringX(0.07, 0.13, -0.96, -0.84, 1.45, zc), boxGeo(-0.96, -0.84, 0.18, 1.32, zc - 0.1, zc + 0.1)]), matBear, `inBearing${sfx}`, [...st]);
    // 입력 축: 모터 면(x −1.55)에 0.01 묻고, 등속은 안쪽 고리 끝(+0.13)보다 0.005 내밀고, 유니버설은 갈래 허브에 0.01 묻는다
    add(sp, cylGeo('x', 0.07, -1.76, sfx === 'C' ? 0.135 : -0.41, 0, 0, 32), matSteel, `inShaft${sfx}`, [...st]);
    add(sp, cylGeo('x', 0.3, -1.43, -1.37, 0, 0, 64), matFlange, `inFlange${sfx}`, [...st]);
    add(sp, boxGeo(-1.37, -1.365, 0.09, 0.29, -0.025, 0.025), matWhite, `inFlangeMark${sfx}`, [...st]).castShadow = false;
  }
  // 흔들 팔의 기둥과 핀(두 이음이 함께 쓰는 z 축 핀)
  add(g, merge([cylGeo('y', 0.08, 0.18, 1.4, 0.2, 0, 32), cylGeo('z', 0.05, -0.25, 0.25, 0.2, 1.45, 32)]), matBear, 'pivotPost', ALL);

  const pivot = named(new THREE.Group(), 'pivot');
  pivot.position.set(0.2, 1.45, 0);
  g.add(pivot);
  add(pivot, swingArmGeo(1), matBear, 'swingArmC', ALL);
  add(pivot, swingArmGeo(-1), matBear, 'swingArmH', ST0);
  const outC = named(new THREE.Group(), 'outC'); // 등속 이음 출력 틀(돌지 않음)
  outC.position.z = OC[2];
  const outH = named(new THREE.Group(), 'outH');
  outH.position.z = OH[2];
  pivot.add(outC, outH);
  show(outH, ST0);
  const outSpinC = named(new THREE.Group(), 'outSpinC');
  const outSpinH = named(new THREE.Group(), 'outSpinH');
  outC.add(outSpinC);
  outH.add(outSpinH);

  // 출력 축·원판(두 이음)
  for (const [sp, sfx, x0] of [[outSpinC, 'C', 0.25], [outSpinH, 'H', 0.41]] as const) {
    add(sp, cylGeo('x', 0.07, x0, 1.6, 0, 0, 32), matSteel, `outShaft${sfx}`, ALL);
    add(sp, cylGeo('x', 0.3, 1.4, 1.46, 0, 0, 64), matFlange, `outFlange${sfx}`, ALL);
    add(sp, boxGeo(1.46, 1.465, 0.09, 0.29, -0.025, 0.025), matWhite, `outFlangeMark${sfx}`, ALL).castShadow = false;
  }
  // 「입력과 같은 각」 표시: 고정 테 + 받침대 + θ1 로 도는 초록 삼각형
  const refTris: THREE.Group[] = [];
  for (const [fr, sfx, zs] of [[outC, 'C', 1], [outH, 'H', -1]] as const) {
    const ref = named(new THREE.Group(), `refMark${sfx}`);
    fr.add(ref);
    ref.add(named(mesh(merge([ringX(0.31, 0.33, 1.47, 1.48, 0, 0, 64), boxGeo(1.25, 1.48, -0.012, 0.012, zs > 0 ? -0.335 : 0.31, zs > 0 ? -0.31 : 0.335)]), matFrame), `refRing${sfx}`));
    const triG = named(new THREE.Group(), `refTri${sfx}`);
    const tg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([1.486, 0.3, 0, 1.486, 0.378, -0.045, 1.486, 0.378, 0.045], 3));
    triG.add(named(new THREE.Mesh(tg, basic(0x2fae5a)), `refTriMesh${sfx}`));
    ref.add(triG);
    refTris.push(triG);
    flowish(ref);
  }

  // ═════════ 등속 이음(Oc) ═════════
  // 안쪽 고리: 몸 + 턱 6(입력 틀, 돎)
  const innerDefs: PieceDef[] = [{ p: K.INNER_CORE, nx: 14, na: 96, color: 0x2a9d8f }, ...K.innerLands().map((p) => ({ p, nx: 14, na: 6, color: 0x2a9d8f }))];
  add(inSpinC, staticPieces(innerDefs), matVC, 'innerRace', ALL);
  // 바깥 통: 홈 바닥 6 · 턱 6 · 바닥 — 돌지 않는 출력 틀에 두고 θ1 로 다시 쓴다(1·2단계는 앞쪽 절반을 잘라 냄)
  const outerSet = new ClipSet(
    'outerRace',
    [
      ...K.outerGrooves().map((p) => ({ p, nx: 14, na: 8, color: 0xf08c1e })),
      ...K.outerLands().map((p) => ({ p, nx: 12, na: 6, color: 0xe07a12 })),
      { p: K.OUTER_BOTTOM, nx: 1, na: 64, color: 0xf08c1e }
    ],
    matVC
  );
  outC.add(outerSet.mesh);
  show(outerSet.mesh, ALL);
  // 0단계 겉껍질(홈 바닥 껍질 바깥 ~ r .46)
  add(outSpinC, staticPieces([{ p: K.OUTER_SHELL, nx: 10, na: 96, color: 0xf08c1e }]), matVC, 'outerShell', ST0);
  // 구슬 새장(새장 틀: rotation.z = β/2, 축 xc)
  const cageTilt = named(new THREE.Group(), 'cageTilt');
  cageTilt.position.set(OC[0], OC[1], OC[2]);
  g.add(cageTilt);
  const cageSet = new ClipSet('cage', K.cagePieces().map((p, i) => ({ p, nx: i < 2 ? 3 : 8, na: i < 2 ? 72 : 6, color: 0xe8c25a })), matVC);
  cageTilt.add(cageSet.mesh);
  show(cageSet.mesh, ALL);
  // 구슬 6
  const jointC = named(new THREE.Group(), 'jointC');
  jointC.position.set(OC[0], OC[1], OC[2]);
  g.add(jointC);
  const ballGeo = new THREE.SphereGeometry(K.BALL_R, 32, 20);
  const balls: THREE.Mesh[] = [];
  for (let k = 0; k < 6; k++) balls.push(add(jointC, ballGeo, matBall, `ball${k}`, ALL));

  // ═════════ 유니버설 조인트(Oh) ═════════
  add(inSpinH, yokeGeo(false), matYoke, 'inYoke', ST0);
  add(outSpinH, yokeGeo(true), matYoke, 'outYoke', ST0);
  const cross = named(new THREE.Group(), 'crossG');
  cross.position.set(OH[0], OH[1], OH[2]);
  g.add(cross);
  show(cross, ST0);
  add(cross, merge([boxGeo(-0.06, 0.06, -0.06, 0.06, -0.06, 0.06), cylGeo('y', 0.035, -0.3, 0.3, 0, 0, 24), cylGeo('z', 0.035, -0.3, 0.3, 0, 0, 24)]), matCross, 'cross', ST0);

  // ═════════ 0단계 그래프 판 ═════════
  const graphG = named(new THREE.Group(), 'graph');
  g.add(graphG);
  show(graphG, ST0);
  add(graphG, boxGeo(-1.9, 1.0, 1.95, 3.1, -1.65, -1.6), matPlate, 'graphPlate', ST0);
  add(
    graphG,
    merge([
      boxGeo(-1.9, 1.0, 1.95, 1.98, -1.6, -1.596),
      boxGeo(-1.9, 1.0, 3.07, 3.1, -1.6, -1.596),
      boxGeo(-1.9, -1.87, 1.98, 3.07, -1.6, -1.596),
      boxGeo(0.97, 1.0, 1.98, 3.07, -1.6, -1.596),
      cylGeo('y', 0.03, 0.18, 1.96, -1.85, -1.625, 16),
      cylGeo('y', 0.03, 0.18, 1.96, 0.95, -1.625, 16)
    ]),
    matFrame,
    'graphFrame',
    ST0
  );
  const graphOv = named(new THREE.Group(), 'graphOverlay');
  graphG.add(graphOv);
  const yOne = K.graphY(1);
  graphOv.add(named(new THREE.Mesh(boxGeo(K.GX0, K.GX1, K.GY0 - 0.004, K.GY0 + 0.004, K.GZ, K.GZ + 0.001), basic(0x27313a)), 'gAxisX'));
  graphOv.add(named(new THREE.Mesh(boxGeo(K.GX0 - 0.004, K.GX0 + 0.004, K.GY0, K.GY1, K.GZ, K.GZ + 0.001), basic(0x27313a)), 'gAxisY'));
  graphOv.add(named(new THREE.Mesh(boxGeo(K.GX0, K.GX1, yOne - 0.003, yOne + 0.003, K.GZ, K.GZ + 0.001), basic(0x9aa3ad)), 'gOne'));
  for (let q = 1; q <= 4; q++) {
    const x = K.GX0 + ((K.GX1 - K.GX0) * q) / 4;
    graphOv.add(named(new THREE.Mesh(boxGeo(x - 0.003, x + 0.003, K.GY0 - 0.03, K.GY0 + 0.03, K.GZ, K.GZ + 0.001), basic(0x27313a)), `gTick${q}`));
  }
  graphOv.add(named(new THREE.Mesh(boxGeo(K.GX0, K.GX1, yOne + 0.004 - 0.008, yOne + 0.004 + 0.008, K.GZ + 0.0015, K.GZ + 0.002), basic(0xf08c1e)), 'gLineCV'));
  // 파랑 선(유니버설): 121 점 띠, β 가 바뀔 때만 고쳐 쓴다
  const CURVE_N = 121;
  const curvePos = new Float32Array(CURVE_N * 2 * 3);
  const curveAttr = new THREE.BufferAttribute(curvePos, 3);
  const curveGeo = new THREE.BufferGeometry();
  curveGeo.setAttribute('position', curveAttr);
  {
    const idx: number[] = [];
    for (let i = 0; i + 1 < CURVE_N; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 2);
    curveGeo.setIndex(idx);
  }
  const curve = named(new THREE.Mesh(curveGeo, basic(0x2f7fd8)), 'gLineU');
  curve.frustumCulled = false;
  graphOv.add(curve);
  let curveBeta = -1;
  const writeCurve = (beta: number): void => {
    const ths: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i < CURVE_N; i++) {
      const th = (K.TAU * i) / (CURVE_N - 1);
      ths.push(K.GX0 + ((K.GX1 - K.GX0) * i) / (CURVE_N - 1));
      ys.push(K.graphY(K.ratioU(th, beta)));
    }
    for (let i = 0; i < CURVE_N; i++) {
      // 띠의 두께는 곡선에 수직으로 ±0.008
      const i0 = Math.max(0, i - 1);
      const i1 = Math.min(CURVE_N - 1, i + 1);
      const dx = ths[i1]! - ths[i0]!;
      const dy = ys[i1]! - ys[i0]!;
      const L = Math.hypot(dx, dy) || 1;
      const nx = (-dy / L) * 0.008;
      const ny = (dx / L) * 0.008;
      curvePos[i * 6] = ths[i]! - nx;
      curvePos[i * 6 + 1] = ys[i]! - ny;
      curvePos[i * 6 + 2] = K.GZ + 0.0025;
      curvePos[i * 6 + 3] = ths[i]! + nx;
      curvePos[i * 6 + 4] = ys[i]! + ny;
      curvePos[i * 6 + 5] = K.GZ + 0.0025;
    }
    curveAttr.needsUpdate = true;
    curveGeo.computeBoundingSphere();
    curveBeta = beta;
  };
  const dotGeo = new THREE.SphereGeometry(0.025, 16, 10);
  const dotU = named(new THREE.Mesh(dotGeo, basic(0x1f5fae)), 'gDotU');
  const dotC = named(new THREE.Mesh(dotGeo, basic(0xd06d0a)), 'gDotC');
  graphOv.add(dotU, dotC);
  flowish(graphOv);

  // ═════════ 2단계 표시(각을 반으로 나누는 면) ═════════
  const bisect = named(new THREE.Group(), 'bisect');
  g.add(bisect);
  show(bisect, [2]);
  const planeTilt = named(new THREE.Group(), 'planeTilt');
  planeTilt.position.set(OC[0], OC[1], OC[2]);
  bisect.add(planeTilt);
  {
    const tor = new THREE.TorusGeometry(0.48, 0.008, 8, 120);
    tor.rotateY(Math.PI / 2); // 법선 z → x
    planeTilt.add(named(new THREE.Mesh(tor, basic(0xd14fa0)), 'planeRing'));
  }
  const bisJoint = named(new THREE.Group(), 'bisJoint');
  bisJoint.position.set(OC[0], OC[1], OC[2]);
  bisect.add(bisJoint);
  bisJoint.add(named(new THREE.Mesh(cylGeo('x', 0.006, -0.95, 0.62, 0, 0, 10), basic(0x27313a)), 'axisIn'));
  const bisOut = named(new THREE.Group(), 'bisOut');
  outC.add(bisOut);
  show(bisOut, [2]);
  bisOut.add(named(new THREE.Mesh(cylGeo('x', 0.006, -0.35, 0.95, 0, 0, 10), basic(0x27313a)), 'axisOut'));
  // 거리 선 둘(구슬 0 의 중심 → 두 축선의 발) — 깊이 검사를 끄고 나중에 그린다
  const unitY = new THREE.CylinderGeometry(0.008, 0.008, 1, 10);
  const distA = named(new THREE.Mesh(unitY, basic(0xf2b619)), 'distIn');
  const distB = named(new THREE.Mesh(unitY, basic(0xf2b619)), 'distOut');
  const ballDot = named(new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 8), basic(0xf2b619)), 'ballCenter');
  const distG = named(new THREE.Group(), 'distLines');
  distG.add(distA, distB, ballDot);
  bisJoint.add(distG);
  // 두 호(반지름 .55, 각 β/2 씩): 한 버퍼를 β 가 바뀔 때 고쳐 쓰고, 둘째 메시는 β/2 만큼 돌려 쓴다
  const ARC_N = 48;
  const arcPos = new Float32Array((ARC_N + 1) * 2 * 3);
  const arcAttr = new THREE.BufferAttribute(arcPos, 3);
  const arcGeo = new THREE.BufferGeometry();
  arcGeo.setAttribute('position', arcAttr);
  {
    const idx: number[] = [];
    for (let i = 0; i < ARC_N; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 2);
    arcGeo.setIndex(idx);
  }
  const arcA = named(new THREE.Mesh(arcGeo, basic(0xd14fa0)), 'halfArcA');
  const arcB = named(new THREE.Mesh(arcGeo, basic(0xd14fa0)), 'halfArcB');
  arcA.frustumCulled = false;
  arcB.frustumCulled = false;
  bisJoint.add(arcA, arcB);
  const ARC_GAP = 0.8 * DEG;
  let arcBeta = -1;
  const writeArc = (beta: number): void => {
    const span = Math.max(0, beta / 2 - ARC_GAP);
    for (let i = 0; i <= ARC_N; i++) {
      const a = (span * i) / ARC_N;
      arcPos[i * 6] = 0.545 * Math.cos(a);
      arcPos[i * 6 + 1] = 0.545 * Math.sin(a);
      arcPos[i * 6 + 2] = 0;
      arcPos[i * 6 + 3] = 0.555 * Math.cos(a);
      arcPos[i * 6 + 4] = 0.555 * Math.sin(a);
      arcPos[i * 6 + 5] = 0;
    }
    arcAttr.needsUpdate = true;
    arcGeo.computeBoundingSphere();
    arcBeta = beta;
  };
  flowish(planeTilt);
  flowish(bisJoint);
  flowish(bisOut);
  flowish(distG, true, 8);

  // ═════════ 이름표의 점(보이지 않는 작은 삼각형) ═════════
  const R30 = 0.461;
  probeMesh('pUJoint', g, [0.2 - 0.36, 1.45 + 0.131, OH[2]]); // 유니버설 입력 갈래 허브 윗면
  probeMesh('pCV', outC, [0.0, R30 * Math.cos(50 * DEG), R30 * Math.sin(50 * DEG)]); // 겉껍질 앞 위
  probeMesh('pMotor', g, [-1.78, 1.731, OC[2]]); // 앞 모터 윗면
  // 1단계
  {
    // 안쪽 고리 앞쪽 겉면, 입력 쪽 끝 가까이(x −0.125 — 구슬이 덮지 않는 곳). 몸·턱 모두 안쪽 고리
    const xi = -0.125;
    const ri = K.rOf(K.INNER_CORE.sOut, xi) + 0.002;
    probeMesh('pInner', jointC, [xi, ri * Math.cos(70 * DEG), ri * Math.sin(70 * DEG)]);
  }
  probeMesh('pOuter', outC, [K.BOTTOM_X1 + 0.001, 0.35 * Math.cos(-30 * DEG), 0.35 * Math.sin(-30 * DEG)]); // 바닥 겉면(남은 뒤쪽 절반)
  probeMesh('pCage', cageTilt, [-0.0965, 0.284, 0.0015]); // 입력 쪽 가장자리 고리의 위쪽 잘린 면(늘 남음)
  // 홈: 바깥 통 홈 바닥(출력 쪽 깊은 곳 — 1단계 시점에서 안쪽 고리 오른쪽으로 보인다).
  // 한 홈(0·2·4번 가운데 하나)을 끊김 없이 따라가고, 그 홈이 남은 뒤쪽 아래(틀 각 185°~260°, 출력 축에 가리지 않는 곳)에 있을 때만 지시선을 보인다.
  // 창이 홈 간격 120° 보다 좁아, 한 홈이 창을 나가면 0.5초 숨었다가 다음 홈이 창 처음에서 나타난다.
  // 가장 가까운 홈으로 바꿔 가며 따라가면 60° 마다 선 끝이 옆 홈으로 건너뛰어 눈에 거슬린다(119 검증).
  const GROOVE_X = 0.2;
  const GROOVE_R = K.rOf(K.outerGrooves()[0]!.sIn, GROOVE_X) - 0.001;
  const GROOVE_WIN0 = 185 * DEG;
  const GROOVE_WIN1 = 260 * DEG;
  const pGroove = probeMesh('pGroove', outC, [GROOVE_X, 0, -GROOVE_R]);
  // 구슬: 설계표대로 지시선 없음 — 구슬이 돌아 가장 가까운 구슬로 바꾸면 선 끝이 60° 마다 건너뛴다. 은색 공 여섯 개라 이름표만으로 분명하다.
  // 2단계: 분홍 고리 위쪽 — 흐름 묶음 밖의 같은 틀(지시선 후보에서 흐름 묶음은 빠진다)
  const planeProbeG = named(new THREE.Group(), 'planeProbeG');
  planeProbeG.position.set(OC[0], OC[1], OC[2]);
  g.add(planeProbeG);
  probeMesh('pPlane', planeProbeG, [0, 0.48, 0]);

  // ═════════ 이름표 ═════════
  interface TagDef {
    stage: number;
    text: string;
    pos: V3;
    target: string | null;
    k: number;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '유니버설 조인트', pos: [-0.35, 2.3, -0.55], target: 'pUJoint', k: 0.66 },
    { stage: 0, text: '등속 이음', pos: [-0.25, 2.35, 1.25], target: 'pCV', k: 0.66 },
    { stage: 0, text: '모터', pos: [-1.8, 2.05, 1.25], target: 'pMotor', k: 0.62 },
    { stage: 0, text: '초록: 입력과 같은 각', pos: [2.3, 2.3, 1.0], target: null, k: 0.62 },
    { stage: 0, text: '출력이 고르게 도는가', pos: [-0.45, 3.3, -1.6], target: null, k: 0.9 },
    { stage: 0, text: '파랑: 유니버설', pos: [1.65, 2.85, -1.55], target: null, k: 0.85 },
    { stage: 0, text: '주황: 등속', pos: [1.55, 2.58, -1.55], target: null, k: 0.85 },
    { stage: 1, text: '안쪽 고리(입력)', pos: [-0.35, 1.12, 1.15], target: 'pInner', k: 0.36 },
    { stage: 1, text: '바깥 통(출력)', pos: [0.78, 1.95, 0.9], target: 'pOuter', k: 0.36 },
    { stage: 1, text: '구슬', pos: [-0.05, 1.9, 1.2], target: null, k: 0.36 },
    { stage: 1, text: '구슬 새장', pos: [-0.45, 1.92, 1.0], target: 'pCage', k: 0.36 },
    { stage: 1, text: '홈', pos: [0.75, 1.15, 1.1], target: 'pGroove', k: 0.36 },
    { stage: 2, text: '각을 반으로 나누는 면', pos: [0, 0, 0.95], target: 'pPlane', k: 0.38 },
    { stage: 2, text: '입력 축', pos: [-0.55, 1.33, 1.1], target: null, k: 0.38 },
    { stage: 2, text: '출력 축', pos: [0, 0, 0], target: null, k: 0.38 },
    { stage: 2, text: '두 축까지 거리가 같아요', pos: [0.7, 1.05, 0.95], target: null, k: 0.38 }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const tagWraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = named(new THREE.Group(), `tagWrap_${d.stage}_${d.text}`);
    const t = tag(d.text, v3(0, 0, 0));
    // 지시선이 없는 이름표는 대상을 빈 자기 그룹으로 정해 자동 고르기를 막는다
    w.add(d.target === null ? leaderTo(t, w) : leaderTo(t, d.target));
    w.position.set(...d.pos);
    w.scale.set(d.k, d.k, 1);
    tagRoot.add(w);
    tagWraps.push(w);
  }
  const tagPlane = tagWraps[12]!;
  const tagOutAxis = tagWraps[14]!;

  // ═════════ 상태와 한 장면 그리기 ═════════
  let tm = 0;
  let stage = 0;
  let manual = false;
  let betaDeg = K.BETA_AUTO;
  const bp: K.P3 = [0, 0, 0];
  const cur = { th1: 0, beta: 0, ratio: 1, lag: 0, d1: 0, d2: 0 };
  const mA = new THREE.Vector3();
  const mB = new THREE.Vector3();
  const mC = new THREE.Vector3();
  const qTmp = new THREE.Matrix4();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const dirTmp = new THREE.Vector3();

  const placeLine = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void => {
    dirTmp.copy(b).sub(a);
    const L = dirTmp.length();
    m.visible = L > 1e-4;
    if (!m.visible) return;
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(yAxis, dirTmp.multiplyScalar(1 / L));
    m.scale.set(1, L, 1);
  };

  const apply = (): void => {
    const th1 = K.theta1(tm);
    const beta = betaDeg * DEG;
    const th2 = K.thetaU(th1, beta);
    const clip = stage >= 1;
    cur.th1 = th1;
    cur.beta = beta;
    cur.ratio = K.ratioU(th1, beta);
    cur.lag = th2 - th1;

    inSpinC.rotation.x = th1;
    inSpinH.rotation.x = th1;
    pivot.rotation.z = beta;
    outSpinC.rotation.x = th1;
    outSpinH.rotation.x = th2;
    for (const t of refTris) t.rotation.x = th1;
    cageTilt.rotation.z = beta / 2;
    outerSet.write(th1, clip);
    cageSet.write(th1, clip);
    {
      // 0·2·4번 홈(틀 각 θ1 + 120°·j) 가운데 창 안에 있는 것. 없으면 지시선을 숨긴다
      let aG = K.mod(th1, K.TAU);
      let on = false;
      for (let j = 0; j < 3 && !on; j++) {
        aG = K.mod(th1 + (j * K.TAU) / 3, K.TAU);
        on = aG >= GROOVE_WIN0 && aG <= GROOVE_WIN1;
      }
      pGroove.visible = on;
      pGroove.position.set(GROOVE_X, GROOVE_R * Math.cos(aG), GROOVE_R * Math.sin(aG));
    }

    for (let k = 0; k < 6; k++) {
      K.ballPos(k, th1, beta, bp);
      balls[k]!.position.set(bp[0], bp[1], bp[2]);
    }

    // 십자 축: a = (0, cosθ1, sinθ1), b = u2 × a / |u2 × a|, makeBasis(a × b, a, b)
    mA.set(0, Math.cos(th1), Math.sin(th1));
    mB.set(Math.cos(beta), Math.sin(beta), 0).cross(mA).normalize();
    mC.crossVectors(mA, mB);
    qTmp.makeBasis(mC, mA, mB);
    cross.quaternion.setFromRotationMatrix(qTmp);

    // 그래프
    if (Math.abs(beta - curveBeta) > 1e-9) writeCurve(beta);
    const gx = K.graphX(th1);
    dotU.position.set(gx, K.graphY(cur.ratio), K.GZ + 0.004);
    dotC.position.set(gx, yOne + 0.004, K.GZ + 0.004);

    // 2단계 표시(언제나 갱신해 두면 어느 단계로 건너뛰어도 같다)
    planeTilt.rotation.z = beta / 2;
    planeProbeG.rotation.z = beta / 2;
    if (Math.abs(beta - arcBeta) > 1e-9) writeArc(beta);
    const arcsOn = beta > 3 * DEG;
    arcA.visible = arcsOn;
    arcB.visible = arcsOn;
    arcB.rotation.z = beta / 2 + ARC_GAP;
    K.ballPos(0, th1, beta, bp);
    mA.set(bp[0], bp[1], bp[2]);
    ballDot.position.copy(mA);
    mB.set(bp[0], 0, 0);
    placeLine(distA, mA, mB);
    const f = K.footOut(bp, beta);
    mC.set(f * Math.cos(beta), f * Math.sin(beta), 0);
    placeLine(distB, mA, mC);
    cur.d1 = K.distIn(bp);
    cur.d2 = K.distOut(bp, beta);
    const ap = Math.PI / 2 + beta / 2;
    tagPlane.position.set(OC[0] + 0.55 * Math.cos(ap), OC[1] + 0.55 * Math.sin(ap) + 0.12, 0.95);
    tagOutAxis.position.set(OC[0] + 0.8 * Math.cos(beta), OC[1] + 0.8 * Math.sin(beta) - 0.12, OC[2] + 0.2);
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    for (const b of byStage) b.o.visible = b.st.includes(stage);
    for (let k = 0; k < TAGS.length; k++) tagWraps[k]!.visible = TAGS[k]!.stage === stage;
    apply();
  };
  setStage(0);

  // ═════════ 화면 문구 ═════════
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '꺾인 각', value: `${betaDeg}°` });
    if (stage < 2) {
      out.push({ label: '유니버설 조인트 출력 빠르기(입력 = 1)', value: cur.ratio.toFixed(2) });
      const lagD = (cur.lag * 180) / Math.PI;
      out.push({ label: '유니버설 조인트 앞섬(+)·뒤짐(−)', value: `${(Math.abs(lagD) < 0.05 ? 0 : lagD).toFixed(1)}°` });
      out.push({ label: '등속 이음 출력 빠르기', value: '1.00' });
      out.push({ label: '등속 이음 앞섬·뒤짐', value: '0.0°' });
    } else {
      out.push({ label: '등속 이음 출력 빠르기', value: '1.00' });
      out.push({ label: '구슬에서 입력 축까지', value: cur.d1.toFixed(3) });
      out.push({ label: '구슬에서 출력 축까지', value: cur.d2.toFixed(3) });
    }
    const principle = [
      '유니버설 조인트는 꺾이면 한 바퀴에 두 번 빨라졌다 느려져요. 등속 이음은 어떤 각에서도 입력과 같은 빠르기로 돌아요.',
      '안쪽 고리는 입력 축에, 바깥 통은 출력 축에 붙어 있어요. 구슬이 두 홈에 함께 끼어 회전을 전하고, 새장은 구슬을 한 면에 모아요.',
      '두 홈의 중심을 서로 반대쪽으로 조금 비켜 놓아, 구슬이 늘 두 축의 각을 반으로 나누는 면에 와요. 그 면에서는 두 축까지의 거리가 같아서 두 축의 빠르기도 같아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '507 의 50·51번 유니버설 조인트와 비교해 보세요. 그쪽은 꺾이면 출력의 빠르기가 고르지 않아요.' });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '뒤 판의 그래프는 입력 축이 한 바퀴 도는 동안(가로) 출력이 도는 빠르기(세로)예요. 가운데 회색 금이 입력과 같은 빠르기이고, 파랑은 유니버설 조인트, 주황은 등속 이음이에요.'
          : '속을 보이려고 바깥 통의 겉껍질을 떼고, 바깥 통과 새장의 앞쪽 절반을 잘라 냈어요(살구색이 잘린 면). 홈은 턱과 둥근 바닥으로 단순하게 만들었고, 고무 덮개와 그리스는 뺐어요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '두 모터는 두 입력 축을 같은 빠르기로 돌려요. 원판의 흰 표시는 돈 각을 보는 표시이고, 초록 삼각형은 늘 입력과 같은 각에 있어요. 흰 표시가 초록 삼각형과 붙어 돌면 출력이 입력과 같이 도는 거예요. 흔들 팔은 각을 잡아 주는 모형 받침이고, 고무 덮개는 뺐고, 회전은 아주 느리게 그렸어요.'
          :'초록 삼각형은 입력과 같은 각을 보인 표시예요. 흔들 팔은 각을 잡아 주는 모형 받침이에요. 회전은 아주 느리게 그렸어요.'
    });
    return out;
  };

  const views = [
    { pos: [3.0, 5.4, 4.0] as V3, target: [-0.15, 1.7, -0.2] as V3 },
    { pos: [0.2, 2.5, 2.4] as V3, target: [0.22, 1.5, 0.75] as V3 },
    { pos: [0.25, 1.62, 2.95] as V3, target: [0.18, 1.52, 0.75] as V3 }
  ];

  return {
    group: g,
    stages: [
      { id: 'compare', label: '두 이음 비교', hint: '두 출력 원판의 흰 표시를 초록 삼각형과 비교하세요. 뒤의 유니버설 조인트는 앞섰다 뒤졌다 해요.', view: views[0]! },
      { id: 'inside', label: '구슬과 새장', hint: '안쪽 고리의 홈과 바깥 통의 홈이 구슬을 함께 물고 있어요. 새장이 구슬 여섯 개를 한 면에 모아요.', view: views[1]! },
      { id: 'half', label: '각을 반으로', hint: '분홍 고리가 두 축의 각을 반으로 나누는 면이에요. 구슬에서 두 축까지의 노란 거리가 늘 같아요.', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'bend', label: '꺾인 각도', min: 0, max: K.BETA_MAX, step: 5, value: K.BETA_AUTO, unit: '°' }],
    presets: [
      { label: '곧게', values: { bend: 0 } },
      { label: '15°', values: { bend: 15 } },
      { label: '30°', values: { bend: 30 } },
      { label: '40°', values: { bend: 40 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'bend') return;
      betaDeg = Math.max(0, Math.min(K.BETA_MAX, Math.round(v)));
      manual = true;
      apply();
    },
    resetControls(): void {
      betaDeg = K.BETA_AUTO;
      manual = false;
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
