// 017 번호 자물쇠 — 막대의 돌기는 바퀴 벽에 막히고, 네 바퀴의 홈이 한 줄로 서야 막대가 빠진다.
// 설계표 docs/modern100-sheets/017.md · 식과 상수는 kit/k017.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 15 초).
// 좌표: 자물쇠의 축은 x 방향. axis 그룹(y = 1.10) 안에서 점 = (x, r sin θ, r cos θ). θ 는 앞(+z) 0°, 위(+y) 90°.
// 1단계의 잘라 낸 바퀴는 그룹을 돌리지 않는다: 숫자는 텍스처 offset 으로, 홈은 미리 만든 버퍼의 각만 고쳐 쓴다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, rodProfile } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k017';
import { DEG, boxGeo, cylGeo, named, rboxMesh } from '../kit/k001b';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const AXIS_Y = 1.1;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const CUT = 0xf2c79b;
const PURPLE = 0x7a4fd0;
const GREEN = 0x2fae5a;
const R_BAND = 0.62;
const R_RIM = 0.618;
const R_CORE_IN = 0.18;
const R_CORE_OUT = 0.34;

/** 부채꼴 고리: 반지름 rIn~rOut, x0~x1, 각 th0~th1(도). 360° 이상이면 완전한 고리 */
function sector(rIn: number, rOut: number, x0: number, x1: number, th0: number, th1: number): THREE.BufferGeometry {
  const span = th1 - th0;
  let shape: THREE.Shape;
  if (span >= 359.999) {
    shape = new THREE.Shape();
    shape.absarc(0, 0, rOut, 0, TAU, false);
    if (rIn > 0) shape.holes.push(circlePath(0, 0, rIn));
  } else {
    shape = annularSector(rIn, rOut, th0 * DEG, th1 * DEG);
  }
  const segs = Math.max(4, Math.ceil(span / 7.5));
  const geo = extrude(shape, x1 - x0, 0, segs);
  geo.rotateY(-Math.PI / 2);
  geo.translate((x0 + x1) / 2, 0, 0);
  return geo;
}

