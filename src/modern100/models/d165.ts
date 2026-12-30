// 165 전자석 스위치(릴레이) — 교구용 실험판. 나이프 스위치를 닫으면 작은 전지의 전기가 코일에 흘러 쇠심이 자석이 되고,
// ㄴ자 쇠틀 위에서 도는 쇠판을 끌어내려 쇠판 끝의 구리 다리가 두 고정 접점을 잇는다. 그러면 큰 전지의 전기가 전구로 간다.
// 스위치를 열면 꼬리의 당김 용수철이 쇠판을 든다. 설계표 docs/modern100-sheets/165.md · 식 kit/k165.ts. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { brass, castIron, copper, darkSteel, glow, paint, plastic, steel } from '../../models/materials';
import { extrude, hexPrism, lathe, merge, mesh, rodProfile, roundedRect, shapeFrom, threadedRod, tubeProfile, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k165';

const DEG = Math.PI / 180;
type P3 = [number, number, number];
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선 끝의 보이지 않는 작은 삼각형 */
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

/** 위에서 본 둥근 모서리 판(y0 ~ y1) */
function slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.02, c = 0.008): THREE.BufferGeometry {
  const g = extrude(roundedRect(x0, -z1, x1, -z0, r), y1 - y0, c, 12, 2);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 세로 원기둥(모따기) */
function post(x: number, z: number, r: number, y0: number, y1: number, seg = 32): THREE.BufferGeometry {
  const g = lathe(rodProfile(r, y0, y1, Math.min(0.006, r / 3), Math.min(0.006, r / 3)), seg);
  g.translate(x, 0, z);
  return g;
}

/** z 축 방향 핀(머리 둘) */
function pinZ(x: number, y: number, r: number, len: number): THREE.BufferGeometry {
  const body = lathe(rodProfile(r, -len / 2, len / 2, 0, 0), 24);
  const a = lathe(rodProfile(r * 1.7, -len / 2 - 0.012, -len / 2, 0.004, 0), 24);
  const b = lathe(rodProfile(r * 1.7, len / 2, len / 2 + 0.012, 0, 0.004), 24);
  const g = merge([body, a, b]);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, 0);
  return g;
}

/** 모서리를 둥글린 꺾은선(전선 길) */
function wirePath(pts: P3[], r = 0.06): THREE.CurvePath<THREE.Vector3> {
  const p = pts.map((q) => v3(...q));
  const path = new THREE.CurvePath<THREE.Vector3>();
  let from = p[0]!.clone();
  for (let i = 1; i < p.length - 1; i++) {
    const c = p[i]!;
    const a = c.clone().sub(p[i - 1]!);
    const b = p[i + 1]!.clone().sub(c);
    const ra = Math.min(r, a.length() * 0.45);
    const rb = Math.min(r, b.length() * 0.45);
    const s = c.clone().addScaledVector(a.normalize(), -ra);
    const e = c.clone().addScaledVector(b.normalize(), rb);
    path.add(new THREE.LineCurve3(from, s));
    path.add(new THREE.QuadraticBezierCurve3(s, c.clone(), e));
    from = e;
  }
  path.add(new THREE.LineCurve3(from, p[p.length - 1]!));
  return path;
}

/** 코일 감은 선(+y 축 둘레 나선) — θ 0 = 앞(+z), 15.5 바퀴라 끝은 뒤쪽 */
const TURNS = 15.5;
const HR = 0.166;
const HY0 = 0.358;
const HY1 = 0.732;
class Helix extends THREE.Curve<THREE.Vector3> {
  constructor() {
    super();
  }
  override getPoint(u: number, out = new THREE.Vector3()): THREE.Vector3 {
    const a = u * TURNS * Math.PI * 2;
    return out.set(K.CORE_X + HR * Math.sin(a), HY0 + (HY1 - HY0) * u, HR * Math.cos(a));
  }
}

/** 점열을 길이대로 따라가는 함수(전류 점) */
function follower(pts: THREE.Vector3[]): { at: (d: number, out: THREE.Vector3) => void; len: number } {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1]! + pts[i]!.distanceTo(pts[i - 1]!));
  const len = acc[acc.length - 1]!;
  return {
    len,
    at(d: number, out: THREE.Vector3): void {
      const x = K.mod(d, len);
      let lo = 0;
      let hi = acc.length - 1;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (acc[m]! <= x) lo = m;
        else hi = m;
      }
      const span = acc[hi]! - acc[lo]!;
      out.lerpVectors(pts[lo]!, pts[hi]!, span < 1e-9 ? 0 : (x - acc[lo]!) / span);
    }
  };
}

