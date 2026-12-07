// 022 스피커 — 자석 틈의 코일이 전류를 받아 앞뒤로 떨고, 떨림판이 앞쪽 공기 알갱이를 제자리에서 떨게 한다.
// 설계표 docs/modern100-sheets/022.md · 식과 단면은 kit/k022.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 8 초, 조작 없음).
// 0단계는 온전한 묶음(whole), 1·2단계는 z ≤ 0 반쪽 묶음(half — 열린 쪽이 +z, 카메라 쪽). 음수 scale 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, wood } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom } from '../../models/parts/geom';
import { boxGeo, boxMesh, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k022';
import { MdTone } from '../sound';

const AXIS = K.AXIS_Y;
const CUT = 0xf2c79b;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 단면 (r, x) → 축이 x 방향인 회전체(축 y 1.55). half 면 z ≤ 0 반쪽(φ0 = π/2, φLen = π) */
function latheAxis(profile: K.V2[], half: boolean): THREE.BufferGeometry {
  // LatheGeometry 는 단면을 스스로 닫지 않는다 — 마지막 점에서 첫 점으로 돌아오는 변(자석·쇠판·틀·코일 통의 안쪽 벽)이 비면
  // 반쪽 단면에서 안쪽 벽이 그려지지 않아 배경이 초승달로 비친다. 축 위의 두 점(r = 0)이면 닫을 필요가 없다.
  const f = profile[0]!;
  const l = profile[profile.length - 1]!;
  const closed = profile.slice();
  if (!(f[0] === 0 && l[0] === 0) && (f[0] !== l[0] || f[1] !== l[1])) closed.push([f[0], f[1]]);
  const g = lathe(closed, 72, half ? Math.PI / 2 : 0, half ? Math.PI : Math.PI * 2);
  g.rotateZ(-Math.PI / 2);
  g.translate(0, AXIS, 0);
  return g;
}

/** 반쪽 회전체의 잘린 면: 단면 윤곽을 위아래 거울로 두 번, z 0~0.004 로 압출 */
function cutCapGeo(profile: K.V2[]): THREE.BufferGeometry {
  const top = profile.map(([r, x]) => [x, AXIS + r] as [number, number]);
  const bot = profile.map(([r, x]) => [x, AXIS - r] as [number, number]);
  const g = merge([extrude(shapeFrom(top), 0.004, 0, 2), extrude(shapeFrom(bot), 0.004, 0, 2)]);
  g.translate(0, 0, 0.002);
  return g;
}

/** 앞판: x −0.50~−0.44 · y 0.18~2.92 · z ±1.30 판, r 1.20 구멍. half 면 z −1.30~0 */
function baffleGeo(half: boolean): THREE.BufferGeometry {
  const s = new THREE.Shape();
  if (half) {
    s.moveTo(-1.3, 0.18);
    s.lineTo(0, 0.18);
    s.lineTo(0, AXIS - 1.2);
    s.absarc(0, AXIS, 1.2, -Math.PI / 2, (-3 * Math.PI) / 2, true);
    s.lineTo(0, 2.92);
    s.lineTo(-1.3, 2.92);
    s.closePath();
  } else {
    s.moveTo(-1.3, 0.18);
    s.lineTo(1.3, 0.18);
    s.lineTo(1.3, 2.92);
    s.lineTo(-1.3, 2.92);
    s.closePath();
    s.holes.push(circlePath(0, AXIS, 1.2));
  }
  const g = extrude(s, 0.06, 0, 48);
  g.rotateY(-Math.PI / 2); // 모양 → y-z 평면, 두께 → x (반쪽은 z ≤ 0 쪽으로)
  g.translate(-0.47, 0, 0);
  return g;
}

/** 코일 고리 다섯(축 x). 반쪽은 arc π → rotateZ(−π/2) → rotateY(π/2) 로 z ≤ 0 반쪽 */
function coilGeo(half: boolean): THREE.BufferGeometry {
  const parts = K.COIL_X.map((cx) => {
    const t = half ? new THREE.TorusGeometry(K.COIL_R, K.COIL_TUBE, 10, 40, Math.PI) : new THREE.TorusGeometry(K.COIL_R, K.COIL_TUBE, 10, 40);
    if (half) {
      t.rotateZ(-Math.PI / 2);
      t.rotateY(Math.PI / 2);
    } else {
      t.rotateY(Math.PI / 2);
    }
    t.translate(cx, AXIS, 0);
    return t as THREE.BufferGeometry;
  });
  return merge(parts);
}

/** 반쪽 코일의 잘린 원 열 개(위·아래 끝 단면, +z 를 향한 원판) */
function coilCutGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const cx of K.COIL_X) {
    for (const s of [-1, 1] as const) {
      const c = new THREE.CircleGeometry(K.COIL_TUBE, 16);
      c.translate(cx, AXIS + s * K.COIL_R, 0.002);
      parts.push(c);
    }
  }
  return merge(parts);
}

/** 휘는 부품 버퍼 — x 만 다시 쓰고 법선을 다시 계산한다 */
interface Flex {
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
  uIdx: Uint16Array;
  sgn: Int8Array;
  nU: number;
  xs: Float64Array;
  xF: (u: number, d: number) => number;
}