/** 숫자 띠: 반지름 r 의 열린 원통(바깥쪽 면만). u = θ/360°, v = (오른쪽 x − x) / 폭 */
function bandGeo(x0: number, x1: number, th0: number, th1: number, r: number, n: number): THREE.BufferGeometry {
  const w = x1 - x0;
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const th = th0 + ((th1 - th0) * i) / n;
    const s = Math.sin(th * DEG);
    const c = Math.cos(th * DEG);
    for (const x of [x0, x1]) {
      pos.push(x, r * s, r * c);
      nor.push(0, s, c);
      uv.push(th / 360, (x1 - x) / w);
    }
  }
  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 3;
    const d = a + 2;
    idx.push(a, b, c, a, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

/** 열 숫자를 한 장에 쓴 띠 텍스처(1280×72). 숫자 d 의 가운데는 θ = −20° − 36°d */
function makeBandTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 1280;
  cv.height = 72;
  const ctx = cv.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f4f6f8';
    ctx.fillRect(0, 0, 1280, 72);
    ctx.fillStyle = '#8fa0ad';
    for (let d = 0; d < 10; d++) {
      const px = 1280 * K.frac((-20 - 36 * d) / 360);
      for (const sx of [px - 64, px + 64]) ctx.fillRect(K.mod(sx, 1280) - 1.5, 0, 3, 72);
    }
    ctx.fillStyle = '#15181c';
    ctx.font = 'bold 88px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let d = 0; d < 10; d++) {
      const px = 1280 * K.frac((-20 - 36 * d) / 360);
      ctx.save();
      ctx.translate(px, 36);
      ctx.rotate(Math.PI / 2);
      ctx.fillText(String(d), 0, 0);
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/** 잘라 낸 바퀴의 홈 고리: 조각 둘(각 24등분)의 위치·법선 버퍼를 미리 만들고 각만 고쳐 쓴다 */
const NSEG = 24;
const QUADS = NSEG * 4 + 2;
const PIECE_VERTS = QUADS * 6;

class CoreCut {
  readonly mesh: THREE.Mesh;
  private readonly geo: THREE.BufferGeometry;
  private readonly pos: Float32Array;
  private readonly nor: Float32Array;
  private v = 0;
  private readonly pieces = new Float64Array(4);
  constructor(readonly x0: number, readonly x1: number, mat: THREE.Material) {
    this.pos = new Float32Array(PIECE_VERTS * 2 * 3);
    this.nor = new Float32Array(PIECE_VERTS * 2 * 3);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3));
    const xm = (x0 + x1) / 2;
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(xm, 0, 0), 0.45);
    this.geo.boundingBox = new THREE.Box3(new THREE.Vector3(x0, -R_CORE_OUT, -R_CORE_OUT), new THREE.Vector3(x1, R_CORE_OUT, R_CORE_OUT));
    this.mesh = mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.set(90);
  }
  private emit(px: number, py: number, pz: number, nx: number, ny: number, nz: number): void {
    const k = this.v * 3;
    this.pos[k] = px;
    this.pos[k + 1] = py;
    this.pos[k + 2] = pz;
    this.nor[k] = nx;
    this.nor[k + 1] = ny;
    this.nor[k + 2] = nz;
    this.v++;
  }
  /** 반지름 r, 각 th(라디안), x 의 점 */
  private pt(x: number, r: number, th: number, nx: number, ny: number, nz: number): void {
    this.emit(x, r * Math.sin(th), r * Math.cos(th), nx, ny, nz);
  }
  private writePiece(a0: number, a1: number): void {
    const { x0, x1 } = this;
    const t0 = a0 * DEG;
    const t1 = a1 * DEG;
    const rI = R_CORE_IN;
    const rO = R_CORE_OUT;
    for (let s = 0; s < NSEG; s++) {
      const ta = t0 + ((t1 - t0) * s) / NSEG;
      const tb = t0 + ((t1 - t0) * (s + 1)) / NSEG;
      const sa = Math.sin(ta);
      const ca = Math.cos(ta);
      const sb = Math.sin(tb);
      const cb = Math.cos(tb);
      // 바깥면(법선 바깥)
      this.pt(x0, rO, ta, 0, sa, ca);
      this.pt(x1, rO, ta, 0, sa, ca);
      this.pt(x1, rO, tb, 0, sb, cb);
      this.pt(x0, rO, ta, 0, sa, ca);
      this.pt(x1, rO, tb, 0, sb, cb);
      this.pt(x0, rO, tb, 0, sb, cb);
      // 안쪽면(법선 안쪽)
      this.pt(x0, rI, ta, 0, -sa, -ca);
      this.pt(x1, rI, tb, 0, -sb, -cb);
      this.pt(x1, rI, ta, 0, -sa, -ca);
      this.pt(x0, rI, ta, 0, -sa, -ca);
      this.pt(x0, rI, tb, 0, -sb, -cb);
      this.pt(x1, rI, tb, 0, -sb, -cb);
      // 오른쪽 옆면(+x): A(rI,ta) B(rO,ta) C(rO,tb) D(rI,tb) → A C B, A D C
      this.pt(x1, rI, ta, 1, 0, 0);
      this.pt(x1, rO, tb, 1, 0, 0);
      this.pt(x1, rO, ta, 1, 0, 0);
      this.pt(x1, rI, ta, 1, 0, 0);
      this.pt(x1, rI, tb, 1, 0, 0);
      this.pt(x1, rO, tb, 1, 0, 0);
      // 왼쪽 옆면(−x): A B C, A C D
      this.pt(x0, rI, ta, -1, 0, 0);
      this.pt(x0, rO, ta, -1, 0, 0);
      this.pt(x0, rO, tb, -1, 0, 0);
      this.pt(x0, rI, ta, -1, 0, 0);
      this.pt(x0, rO, tb, -1, 0, 0);
      this.pt(x0, rI, tb, -1, 0, 0);
    }
    // 시작 끝면(법선 −T): A(x0,rI) B(x1,rI) C(x1,rO) D(x0,rO) → A B C, A C D
    {
      const s = Math.sin(t0);
      const c = Math.cos(t0);
      const nx = 0;
      const ny = -c;
      const nz = s;
      this.pt(x0, rI, t0, nx, ny, nz);
      this.pt(x1, rI, t0, nx, ny, nz);
      this.pt(x1, rO, t0, nx, ny, nz);
      this.pt(x0, rI, t0, nx, ny, nz);
      this.pt(x1, rO, t0, nx, ny, nz);
      this.pt(x0, rO, t0, nx, ny, nz);
    }
    // 끝 끝면(법선 +T): A C B, A D C
    {
      const s = Math.sin(t1);
      const c = Math.cos(t1);
      const nx = 0;
      const ny = c;
      const nz = -s;
      this.pt(x0, rI, t1, nx, ny, nz);
      this.pt(x1, rO, t1, nx, ny, nz);
      this.pt(x1, rI, t1, nx, ny, nz);
      this.pt(x0, rI, t1, nx, ny, nz);
      this.pt(x0, rO, t1, nx, ny, nz);
      this.pt(x1, rO, t1, nx, ny, nz);
    }
  }
  /** 없는 조각: 면적이 0 인 삼각형을 홈 고리 안쪽 한 점에 모은다 */
  private hideSlot(): void {
    const xm = (this.x0 + this.x1) / 2;
    const th = 225 * DEG;
    for (let i = 0; i < PIECE_VERTS; i++) this.pt(xm, 0.26, th, 0, 1, 0);
  }
  /** 홈 가운데가 세계 각 g(도) 일 때의 홈 고리 */
  set(g: number): void {
    const n = K.cutPieces(g, this.pieces);
    this.v = 0;
    for (let k = 0; k < 2; k++) {
      if (k < n) this.writePiece(this.pieces[2 * k]!, this.pieces[2 * k + 1]!);
      else this.hideSlot();
    }
    (this.geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.getAttribute('normal') as THREE.BufferAttribute).needsUpdate = true;
  }
}

