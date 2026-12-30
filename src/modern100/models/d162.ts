// 162 케이블 타이 — 톱니가 난 띠가 전선 다발을 감고 네모 머리를 지난다. 머리 속의 휘는 혀가 톱니를 타 넘고 반대로는 걸린다.
// 혀에 붙은 해제 레버를 바깥으로 젖혀 들면 혀가 비켜 풀린다(재사용형). 속 보기 단계는 머리의 앞쪽 반을 잘라 낸다.
// 설계표 docs/modern100-sheets/162.md 「업그레이드 결과」 · 식 kit/k162.ts. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { copper, glow, paint, plastic } from '../../models/materials';
import { extrude, lathe, merge, mesh, rodProfile, shapeFrom, sweep, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k162';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const PURPLE = 0x7a4fd0;
const HW = 0.18; // 머리 반 두께(전선 방향)
const HI = 0.128; // 머리 속 반 너비(띠가 지나가는 곳)

/** 지시선 끝의 보이지 않는 작은 삼각형 */
function addTip(name: string, parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Mesh {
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

/** +y 를 향하는 힘 화살표(깊이 검사를 끄고 나중에 그린다) */
function makeArrow(name: string, color: number, len: number): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const h = Math.min(0.09, len * 0.5);
  const shaft = named(mesh(new THREE.CylinderGeometry(0.018, 0.018, len - h, 16).translate(0, (len - h) / 2, 0), m), `${name}Shaft`);
  const head = named(mesh(new THREE.ConeGeometry(h * 0.6, h, 20).translate(0, len - h / 2, 0), m), `${name}Head`);
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

/** 둥근 사각형의 점(겹친 점 없이) */
function rrect(x0: number, y0: number, x1: number, y1: number, r: number): V2[] {
  const pts: V2[] = [];
  const corners: [number, number, number][] = [
    [x1 - r, y0 + r, -90],
    [x1 - r, y1 - r, 0],
    [x0 + r, y1 - r, 90],
    [x0 + r, y0 + r, 180]
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= 8; i++) {
      const a = (a0 + (90 * i) / 8) * K.DEG;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  return pts;
}

/** XY 모양을 z0 ~ z1 두께로 */
function slab(pts: V2[], z0: number, z1: number, c = 0.006): THREE.BufferGeometry {
  return extrude(shapeFrom(pts), z1 - z0, c, 8, 2).translate(0, 0, (z0 + z1) / 2);
}

/** 띠: 모따기한 네모 단면을 길을 따라 밀어낸 것. 정점 버퍼를 고쳐 써서 모양이 바뀐다 */
function makeBand(material: THREE.Material): { mesh: THREE.Mesh; set: (path: (s: number) => [number, number, number, number]) => void } {
  const a = K.BAND_T / 2;
  const b = K.BAND_W / 2;
  const c = 0.012;
  const prof: V2[] = [
    [a, -b + c],
    [a, b - c],
    [a - c, b],
    [-a + c, b],
    [-a, b - c],
    [-a, -b + c],
    [-a + c, -b],
    [a - c, -b]
  ];
  const NS = 300;
  const NP = prof.length;
  const verts = NS * NP * 2 + NP + 1;
  const pos = new Float32Array(verts * 3);
  const idx: number[] = [];
  for (let e = 0; e < NP; e++) {
    for (let k = 0; k < NS - 1; k++) {
      const v0 = (e * NS + k) * 2;
      const v1 = v0 + 2;
      idx.push(v0, v1 + 1, v1, v0, v0 + 1, v1 + 1);
    }
  }
  const capBase = NS * NP * 2;
  for (let m = 0; m < NP; m++) idx.push(capBase + NP, capBase + m, capBase + ((m + 1) % NP));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const msh = named(mesh(geo, material), 'bandStrap');
  msh.frustumCulled = false;
  const put = (i: number, x: number, y: number, z: number): void => {
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
  };
  const set = (path: (s: number) => [number, number, number, number]): void => {
    for (let k = 0; k < NS; k++) {
      const s = (K.TOTAL * k) / (NS - 1);
      const [px, py, tx, ty] = path(s);
      const tail = K.clamp((K.TOTAL - s) / 0.16, 0, 1); // 끝은 뾰족하게
      const kn = 0.55 + 0.45 * tail;
      const kb = 0.4 + 0.6 * tail;
      for (let m = 0; m < NP; m++) {
        const [n, z] = prof[m]!;
        const x = px - ty * n * kn;
        const y = py + tx * n * kn;
        const [n2, z2] = prof[(m + 1) % NP]!;
        put((m * NS + k) * 2, x, y, z * kb);
        put((m * NS + k) * 2 + 1, px - ty * n2 * kn, py + tx * n2 * kn, z2 * kb);
        if (k === NS - 1) put(capBase + m, x, y, z * kb);
      }
      if (k === NS - 1) put(capBase + NP, px, py, 0);
    }
    (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
  };
  return { mesh: msh, set };
}

/** 전선 한 가닥(곧게 만든 뒤 droopGeo 로 끝을 바닥에 내려앉힌다): 껍질 + 양 끝에 드러난 구리선 */
function cableGeos(): { jacket: THREE.BufferGeometry; wires: THREE.BufferGeometry } {
  const Z = K.CABLE_Z;
  const pts: THREE.Vector3[] = [];
  const ns: THREE.Vector3[] = [];
  const bs: THREE.Vector3[] = [];
  for (let i = 0; i <= 48; i++) {
    pts.push(v3(0, 0, -Z + (2 * Z * i) / 48));
    ns.push(v3(1, 0, 0));
    bs.push(v3(0, 1, 0));
  }
  const circle: V2[] = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    circle.push([K.CABLE_R * Math.cos(a), K.CABLE_R * Math.sin(a)]);
  }
  const jacket = sweep(pts, ns, bs, circle, false, true);
  const wires: THREE.BufferGeometry[] = [];
  for (const end of [0, 48]) {
    const sg = end === 0 ? -1 : 1;
    const dir = (end === 0 ? pts[0]!.clone().sub(pts[1]!) : pts[48]!.clone().sub(pts[47]!)).normalize();
    for (let k = 0; k < 7; k++) {
      const a = ((k - 1) / 6) * Math.PI * 2 + sg;
      const rr = k === 0 ? 0 : 0.062;
      const g = lathe(rodProfile(0.029, 0, k === 0 ? 0.11 : 0.09, 0, 0.008), 16);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), dir));
      g.translate(pts[end]!.x + rr * Math.cos(a), pts[end]!.y + rr * Math.sin(a), pts[end]!.z - sg * 0.005);
      wires.push(g);
    }
  }
  return { jacket, wires: merge(wires) };
}

/** 자리 z 에 따라 정점을 drop 만큼 내린다(띠에서 멀어질수록 바닥에 눕는다) */
function droopGeo(geo: THREE.BufferGeometry): (drop: number) => void {
  const attr = geo.getAttribute('position') as THREE.BufferAttribute;
  const base = Float32Array.from(attr.array as Float32Array);
  const w = new Float32Array(attr.count);
  for (let i = 0; i < attr.count; i++) w[i] = K.droop(base[i * 3 + 2]!);
  return (drop: number): void => {
    for (let i = 0; i < attr.count; i++) attr.setY(i, base[i * 3 + 1]! - drop * w[i]!);
    attr.needsUpdate = true;
    geo.computeBoundingBox(); // 기울기가 완만해 법선은 처음 것을 그대로 쓴다
    geo.computeBoundingSphere();
  };
}

export default function buildD162(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(2.6, 2.0));

  // ───────────── 재질 ─────────────
  const matBand = plastic(0x2f3947, { roughness: 0.32 });
  const matTooth = plastic(0x4b5769, { roughness: 0.34 });
  const matHead = plastic(0x3c4656, { roughness: 0.36 });
  const matInner = plastic(0x79838f, { roughness: 0.6 });
  const matCut = paint(0xf2c79b, { roughness: 0.75, metalness: 0 });
  const matPawl = paint(0xf08c1e, { roughness: 0.35, metalness: 0.1 });
  const matCopper = copper();

  // ───────────── 머리(고리와 함께 오르내린다) ─────────────
  const headG = named(new THREE.Group(), 'head');
  g.add(headG);
  const outline = rrect(K.HEAD_X0, 0, K.HEAD_X1, K.HEAD_H, 0.035);
  const leftPiece: V2[] = [
    [K.HEAD_X0, 0],
    [-0.059, 0],
    [-0.059, 0.043],
    [-0.166, 0.043],
    [-0.172, 0.1],
    [K.HEAD_X0, 0.1]
  ];
  const rightPiece = rrect(0.029, 0, K.HEAD_X1, K.HEAD_H, 0.02);
  headG.add(named(mesh(merge([slab(leftPiece, -HI, 0), slab(rightPiece, -HI, 0)]), matHead), 'headBack'));
  headG.add(named(mesh(slab(outline, -HW, -HI, 0.01), matHead), 'headWallBack'));
  // 뒷벽 안쪽 면(속을 볼 때 띠·혀가 또렷하게 보이도록 옅게)
  const inner = named(mesh(new THREE.ShapeGeometry(shapeFrom(rrect(-0.17, 0.035, 0.035, 0.3, 0.012))), matInner), 'headInner');
  inner.position.z = -HI + 0.001;
  headG.add(inner);
  const frontG = named(new THREE.Group(), 'headFront');
  frontG.add(named(mesh(merge([slab(leftPiece, 0, HI), slab(rightPiece, 0, HI)]), matHead), 'headSides'));
  frontG.add(named(mesh(slab(outline, HI, HW, 0.01), matHead), 'headWallFront'));
  // 앞벽의 도드라진 테(실물 머리의 턱)
  const rim = shapeFrom(rrect(K.HEAD_X0 + 0.018, 0.018, K.HEAD_X1 - 0.018, K.HEAD_H - 0.018, 0.025));
  rim.holes.push(shapeFrom(rrect(K.HEAD_X0 + 0.042, 0.042, K.HEAD_X1 - 0.042, K.HEAD_H - 0.042, 0.015)));
  frontG.add(named(mesh(extrude(rim, 0.016, 0.005, 8, 2).translate(0, 0, HW + 0.005), matHead), 'headRim'));
  headG.add(frontG);
  const cutG = named(new THREE.Group(), 'headCut');
  cutG.add(named(mesh(new THREE.ShapeGeometry([shapeFrom(leftPiece), shapeFrom(rightPiece)]), matCut), 'headCutFace'));
  cutG.children[0]!.position.z = 0.0015;
  headG.add(cutG);
  setMM(headG, { kind: 'block' });

  // ───────────── 혀 + 해제 레버(한 몸, 머리에 붙은 뿌리가 휜다) ─────────────
  const pawlG = named(new THREE.Group(), 'pawlG');
  pawlG.position.set(K.HINGE[0], K.HINGE[1], 0);
  headG.add(pawlG);
  // 끝은 납작한 윗면 — 톱니의 곧은 면과 마주 댄다
  const tongue: V2[] = [
    [-0.02, -0.008],
    [0.006, -0.006],
    K.TIP,
    [0.068, K.TIP[1]],
    [-0.022, 0.035]
  ];
  // 뿌리의 휘는 목은 머리 양쪽 벽에 한 몸으로 붙어 있다
  const hinge = new THREE.CylinderGeometry(0.02, 0.02, 2 * HI + 0.006, 24).rotateX(Math.PI / 2);
  const pawl = named(mesh(merge([slab(tongue, -0.092, 0.092, 0.004), hinge]), matPawl), 'pawl');
  const lever: V2[] = [
    [-0.022, 0.0],
    [0.006, 0.012],
    [-0.006, 0.34],
    [-0.012, 0.36],
    [-0.034, 0.36],
    [-0.03, 0.02]
  ];
  const ribs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) ribs.push(slab(rrect(-0.052, 0.292 + i * 0.026, -0.022, 0.307 + i * 0.026, 0.006), -0.088, 0.088, 0.003));
  const releaseLever = named(mesh(merge([slab(lever, -0.086, 0.086, 0.004), ...ribs]), matPawl), 'releaseLever');
  pawlG.add(pawl, releaseLever);
  setMM(pawlG, { kind: 'lever' });

  // ───────────── 띠(고리 + 꼬리 한 줄) + 톱니 ─────────────
  const bandG = named(new THREE.Group(), 'bandG');
  g.add(bandG);
  const band = makeBand(matBand);
  bandG.add(band.mesh);
  // 톱니: x = 띠를 따라(0 = 곧은 아랫면), y = 띠 안쪽으로
  const toothPts: V2[] = [
    [0, -0.004],
    [0, K.TOOTH_H - 0.003],
    [0.003, K.TOOTH_H],
    [0.012, K.TOOTH_H],
    [K.PITCH - 0.006, 0],
    [K.PITCH - 0.006, -0.004]
  ];
  const toothGeo = slab(toothPts, -0.082, 0.082, 0.002);
  // 혀끝 높이에서 늘 곧은 아랫면이 혀를 막도록 톱니의 자리를 맞춘다
  const phase = K.mod(K.L0 + K.TIP_Y + 0.003, K.PITCH);
  const sList: number[] = [];
  for (let s = phase; s < K.TOTAL - 0.17; s += K.PITCH) if (s > 0.16) sList.push(s);
  const teeth = named(new THREE.InstancedMesh(toothGeo, matTooth, sList.length), 'teeth');
  teeth.castShadow = true;
  teeth.receiveShadow = true;
  teeth.frustumCulled = false;
  bandG.add(teeth);
  setMM(bandG, { kind: 'block' });

  // ───────────── 전선 다발 ─────────────
  const bundleG = named(new THREE.Group(), 'bundleG');
  g.add(bundleG);
  const jackets = [0xa9bccb, 0xd9c7a3, 0xa7bfa8];
  const cables: THREE.Group[] = [];
  const droops: ((drop: number) => void)[] = [];
  jackets.forEach((color, k) => {
    const c = named(new THREE.Group(), `cableG${k}`);
    const geo = cableGeos();
    c.add(named(mesh(geo.jacket, plastic(color, { roughness: 0.45 })), `cable${k}`));
    c.add(named(mesh(geo.wires, matCopper), `cableCore${k}`));
    droops.push(droopGeo(geo.jacket), droopGeo(geo.wires));
    bundleG.add(c);
    cables.push(c);
  });
  setMM(bundleG, { kind: 'block' });

  // ───────────── 힘 화살표 ─────────────
  const pullArrow = makeArrow('pullArrow', PURPLE, 0.26); // 손이 꼬리를 당기는 힘
  g.add(pullArrow);
  const clickArrow = makeArrow('clickArrow', 0xe0392e, 0.12); // 혀가 톱니 사이로 튕겨 드는 순간
  clickArrow.rotation.z = Math.PI;
  headG.add(clickArrow);
  clickArrow.position.set(-0.07, K.TIP_Y + 0.14, 0.1);
  const leverArrow = makeArrow('leverArrow', PURPLE, 0.17); // 손가락이 레버를 바깥으로 젖히는 힘
  leverArrow.rotation.z = Math.PI / 2;
  leverArrow.position.set(-0.275, 0.385, 0.05);
  headG.add(leverArrow);
  const pushArrow = makeArrow('pushArrow', PURPLE, 0.26); // 손이 꼬리를 도로 밀어 넣는 힘
  g.add(pushArrow);

  // ───────────── 지시선 끝 ─────────────
  const tHead = addTip('t_head', headG, 0.09, 0.22, HW + 0.008);
  const tLoop = addTip('t_loop', g);
  const tTail = addTip('t_tail', g);
  const tTooth = addTip('t_tooth', g);
  const tSlot = addTip('t_slot', headG, 0.075, 0.09, 0.004);
  const tPawl = addTip('t_pawl', pawl, 0.04, 0.085, 0.094);
  const tLever = addTip('t_lever', releaseLever, -0.035, 0.335, 0.09);
  const tBundle = addTip('t_bundle', cables[0]!, 0.07, 0.158, 0.16);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    /** 머리 아랫면에서 잰 높이 */
    p: [number, number, number];
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '머리', target: tHead, k: 0.62, p: [0.62, 0.02, 0.2] },
    { st: 0, text: '루프', target: tLoop, k: 0.62, p: [0.82, -0.42, 0.2] },
    { st: 0, text: '꼬리', target: tTail, k: 0.62, p: [-0.46, 0.66, 0] },
    { st: 1, text: '이(띠)', target: tTooth, k: 0.48, p: [-0.42, 0.56, 0.1] },
    { st: 1, text: '혀', target: tPawl, k: 0.48, p: [-0.5, 0.18, 0.2] },
    { st: 1, text: '슬롯', target: tSlot, k: 0.48, p: [0.44, 0.1, 0.15] },
    { st: 2, text: '혀', target: tPawl, k: 0.42, p: [-0.46, 0.08, 0.2] },
    { st: 2, text: '해제 레버', target: tLever, k: 0.42, p: [-0.46, 0.46, 0.15] },
    { st: 2, text: '묶음', target: tBundle, k: 0.42, p: [0.46, -0.07, 0.3] }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: THREE.Group[] = TAGS.map((d) => {
    const w = named(new THREE.Group(), `label_${d.st}_${d.text}`);
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.target));
    w.scale.set(d.k, d.k, 1);
    tagRoot.add(w);
    return w;
  });

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let tightenV = 0;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let blend: { u: number; t0: number } | null = null;
  let curU = 0;
  let curDu = 0;
  let curRide = 0;
  let shapeU = -1;
  const mat4 = new THREE.Matrix4();
  const tx3 = v3(0, 0, 0);
  const ty3 = v3(0, 0, 0);
  const tz3 = v3(0, 0, 1);

  /** 고리 크기가 바뀌면 띠·톱니·전선·지시선 끝을 다시 놓는다 */
  const shape = (u: number): void => {
    if (u === shapeU) return;
    shapeU = u;
    const path = K.bandPath(u);
    band.set(path);
    for (let i = 0; i < sList.length; i++) {
      const [px, py, dx, dy] = path(sList[i]!);
      tx3.set(dx, dy, 0).normalize();
      ty3.set(-tx3.y, tx3.x, 0);
      mat4.makeBasis(tx3, ty3, tz3);
      mat4.setPosition(px + ty3.x * (K.BAND_T / 2), py + ty3.y * (K.BAND_T / 2), 0);
      teeth.setMatrixAt(i, mat4);
    }
    teeth.instanceMatrix.needsUpdate = true;
    teeth.computeBoundingSphere();
    teeth.computeBoundingBox();
    const hy = K.headY(u);
    headG.position.y = hy;
    const centers = K.cableCenters(u);
    cables.forEach((c, k) => c.position.set(centers[k]![0], centers[k]![1], 0));
    const drop = centers[1]![1] - (0.182 + K.CABLE_R);
    droops.forEach((f) => f(drop));
    const r = K.loopR(u);
    const a = 8 * K.DEG;
    tLoop.position.set((r + K.BAND_T / 2) * Math.cos(a), K.loopCy(u) + (r + K.BAND_T / 2) * Math.sin(a), K.BAND_W / 2 - 0.02);
    const back = path(K.TOTAL); // 꼬리 끝을 따라 머리 쪽으로
    pushArrow.position.set(back[0] + back[2] * 0.3, back[1] + back[3] * 0.3, 0);
    pushArrow.rotation.z = Math.atan2(-back[3], -back[2]) - Math.PI / 2;
    const tail = path(K.TOTAL - 0.22);
    tTail.position.set(tail[0], tail[1], K.BAND_W / 2);
    // 머리 바로 위의 톱니 하나
    const loop = K.loopLen(u);
    const above = sList.find((s) => s > loop + K.HEAD_H + 0.05) ?? sList[sList.length - 1]!;
    const tp = path(above + 0.006);
    tTooth.position.set(tp[0] - tp[3] * 0.05, tp[1] + tp[2] * 0.05, 0.085);
    // 당기는 화살표: 꼬리 끝에서 이어지는 쪽
    const end = path(K.TOTAL);
    pullArrow.position.set(end[0] + end[2] * 0.05, end[1] + end[3] * 0.05, 0);
    pullArrow.rotation.z = Math.atan2(end[3], end[2]) - Math.PI / 2;
  };

  let changedAt = -1e9;
  /** 조작을 방금 움직였는가(정지 중에는 마지막 동작을 그대로 보인다) */
  const handOn = (): boolean => stopped() || performance.now() - changedAt < 700;

  const apply = (): void => {
    let u: number;
    let v: number;
    if (manual) {
      u = tightenV / 100;
      v = 0;
    } else if (blend === null) {
      u = K.uAt(tm);
      v = K.vAt(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        u = K.uAt(tm);
        v = K.vAt(tm);
      } else {
        u = K.uAt(tm) + (blend.u - K.uAt(tm)) * (1 - k);
        v = K.vAt(tm) * k;
      }
    }
    // 조작 중에는 값이 바뀔 때만 「조이는 중/풀리는 중」을 새로 정한다
    if (!manual || u !== curU) {
      curDu = u - curU;
      if (manual) changedAt = performance.now();
    }
    // 조작으로 줄일 때는 손가락이 해제 레버를 젖히고, 손을 떼면 0.3초 만에 제자리로 튕겨 온다
    if (manual && curDu < -1e-4) v = stopped() ? 1 : 1 - K.smooth((performance.now() - changedAt - 700) / 300);
    curU = u;
    shape(u);
    curRide = K.pawlRide(u);
    pawlG.rotation.z = K.pawlDeg(u, v) * K.DEG;

    const active = !manual || handOn();
    const tightening = curDu > 1e-4 && active;
    const c = K.mod(tm, K.T);
    pullArrow.visible = tightening;
    clickArrow.visible = tightening && v < 0.01 && curRide > 4;
    leverArrow.visible = v > 0.05 && (manual ? active : c >= 2.1 && c < 3.6);
    pushArrow.visible = curDu < -1e-4 && active;

    frontG.visible = stage === 0;
    cutG.visible = stage !== 0;
    inner.visible = stage !== 0;
    const hy = headG.position.y;
    for (let i = 0; i < TAGS.length; i++) {
      wraps[i]!.visible = TAGS[i]!.st === stage;
      const p = TAGS[i]!.p;
      wraps[i]!.position.set(p[0], hy + p[1], p[2]);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const u = curU;
    const c = K.mod(tm, K.T);
    const out: MovementNote[] = [];
    out.push({ label: '루프 지름', value: `${(2 * K.loopR(u)).toFixed(2)}칸` });
    out.push({ label: '빠진 끝', value: `${K.freeLen(u).toFixed(2)}칸` });
    out.push({ label: '걸린 이', value: `${(K.travel(u) / K.PITCH).toFixed(1)} 잇수` });
    const phase = manual
      ? curDu > 1e-4 && handOn()
        ? '조이는 중'
        : curDu < -1e-4 && handOn()
          ? '풀리는 중(레버)'
          : u > 0.98
            ? '잡힘'
            : u < 0.02
              ? '평상'
              : '멈춤'
      : c < 1.5
        ? '조이는 중'
        : c < 2.5
          ? '잡힘'
          : c < 3.6
            ? '풀리는 중'
            : '평상';
    out.push({ label: '단계', value: phase });
    const principle = [
      '꼬리를 당기면 띠의 이가 혀를 밀며 넘어가 루프가 줄어들어요.',
      '거꾸로 당기면 혀의 곧은 면이 이를 막아 풀리지 않아요.',
      '해제 레버를 들면 혀가 비켜서 거꾸로도 풀려요(재사용형).'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '루프가 줄어드는 크기와 이의 크기는 보기 쉽게 과장했어요. 속을 볼 때는 머리의 앞쪽 반을 잘라 냈어요.' });
    out.push({ label: '메모', value: '보라 화살표는 손이 미는 힘이에요. 조일 때는 꼬리를 당기고, 풀 때는 레버를 젖히고 꼬리를 도로 밀어 넣어요.' });
    out.push({ label: '메모', value: '재사용형(해제 레버)을 골랐어요 — 일회용은 레버가 없어요.' });
    return out;
  };

  const VIEW0 = { pos: [1.37, 1.8, 2.6] as [number, number, number], target: [0.04, 1.07, 0] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '꼬리를 당기면 띠가 머리를 지나며 루프가 줄어들어요.', view: VIEW0 },
      { id: 'head', label: '머리 속', hint: '띠의 이가 혀를 밀며 넘어가고, 거꾸로는 곧은 면이 막아요.', view: { pos: [-0.32, 1.82, 2.35], target: [-0.02, 1.47, 0] } },
      { id: 'lock', label: '잠김', hint: '해제 레버를 들면 혀가 비켜서 거꾸로도 풀려요(재사용형).', view: { pos: [-0.17, 1.77, 1.8], target: [-0.08, 1.5, 0] } }
    ],
    setStage,
    controls: [{ id: 'tighten', label: '조이기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '느슨', values: { tighten: 0 } },
      { label: '반', values: { tighten: 50 } },
      { label: '꽉', values: { tighten: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'tighten') return;
      manual = true;
      blend = null;
      tightenV = Math.max(0, Math.min(100, v));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      if (stopped()) {
        manual = false;
        blend = null;
      } else {
        blend = { u: tightenV / 100, t0: tm };
        manual = false;
      }
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      apply();
    },
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