/** +y 방향 화살표(막대·촉 따로 — 촉 크기는 유지). 깊이 검사를 끄고 나중에 그린다 */
interface Arrow {
  mesh: THREE.Group;
  bar: THREE.Mesh;
  head: THREE.Mesh;
}

function makeArrow(name: string, color: number, len: number): Arrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const barG = new THREE.CylinderGeometry(0.01, 0.01, 1, 12);
  barG.translate(0, 0.5, 0);
  const bar = named(mesh(barG, m), 'bar');
  const headG = new THREE.ConeGeometry(0.032, 0.07, 16);
  headG.translate(0, 0.035, 0);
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
  setArrowLen({ bar, head }, len);
  return { mesh: grp, bar, head };
}

/** 화살표 길이(촉 0.07 은 그대로) */
function setArrowLen(a: { bar: THREE.Mesh; head: THREE.Mesh }, len: number): void {
  const l = Math.max(0.01, len - 0.07);
  a.bar.scale.y = l;
  a.head.position.y = l;
}

/** 휘는 부품(두께 0.012 닫힌 입체): u 40칸 × 둘레 72칸(반쪽 36칸 + 끝 막음면). 만든 직후 법선 계산 */
function flexGeo(name: string, mat: THREE.Material, rF: (u: number) => number, xF: (u: number, d: number) => number, half: boolean): Flex {
  const nU = 40;
  const nP = half ? 36 : 72;
  const phis: number[] = [];
  for (let k = 0; k <= nP; k++) phis.push(half ? Math.PI / 2 + (Math.PI * k) / nP : (Math.PI * 2 * k) / nP);
  const H = K.HALF_T;
  type FV = readonly [number, number, number, number, number]; // u, s, x, y, z
  const V = (u: number, phi: number, s: number): FV => {
    const r = rF(u);
    return [u, s, xF(u, 0) + s * H, AXIS - r * Math.sin(phi), r * Math.cos(phi)];
  };
  const pos: number[] = [];
  const uMeta: number[] = [];
  const sMeta: number[] = [];
  const tri = (v: FV): void => {
    pos.push(v[2], v[3], v[4]);
    uMeta.push(Math.round(v[0] * nU));
    sMeta.push(v[1]);
  };
  const quad = (a: FV, b: FV, c: FV, d: FV, w: readonly [number, number, number]): void => {
    const ux = b[2] - a[2], uy = b[3] - a[3], uz = b[4] - a[4];
    const vx = c[2] - a[2], vy = c[3] - a[3], vz = c[4] - a[4];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    if (nx * w[0] + ny * w[1] + nz * w[2] >= 0) {
      tri(a); tri(b); tri(c); tri(a); tri(c); tri(d);
    } else {
      tri(a); tri(c); tri(b); tri(a); tri(d); tri(c);
    }
  };
  const grid = (rows: number, cols: number, at: (i: number, j: number) => FV, w: (i: number, j: number) => readonly [number, number, number]): void => {
    for (let i = 0; i + 1 < rows; i++) {
      for (let j = 0; j + 1 < cols; j++) quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), w(i, j));
    }
  };
  // 두 면(중심선 x ± 0.006)
  for (const s of [-1, 1] as const) {
    const w: readonly [number, number, number] = s > 0 ? [1, 0, 0] : [-1, 0, 0];
    grid(nU + 1, phis.length, (i, j) => V(i / nU, phis[j]!, s), () => w);
  }
  // 안쪽(u=0, 코일 통 쪽)·바깥쪽(u=1, 틀 쪽) 끝 띠
  for (const [uu, inw] of [[0, true], [1, false]] as const) {
    grid(2, phis.length, (i, j) => V(uu, phis[j]!, i === 0 ? -1 : 1), (_i, j) => {
      const phi = phis[j]!;
      return inw ? [0, Math.sin(phi), -Math.cos(phi)] as const : [0, -Math.sin(phi), Math.cos(phi)] as const;
    });
  }
  // 반쪽: 두 끝(φ 처음·끝) 막음면(+z 를 향한다)
  if (half) {
    for (const je of [0, phis.length - 1]) {
      const phi = phis[je]!;
      grid(nU + 1, 2, (i, k) => V(i / nU, phi, k === 0 ? -1 : 1), () => [0, 0, 1] as const);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  const m = named(mesh(geo, mat), name);
  m.frustumCulled = false;
  return { mesh: m, geo, uIdx: new Uint16Array(uMeta), sgn: new Int8Array(sMeta), nU, xs: new Float64Array(nU + 1), xF };
}

/** 휘는 부품을 d 에 맞춘다(미리 만든 버퍼의 x 만 고치고 법선을 다시 계산) */
function flexSet(f: Flex, d: number): void {
  for (let k = 0; k <= f.nU; k++) f.xs[k] = f.xF(k / f.nU, d);
  const pos = f.geo.getAttribute('position') as THREE.BufferAttribute;
  const arr = pos.array as Float32Array;
  for (let v = 0; v < f.uIdx.length; v++) arr[v * 3] = f.xs[f.uIdx[v]!]! + f.sgn[v]! * K.HALF_T;
  pos.needsUpdate = true;
  f.geo.computeVertexNormals();
}

export default function buildD022(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.6, 3.2));

  // ───────────── 재질 ─────────────
  const matSteel = paint(0x77838f); // 뒤판·쇠기둥·앞쪽 쇠판
  const matMagS = paint(0x3f7fd0);
  const matMagN = paint(0xd8503f);
  const matBasket = paint(0x4f6678);
  const matBaffle = wood(0xb98a5a);
  const matFormer = paint(0xf2d68a);
  const matCoil = paint(0xf08c1e);
  matCoil.emissive.set(0xff9a30);
  matCoil.emissiveIntensity = 0;
  const matCone = paint(0x2f7fd8);
  const matDust = paint(0x79b8ee);
  const matSpider = paint(0x8a62c8);
  const matSurround = paint(0x2fae5a);
  const matCut = paint(CUT, { roughness: 0.6 });
  const matSym = paint(0x141414);

  const wholeG = named(new THREE.Group(), 'whole');
  const halfG = named(new THREE.Group(), 'half');
  const airG = named(new THREE.Group(), 'air');
  const waveG = named(new THREE.Group(), 'wave');
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(wholeG, halfG, airG, waveG, tagRoot);
  setMM(airG, { kind: 'flow' }); // 공기·눈금은 흐름 표시(박힘·지시선 검사에서 뺀다)

  // ═════════ 0단계: 온전한 묶음 ═════════
  wholeG.add(named(mesh(latheAxis(K.P_BACK, false), matSteel), 'backPlateW'));
  wholeG.add(named(mesh(latheAxis(K.P_POLE, false), matSteel), 'poleCoreW'));
  wholeG.add(named(mesh(latheAxis(K.P_MAG_S, false), matMagS), 'magnetSW'));
  wholeG.add(named(mesh(latheAxis(K.P_MAG_N, false), matMagN), 'magnetNW'));
  wholeG.add(named(mesh(latheAxis(K.P_FRONT, false), matSteel), 'frontPlateW'));
  wholeG.add(named(mesh(latheAxis(K.P_BASKET, false), matBasket), 'basketW'));
  wholeG.add(named(mesh(baffleGeo(false), matBaffle), 'baffleW'));
  const moverW = named(new THREE.Group(), 'moverW');
  wholeG.add(moverW);
  moverW.add(named(mesh(latheAxis(K.P_FORMER, false), matFormer), 'formerW'));
  moverW.add(named(mesh(coilGeo(false), matCoil), 'coilW'));
  moverW.add(named(mesh(latheAxis(K.P_CONE, false), matCone), 'coneW'));
  moverW.add(named(mesh(latheAxis(K.capProfile(), false), matDust), 'dustCapW'));
  const spiderW = flexGeo('spiderW', matSpider, K.spiderR, K.spiderX, false);
  const surroundW = flexGeo('surroundW', matSurround, K.surroundR, K.surroundX, false);
  wholeG.add(spiderW.mesh, surroundW.mesh);

  // ═════════ 1·2단계: 반쪽 묶음(잘린 면 — 틀·앞판은 살구색, 나머지는 자기 색) ═════════
  const addHalfLathe = (name: string, profile: K.V2[], mat: THREE.Material, capMat: THREE.Material, parent: THREE.Object3D = halfG): THREE.Mesh => {
    const cap = named(mesh(cutCapGeo(profile), capMat), `${name}Cut`);
    cap.castShadow = false;
    const body = named(mesh(latheAxis(profile, true), mat), name);
    parent.add(body, cap);
    return body;
  };
  // 지시선이 닿는 자리: 늘 보이는 부품의 면 위에 보이지 않는 작은 삼각형을 둔다(drivePostTip 방식)
  const tipMesh = (name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh => {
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
  };
  addHalfLathe('backPlate', K.P_BACK, matSteel, matSteel);
  addHalfLathe('poleCore', K.P_POLE, matSteel, matSteel);
  addHalfLathe('magnetS', K.P_MAG_S, matMagS, matMagS);
  const magnetNMesh = addHalfLathe('magnetN', K.P_MAG_N, matMagN, matMagN);
  const frontPlateMesh = addHalfLathe('frontPlate', K.P_FRONT, matSteel, matSteel);
  const basketMesh = addHalfLathe('basket', K.P_BASKET, matBasket, matCut);
  tipMesh('magnetNTip', magnetNMesh, -1.67, AXIS + 0.6, 0.005); // 빨간 N 반의 잘린 면
  tipMesh('frontPlateTip', frontPlateMesh, -1.51, AXIS + 0.56, 0.005); // 앞쪽 쇠판의 잘린 면
  tipMesh('basketTip', basketMesh, -0.79, AXIS + 0.9, 0.005); // 틀 비탈 벽의 잘린 면(두께 가운데)
  halfG.add(named(mesh(baffleGeo(true), matBaffle), 'baffle'));
  const baffleCut = named(mesh(merge([boxGeo(-0.5, -0.44, 0.18, 0.35, 0, 0.004), boxGeo(-0.5, -0.44, 2.75, 2.92, 0, 0.004)]), matCut), 'baffleCut');
  baffleCut.castShadow = false;
  halfG.add(baffleCut);

  // 움직이는 묶음(position.x = d): 코일 통 · 코일 · 떨림판 · 덮개
  const mover = named(new THREE.Group(), 'mover');
  halfG.add(mover);
  addHalfLathe('former', K.P_FORMER, matFormer, matFormer, mover);
  mover.add(named(mesh(coilGeo(true), matCoil), 'coil'));
  const coilCut = named(mesh(coilCutGeo(), matCoil), 'coilCut');
  coilCut.castShadow = false;
  mover.add(coilCut);
  addHalfLathe('cone', K.P_CONE, matCone, matCone, mover);
  addHalfLathe('dustCap', K.capProfile(), matDust, matDust, mover);

  // 전류 방향 표시(잘린 원 앞 z 0.006~0.010): ⊙ = +z 로 나오는 전류
  const symMesh = (name: string, geo: THREE.BufferGeometry): THREE.Mesh => {
    const m = named(mesh(geo, matSym), name);
    m.castShadow = false;
    m.userData.noAO = true;
    setMM(m, { kind: 'flow' });
    mover.add(m);
    return m;
  };
  const ringDots = (y: number): THREE.BufferGeometry =>
    merge(
      K.COIL_X.map((cx) => {
        const c = new THREE.CircleGeometry(0.014, 14);
        c.translate(cx, y, 0.008);
        return c as THREE.BufferGeometry;
      })
    );
  const ringCross = (y: number): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (const cx of K.COIL_X) {
      for (const a of [Math.PI / 4, -Math.PI / 4]) {
        const b = boxGeo(-0.023, 0.023, -0.005, 0.005, -0.0008, 0.0008);
        b.rotateZ(a);
        b.translate(cx, y, 0.008);
        parts.push(b);
      }
    }
    return merge(parts);
  };
  const symTopDot = symMesh('symTopDot', ringDots(AXIS + K.COIL_R));
  const symBotCross = symMesh('symBotCross', ringCross(AXIS - K.COIL_R));
  const symTopCross = symMesh('symTopCross', ringCross(AXIS + K.COIL_R));
  const symBotDot = symMesh('symBotDot', ringDots(AXIS - K.COIL_R));

  // 휘는 두 부품 — mover 밖(한 끝은 틀에 고정, 다른 끝이 코일 통·떨림판을 따라간다)
  const spider = flexGeo('spider', matSpider, K.spiderR, K.spiderX, true);
  const surround = flexGeo('surround', matSurround, K.surroundR, K.surroundX, true);
  halfG.add(spider.mesh, surround.mesh);
  // 두 주름의 잘린 끝면(z = 0) 한가운데 — 지시선 끝이 주름에 닿고, 주름을 따라 움직인다(apply 에서 x 를 맞춘다)
  const U_SP = 0.6;
  const U_SU = 0.5;
  const spiderTip = tipMesh('spiderTip', spider.mesh, K.spiderX(U_SP, 0), AXIS - K.spiderR(U_SP), 0.002);
  const surroundTip = tipMesh('surroundTip', surround.mesh, K.surroundX(U_SU, 0), AXIS + K.surroundR(U_SU), 0.002);

  // 화살표(2단계): 자기장(진한 초록, 축에서 0.43 → 0.22) · 코일이 받는 힘(빨강)
  const fieldG = named(new THREE.Group(), 'fieldArrows');
  halfG.add(fieldG);
  let fn = 0;
  for (const fx of [-1.57, -1.45]) {
    const up = makeArrow(`fieldArrow${fn++}`, 0x16805c, 0.21);
    up.mesh.position.set(fx, AXIS - 0.43, 0);
    const down = makeArrow(`fieldArrow${fn++}`, 0x16805c, 0.21);
    down.mesh.position.set(fx, AXIS + 0.43, 0);
    down.mesh.rotation.z = Math.PI;
    fieldG.add(up.mesh, down.mesh);
  }
  const forceTop = makeArrow('forceTop', 0xe03a2e, 0.2);
  const forceBot = makeArrow('forceBot', 0xe03a2e, 0.2);
  halfG.add(forceTop.mesh, forceBot.mesh);

  // ═════════ 공기 알갱이(제자리에서만 떤다) ═════════
  const homes = K.airHomes();
  const N_AIR = homes.length; // 454
  const marks = homes.filter((h) => h.mark);
  const airDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 10, 8), paint(0x1f5fa8), N_AIR);
  airDots.name = 'airDots';
  const markDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.038, 12, 10), paint(0xf08c1e), marks.length);
  markDots.name = 'markDots';
  for (const o of [airDots, markDots]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.frustumCulled = false;
    o.userData.noAO = true;
    setMM(o, { kind: 'flow' });
    airG.add(o);
  }
  // 표시 알갱이 아래의 고정 눈금 막대(X ± 0.12, 높이 0.012, 양 끝 세로금 0.05)
  const matTick = paint(0x1b1b1b);
  marks.forEach((h, k) => {
    const geo = merge([
      boxGeo(h.x - 0.12, h.x + 0.12, 1.484, 1.496, 0.014, 0.026),
      boxGeo(h.x - 0.126, h.x - 0.114, 1.465, 1.515, 0.014, 0.026),
      boxGeo(h.x + 0.114, h.x + 0.126, 1.465, 1.515, 0.014, 0.026)
    ]);
    const m = named(mesh(geo, matTick), `tick${k}`);
    m.castShadow = false;
    m.userData.noAO = true;
    setMM(m, { kind: 'flow' });
    airG.add(m);
  });

  // ═════════ 전류의 변화 칸 ═════════
  waveG.add(boxMesh(0.05, 2.05, 0.18, 0.5, -0.1, -0.06, paint(0x263844), 'wavePanel'));
  waveG.add(boxMesh(0.1, 2.0, 0.337, 0.343, -0.06, -0.056, paint(0x4a5f72), 'waveZero'));
  const STRIP_N = 121;
  const stripXs: number[] = [];
  const stripPos = new Float32Array(STRIP_N * 2 * 3);
  const stripNrm = new Float32Array(STRIP_N * 2 * 3);
  for (let i = 0; i < STRIP_N; i++) {
    const x = 0.1 + (i * 1.9) / (STRIP_N - 1);
    stripXs.push(x);
    for (const [row, dy] of [[0, -0.008], [1, 0.008]] as const) {
      const vi = i * 2 + row;
      stripPos[vi * 3] = x;
      stripPos[vi * 3 + 1] = 0.34 + dy;
      stripPos[vi * 3 + 2] = -0.05;
      stripNrm[vi * 3 + 2] = 1;
    }
  }
  const stripIdx: number[] = [];
  for (let i = 0; i + 1 < STRIP_N; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = i * 2 + 3;
    const d = i * 2 + 2;
    stripIdx.push(a, d, b, b, d, c); // +z 를 향한다
  }
  const stripGeo = new THREE.BufferGeometry();
  stripGeo.setAttribute('position', new THREE.BufferAttribute(stripPos, 3));
  stripGeo.setAttribute('normal', new THREE.BufferAttribute(stripNrm, 3));
  stripGeo.setIndex(stripIdx);
  const strip = named(mesh(stripGeo, glow(0xf2b619, 1.1)), 'waveStrip');
  strip.castShadow = false;
  strip.frustumCulled = false;
  strip.userData.noAO = true;
  setMM(strip, { kind: 'flow' });
  waveG.add(strip);
  const waveDot = named(mesh(new THREE.SphereGeometry(0.03, 14, 12), glow(0xe03a2e, 1.2)), 'waveDot');
  waveDot.castShadow = false;
  waveDot.userData.noAO = true;
  setMM(waveDot, { kind: 'flow' });
  waveG.add(waveDot);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    stage: number;
    text: string;
    x: number;
    y: number;
    z: number;
    target: string | null;
    k: number;
    followD?: boolean;
    dense?: boolean;
    sparse?: boolean;
    /** 빨간 힘 화살표 끝 바로 옆을 따라간다(화살표가 숨으면 같이 숨는다) */
    force?: boolean;
  }
  const TAGS: TagDef[] = [
    { stage: 0, text: '떨림판', x: -0.15, y: 2.62, z: 0.95, target: 'coneW', k: 0.8 },
    { stage: 0, text: '가장자리 주름', x: -0.55, y: 0.12, z: 1.45, target: 'surroundW', k: 0.8 },
    { stage: 0, text: '떨리는 공기', x: 1.35, y: 2.72, z: 0, target: null, k: 0.8 },
    { stage: 0, text: '전류의 변화', x: 1.15, y: 0.7, z: 0.3, target: 'wavePanel', k: 0.7 },
    { stage: 1, text: '영구 자석', x: -1.9, y: 2.45, z: 0.05, target: 'magnetNTip', k: 0.78 },
    { stage: 1, text: '틀', x: -1.0, y: 2.75, z: 0.05, target: 'basketTip', k: 0.78 },
    { stage: 1, text: '코일', x: -1.85, y: 0.6, z: 0.05, target: 'coil', k: 0.78, followD: true },
    { stage: 1, text: '떨림판', x: -0.95, y: 2.2, z: 0.1, target: 'cone', k: 0.78, followD: true },
    { stage: 1, text: '가장자리 주름', x: -0.95, y: 3.1, z: 0.05, target: 'surroundTip', k: 0.78 },
    { stage: 1, text: '받침 주름', x: -0.85, y: 0.52, z: 0.05, target: 'spiderTip', k: 0.78 },
    { stage: 1, text: '전류의 변화', x: 1.05, y: 0.6, z: 0.05, target: 'wavePanel', k: 0.7 },
    { stage: 1, text: '빽빽한 곳', x: 0, y: 2.68, z: 0, target: null, k: 0.7, dense: true },
    { stage: 1, text: '성긴 곳', x: 0, y: 2.98, z: 0, target: null, k: 0.7, sparse: true },
    { stage: 2, text: '영구 자석', x: -1.77, y: 2.32, z: 0.05, target: 'magnetNTip', k: 0.4 },
    { stage: 2, text: '앞쪽 쇠판(N)', x: -1.1, y: 2.3, z: 0.05, target: 'frontPlateTip', k: 0.4 },
    { stage: 2, text: '쇠기둥(S)', x: -1.67, y: 1.44, z: 0.08, target: null, k: 0.4 },
    { stage: 2, text: '코일', x: -1.86, y: 1.06, z: 0.05, target: 'coil', k: 0.4, followD: true },
    { stage: 2, text: '자기장 방향', x: -1.51, y: 1.7, z: 0.1, target: null, k: 0.38 },
    { stage: 2, text: '코일이 받는 힘', x: -0.96, y: 1.98, z: 0.1, target: null, k: 0.38, force: true },
    { stage: 2, text: '받침 주름', x: -0.92, y: 1.35, z: 0.1, target: 'spiderTip', k: 0.4 }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  for (const def of TAGS) {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stage}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    // 지시선 없음: 대상을 빈 자기 자식 그룹으로 정해 자동 고르기를 막는다
    w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    w.position.set(def.x, def.y, def.z);
    tagRoot.add(w);
    wraps.push({ w, def });
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  const cur = { i: 0, d: 0 };
  const M4 = new THREE.Matrix4();

  // ── 조작(음량·높이) ──
  // 조작 중에는 전류 i = 음량 A · iOf(위상 ph) 로, 위상 ph 는 (높이 r)배의 빠르기로 쌓아 간다(바꿀 때 위상이 이어져 튀지 않는다).
  // 소리가 나가는 공기는 떨림판의 지난 값을 그대로 지연해서 쓴다(ξ = AMP·i(t − 거리/0.55)): 기록 ring 에 1/60 초마다 i 를 적는다.
  // 자동 상태로 돌아갈 때도 A = r = 1 로 부드럽게 간 뒤 기록이 모두 자동 값으로 바뀐 5 초 뒤에 닫힌 식(tm = ph)으로 돌아간다.
  const SH = 1 / 60;
  const NH = 300;
  const TAU = 0.3; // 음량·높이가 바뀌는 데 걸리는 시간 상수(초, 실제 시간)
  let manual = false;
  let useHist = false;
  let settleT = 0;
  let ph = 0;
  let acur = 1;
  let rcur = 1;
  let aTgt = 1;
  let rTgt = 1;
  let acc = 0;
  let tmg = 0;
  let nIdx = 0;
  let phC = 0;
  let srcC = 0;
  const ring = new Float32Array(NH);
  const evT: number[] = [];
  const evD: boolean[] = [];
  const evA: number[] = [];
  const rIdx = (k: number): number => ((k % NH) + NH) % NH;
  const isEven = (k: number): boolean => ((k % 2) + 2) % 2 === 0;
  const computeCur = (): void => {
    phC = ph + rcur * acc;
    srcC = acur * K.iOf(phC);
  };
  const seedHist = (): void => {
    ph = tm;
    tmg = tm;
    acc = 0;
    acur = 1;
    rcur = 1;
    aTgt = 1;
    rTgt = 1;
    nIdx = NH;
    for (let j = 0; j < NH; j++) ring[rIdx(nIdx - j)] = K.iOf(tm - j * SH);
    evT.length = 0;
    evD.length = 0;
    evA.length = 0;
    // 자동 식의 빽빽한 곳은 위상 0, 성긴 곳은 위상 1 (mod 2) 에서 나온 물결이다
    for (let te = Math.floor(tm - 4.8); te <= tm; te++) {
      evT.push(te);
      evD.push(isEven(te));
      evA.push(1);
    }
    settleT = 0;
    useHist = true;
    computeCur();
  };
  const stepHist = (dt: number, speed: number): void => {
    const kk = 1 - Math.exp(-Math.min(dt, 0.5) / TAU);
    acur += (aTgt - acur) * kk;
    rcur += (rTgt - rcur) * kk;
    const sim = dt * speed;
    if (sim > 0) {
      acc += sim;
      let guard = 0;
      while (acc >= SH && guard++ < 900) {
        acc -= SH;
        const p0 = ph;
        ph += rcur * SH;
        tmg += SH;
        nIdx++;
        ring[rIdx(nIdx)] = acur * K.iOf(ph);
        for (let k = Math.floor(p0) + 1; k <= Math.floor(ph); k++) {
          const fr = (k - p0) / (ph - p0);
          evT.push(tmg - SH + fr * SH);
          evD.push(isEven(k));
          evA.push(acur);
        }
      }
      if (guard >= 900) acc = 0;
    }
    while (evT.length > 0 && tmg + acc - evT[0]! > 4.8) {
      evT.shift();
      evD.shift();
      evA.shift();
    }
    computeCur();
    if (!manual) {
      if (Math.abs(rcur - 1) < 1e-3 && Math.abs(acur - 1) < 1e-3) {
        acur = 1;
        rcur = 1;
        settleT += Math.max(0, sim);
      } else settleT = 0;
      if (settleT >= 5) {
        useHist = false;
        tm = phC;
        settleT = 0;
      }
    }
  };
  /** 지금보다 tau 초 전에 떨림판이 낸 전류 */
  const valueAt = (tau: number): number => {
    if (tau <= 0) return srcC;
    const af = acc / SH;
    const pos = nIdx + af - tau / SH;
    if (pos >= nIdx) {
      const w = af > 1e-9 ? Math.min(1, (pos - nIdx) / af) : 0;
      return ring[rIdx(nIdx)]! * (1 - w) + srcC * w;
    }
    const lo = Math.max(pos, nIdx - NH + 2);
    const k = Math.floor(lo);
    const w = lo - k;
    return ring[rIdx(k)]! * (1 - w) + ring[rIdx(k + 1)]! * w;
  };
  /** 조작 중 빽빽한(성긴) 물결의 x: 떨림판을 떠난 때에서 0.55 의 빠르기로 나아간 자리. 창(0.45~1.45) 안에서 가장 앞선 것 */
  const waveX = (dense: boolean): number => {
    const now = tmg + acc;
    let best = NaN;
    if (acur < 0.1) return best; // 거의 끔: 빽빽·성긴 곳이 없다
    for (let e = 0; e < evT.length; e++) {
      if (evD[e] !== dense || evA[e]! < 0.03) continue;
      const x = -0.42 + K.WAVE_V * (now - evT[e]!);
      if (x > 0.45 && x < 1.45 && (Number.isNaN(best) || x > best)) best = x;
    }
    return best;
  };

  const applyAir = (t: number): void => {
    let mi = 0;
    const gate = Math.min(1, acur / 0.1);
    for (let k = 0; k < N_AIR; k++) {
      const h = homes[k]!;
      // 음량이 거의 0 이면(끔) 이미 나간 물결의 남은 떨림도 부드럽게 0 으로 줄여 공기 알갱이가 제자리에 서게 한다(전체에 같은 비율이라 순서는 안 바뀐다)
      const x = h.x + (useHist ? gate * K.AMP * valueAt(Math.max(0, h.x + 0.42) / K.WAVE_V) : K.xi(h.x, t));
      if (h.mark) {
        M4.makeScale(0, 0, 0); // 파란 자리는 표시 알갱이로 바뀐다(개수는 그대로)
        airDots.setMatrixAt(k, M4);
        M4.makeTranslation(x, h.y, 0.02);
        markDots.setMatrixAt(mi++, M4);
      } else {
        M4.makeTranslation(x, h.y, 0.02);
        airDots.setMatrixAt(k, M4);
      }
    }
    airDots.instanceMatrix.needsUpdate = true;
    markDots.instanceMatrix.needsUpdate = true;
  };

  const applyStrip = (t: number): void => {
    for (let i = 0; i < STRIP_N; i++) {
      const yc = useHist ? 0.34 + 0.14 * acur * K.iOf(phC + (rcur * (stripXs[i]! - 1.05)) / 0.45) : K.stripY(stripXs[i]!, t);
      stripPos[(i * 2) * 3 + 1] = yc - 0.008;
      stripPos[(i * 2 + 1) * 3 + 1] = yc + 0.008;
    }
    (stripGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    waveDot.position.set(1.05, useHist ? 0.34 + 0.14 * srcC : K.stripY(1.05, t), -0.05);
  };

  const apply = (): void => {
    const i = useHist ? srcC : K.iOf(tm);
    const d = useHist ? K.AMP * srcC : K.dOf(tm);
    cur.i = i;
    cur.d = d;
    moverW.position.x = d;
    mover.position.x = d;
    if (wholeG.visible) {
      flexSet(spiderW, d);
      flexSet(surroundW, d);
    }
    if (halfG.visible) {
      flexSet(spider, d);
      flexSet(surround, d);
    }
    matCoil.emissiveIntensity = 0.7 * Math.abs(i);
    if (airG.visible) applyAir(tm);
    if (waveG.visible) applyStrip(tm);
    // 전류 표시: i > 0.03 → 위 ⊙·아래 ⊗(힘 +x), i < −0.03 → 위 ⊗·아래 ⊙, 그 사이는 숨김
    const symOn = stage >= 1;
    symTopDot.visible = symOn && i > 0.03;
    symBotCross.visible = symOn && i > 0.03;
    symTopCross.visible = symOn && i < -0.03;
    symBotDot.visible = symOn && i < -0.03;
    // 코일이 받는 힘: 시작 (−1.51+d, 1.55±0.32, 0.07), 길이 0.45·|i|, |i| < 0.18 이면 숨김
    const fl = 0.45 * Math.abs(i);
    const fShow = stage === 2 && Math.abs(i) >= 0.18;
    forceTop.mesh.visible = fShow;
    forceBot.mesh.visible = fShow;
    if (fShow) {
      const dir = i > 0 ? -Math.PI / 2 : Math.PI / 2; // +y 기하 → ±x
      for (const [a, sy] of [[forceTop, 1], [forceBot, -1]] as const) {
        a.mesh.position.set(-1.51 + d, AXIS + sy * 0.32, 0.07);
        a.mesh.rotation.z = dir;
        setArrowLen(a, fl);
      }
    }
    spiderTip.position.x = K.spiderX(U_SP, d);
    surroundTip.position.x = K.surroundX(U_SU, d);
    // 이름표
    for (const { w, def } of wraps) {
      let vis = def.stage === stage;
      if (vis && def.force === true) {
        // 위쪽 힘 화살표(y 1.87)의 끝 바로 옆 — 코일 단면의 ⊙⊗ 를 가리지 않게 한 칸 위, 화살표가 뻗는 쪽으로 조금 비킨다
        const tipX = -1.51 + d + (i > 0 ? fl : -fl);
        w.position.set(tipX + (i > 0 ? 0.16 : -0.16), AXIS + 0.32 + 0.11, 0.1);
        vis = vis && fShow;
      } else if (vis && def.dense === true) {
        const x = useHist ? waveX(true) : K.denseX(tm);
        if (!Number.isNaN(x)) w.position.x = x;
        vis = vis && !Number.isNaN(x) && !K.edgeHide(x);
      } else if (vis && def.sparse === true) {
        const x = useHist ? waveX(false) : K.sparseX(tm);
        if (!Number.isNaN(x)) w.position.x = x;
        vis = vis && !Number.isNaN(x) && !K.edgeHide(x);
      } else if (def.followD === true) {
        w.position.x = def.x + d;
      }
      w.visible = vis;
    }
  };

  const setStage = (s: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(s)));
    wholeG.visible = stage === 0;
    halfG.visible = stage >= 1;
    airG.visible = stage <= 1;
    waveG.visible = stage <= 1;
    fieldG.visible = stage === 2;
    apply();
  };
  setStage(0);

  // ── 소리: 높이 100% = 라(1초에 440번 떨림), 크기는 음량 × 전류의 큰 흐름 ──
  const tone = new MdTone('sine');
  const sndStep = (speed: number): void => {
    const t = useHist ? ph : tm;
    const swell = 0.7 - 0.3 * Math.cos((Math.PI * t) / 4);
    tone.set(440 * (useHist ? rcur : 1), speed > 0 ? (useHist ? acur : 1) * swell : 0);
  };

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const i = cur.i;
    const ai = Math.abs(i);
    const pc = Math.round(100 * ai);
    const out: MovementNote[] = [];
    out.push({ label: '전류', value: ai < 0.03 ? '거의 0' : i > 0 ? `앞으로 미는 방향 ${pc}%` : `뒤로 미는 방향 ${pc}%` });
    out.push({ label: '떨림판', value: ai < 0.03 ? '가운데' : i > 0 ? `가운데에서 앞으로 ${pc}%` : `뒤로 ${pc}%` });
    if (manual) {
      const vp = Math.round(100 * aTgt);
      const rp = Math.round(100 * rTgt);
      out.push({
        label: '음량',
        value: vp === 0 ? '끔 — 전류가 0이라 떨림판이 멈추고, 공기 알갱이도 제자리에 서요' : `${vp}% — 전류가 클수록 코일이 받는 힘과 떨림 폭이 커요`
      });
      out.push({ label: '높이', value: `전류 방향이 바뀌는 빠르기 ${rp}% — 빠를수록 높은 소리, 물결 사이가 가까워요` });
    }
    if (stage === 2) out.push({ label: '위쪽 단면의 전류', value: i > 0.03 ? '⊙ 나오는 방향' : i < -0.03 ? '⊗ 들어가는 방향' : '거의 0' });
    out.push({
      label: '원리',
      value:
        stage <= 1
          ? '전류가 바뀌는 대로 코일과 떨림판이 앞뒤로 떨어요. 공기 알갱이는 제자리에서 떨고, 빽빽함만 옆으로 퍼져요.'
          : '자기장은 쇠기둥 쪽을, 전류는 코일 둘레를 향해요. 그래서 코일은 두 방향과 직각인 앞뒤로 힘을 받아요.'
    });
    out.push({ label: '메모', value: '아주 빠른 떨림을 2초에 한 번으로 늦추고, 움직임은 크게, 소리의 빠르기는 느리게 그렸어요. 스피커의 크기는 약 2배예요(모델 1칸을 10cm로 볼 때).' });
    out.push({ label: '메모', value: '소리 단추를 켜면 음량과 높이에 맞는 실제 소리가 들려요. 높이 100%를 「라」 음(1초에 440번 떨림)으로 정했어요.' });
    out.push({ label: '메모', value: '위치가 전류에 바로 따라간다고 보았어요. 실제로는 소리 높이에 따라 조금 늦거나 반대로 움직이기도 해요.' });
    out.push({ label: '메모', value: '실제 코일은 훨씬 많이 감겨 있어요. 소리는 사방으로 퍼지며 약해지고 뒤쪽에서도 나요. 전선과 틀의 바람구멍은 뺐어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '떨림판이 앞으로 가면 앞쪽 공기가 빽빽해져요. 그 변화가 오른쪽으로 퍼져요.', view: { pos: [3.15, 2.55, 4.75], target: [-0.02, 1.52, 0] } },
      { id: 'inside', label: '속 보기', hint: '코일, 떨림판, 두 주름이 이어져 움직여요. 주황색 공기 알갱이는 제자리에서만 떨어요.', view: { pos: [0, 1.85, 5.5], target: [0, 1.55, 0] } },
      { id: 'force', label: '코일이 받는 힘', hint: '전류 표시 ⊙와 ⊗가 바뀌면 코일이 받는 빨간 힘도 반대로 바뀌는지 보세요.', view: { pos: [-1.3, 1.72, 2.45], target: [-1.49, 1.55, 0] } }
    ],
    setStage,
    hasSound: true,
    controls: [
      { id: 'vol', label: '음량', min: 0, max: 100, step: 5, value: 100, unit: '%' },
      { id: 'pitch', label: '높이', min: 40, max: 120, step: 10, value: 100, unit: '%' }
    ],
    presets: [
      { label: '조용히', values: { vol: 25, pitch: 100 } },
      { label: '크게', values: { vol: 100, pitch: 100 } },
      { label: '낮은 소리', values: { vol: 80, pitch: 50 } },
      { label: '높은 소리', values: { vol: 80, pitch: 120 } },
      { label: '끔', values: { vol: 0, pitch: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'vol' && id !== 'pitch') return;
      if (!useHist) seedHist();
      manual = true;
      settleT = 0;
      if (id === 'vol') aTgt = Math.max(0, Math.min(100, v)) / 100;
      else rTgt = Math.max(40, Math.min(120, v)) / 100;
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      aTgt = 1;
      rTgt = 1;
      settleT = 0;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      if (useHist) stepHist(dt, speed);
      else tm += dt * speed;
      apply();
      sndStep(speed);
    },
    view: { pos: [3.15, 2.55, 4.75], target: [-0.02, 1.52, 0] },
    dispose(): void {
      tone.dispose();
      tagRoot.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