/** +x 방향 화살표(0 에서 시작해 len 에서 끝남). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(len: number, color: number, name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const mat = glow(color, 0.9);
  mat.depthTest = false;
  mat.depthWrite = false;
  const hl = 0.12;
  const sl = Math.max(0.01, len - hl);
  const sg = new THREE.CylinderGeometry(0.022, 0.022, sl, 12);
  sg.rotateZ(-Math.PI / 2);
  sg.translate(sl / 2, 0, 0);
  const hg = new THREE.ConeGeometry(0.06, hl, 16);
  hg.rotateZ(-Math.PI / 2);
  hg.translate(len - hl / 2, 0, 0);
  for (const gg of [sg, hg]) {
    const m = mesh(gg, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
    grp.add(m);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

const X_AXIS = new THREE.Vector3(1, 0, 0);
const tmpDir = new THREE.Vector3();
/** 화살표를 (px,py,pz) 에서 시작해 방향 (dx,dy,dz) 으로 놓는다 */
function placeArrow(a: THREE.Group, px: number, py: number, pz: number, dx: number, dy: number, dz: number): void {
  a.position.set(px, py, pz);
  tmpDir.set(dx, dy, dz).normalize();
  a.quaternion.setFromUnitVectors(X_AXIS, tmpDir);
}