/** 힘 화살표(깊이 검사 없이 앞에 그림) */
function arrowParts(color: number): THREE.MeshStandardMaterial {
  const m = glow(color, 0.85);
  m.depthTest = false;
  m.depthWrite = false;
  return m;
}
function asArrow(a: THREE.Group): THREE.Group {
  a.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(a, { kind: 'arrow' });
  return a;
}
/** 아래로 향한 곧은 화살(끝이 원점) */
function downArrow(name: string, color: number, len: number): THREE.Group {
  const m = arrowParts(color);
  const head = new THREE.ConeGeometry(0.038, 0.07, 20);
  head.rotateX(Math.PI);
  head.translate(0, 0.035, 0);
  const shaft = new THREE.CylinderGeometry(0.014, 0.014, len - 0.06, 14);
  shaft.translate(0, 0.06 + (len - 0.06) / 2, 0);
  const a = named(new THREE.Group(), name);
  a.add(mesh(head, m), mesh(shaft, m));
  return asArrow(a);
}

export default function buildD165(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.4, 1.6));

  // ───────────── 재질 ─────────────
  const matBase = plastic(0x34302e, { roughness: 0.4 });
  const matCeramic = paint(0xe9e6dc, { roughness: 0.35 });
  const matYoke = steel({ color: 0x8d98a4, roughness: 0.4, metalness: 0.9 });
  const matArm = steel({ color: 0xc9d2dc, roughness: 0.3, metalness: 0.9 });
  const matCore = castIron({ color: 0x5a626b, roughness: 0.45 });
  const matCoil = copper({ color: 0xd9803c, roughness: 0.3, metalness: 0.75 });
  const matCoilIn = copper({ color: 0x7a3f18, roughness: 0.6, metalness: 0.4 });
  const matBobbin = plastic(0x1f2226, { roughness: 0.4 });
  const matBrass = brass({ roughness: 0.32 });
  const matCopperBar = copper({ color: 0xc8743e, roughness: 0.3, metalness: 0.85 });
  const matSilver = steel({ color: 0xf0f3f6, roughness: 0.2, metalness: 1 });
  const matIns = plastic(0xb03a2e, { roughness: 0.45 });
  const matScrew = darkSteel({ color: 0x8a929b, roughness: 0.35 });
  const matWireS = plastic(0x2a66a8, { roughness: 0.45 });
  const matWireB = plastic(0xb23b2a, { roughness: 0.45 });
  const matCase = plastic(0x2d5f8a, { roughness: 0.45 });
  const matCell = paint(0xd9a326, { roughness: 0.35 });
  const matBlack = plastic(0x1c1e22, { roughness: 0.4 });
  const matRed = plastic(0xc03427, { roughness: 0.4 });

  const fixedG = named(new THREE.Group(), 'fixedG');
  const add = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = fixedG): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };
  /** 나사 단자(와셔 + 육각 머리) */
  const terminal = (name: string, x: number, y: number, z: number, parent: THREE.Object3D = fixedG): void => {
    const washer = post(x, z, 0.036, y, y + 0.012);
    const stem = post(x, z, 0.014, y + 0.01, y + 0.042, 16);
    const head = hexPrism(0.048, 0.018, false, true);
    head.translate(x, y + 0.046, z);
    add(name, merge([washer, stem, head]), matBrass, parent);
  };

  // ───────────── 릴레이: 받침판 · ㄴ자 쇠틀 · 쇠심 ─────────────
  add('relayBase', slab(-0.78, 0.62, 0.18, 0.26, -0.33, 0.33, 0.05, 0.012), matBase);
  for (const [i, [x, z]] of ([[-0.72, -0.27], [-0.72, 0.27], [0.56, -0.27], [0.56, 0.27]] as V2[]).entries()) {
    const h = hexPrism(0.05, 0.02, false, true);
    h.translate(x, 0.27, z);
    add(`baseScrew${i}`, h, matScrew);
  }
  {
    const L = shapeFrom([[-0.46, 0.26], [0.14, 0.26], [0.14, 0.312], [-0.4, 0.312], [-0.4, 0.86], [-0.46, 0.86]]);
    add('yoke', extrude(L, 0.28, 0.008, 4, 2), matYoke);
    // 경첩 귀 둘
    for (const sg of [-1, 1]) {
      const e = extrude(roundedRect(-0.498, 0.79, -0.422, 0.9, 0.035), 0.022, 0.004, 16, 1);
      e.translate(0, 0, sg * 0.127);
      add(`ear${sg}`, e, matYoke);
    }
  }
  add('core', merge([post(K.CORE_X, 0, 0.062, 0.31, 0.805), post(K.CORE_X, 0, 0.1, 0.8, K.CORE_TOP, 48)]), matCore);

  // ───────────── 코일(실패 + 감은 구리선) ─────────────
  {
    const fl = (y0: number, y1: number): THREE.BufferGeometry => {
      const f = lathe(tubeProfile(0.064, 0.2, y0, y1, 0.007), 48);
      f.translate(K.CORE_X, 0, 0);
      return f;
    };
    add('bobbin', merge([fl(0.312, 0.346), fl(0.744, 0.778)]), matBobbin);
    const drum = lathe(tubeProfile(0.064, 0.156, 0.345, 0.745, 0), 48);
    drum.translate(K.CORE_X, 0, 0);
    add('drum', drum, matCoilIn);
    add('winding', new THREE.TubeGeometry(new Helix(), 900, 0.0118, 8, false), matCoil);
  }

  // ───────────── 고정 접점 둘(놋쇠 기둥 + 은 접점) ─────────────
  const postTops: THREE.Mesh[] = [];
  for (const [i, lx] of K.CONTACT_X.entries()) {
    const x = K.PIVX + lx;
    add(`sleeve${i}`, post(x, 0, 0.044, 0.255, 0.31), matBobbin);
    add(`stud${i}`, post(x, 0, 0.032, 0.3, K.POST_TOP - 0.018), matBrass);
    add(`collar${i}`, post(x, 0, 0.044, K.POST_TOP - 0.05, K.POST_TOP - 0.018), matBrass);
    postTops.push(add(`pad${i}`, post(x, 0, 0.042, K.POST_TOP - 0.02, K.POST_TOP), matSilver));
    // 뒤쪽 단자까지 놋쇠 띠
    add(`strip${i}`, slab(x - 0.02, x + 0.02, 0.258, 0.274, -0.24, 0, 0.006, 0.003), matBrass);
    terminal(`termC${i}`, x, 0.262, -0.22);
  }
  // 코일 단자 둘(앞 A · 뒤 B)
  terminal('termA', -0.26, 0.258, 0.25);
  terminal('termB', -0.26, 0.258, -0.26);

  // ───────────── 용수철 아래 걸이 ─────────────
  {
    const [fx, fy] = K.SPRING_FOOT;
    const stem = post(fx, -0.05, 0.014, 0.255, fy + 0.008, 16);
    const pin = pinZ(fx, fy, 0.012, 0.09);
    add('springFoot', merge([stem, pin]), matScrew);
  }

  // ───────────── 나이프 스위치(사기 받침·물림쇠) ─────────────
  const KX = K.KNIFE_HX;
  const KZ = K.KNIFE_Z;
  add('knifeBase', slab(KX - 0.11, KX + 0.49, 0.18, 0.23, KZ - 0.12, KZ + 0.14, 0.04, 0.01), matCeramic);
  for (const [i, x] of [KX, KX + K.KNIFE_JAW].entries()) {
    for (const sg of [-1, 1]) {
      const c = extrude(roundedRect(x - 0.032, 0.225, x + 0.032, i === 0 ? 0.322 : 0.318, 0.02), 0.012, 0.003, 12, 1);
      c.translate(0, 0, KZ + sg * 0.0158);
      add(`clip${i}${sg}`, c, matBrass);
    }
    add(`clipStrip${i}`, slab(x - 0.022, x + 0.022, 0.228, 0.242, KZ, KZ + 0.11, 0.006, 0.003), matBrass);
    terminal(`termK${i}`, x, 0.23, KZ + 0.1);
  }
  {
    const p = pinZ(KX, K.KNIFE_Y, 0.011, 0.056);
    p.translate(0, 0, KZ);
    add('knifePin', p, matScrew);
  }

  // ───────────── 작은 전지(건전지 두 개 든 통) ─────────────
  add('smallCase', merge([slab(-1.47, -0.89, 0.18, 0.22, -0.56, -0.2, 0.03, 0.006), slab(-1.47, -1.435, 0.215, 0.33, -0.56, -0.2, 0.012, 0.005), slab(-0.925, -0.89, 0.215, 0.33, -0.56, -0.2, 0.012, 0.005)]), matBlack);
  for (const [i, z] of [-0.47, -0.3].entries()) {
    const body = lathe(rodProfile(0.078, -0.245, 0.215, 0.012, 0.012), 40);
    const nub = lathe(rodProfile(0.028, 0.214, 0.252, 0, 0.006), 24);
    const turn = (-Math.PI / 2) * (i === 0 ? 1 : -1); // 두 건전지는 반대 방향(직렬)
    body.rotateZ(turn);
    nub.rotateZ(turn);
    body.translate(-1.18, 0.295, z);
    nub.translate(-1.18, 0.295, z);
    add(`cell${i}`, body, matCell);
    add(`nub${i}`, nub, matSilver);
    const band = lathe(tubeProfile(0.0785, 0.081, -0.05, 0.03, 0), 40);
    band.rotateZ(-Math.PI / 2);
    band.translate(-1.18, 0.295, z);
    add(`band${i}`, band, matBlack);
  }
  terminal('termS0', -1.38, 0.22, -0.17);
  terminal('termS1', -0.97, 0.22, -0.17);
  add('smallTab', merge([slab(-1.42, -1.34, 0.18, 0.232, -0.21, -0.13, 0.015, 0.004), slab(-1.01, -0.93, 0.18, 0.232, -0.21, -0.13, 0.015, 0.004)]), matBlack);

  // ───────────── 큰 전지(납 축전지 모양) ─────────────
  add('bigBody', slab(0.78, 1.32, 0.18, 0.53, -0.6, -0.26, 0.05, 0.014), matCase);
  add('bigLid', slab(0.775, 1.325, 0.52, 0.565, -0.605, -0.255, 0.05, 0.01), matBlack);
  for (const [i, z] of [-0.255, -0.605].entries()) {
    for (const [j, x] of [0.9, 1.05, 1.2].entries()) {
      add(`rib${i}${j}`, slab(x - 0.015, x + 0.015, 0.22, 0.5, z - 0.008, z + 0.008, 0.006, 0.003), matCase);
    }
  }
  for (let i = 0; i < 4; i++) add(`cap${i}`, post(0.9 + i * 0.1, -0.53, 0.032, 0.56, 0.582), matCase);
  for (const [i, x] of [0.9, 1.2].entries()) {
    add(`bpost${i}`, post(x, -0.43, 0.045, 0.56, 0.635), matScrew);
    add(`bring${i}`, post(x, -0.43, 0.062, 0.562, 0.582), i === 0 ? matRed : matBlack);
    add(`bclamp${i}`, post(x, -0.43, 0.055, 0.6, 0.645), matBrass);
    // + − 표시(뚜껑 윗면 앞쪽)
    add(`signH${i}`, slab(x - 0.038, x + 0.038, 0.564, 0.572, -0.33, -0.31, 0.004, 0.002), matCeramic);
    if (i === 0) add('signV', slab(x - 0.01, x + 0.01, 0.564, 0.573, -0.358, -0.282, 0.004, 0.002), matCeramic);
  }

  // ───────────── 전구(사기 소켓 + 나사 쇠 + 우윳빛 유리) ─────────────
  const LX = 0.99;
  const LZ = 0.36;
  add('lampBase', slab(0.8, 1.2, 0.18, 0.26, LZ - 0.17, LZ + 0.17, 0.07, 0.014), matCeramic);
  {
    const sk = lathe(tubeProfile(0.082, 0.13, 0.255, 0.325, 0.012), 48);
    sk.translate(LX, 0, LZ);
    add('socket', sk, matCeramic);
    const th = threadedRod({ rMajor: 0.085, depth: 0.012, pitch: 0.032, y0: 0.258, y1: 0.39, segs: 48, capBottom: true, capTop: true });
    th.translate(LX, 0, LZ);
    add('lampThread', th, matBrass);
  }
  terminal('termL0', 0.84, 0.258, LZ);
  terminal('termL1', 1.15, 0.258, LZ);
  add('lampStrip', merge([slab(0.84, 0.92, 0.256, 0.268, LZ - 0.018, LZ + 0.018, 0.004, 0.002), slab(1.06, 1.15, 0.256, 0.268, LZ - 0.018, LZ + 0.018, 0.004, 0.002)]), matBrass);
  const bulbProfile: V2[] = [[0, 0.38], [0.072, 0.38], [0.076, 0.42], [0.105, 0.47], [0.137, 0.53], [0.146, 0.575], [0.135, 0.625], [0.102, 0.668], [0.055, 0.694], [0, 0.702]];
  const bulbGeo = lathe(bulbProfile, 48);
  bulbGeo.translate(LX, 0, LZ);
  const matBulbOff = paint(0xc3cbd2, { roughness: 0.12, metalness: 0.15 });
  const matBulbOn = glow(0xffd24a, 1.1);
  const bulb = add('bulb', bulbGeo, matBulbOff);

  // ───────────── 전선 여섯과 코일 끝 선 ─────────────
  const BL = 0.196; // 바닥에 눕는 높이
  // 받침판에 오르는 전선은 판 가장자리 바깥에서 먼저 올라선다(판을 뚫지 않게)
  const W1 = wirePath([[-1.38, 0.25, -0.17], [-1.38, BL, -0.07], [-1.43, BL, 0.3], [-1.42, BL, 0.52], [-1.34, 0.25, KZ + 0.1], [KX, 0.248, KZ + 0.1]], 0.04);
  const W2 = wirePath([[KX + K.KNIFE_JAW, 0.248, KZ + 0.1], [-0.67, 0.25, 0.61], [-0.6, BL, 0.6], [-0.46, BL, 0.56], [-0.29, BL, 0.45], [-0.26, 0.282, 0.36], [-0.26, 0.282, 0.25]], 0.04);
  const LEAD_A = wirePath([[-0.26, 0.278, 0.25], [-0.17, 0.33, 0.232], [K.CORE_X, 0.34, 0.214], [K.CORE_X, HY0, HR]], 0.04);
  const LEAD_B = wirePath([[K.CORE_X, HY1, -HR], [K.CORE_X, 0.738, -0.218], [K.CORE_X, 0.37, -0.232], [-0.17, 0.3, -0.262], [-0.26, 0.278, -0.26]], 0.04);
  const W3 = wirePath([[-0.26, 0.278, -0.26], [-0.29, 0.282, -0.36], [-0.37, BL, -0.44], [-0.835, BL, -0.43], [-0.835, BL, -0.08], [-0.97, BL, -0.08], [-0.97, 0.25, -0.17]], 0.04);
  const W4 = wirePath([[0.9, 0.618, -0.43], [0.72, 0.618, -0.43], [0.67, 0.31, -0.38], [0.58, 0.29, -0.3], [0.43, 0.284, -0.3], [0.34, 0.284, -0.22]]);
  const W5 = wirePath([[0.48, 0.284, -0.22], [0.57, 0.29, -0.16], [0.66, 0.29, -0.1], [0.72, BL, -0.02], [0.71, BL, 0.24], [0.71, BL, 0.34], [0.775, 0.284, LZ], [0.84, 0.282, LZ]], 0.04);
  const W6 = wirePath([[1.15, 0.282, LZ], [1.23, 0.284, LZ], [1.29, BL, LZ], [1.45, BL, 0.2], [1.47, BL, -0.3], [1.44, 0.5, -0.43], [1.36, 0.618, -0.43], [1.2, 0.618, -0.43]], 0.07);
  const tube = (name: string, c: THREE.CurvePath<THREE.Vector3>, r: number, m: THREE.Material): void => {
    add(name, new THREE.TubeGeometry(c, 160, r, 10, false), m);
  };
  tube('w1', W1, 0.017, matWireS);
  tube('w2', W2, 0.017, matWireS);
  tube('w3', W3, 0.017, matWireS);
  tube('leadA', LEAD_A, 0.012, matCoil);
  tube('leadB', LEAD_B, 0.012, matCoil);
  tube('w4', W4, 0.024, matWireB);
  tube('w5', W5, 0.024, matWireB);
  tube('w6', W6, 0.024, matWireB);

  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 쇠판(경첩에서 돈다) — 절연 조각 · 구리 다리 · 접점 단추 · 용수철 핀 ─────────────
  const armature = named(new THREE.Group(), 'armature');
  armature.position.set(K.PIVX, K.PIVY, 0);
  {
    const sh = shapeFrom([[-0.205, -0.055], [-0.06, -0.055], [0.04, -0.11], [0.95, -0.11], [0.99, -0.07], [0.99, 0.07], [0.95, 0.11], [0.04, 0.11], [-0.06, 0.055], [-0.205, 0.055]]);
    const p = extrude(sh, 0.045, 0.008, 8, 2);
    p.rotateX(-Math.PI / 2);
    p.translate(0, 0.0225, 0);
    add('plate', p, matArm, armature);
    add('hingePin', pinZ(0, 0, 0.012, 0.29), matScrew, armature);
    add('insulator', slab(0.755, 0.985, -0.056, 0.002, -0.056, 0.056, 0.012, 0.005), matIns, armature);
    add('bridge', slab(0.755, 0.985, -0.077, -0.052, -0.078, 0.078, 0.02, 0.005), matCopperBar, armature); // 절연 조각보다 넓어 앞뒤로 보인다
    for (const [i, lx] of K.CONTACT_X.entries()) {
      const dome = lathe([[0, K.CONTACT_Y], [0.03, K.CONTACT_Y + 0.001], [0.046, K.CONTACT_Y + 0.01], [0.048, -0.075], [0, -0.075]], 32);
      dome.translate(lx, 0, 0);
      add(`button${i}`, dome, matSilver, armature);
      add(`rivet${i}`, post(lx, 0, 0.022, 0.044, 0.058, 24), matScrew, armature);
    }
    const [px, py] = K.SPRING_PIN;
    add('tailPin', pinZ(px, py, 0.012, 0.09), matScrew, armature);
  }
  setMM(armature, { kind: 'lever' });
  g.add(armature);

  // ───────────── 되돌림(당김) 용수철 ─────────────
  const springG = named(new THREE.Group(), 'springG');
  springG.position.set(K.SPRING_FOOT[0], K.SPRING_FOOT[1], 0);
  const spring = coilSpring('spring', 13, 0.034, 0.0075, 0xaeb9c6);
  spring.group.position.x = 0.022;
  springG.add(spring.group);
  // 끝 고리: 감긴 끝(축에서 0.034)에서 이어져 핀을 한 바퀴 감는다(핀 중심이 원점, 감긴 끝은 −x 0.0295)
  const hookPts = [v3(-0.0295, 0.034, 0), v3(-0.016, 0.026, 0)];
  for (let a = 120; a >= -200; a -= 32) hookPts.push(v3(0.0195 * Math.cos(a * DEG), 0.0195 * Math.sin(a * DEG), 0));
  const hookJoint = new THREE.SphereGeometry(0.0076, 10, 8);
  hookJoint.translate(-0.0295, 0.034, 0);
  const hookGeo = merge([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hookPts), 64, 0.0075, 10, false), hookJoint]);
  const hookMat = paint(0xaeb9c6);
  const hook0 = named(mesh(hookGeo, hookMat), 'hook0');
  hook0.rotation.y = Math.PI;
  const hook1 = named(mesh(hookGeo, hookMat), 'hook1');
  springG.add(hook0, hook1);
  setMM(springG, { kind: 'lever' });
  g.add(springG);

  // ───────────── 나이프 스위치 날 ─────────────
  const lever = named(new THREE.Group(), 'lever');
  lever.position.set(KX, K.KNIFE_Y, KZ);
  {
    const bar = extrude(roundedRect(-0.026, -0.018, 0.42, 0.018, 0.016), 0.017, 0.003, 12, 1);
    add('leverBar', bar, matCopperBar, lever);
    const knob = lathe([[0, 0.39], [0.026, 0.39], [0.03, 0.42], [0.046, 0.45], [0.05, 0.5], [0.04, 0.545], [0.018, 0.56], [0, 0.562]], 32);
    knob.rotateZ(-Math.PI / 2);
    add('knob', knob, matBlack, lever);
  }
  setMM(lever, { kind: 'lever' });
  g.add(lever);

  // ───────────── 전류 점(작은 회로 파랑 · 큰 회로 주황)과 전구 빛살 ─────────────
  const lift = (pts: THREE.Vector3[], h: number): THREE.Vector3[] => pts.map((p) => v3(p.x, p.y + h, p.z));
  const helixPts = new Helix().getPoints(500).map((p) => {
    const dx = p.x - K.CORE_X;
    const k = (HR + 0.014) / HR;
    return v3(K.CORE_X + dx * k, p.y, p.z * k);
  });
  const smallPts = [
    ...lift(W1.getSpacedPoints(80), 0.02),
    v3(KX, 0.33, KZ),
    v3(KX + 0.33, 0.33, KZ),
    ...lift(W2.getSpacedPoints(60), 0.02),
    ...lift(LEAD_A.getSpacedPoints(20), 0.016),
    ...helixPts,
    ...lift(LEAD_B.getSpacedPoints(40), 0.016),
    ...lift(W3.getSpacedPoints(80), 0.02)
  ];
  const c0 = K.PIVX + K.CONTACT_X[0];
  const c1 = K.PIVX + K.CONTACT_X[1];
  const zf = 0.085; // 접점 앞면 쪽으로 지나가게
  const bigPts = [
    ...lift(W4.getSpacedPoints(60), 0.028),
    v3(c0, 0.3, -0.2),
    v3(c0, 0.33, zf),
    v3(c0, 0.795, zf),
    v3(c1, 0.795, zf),
    v3(c1, 0.33, zf),
    v3(c1, 0.31, -0.2),
    ...lift(W5.getSpacedPoints(60), 0.028),
    v3(LX - 0.07, 0.34, LZ + 0.12),
    v3(LX + 0.07, 0.34, LZ + 0.12),
    ...lift(W6.getSpacedPoints(90), 0.028)
  ];
  const smallF = follower(smallPts);
  const bigF = follower(bigPts);
  const NS = 34;
  const NB = 18;
  const mkDots = (name: string, n: number, r: number, color: number): THREE.InstancedMesh => {
    const d = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 12, 9), glow(color, 0.9), n);
    d.name = name;
    d.frustumCulled = false;
    d.userData.noAO = true;
    setMM(d, { kind: 'flow' });
    g.add(d);
    return d;
  };
  const smallDots = mkDots('dotsSmall', NS, 0.02, 0x59c8ff);
  const bigDots = mkDots('dotsBig', NB, 0.025, 0xffa21f);
  const rays = named(new THREE.Group(), 'rays');
  {
    const m = glow(0xffc933, 1);
    for (const a of [10, 50, 90, 130, 170]) {
      const c = new THREE.CylinderGeometry(0.01, 0.01, 0.085, 10);
      c.translate(0, 0.225, 0);
      c.rotateZ((a - 90) * DEG);
      const r = mesh(c, m);
      r.castShadow = false;
      r.userData.noAO = true;
      rays.add(r);
    }
    rays.position.set(LX, 0.565, LZ);
    setMM(rays, { kind: 'flow' });
    g.add(rays);
  }

  // ───────────── 힘 화살표(자석 = 초록 · 용수철 = 노랑 · 손 = 보라) ─────────────
  const magArrow = downArrow('magArrow', 0x2fae6b, 0.2);
  g.add(magArrow);
  const sprArrow = downArrow('sprArrow', 0xe8b400, 0.17);
  g.add(sprArrow);
  const hand = named(new THREE.Group(), 'handArrow');
  const handDown = new THREE.Group();
  const handUp = new THREE.Group();
  {
    const m = arrowParts(0x7a4fd0);
    const R = 0.6;
    const a0 = 10 * DEG;
    const a1 = 44 * DEG;
    for (const [grp, a, sg] of [
      [handDown, a0, -1],
      [handUp, a1, 1]
    ] as [THREE.Group, number, number][]) {
      const arc = new THREE.TorusGeometry(R, 0.015, 10, 40, a1 - a0);
      arc.rotateZ(a0);
      const head = new THREE.ConeGeometry(0.042, 0.09, 20);
      const t = v3(-Math.sin(a) * sg, Math.cos(a) * sg, 0);
      head.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), t));
      head.translate(R * Math.cos(a) + t.x * 0.035, R * Math.sin(a) + t.y * 0.035, 0);
      grp.add(mesh(arc, m), mesh(head, m));
      hand.add(grp);
    }
    hand.position.set(KX, K.KNIFE_Y, KZ);
    g.add(asArrow(hand));
  }

  // ───────────── 지시선 끝 표식 ─────────────
  const tBulb = addTip('t_bulb', bulb, LX, 0.6, LZ + 0.14);
  const tBigBat = addTip('t_bigBat', fixedG, 1.05, 0.4, -0.258);
  const tSmallBat = addTip('t_smallBat', fixedG, -1.18, 0.37, -0.3);
  const tLever = addTip('t_knife', fixedG, KX + 0.14, 0.232, KZ + 0.1);
  const tCoil = addTip('t_coil', fixedG, K.CORE_X - 0.1, 0.58, 0.148);
  const tArm = addTip('t_arm', armature, 0.2, 0.045, 0.05);
  const tBridge = addTip('t_bridge', armature, 0.87, -0.065, 0.047);
  const tSpring = addTip('t_spring', springG, 0.26, 0, 0.035);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    pos: P3;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '전구', target: tBulb, k: 0.6, pos: [1.32, 0.9, 0.36] },
    { st: 0, text: '큰 전지', target: tBigBat, k: 0.6, pos: [0.9, 1.0, -0.45] },
    { st: 0, text: '작은 전지', target: tSmallBat, k: 0.6, pos: [-1.22, 1.0, -0.5] },
    { st: 0, text: '나이프 스위치', target: tLever, k: 0.6, pos: [-0.95, 0.22, 0.95] },
    { st: 1, text: '전자석 코일', target: tCoil, k: 0.4, pos: [0.2, 0.34, 0.46] },
    { st: 1, text: '쇠판', target: tArm, k: 0.4, pos: [-0.2, 1.17, 0] },
    { st: 1, text: '되돌림 용수철', target: tSpring, k: 0.4, pos: [-0.86, 0.96, 0.1] },
    { st: 2, text: '접점', target: tBridge, k: 0.42, pos: [0.62, 1.1, 0.05] },
    { st: 2, text: '전구', target: tBulb, k: 0.42, pos: [1.2, 0.9, 0.36] }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(...d.pos);
    tagRoot.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let swV = 0;
  let lastUpd = -1e9;
  let lastSpeed = 0;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let blend: { p: number; t0: number } | null = null;
  let settling = false; // 조작에서 자동으로 돌아온 뒤 쇠판이 자동 자세를 따라잡는 중
  let curP = 0;
  let curM = 0;
  let dir = 0; // 날이 움직이는 방향(+1 닫힘, −1 열림)
  const tmp = new THREE.Vector3();
  const m4 = new THREE.Matrix4();

  const apply = (dt: number): void => {
    let p: number;
    if (manual) {
      p = swV / 100;
    } else if (blend === null) {
      p = K.press(tm);
    } else {
      const k = K.smooth((tm - blend.t0) / 0.6);
      if (k >= 1) {
        blend = null;
        settling = true;
        p = K.press(tm);
      } else {
        p = K.press(tm) + (blend.p - K.press(tm)) * (1 - k);
      }
    }
    const pureAuto = !manual && blend === null;
    if (pureAuto) {
      const c = K.mod(tm, K.T);
      dir = c > K.T_CLOSE0 && c < K.T_ON ? 1 : c > K.T_OPEN0 && c < K.T_OPEN1 ? -1 : 0;
    } else if (dt > 0 || manual) {
      dir = Math.abs(p - curP) > 1e-4 ? Math.sign(p - curP) : 0;
    }
    curP = p;
    const goal = pureAuto ? K.magAuto(tm) : K.coilOn(p) ? 1 : 0;
    if (pureAuto && !settling) {
      curM = goal;
    } else {
      const step = dt / 0.3;
      curM += K.clamp(goal - curM, -step, step);
      if (settling && pureAuto && Math.abs(goal - curM) < 0.02) {
        settling = false;
        curM = goal;
      }
    }
    const m = curM;
    const coil = K.coilOn(p);
    const on = K.lampOn(m);

    armature.rotation.z = K.gamma(m) * DEG;
    lever.rotation.z = K.leverDeg(p) * DEG;

    // 용수철: 바닥 핀 → 꼬리 핀
    const [sx, sy] = K.armPoint(m, K.SPRING_PIN[0], K.SPRING_PIN[1]);
    const len = Math.hypot(sx - K.SPRING_FOOT[0], sy - K.SPRING_FOOT[1]);
    springG.rotation.z = Math.atan2(sy - K.SPRING_FOOT[1], sx - K.SPRING_FOOT[0]);
    spring.set(len - 0.044);
    hook0.position.set(0, 0, 0);
    hook1.position.set(len, 0, 0);

    bulb.material = on ? matBulbOn : matBulbOff;
    rays.visible = on;

    smallDots.visible = coil;
    bigDots.visible = on;
    for (let i = 0; i < NS; i++) {
      smallF.at((smallF.len * i) / NS + tm * 1.1, tmp);
      m4.makeTranslation(tmp.x, tmp.y, tmp.z);
      smallDots.setMatrixAt(i, m4);
    }
    for (let i = 0; i < NB; i++) {
      bigF.at((bigF.len * i) / NB + tm * 1.1, tmp);
      m4.makeTranslation(tmp.x, tmp.y, tmp.z);
      bigDots.setMatrixAt(i, m4);
    }
    smallDots.instanceMatrix.needsUpdate = true;
    bigDots.instanceMatrix.needsUpdate = true;

    // 화살표
    magArrow.visible = coil;
    const top = K.armPoint(m, K.CORE_X - K.PIVX, 0.052);
    magArrow.position.set(top[0], top[1] + 0.008, 0);
    sprArrow.visible = !coil && m > 0.02 && m < 0.98;
    const tail = K.armPoint(m, -0.19, 0.052);
    sprArrow.position.set(tail[0], tail[1] + 0.01, 0);
    hand.visible = dir !== 0;
    handDown.visible = dir > 0; // 닫을 때(p 증가)는 날이 내려온다
    handUp.visible = dir < 0;

    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply(0);
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const principle = [
    '스위치를 닫으면 코일에 작은 전기가 흘러 전자석이 돼요.',
    '전자석이 쇠판을 끌어내려 접점을 붙여요.',
    '접점이 붙으면 큰 전기가 흘러 전구가 켜져요.'
  ];
  const notes = (): MovementNote[] => {
    const c = K.mod(tm, K.T);
    const coil = K.coilOn(curP);
    const on = K.lampOn(curM);
    const phase = !manual && blend === null
      ? c < K.T_CLOSE0
        ? '쉼'
        : c < K.T_ON + K.PULL_DELAY + K.PULL_TIME
          ? '켜지는 중'
          : c < K.T_OPEN0
            ? '켜진 채'
            : c < K.T_OFF + K.BACK_DELAY + K.BACK_TIME
              ? '꺼지는 중'
              : '쉼'
      : coil
        ? on
          ? '켜진 채'
          : '켜지는 중'
        : curM > 0.01
          ? '꺼지는 중'
          : '쉼';
    return [
      { label: '코일 전류', value: coil ? '지나감' : '끊김' },
      { label: '쇠판 각', value: `${(K.GAM0 * curM).toFixed(1)}°` },
      { label: '접점', value: on ? '붙음' : '떼짐' },
      { label: '전구', value: on ? '켜짐' : '꺼짐' },
      { label: '단계', value: phase },
      { label: '원리', value: principle[stage]! },
      { label: '메모', value: '파란 점은 코일에 흐르는 작은 전기, 주황 점은 접점을 지나 전구로 가는 큰 전기예요.' },
      { label: '메모', value: '초록 화살표는 자석이, 노란 화살표는 용수철이, 보라 화살표는 손이 주는 힘이에요.' },
      { label: '메모', value: '차나 세탁기에 든 실물은 훨씬 작고 덮개 속에 있어요. 크게 그리고 덮개와 다른 접점은 뺐어요. 코일의 감은 수와 쇠판이 도는 각은 실물과 달라요.' }
    ];
  };

  const view = (tx: number, ty: number, tz: number, d: number): { pos: P3; target: P3 } => {
    const v = v3(0.16, 0.62, 1).normalize().multiplyScalar(d);
    return { pos: [tx + v.x, ty + v.y, tz + v.z], target: [tx, ty, tz] };
  };
  const VIEW0 = view(0.02, 0.36, 0.06, 3.5);

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '스위치를 닫으면 코일에 작은 전기가 흘러 전자석이 돼요.', view: VIEW0 },
      { id: 'coil', label: '코일', hint: '전자석이 쇠판을 끌어내려 접점을 붙여요.', view: view(-0.2, 0.62, 0, 1.8) },
      { id: 'contact', label: '접점', hint: '접점이 붙으면 큰 전기가 흘러 전구가 켜져요.', view: view(0.62, 0.55, 0.08, 1.7) }
    ],
    setStage,
    controls: [{ id: 'sw', label: '스위치', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '끄기', values: { sw: 0 } },
      { label: '켜기', values: { sw: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'sw') return;
      if (!manual && blend === null) curM = K.magAuto(tm);
      manual = true;
      blend = null;
      settling = false;
      swV = Math.max(0, Math.min(100, v));
      if (stopped()) {
        // 정지 중에는 결과 자세를 바로 그린다(움직이는 중이 아니므로 손 화살표는 없다)
        curP = swV / 100;
        curM = K.coilOn(curP) ? 1 : 0;
      }
      apply(0);
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      if (stopped()) {
        blend = null;
        settling = false;
      } else {
        blend = { p: swV / 100, t0: tm };
      }
      apply(0);
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      apply(Math.abs(dt * speed));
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