export default function buildD017(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 2.4));
  const axis = new THREE.Group();
  axis.name = 'axis';
  axis.position.y = AXIS_Y;
  g.add(axis);

  // ───────────── 재질 ─────────────
  const matBody = paint(0x4f7f9c, { roughness: 0.45 });
  const matRim = paint(0x5b7186, { roughness: 0.5 });
  const matBlue = paint(BLUE);
  const matCut = paint(CUT, { roughness: 0.6, metalness: 0 });
  const matMark = paint(0xd8362f, { roughness: 0.5, metalness: 0 });
  const matRod = paint(0xc3ccd3, { roughness: 0.3, metalness: 0.6 });
  const matTooth = paint(ORANGE);
  const matGuide = paint(0x8b98a3);
  const matHandle = paint(0x39434d);
  const matCable = paint(0x2b5d4f);
  const matWire = steel();

  const bandTex = makeBandTexture();
  const bandMatOf = (tex: THREE.Texture): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const bandMatFull = bandMatOf(bandTex);

  const part = (geos: THREE.BufferGeometry[], mat: THREE.Material, name: string): THREE.Mesh => named(mesh(geos.length === 1 ? geos[0]! : merge(geos), mat), name);
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => boxGeo(x0, x1, y0, y1, z0, z1);
  /** 맞춤 선(θ = −20°): x 0~1 사이 길이, 반지름 r 의 겉에 폭 0.03, 두께 0.006 */
  const markGeo = (x0: number, x1: number, r: number): THREE.BufferGeometry => boxGeo(x0, x1, -0.015, 0.015, r - 0.003, r + 0.003).rotateX(20 * DEG);
  const topPlate = (x0: number, x1: number, rIn: number, rOut: number): THREE.BufferGeometry => box(x0, x1, rIn, rOut, 0, 0.003);
  const frontPlate = (x0: number, x1: number, rIn: number, rOut: number): THREE.BufferGeometry => box(x0, x1, 0, 0.003, rIn, rOut);

  // ───────────── 숫자 바퀴: 온전한 것(0·2단계) ─────────────
  const wheelsFullG = new THREE.Group();
  wheelsFullG.name = 'wheelsFull';
  axis.add(wheelsFullG);
  const wheels: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const x0 = K.WX0[i]!;
    const x1 = x0 + K.WW;
    const wg = new THREE.Group();
    wg.name = `wheel${i + 1}`;
    wg.add(named(mesh(sector(R_CORE_OUT, R_RIM, x0, x1, 0, 360), matRim), `rimFull${i + 1}`));
    wg.add(named(mesh(sector(R_CORE_IN, R_CORE_OUT, x0, x1, K.NU[i]! + K.GROOVE_HALF, K.NU[i]! + 360 - K.GROOVE_HALF), matBlue), `coreFull${i + 1}`));
    const band = named(mesh(bandGeo(x0 + 0.006, x1 - 0.006, 0, 360, R_BAND, 90), bandMatFull), `bandFull${i + 1}`);
    band.castShadow = false;
    wg.add(band);
    wheelsFullG.add(wg);
    wheels.push(wg);
  }

  // ───────────── 숫자 바퀴: 앞쪽 위 1/4 을 잘라 낸 것(1단계, 그룹은 돌지 않는다) ─────────────
  const wheelsCutG = new THREE.Group();
  wheelsCutG.name = 'wheelsCut';
  axis.add(wheelsCutG);
  const cutCores: CoreCut[] = [];
  const cutTex: THREE.Texture[] = [];
  const corePlateTop: THREE.Mesh[] = [];
  const corePlateFront: THREE.Mesh[] = [];
  const rimPlates: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const x0 = K.WX0[i]!;
    const x1 = x0 + K.WW;
    const wg = new THREE.Group();
    wg.name = `wheelCut${i + 1}`;
    wg.add(named(mesh(sector(R_CORE_OUT, R_RIM, x0, x1, 90, 360), matRim), `rimCut${i + 1}`));
    const core = new CoreCut(x0, x1, matBlue);
    core.mesh.name = `coreCut${i + 1}`;
    wg.add(core.mesh);
    cutCores.push(core);
    const tex = bandTex.clone();
    tex.needsUpdate = true;
    cutTex.push(tex);
    const band = named(mesh(bandGeo(x0 + 0.006, x1 - 0.006, 90, 360, R_BAND, 72), bandMatOf(tex)), `bandCut${i + 1}`);
    band.castShadow = false;
    wg.add(band);
    const pt = part([topPlate(x0, x1, R_CORE_IN, R_CORE_OUT)], matCut, `coreCutTop${i + 1}`);
    const pf = part([frontPlate(x0, x1, R_CORE_IN, R_CORE_OUT)], matCut, `coreCutFront${i + 1}`);
    pt.castShadow = pf.castShadow = false;
    wg.add(pt, pf);
    corePlateTop.push(pt);
    corePlateFront.push(pf);
    rimPlates.push(topPlate(x0, x1, R_CORE_OUT, R_RIM), frontPlate(x0, x1, R_CORE_OUT, R_RIM));
    wheelsCutG.add(wg);
  }
  {
    const rp = part(rimPlates, matCut, 'rimCutPlates');
    rp.castShadow = false;
    wheelsCutG.add(rp);
  }

  // ───────────── 걸쇠 막대(끼운 자세의 값, position.x = 나온 거리) ─────────────
  const barG = new THREE.Group();
  barG.name = 'barG';
  barG.position.y = AXIS_Y;
  g.add(barG);
  barG.add(named(mesh(lathe(rodProfile(0.17, -1.71, 0.02, 0.02, 0), 48).rotateZ(-Math.PI / 2), matRod), 'barRod'));
  for (let i = 0; i < 4; i++) barG.add(part([sector(0.16, 0.32, K.TX0[i]!, K.TX0[i]! + K.TW, K.TOOTH_LO, K.TOOTH_HI)], matTooth, `barTooth${i + 1}`));
  barG.add(part([sector(0.16, 0.32, -0.205, -0.075, K.TOOTH_LO, K.TOOTH_HI)], matGuide, 'barGuide'));
  barG.add(rboxMesh(0, 0.36, -0.3, 0.3, -0.22, 0.22, 0.06, matHandle, 'barHandle'));
  barG.add(part([cylGeo('x', 0.1, 0.35, 0.4, 0, 0, 32)], matCable, 'cableRight'));
  barG.add(part([sector(0.04, 0.1, 0.4, 0.403, 0, 360)], matCut, 'cableRightCut'));
  barG.add(part([cylGeo('x', 0.04, 0.37, 0.403, 0, 0, 16)], matWire, 'cableRightWire'));

  // ───────────── 통(고정) ─────────────
  // 왼쪽 묶음: 0·1단계에서 보인다. 마개·관은 온전한 것(0단계)과 잘라 낸 것(1단계)이 따로 있다.
  const leftShared = new THREE.Group();
  leftShared.name = 'leftShared';
  const leftFull = new THREE.Group();
  leftFull.name = 'leftFull';
  const leftCut = new THREE.Group();
  leftCut.name = 'leftCut';
  axis.add(leftShared, leftFull, leftCut);
  const midFull = new THREE.Group();
  midFull.name = 'midFull';
  const midCut = new THREE.Group();
  midCut.name = 'midCut';
  const bodyShared = new THREE.Group();
  bodyShared.name = 'bodyShared';
  axis.add(midFull, midCut, bodyShared);

  const SP: [number, number][] = [
    [-1.296, -1.164],
    [-0.936, -0.804],
    [-0.576, -0.444]
  ];
  const CAP_X0 = -1.82;
  const CAP_X1 = -1.66;
  const GAP_X0 = -1.66;
  const GAP_X1 = -1.524;

  // 왼쪽 마개(관 r 0.18~0.64 x −1.72~−1.66, 막힌 원판 r 0~0.64 x −1.82~−1.72), 빈 곳을 두르는 관
  leftFull.add(
    part([sector(0.18, 0.64, -1.72, -1.66, 0, 360), cylGeo('x', 0.64, -1.82, -1.72, 0, 0, 64), sector(0.38, 0.58, GAP_X0, GAP_X1, 0, 360)], matBody, 'leftCapFull')
  );
  leftCut.add(
    part(
      [sector(0.18, 0.64, -1.72, -1.66, 90, 360), sector(0.001, 0.64, -1.82, -1.72, 90, 360), sector(0.38, 0.58, GAP_X0, GAP_X1, 90, 360)],
      matBody,
      'leftCapCut'
    ),
    (() => {
      const m = part(
        [
          topPlate(-1.72, -1.66, 0.18, 0.64),
          topPlate(-1.82, -1.72, 0, 0.64),
          topPlate(GAP_X0, GAP_X1, 0.38, 0.58),
          frontPlate(-1.72, -1.66, 0.18, 0.64),
          frontPlate(-1.82, -1.72, 0, 0.64),
          frontPlate(GAP_X0, GAP_X1, 0.38, 0.58)
        ],
        matCut,
        'leftCapPlates'
      );
      m.castShadow = false;
      return m;
    })()
  );
  // 왼쪽 줄 토막과 쇠줄(끝은 오른쪽과 같게), 받침 상자, 뒤쪽 뼈대 왼쪽 반, 연결 조각, 맞춤 선
  leftShared.add(
    part([cylGeo('x', 0.1, -1.95, -1.81, 0, 0, 32)], matCable, 'cableLeft'),
    part([sector(0.04, 0.1, -1.953, -1.95, 0, 360)], matCut, 'cableLeftCut'),
    part([cylGeo('x', 0.04, -1.953, -1.9, 0, 0, 16)], matWire, 'cableLeftWire'),
    part([box(-1.8, -1.68, 0.18 - AXIS_Y, 0.47 - AXIS_Y, -0.3, 0.3)], matBody, 'leftStand'),
    part([sector(0.65, 0.72, CAP_X0, -1.3, 160, 200), sector(0.63, 0.66, CAP_X0, CAP_X1, 160, 200), sector(0.57, 0.66, GAP_X0, GAP_X1, 160, 200)], matBody, 'spineA'),
    part([markGeo(-1.72, -1.66, 0.64)], matMark, 'indexMarkCap'),
    part([markGeo(GAP_X0, GAP_X1, 0.58)], matMark, 'indexMarkGap')
  );

  // 칸막이 셋과 오른쪽 고리
  midFull.add(
    part(
      [...SP.map(([a, b]) => sector(0.38, 0.58, a, b, 0, 360)), sector(0.34, 0.64, K.RING_X0, K.RING_X1, 0, 360), sector(0.18, 0.34, K.RING_X0, K.RING_X1, 90 + K.GUIDE_HALF, 450 - K.GUIDE_HALF)],
      matBody,
      'midFullBody'
    )
  );
  midCut.add(
    part(
      [...SP.map(([a, b]) => sector(0.38, 0.58, a, b, 90, 360)), sector(0.34, 0.64, K.RING_X0, K.RING_X1, 90, 360), sector(0.18, 0.34, K.RING_X0, K.RING_X1, 90 + K.GUIDE_HALF, 360)],
      matBody,
      'midCutBody'
    ),
    (() => {
      const m = part(
        [
          ...SP.flatMap(([a, b]) => [topPlate(a, b, 0.38, 0.58), frontPlate(a, b, 0.38, 0.58)]),
          topPlate(K.RING_X0, K.RING_X1, 0.34, 0.64),
          frontPlate(K.RING_X0, K.RING_X1, 0.18, 0.64)
        ],
        matCut,
        'midCutPlates'
      );
      m.castShadow = false;
      return m;
    })()
  );
  bodyShared.add(
    part([box(-0.2, -0.08, 0.18 - AXIS_Y, 0.47 - AXIS_Y, -0.3, 0.3)], matBody, 'rightStand'),
    part(
      [sector(0.65, 0.72, -1.3, K.RING_X1, 160, 200), ...SP.map(([a, b]) => sector(0.57, 0.66, a, b, 160, 200)), sector(0.63, 0.66, K.RING_X0, K.RING_X1, 160, 200)],
      matBody,
      'spineB'
    ),
    ...SP.map(([a, b], k) => part([markGeo(a, b, 0.58)], matMark, `indexMarkSpacer${k + 2}`)),
    part([markGeo(K.RING_X0, K.RING_X1, 0.64)], matMark, 'indexMarkRing')
  );

  // ───────────── 힘 화살표(보라) ─────────────
  const pullArrow = makeArrow(0.36, PURPLE, 'pullArrow');
  const pushArrow = makeArrow(0.36, PURPLE, 'pushArrow');
  const turnArrow = makeArrow(0.42, PURPLE, 'turnArrow'); // 표는 0.30 — 앞에서 보면 진행 방향과 겹쳐 짧아 보여 늘렸다
  const blockArrows: THREE.Group[] = [];
  const arrowsG = new THREE.Group();
  arrowsG.name = 'arrows';
  arrowsG.position.y = AXIS_Y;
  g.add(arrowsG);
  arrowsG.add(pullArrow, pushArrow, turnArrow);
  for (let i = 0; i < 4; i++) {
    const b = makeArrow(0.22, GREEN, `blockArrow${i + 1}`);
    arrowsG.add(b);
    blockArrows.push(b);
  }

  // ───────────── 이름표 ─────────────
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  interface TagDef {
    stage: number;
    text: string;
    pos: [number, number, number];
    target: string;
    scale: number;
    still: boolean;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '숫자 바퀴', pos: [-0.75, 1.98, 0.2], target: 'bandFull3', scale: 0.6, still: true },
    { stage: 0, text: '맞춤 선', pos: [-0.87, 0.3, 0.75], target: 'indexMarkSpacer3', scale: 0.6, still: false },
    { stage: 0, text: '걸쇠 막대', pos: [0.5, 1.65, 0.1], target: 'barHandle', scale: 0.6, still: false },
    { stage: 0, text: '자물쇠 통', pos: [-1.75, 1.98, 0], target: 'leftCapFull', scale: 0.6, still: false },
    { stage: 1, text: '숫자 바퀴', pos: [-1.95, 1.92, 0], target: 'rimCut1', scale: 0.4, still: true },
    { stage: 1, text: '바퀴 안쪽 홈', pos: [-1.22, 1.96, 0], target: 'coreCut2', scale: 0.4, still: true },
    { stage: 1, text: '막대의 돌기', pos: [-0.42, 1.96, 0], target: 'barTooth4', scale: 0.4, still: false },
    { stage: 1, text: '걸쇠 막대', pos: [0.25, 1.45, 0.1], target: 'barHandle', scale: 0.4, still: false },
    { stage: 1, text: '맞춤 선', pos: [0.0, 0.34, 0.5], target: 'indexMarkRing', scale: 0.4, still: false },
    { stage: 2, text: '바퀴 안쪽 홈', pos: [-1.5, 1.88, -0.45], target: 'coreFull1', scale: 0.32, still: true },
    { stage: 2, text: '막대의 돌기', pos: [-1.55, 1.86, 0.42], target: 'barTooth1', scale: 0.32, still: false },
    { stage: 2, text: '걸쇠 막대', pos: [-2.0, 0.34, -0.4], target: 'barRod', scale: 0.32, still: false },
    { stage: 2, text: '숫자 바퀴', pos: [-1.5, 0.34, 0.8], target: 'rimFull1', scale: 0.32, still: true }
  ];
  const tagWraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${d.stage}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    if (d.still) sp.userData.leaderStill = true;
    w.add(leaderTo(sp, d.target));
    w.position.set(...d.pos);
    w.scale.set(d.scale, d.scale, 1);
    tagRoot.add(w);
    tagWraps.push(w);
  }
  const tagIdx = (stage: number, text: string): number => TAGS.findIndex((t) => t.stage === stage && t.text === text);
  const iGroove1 = tagIdx(1, '바퀴 안쪽 홈');
  const iTooth1 = tagIdx(1, '막대의 돌기');
  const iHandle1 = tagIdx(1, '걸쇠 막대');
  const iHandle0 = tagIdx(0, '걸쇠 막대');
  const iGroove2 = tagIdx(2, '바퀴 안쪽 홈');
  const iTooth2 = tagIdx(2, '막대의 돌기');
  const iRod2 = tagIdx(2, '걸쇠 막대');

  // ───────────── 상태와 한 장면 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let cNow = 0;
  let xNow = 0;
  const Dv = [0, 0, 0, 0];
  const lastRho = [NaN, NaN, NaN, NaN];
  const turnTmp = { i: -1, dir: 0 };

  const apply = (): void => {
    const c = K.mod(tm, K.T);
    cNow = c;
    const x = K.pullX(c);
    xNow = x;
    barG.position.x = x;
    for (let i = 0; i < 4; i++) {
      const d = K.digit(i, c);
      Dv[i] = d;
      const rho = 36 * d;
      wheels[i]!.rotation.x = -rho * DEG;
      if (rho !== lastRho[i]) {
        lastRho[i] = rho;
        const gDeg = K.NU[i]! + rho;
        cutCores[i]!.set(gDeg);
        cutTex[i]!.offset.x = K.texOffset(rho);
        corePlateTop[i]!.visible = !K.topOpen(gDeg);
        corePlateFront[i]!.visible = !K.frontOpen(gDeg);
      }
    }

    // 손의 힘과 바퀴 벽이 막는 힘
    const hand = stage <= 1;
    pullArrow.visible = hand && K.pullArrowOn(c);
    pushArrow.visible = hand && K.pushArrowOn(c);
    placeArrow(pullArrow, 0.1 + x, 0, 0.24, 1, 0, 0);
    placeArrow(pushArrow, 0.3 + x, 0, 0.24, -1, 0, 0);
    K.turning(c, turnTmp);
    const showTurn = turnTmp.i >= 0 && (stage <= 1 || turnTmp.i === 0);
    turnArrow.visible = showTurn;
    if (showTurn) {
      const th = -50 * DEG;
      const xc = K.WX0[turnTmp.i]! + K.WW / 2;
      placeArrow(turnArrow, xc, 0.64 * Math.sin(th), 0.64 * Math.cos(th), 0, Math.cos(th) * turnTmp.dir, -Math.sin(th) * turnTmp.dir);
    }
    for (let i = 0; i < 4; i++) {
      const blocked = stage === 1 && x >= K.TRY - 1e-4 && K.passMargin(K.grooveOff(i, c)) < 0;
      blockArrows[i]!.visible = blocked;
      if (blocked) placeArrow(blockArrows[i]!, K.TX0[i]! + K.TW + x, 0.27, 0.1, -1, 0, 0);
    }

    // 이름표
    tagWraps[iHandle0]!.position.x = 0.5 + 0.75 * x;
    tagWraps[iGroove1]!.visible = stage === 1 && Math.abs(K.grooveOff(1, c)) < 3;
    tagWraps[iTooth1]!.visible = stage === 1 && x < 0.1;
    tagWraps[iHandle1]!.visible = stage === 1 && x < 0.3;
    tagWraps[iGroove2]!.visible = stage === 2 && Math.abs(K.grooveOff(0, c)) < 3;
    tagWraps[iTooth2]!.visible = stage === 2 && x < 0.1;
    tagWraps[iRod2]!.visible = stage === 2 && x < 0.1;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    leftShared.visible = stage <= 1;
    leftFull.visible = stage === 0;
    leftCut.visible = stage === 1;
    midFull.visible = stage !== 1;
    midCut.visible = stage === 1;
    wheelsFullG.visible = stage !== 1;
    wheelsCutG.visible = stage === 1;
    // 뼈대의 왼쪽 반(spineA)은 leftShared 안에 있어 2단계에서 함께 숨는다(오른쪽 반은 x −1.30 부터 보인다)
    for (let k = 0; k < TAGS.length; k++) tagWraps[k]!.visible = TAGS[k]!.stage === stage;
    apply();
  };
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const notes = (): MovementNote[] => {
    const c = cNow;
    const out: MovementNote[] = [];
    out.push({ label: '맞춤 선의 숫자', value: Dv.map((d) => String(K.nearDigit(d))).join(' · ') });
    let aligned = 0;
    for (let i = 0; i < 4; i++) if (Math.abs(Dv[i]! - K.A[i]!) < 0.02) aligned++;
    out.push({ label: '한 줄로 선 홈', value: `${aligned}개 / 4개` });
    const blockedNow = (c >= 0.8 && c <= 1.2) || (c >= 4.8 && c <= 5.2);
    out.push({ label: '막대', value: xNow < 0.001 ? '끼워짐' : blockedNow ? '막힘' : xNow > 1.619 ? '빠짐' : '움직이는 중' });
    const names: Record<K.Phase, string> = {
      locked: '잠김',
      try: '당겨 보는 중',
      set: '바퀴를 맞추는 중',
      pulling: '막대를 빼는 중',
      open: '열림',
      inserting: '막대를 끼우는 중',
      scramble: '번호를 흩뜨리는 중'
    };
    out.push({ label: '지금', value: names[K.phase(c)] });
    const principle = [
      '막대의 돌기는 바퀴의 홈으로만 지나갈 수 있어요. 바퀴 하나만 틀려도 그 바퀴의 벽이 돌기를 막아요. 홈이 모두 한 줄로 서야 막대가 빠져요.',
      '막대의 돌기는 바퀴의 홈으로만 지나갈 수 있어요. 바퀴 하나만 틀려도 그 바퀴의 벽이 돌기를 막아요. 홈이 모두 한 줄로 서야 막대가 빠져요.',
      '바퀴마다 홈의 자리가 달라서 정답 숫자도 달라요. 막대를 끼우면 돌기가 바퀴 사이의 빈 곳에 있어서, 바퀴가 자유롭게 돌아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '바퀴와 돌기, 틈을 크게 그렸어요. 바퀴가 숫자마다 딸깍 멈추게 하는 용수철과 바퀴를 붙드는 턱은 생략했어요.' });
    out.push({ label: '메모', value: '양쪽의 줄은 짧게 잘라 그렸고, 막대가 빠질 때 끝을 조금 남겼어요. 번호 2749는 예로 정한 것이에요.' });
    out.push({ label: '메모', value: '고리 모양과 속 구조는 제품마다 달라요. 바퀴의 홈과 막대의 돌기가 직접 만나는 자물쇠를 골랐어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '빨간 맞춤 선에 온 숫자를 보세요. 번호가 하나라도 틀리면 막대가 빠지지 않아요.', view: { pos: [0.35, 2.2, 5.6], target: [0.05, 1.0, 0] } },
      { id: 'inside', label: '속 보기', hint: '주황 돌기 오른쪽에 홈이 오는지 보세요. 네 홈이 모두 위로 오면 막대가 빠져요.', view: { pos: [-0.75, 1.7, 3.15], target: [-0.85, 1.1, 0] } },
      { id: 'notch', label: '홈과 돌기', hint: '바퀴 1의 옆면이에요. 홈이 돌기와 같은 자리에 오면 돌기가 홈을 지나가요.', view: { pos: [-3.6, 1.85, 1.45], target: [-1.4, 1.08, 0.05] } }
    ],
    setStage,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0.35, 2.2, 5.6], target: [0.05, 1.0, 0] },
    dispose(): void {
      bandTex.dispose();
      for (const t of cutTex) t.dispose();
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
