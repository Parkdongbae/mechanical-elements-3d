// 087 높은 건물의 흔들림 줄이는 추 — 같은 바람을 받는 두 건물(추를 묶은 건물 / 추가 움직이는 건물)과 꼭대기의 추·줄·완충기.
// 설계표 docs/modern100-sheets/087.md · 식은 kit/k087.ts(복소수의 일정한 해, 시각만의 닫힌 식, 15초에 네 번 흔들림).
// 좌표: 사용하는 사람은 +z 쪽. 0단계는 두 건물(xc −1.02 / 1.00), 1·2단계는 오른쪽 건물의 꼭대기를 1/0.52 배로 키운 방.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, plastic, steel } from '../../models/materials';
import { lathe, merge, mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k087';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const named = <T extends THREE.Object3D>(o: T, n: string): T => {
  o.name = n;
  return o;
};
const CUT = 0xf2c79b;
const XC_L = -1.02;
const XC_R = 1.0;

function boxG(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, segY = 1): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, 1, segY, 1);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
const segsFor = (h: number): number => Math.max(1, Math.ceil(h / 0.05));
/** 정점색: 앞(+z)을 향한 면은 cut(있으면), 나머지는 base */
function colored(geo: THREE.BufferGeometry, base: THREE.Color, cut: THREE.Color | null): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  const count = g.getAttribute('position').count;
  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const c = cut !== null && n.getZ(i) > 0.5 ? cut : base;
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
/** z 축 고리(바깥 r1, 안 r0, z0~z1) */
function ringZ(r0: number, r1: number, z0: number, z1: number, segs = 28): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, 0, Math.PI * 2, false);
  const h = new THREE.Path();
  h.absarc(0, 0, r0, 0, Math.PI * 2, true);
  s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, curveSegments: segs });
  g.translate(0, 0, z0);
  return g;
}
/** z 축 원기둥(중심 x,y, z0~z1) */
function pinZ(r: number, x: number, y: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, 20);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, (z0 + z1) / 2);
  return g;
}
/** x 축 원기둥(x0~x1) */
function cylX(r: number, x0: number, x1: number, segs = 24): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, segs);
  g.rotateZ(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}
/** 축이 x 인 반 관(z ≤ 0): 단면(r, 축 좌표)을 돌린다 */
function halfLatheX(loop: [number, number][], segs: number): THREE.BufferGeometry {
  const g = lathe(loop, segs, Math.PI / 2, Math.PI);
  g.rotateZ(-Math.PI / 2);
  return g;
}

interface Bendy {
  mesh: THREE.Mesh;
  base: Float32Array;
  bw: Float32Array;
  pos: THREE.BufferAttribute;
}

interface Arrow {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
}

export default function buildD087(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 2.2));

  // ───────────── 재질 ─────────────
  const P = (c: number, o: { roughness?: number; metalness?: number } = {}): THREE.MeshStandardMaterial => plastic(c, { grain: false, ...o });
  const PV = (o: { roughness?: number } = {}): THREE.MeshStandardMaterial => {
    const m = plastic(0xffffff, { grain: false, ...o });
    m.vertexColors = true;
    return m;
  };
  const matFound = P(0x52616c);
  const matWin = P(0x234b67, { roughness: 0.35 });
  const matYellow = P(0xf2bd30, { roughness: 0.45 });
  const matRope = P(0x34444f);
  const matRed = P(0xe03a2e, { roughness: 0.4 });
  const matGauge = P(0x6c7b86);
  const matSteel = steel({ grain: false });
  const matTeal = P(0x278b91, { roughness: 0.4 });
  const matPiston = P(0x806b9e, { roughness: 0.4 });
  const matCutFace = P(CUT, { roughness: 0.6 });
  matCutFace.side = THREE.DoubleSide;
  const matWhite = P(0xffffff);

  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };

  // 지시선이 닿는 보이지 않는 작은 삼각형
  const tipGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3));
  const tipMat = new THREE.MeshBasicMaterial({ visible: false });
  const tip = (parent: THREE.Object3D, x: number, y: number, z: number, name: string): THREE.Mesh => {
    const t = named(new THREE.Mesh(tipGeo, tipMat), name);
    t.castShadow = false;
    t.receiveShadow = false;
    t.position.set(x, y, z);
    parent.add(t);
    return t;
  };

  // ───────────── 상태(식) ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let tune = 100;
  let sol = K.solve(1);
  const st = K.newState();
  const dp = K.newDamperPose();

  // ───────────── 0단계: 두 건물 ─────────────
  const pairG = named(new THREE.Group(), 'pair');
  g.add(pairG);

  const cBase = { L: new THREE.Color(0xe89a3c), R: new THREE.Color(0x4b91d9) };
  const buildingGeo = (base: THREE.Color): THREE.BufferGeometry => {
    const dark = base.clone().multiplyScalar(0.78);
    const wall = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: THREE.Color): THREE.BufferGeometry =>
      colored(boxG(x0, x1, y0, y1, z0, z1, segsFor(y1 - y0)), col, null);
    const parts: THREE.BufferGeometry[] = [
      wall(-0.5, -0.47, 0.3, 2.8, -0.32, 0.32, base),
      wall(0.47, 0.5, 0.3, 2.8, -0.32, 0.32, base),
      wall(-0.47, 0.47, 0.3, 2.8, -0.32, -0.29, base),
      wall(-0.47, 0.47, 0.3, 1.78, 0.29, 0.32, base)
    ];
    // 바닥판: i 0~6 (i = 0 은 밑바닥 위 .30~.34 에 얹는다)
    for (let i = 0; i <= 6; i++) {
      const y = 0.3 + 0.25 * i;
      parts.push(wall(-0.47, 0.47, i === 0 ? 0.3 : y - 0.02, y + 0.02, -0.29, 0.29, dark));
    }
    parts.push(wall(-0.5, 0.5, 2.8, 2.86, -0.32, 0.32, dark));
    return merge(parts);
  };
  const windowsGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= 5; i++) {
      for (let j = 0; j < 4; j++) {
        const x = -0.33 + 0.22 * j;
        const y0 = 0.375 + 0.25 * i;
        parts.push(boxG(x - 0.06, x + 0.06, y0, y0 + 0.11, 0.321, 0.326, 3));
      }
    }
    return merge(parts);
  };
  const makeBendy = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, xc: number): Bendy => {
    const m = add(pairG, geo, mat, name);
    m.position.x = xc;
    m.frustumCulled = false;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const base = Float32Array.from(pos.array as ArrayLike<number>);
    const bw = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) bw[i] = K.bend(K.bendU(pos.getY(i)));
    return { mesh: m, base, bw, pos };
  };
  const bendApply = (b: Bendy, move: number): void => {
    const n = b.bw.length;
    for (let i = 0; i < n; i++) b.pos.setX(i, b.base[i * 3]! + move * b.bw[i]!);
    b.pos.needsUpdate = true;
  };
  add(
    pairG,
    merge([boxG(XC_L - 0.54, XC_L + 0.54, 0.18, 0.3, -0.36, 0.36), boxG(XC_R - 0.54, XC_R + 0.54, 0.18, 0.3, -0.36, 0.36)]),
    matFound,
    'foundation'
  );
  const matBldL = PV();
  const matBldR = PV();
  const bL = makeBendy(buildingGeo(cBase.L), matBldL, 'leftBuilding', XC_L);
  const bR = makeBendy(buildingGeo(cBase.R), matBldR, 'rightBuilding', XC_R);
  const wL = makeBendy(windowsGeo(), matWin, 'windowsL', XC_L);
  const wR = makeBendy(windowsGeo(), matWin, 'windowsR', XC_R);
  const foundTipL = tip(pairG, XC_L, 0.24, 0.361, 'foundTipL');
  const foundTipR = tip(pairG, XC_R, 0.24, 0.361, 'foundTipR');

  // 줄(단위 길이 원기둥을 두 점에 맞춘다)
  const ropeGeoS = new THREE.CylinderGeometry(0.008, 0.008, 1, 8);
  ropeGeoS.translate(0, 0.5, 0);
  const ropeGeoB = new THREE.CylinderGeometry(0.014, 0.014, 1, 10);
  ropeGeoB.translate(0, 0.5, 0);
  const barGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 10);
  barGeo.translate(0, 0.5, 0);
  const Y1 = v3(0, 1, 0);
  const dTmp = v3(0, 0, 0);
  const setRope = (m: THREE.Mesh, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void => {
    dTmp.set(bx - ax, by - ay, bz - az);
    const len = dTmp.length();
    m.position.set(ax, ay, az);
    m.quaternion.setFromUnitVectors(Y1, dTmp.multiplyScalar(1 / len));
    m.scale.set(1, len, 1);
  };

  // 추 둘(왼쪽은 건물과 한 덩어리, 오른쪽은 줄에 매달림)
  const massGeo = boxG(-0.1, 0.1, -0.07, 0.07, -0.12, 0.12);
  const massL = add(pairG, massGeo, matYellow, 'smallMassL');
  const massR = add(pairG, massGeo, matYellow, 'smallMassR');
  const ropesL = named(new THREE.Group(), 'smallRopesL');
  const ropesR = named(new THREE.Group(), 'smallRopesR');
  pairG.add(ropesL, ropesR);
  const ropeSL: THREE.Mesh[] = [];
  const ropeSR: THREE.Mesh[] = [];
  for (let k = 0; k < 4; k++) {
    ropeSL.push(add(ropesL, ropeGeoS, matRope, `smallRopeL${k}`));
    ropeSR.push(add(ropesR, ropeGeoS, matRope, `smallRopeR${k}`));
  }
  const lockBars = named(new THREE.Group(), 'lockBars');
  pairG.add(lockBars);
  const lockBar = [add(lockBars, barGeo, matRed, 'lockBar0'), add(lockBars, barGeo, matRed, 'lockBar1')];
  const tipMassL = tip(massL, -0.06, 0, 0.121, 'tipMassL');
  const tipMassR = tip(massR, 0.06, 0, 0.121, 'tipMassR');

  // 흔들린 폭 표시: 고정 틀(받침 둘 + 가로대), 폭 띠, 양 끝 세로 표시, 지붕과 함께 움직이는 검은 세모
  const gaugeGeo = (): THREE.BufferGeometry =>
    merge([boxG(-0.55, 0.55, 2.87, 2.9, 0.35, 0.37), boxG(-0.535, -0.515, 0.3, 2.87, 0.352, 0.368), boxG(0.515, 0.535, 0.3, 2.87, 0.352, 0.368)]);
  const gaugeL = add(pairG, gaugeGeo(), matGauge, 'gaugeL');
  gaugeL.position.x = XC_L;
  const gaugeR = add(pairG, gaugeGeo(), matGauge, 'gaugeR');
  gaugeR.position.x = XC_R;
  const bandGeo = boxG(-0.5, 0.5, -0.015, 0.015, -0.005, 0.005);
  const tickGeo = boxG(-0.006, 0.006, -0.04, 0.04, -0.005, 0.005);
  const matBandL = P(0xb86d14, { roughness: 0.5 });
  const matBandR = P(0x2a62a8, { roughness: 0.5 });
  const bandL = add(pairG, bandGeo, matBandL, 'swayBandL');
  bandL.position.set(XC_L, 2.915, 0.36);
  bandL.scale.x = 2 * K.A0;
  const bandR = add(pairG, bandGeo, matBandR, 'swayBandR');
  bandR.position.set(XC_R, 2.915, 0.36);
  const tickL = [add(pairG, tickGeo, matBandL, 'swayTickL0'), add(pairG, tickGeo, matBandL, 'swayTickL1')];
  tickL[0]!.position.set(XC_L - K.A0, 2.94, 0.36);
  tickL[1]!.position.set(XC_L + K.A0, 2.94, 0.36);
  const tickR = [add(pairG, tickGeo, matBandR, 'swayTickR0'), add(pairG, tickGeo, matBandR, 'swayTickR1')];
  const tipTick = tip(tickL[1]!, 0, -0.025, 0.007, 'tipTickL');
  const pointerShape = new THREE.Shape();
  pointerShape.moveTo(-0.03, 0.04);
  pointerShape.lineTo(0.03, 0.04);
  pointerShape.lineTo(0, 0);
  pointerShape.closePath();
  const pointerGeo = (): THREE.BufferGeometry => {
    const tri = new THREE.ExtrudeGeometry(pointerShape, { depth: 0.015, bevelEnabled: false });
    tri.translate(0, 2.945, 0.335);
    return merge([tri, boxG(-0.007, 0.007, 2.86, 2.985, 0.325, 0.345)]);
  };
  const matPointer = P(0x27313a, { roughness: 0.5 });
  const pointerL = add(pairG, pointerGeo(), matPointer, 'swayPointerL');
  const pointerR = add(pairG, pointerGeo(), matPointer, 'swayPointerR');

  // ───────────── 1·2단계: 꼭대기의 방 ─────────────
  const room = named(new THREE.Group(), 'room');
  g.add(room);
  const cutC = new THREE.Color(CUT);
  const rbox = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, base: number, cut: boolean): THREE.BufferGeometry =>
    colored(boxG(x0, x1, y0, y1, z0, z1), new THREE.Color(base), cut ? cutC : null);
  const matRoom = PV();
  add(room, rbox(-1.7, 1.7, 0.18, 0.3, -0.5, 0.5, 0x416f99, true), matRoom, 'roomFloor');
  add(room, merge([rbox(-1.7, -1.62, 0.3, 3.02, -0.5, 0.5, 0x6f94b1, true), rbox(1.62, 1.7, 0.3, 3.02, -0.5, 0.5, 0x6f94b1, true)]), matRoom, 'roomSides');
  add(room, rbox(-1.62, 1.62, 0.3, 3.02, -0.5, -0.46, 0x9bb5c6, false), matRoom, 'roomBack');
  const roofM = add(room, rbox(-1.7, 1.7, 3.02, 3.12, -0.5, 0.5, 0x315b83, true), matRoom, 'roomRoof');
  const tipRoof = tip(roofM, -0.95, 3.07, 0.501, 'tipRoof');

  // 큰 추와 매다는 줄
  const bigMass = add(room, boxG(-0.3, 0.3, -0.22, 0.22, -0.28, 0.28), matYellow, 'bigMass');
  add(bigMass, boxG(-0.008, 0.008, -0.12, 0.12, 0.28, 0.283), matWhite, 'massMark');
  const tipBigMass = tip(bigMass, 0.12, -0.12, 0.281, 'tipBigMass');
  const bigRopes = named(new THREE.Group(), 'bigRopes');
  room.add(bigRopes);
  const bigRope: THREE.Mesh[] = [];
  for (let k = 0; k < 4; k++) bigRope.push(add(bigRopes, ropeGeoB, matRope, `bigRope${k}`));
  // 오른쪽 앞줄(x +.22, z +.18) = k 3
  const tipRope = tip(bigRope[3]!, 0, 0.1, 0.0142, 'tipRope');

  // 벽 핀과 추 핀(받침 판 둘씩, 한 메시)
  const pinSet = (xs: number[], wallX: number | null): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (const x of xs) {
      parts.push(pinZ(0.02, x, 0, -0.08, 0.08));
      const sd = Math.sign(x);
      // 벽: 벽면(wallX)에서 핀보다 .02 더 간 곳까지 / 추: 추 옆면 ±.30 에서 핀보다 .02 더 간 곳까지
      const a = wallX !== null ? sd * wallX : sd * 0.3;
      const b = x - sd * 0.02 * (wallX !== null ? 1 : -1);
      const x0 = Math.min(a, b);
      const x1 = Math.max(a, b);
      for (const sz of [-1, 1]) parts.push(boxG(x0, x1, -0.03, 0.03, sz > 0 ? 0.045 : -0.075, sz > 0 ? 0.075 : -0.045));
    }
    return merge(parts);
  };
  const wallPins = add(room, pinSet([-K.WALL_PIN_X, K.WALL_PIN_X], 1.62), matSteel, 'wallPins');
  add(bigMass, pinSet([-K.MASS_PIN_DX, K.MASS_PIN_DX], null), matSteel, 'massPins');

  // 완충기 둘
  interface Damper {
    side: number;
    body: THREE.Group;
    rod: THREE.Group;
    glowMat: THREE.MeshStandardMaterial;
  }
  const dampers: Damper[] = [];
  const tubeLoop: [number, number][] = [[0, 0.04], [0.14, 0.04], [0.14, 0.83], [0.03, 0.83], [0.03, 0.8], [0.11, 0.8], [0.11, 0.05], [0, 0.05], [0, 0.04]];
  const cutShape = new THREE.Shape();
  [[0.04, -0.14], [0.83, -0.14], [0.83, -0.03], [0.8, -0.03], [0.8, -0.11], [0.05, -0.11], [0.05, 0.11], [0.8, 0.11], [0.8, 0.03], [0.83, 0.03], [0.83, 0.14], [0.04, 0.14]].forEach(([x, y], i) => {
    if (i === 0) cutShape.moveTo(x!, y!);
    else cutShape.lineTo(x!, y!);
  });
  cutShape.closePath();
  const glowLoop: [number, number][] = [[0.106, 0.055], [0.109, 0.055], [0.109, 0.795], [0.106, 0.795], [0.106, 0.055]];
  const C_OIL0 = new THREE.Color(0xe6c457);
  const C_OIL1 = new THREE.Color(0xff5b24);
  const tipDamper: THREE.Mesh[] = [];
  const tipPiston: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const nm = side < 0 ? 'L' : 'R';
    const body = named(new THREE.Group(), `damper${nm}`);
    room.add(body);
    const tube = merge([halfLatheX(tubeLoop, 40), ringZ(0.022, 0.038, -0.035, 0.035), boxG(0.03, 0.045, -0.02, 0.02, -0.03, 0.03)]);
    add(body, tube, matTeal, `damperBody${nm}`);
    add(body, new THREE.ShapeGeometry(cutShape), matCutFace, `damperCut${nm}`).castShadow = false;
    const glowMat = new THREE.MeshStandardMaterial({ color: C_OIL0, emissive: C_OIL0, emissiveIntensity: 0.35, roughness: 0.6, metalness: 0 });
    const gm = add(body, halfLatheX(glowLoop, 32), glowMat, `oilGlow${nm}`);
    gm.castShadow = false;
    gm.receiveShadow = false;
    setMM(gm, { kind: 'flow' });
    tipDamper.push(tip(body, 0.4, -0.125, 0.003, `tipDamper${nm}`));
    // 막대 그룹: 원점 = 추 핀, 로컬 +x 가 벽 쪽
    const rod = named(new THREE.Group(), `dampRodGroup${nm}`);
    room.add(rod);
    add(rod, merge([ringZ(0.022, 0.038, -0.035, 0.035), cylX(0.025, 0.035, 0.7975, 16)]), matSteel, `dampRod${nm}`);
    const pg = new THREE.CylinderGeometry(0.104, 0.104, 0.035, 48);
    pg.rotateZ(-Math.PI / 2);
    const piston = add(rod, pg, matPiston, `piston${nm}`);
    piston.position.x = K.ROD_LEN;
    tipPiston.push(tip(piston, 0, 0.05, Math.sqrt(0.104 * 0.104 - 0.05 * 0.05), `tipPiston${nm}`));
    dampers.push({ side, body, rod, glowMat });
  }

  // ───────────── 화살표 ─────────────
  const markLayer = (o: THREE.Object3D): void => {
    o.traverse((c) => {
      c.layers.set(1);
      c.userData.noAO = true;
    });
  };
  const HL = 0.09;
  const shaftGeo = new THREE.CylinderGeometry(0.017, 0.017, 1, 12);
  shaftGeo.rotateZ(-Math.PI / 2);
  shaftGeo.translate(0.5, 0, 0);
  const headGeo = new THREE.ConeGeometry(0.048, HL, 20);
  headGeo.rotateZ(-Math.PI / 2);
  headGeo.translate(HL / 2, 0, 0);
  const arrowMatOf = (c: number): THREE.MeshStandardMaterial => {
    const m = glow(c, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    return m;
  };
  const makeArrow = (name: string, color: number, parent: THREE.Object3D): Arrow => {
    const grp = named(new THREE.Group(), name);
    const mat = arrowMatOf(color);
    const shaft = mesh(shaftGeo, mat);
    const head = mesh(headGeo, mat);
    shaft.castShadow = head.castShadow = false;
    shaft.renderOrder = head.renderOrder = 8;
    grp.add(shaft, head);
    markLayer(grp);
    setMM(grp, { kind: 'arrow' });
    parent.add(grp);
    return { grp, shaft, head };
  };
  /** x 방향 화살표: 시작점 (x, y, z), 부호 있는 길이 len. 음수 scale 은 쓰지 않고 y 로 180° 돌린다 */
  const putArrowX = (a: Arrow, x: number, y: number, z: number, len: number): void => {
    const L = Math.abs(len);
    a.grp.position.set(x, y, z);
    a.grp.rotation.y = len < 0 ? Math.PI : 0;
    a.shaft.scale.x = Math.max(0.001, L - HL);
    a.head.position.x = Math.max(L - HL, 0);
  };
  const arrowsG = named(new THREE.Group(), 'arrows');
  g.add(arrowsG);
  const sideForceL = makeArrow('sideForceL', 0x174a9c, arrowsG);
  const sideForceR = makeArrow('sideForceR', 0x174a9c, arrowsG);
  const windPush = makeArrow('windPush', 0x174a9c, arrowsG);
  const damperPush = makeArrow('damperPush', 0xe03a2e, arrowsG);
  const speedArrow = makeArrow('speedArrow', 0x2fae5a, arrowsG);
  // 바람이 부는 쪽(카메라 쪽 → 뒤): 바닥에 누운 납작한 화살표
  const windFlow = (() => {
    const s = new THREE.Shape();
    [[-0.05, 0], [0.05, 0], [0.05, 0.36], [0.13, 0.36], [0, 0.5], [-0.13, 0.36], [-0.05, 0.36]].forEach(([x, y], i) => {
      if (i === 0) s.moveTo(x!, y!);
      else s.lineTo(x!, y!);
    });
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0.205, 1.0);
    const m = named(mesh(geo, arrowMatOf(0x6ec6f0)), 'windFlow');
    m.castShadow = false;
    m.renderOrder = 8;
    markLayer(m);
    setMM(m, { kind: 'arrow' });
    arrowsG.add(m);
    return m;
  })();

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);
  interface TagDef {
    wrap: THREE.Group;
    stage: number;
    n: number;
    s: number;
  }
  const tagDefs: TagDef[] = [];
  const addTag = (st0: number, text: string, base: [number, number, number], s: number, target: THREE.Object3D | null, parent: THREE.Object3D = tagRoot): TagDef => {
    const w = named(new THREE.Group(), `tagWrap_${st0}_${text}`);
    w.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? noLeader : target));
    w.position.set(...base);
    w.scale.set(s, s, 1);
    parent.add(w);
    const d = { wrap: w, stage: st0, n: text.length, s };
    tagDefs.push(d);
    return d;
  };
  // 0단계(8개)
  addTag(0, '추를 묶은 건물', [-1.02, 0.2, 0.7], 0.75, foundTipL);
  addTag(0, '추가 움직이는 건물', [1.0, 0.2, 0.7], 0.75, foundTipR);
  addTag(0, '묶어 둔 추', [-1.93, 2.46, 0.2], 0.68, tipMassL);
  addTag(0, '큰 추', [1.86, 2.46, 0.2], 0.72, tipMassR);
  addTag(0, '흔들린 폭', [0.06, 2.88, 0.36], 0.65, tipTick);
  addTag(0, '바람이 부는 쪽', [0, 0.42, 0.75], 0.6, null);
  const tForceL = addTag(0, '바람의 옆 힘', [0, 3.12, 0.36], 0.62, null);
  const tForceR = addTag(0, '바람의 옆 힘', [0, 3.12, 0.36], 0.62, null);
  // 1단계(6개): 방과 함께 움직이는 것은 방의 자식
  addTag(1, '건물 꼭대기의 지붕', [-0.95, 3.3, 0.3], 0.62, tipRoof, room);
  addTag(1, '매다는 줄', [0.95, 2.8, 0.3], 0.62, tipRope, room);
  addTag(1, '큰 추', [0, -0.42, 0.4], 0.62, tipBigMass, bigMass);
  const tDamper = addTag(1, '완충기', [1.15, 2.2, 0.3], 0.62, tipDamper[1]!, room);
  const tPiston = addTag(1, '피스톤', [-1.15, 2.2, 0.3], 0.62, tipPiston[0]!, room);
  const tHeat = addTag(1, '주황빛: 열이 나는 곳', [1.12, 1.44, 0.3], 0.55, null, room);
  // 2단계(4개)
  addTag(2, '큰 추', [0, -0.42, 0.4], 0.62, tipBigMass, bigMass);
  const tWind = addTag(2, '바람의 옆 힘', [0, 3.28, 0.56], 0.6, null);
  const tPush = addTag(2, '추 장치가 미는 힘', [0, 3.07, 0.56], 0.6, null);
  const tSpeed = addTag(2, '건물의 빠르기', [0, 0.26, 0.56], 0.6, null);
  const halfW = (d: TagDef): number => 0.21 * d.s * (0.55 + 0.14 * d.n);

  // ───────────── 장면 ─────────────
  const stage0Objs: THREE.Object3D[] = [pairG];
  const apply0 = (c: number): void => {
    bendApply(bL, st.xF);
    bendApply(wL, st.xF);
    bendApply(bR, st.x);
    bendApply(wR, st.x);
    // 왼쪽(묶음): 추·줄·막대가 지붕과 같은 xF 만큼
    const xl = XC_L + st.xF;
    massL.position.set(xl, 2.21, 0);
    for (let k = 0; k < 4; k++) {
      const rx = k & 1 ? 0.07 : -0.07;
      const rz = k & 2 ? 0.08 : -0.08;
      setRope(ropeSL[k]!, xl + rx, 2.8, rz, xl + rx, 2.28, rz);
    }
    setRope(lockBar[0]!, xl - 0.1, 2.21, 0, xl - 0.3, 2.8, 0);
    setRope(lockBar[1]!, xl + 0.1, 2.21, 0, xl + 0.3, 2.8, 0);
    // 오른쪽: 줄 네 개는 평행하게 같은 길이 L 로 기울어 추가 돌지 않는다
    const xr = XC_R + st.x;
    const zr = st.z;
    const s = Math.sqrt(sol.L * sol.L - zr * zr);
    massR.position.set(xr + zr, 2.73 - s, 0);
    for (let k = 0; k < 4; k++) {
      const rx = k & 1 ? 0.07 : -0.07;
      const rz = k & 2 ? 0.08 : -0.08;
      setRope(ropeSR[k]!, xr + rx, 2.8, rz, xr + rx + zr, 2.8 - s, rz);
    }
    // 폭 띠와 지붕을 따르는 세모
    bandR.scale.x = Math.max(2 * sol.absX, 1e-4);
    tickR[0]!.position.set(XC_R - sol.absX, 2.94, 0.36);
    tickR[1]!.position.set(XC_R + sol.absX, 2.94, 0.36);
    pointerL.position.x = xl;
    pointerR.position.x = xr;
    // 바람의 옆 힘(두 건물이 같은 길이와 방향)
    const len = 0.36 * c;
    const show = Math.abs(len) >= 0.1;
    sideForceL.grp.visible = show;
    sideForceR.grp.visible = show;
    putArrowX(sideForceL, xl, 3.12, 0.36, len);
    putArrowX(sideForceR, xr, 3.12, 0.36, len);
    const sg = Math.sign(c);
    tForceL.wrap.visible = show;
    tForceR.wrap.visible = show;
    tForceL.wrap.position.x = xl + sg * (0.36 * Math.abs(c) + 0.36);
    tForceR.wrap.position.x = xr + sg * (0.36 * Math.abs(c) + 0.36);
  };

  const applyRoom = (): void => {
    const xV = st.x / K.VIEW_K;
    const zV = st.z / K.VIEW_K;
    room.position.x = xV;
    const Lz = sol.Lz;
    const s = Math.sqrt(Lz * Lz - zV * zV);
    const cy = 2.8 - s;
    const yA = 2.8 - Lz;
    bigMass.position.set(zV, cy, 0);
    wallPins.position.y = yA;
    for (let k = 0; k < 4; k++) {
      const rx = k & 1 ? 0.22 : -0.22;
      const rz = k & 2 ? 0.18 : -0.18;
      setRope(bigRope[k]!, rx, 3.02, rz, rx + zV, 3.02 - s, rz);
    }
    for (const d of dampers) {
      K.damperPose(d.side, zV, yA, cy - yA, dp);
      d.body.position.set(dp.wx, dp.wy, 0);
      d.body.rotation.z = dp.ang;
      d.rod.position.set(dp.mx, dp.my, 0);
      d.rod.rotation.z = dp.ang + Math.PI;
      d.glowMat.color.lerpColors(C_OIL0, C_OIL1, st.heat);
      d.glowMat.emissive.copy(d.glowMat.color);
    }
    tDamper.wrap.position.y = yA + 0.4;
    tPiston.wrap.position.y = yA + 0.4;
    tHeat.wrap.position.y = yA - 0.36;
    tHeat.wrap.visible = stage === 1 && st.heat > 0.05;
    // 2단계 화살표(세계 좌표, x = xView)
    const wl = 0.5 * Math.cos(st.th);
    const tl = (0.5 * st.T) / K.F0;
    const vl = (0.5 * st.xv) / sol.absX;
    const on2 = stage === 2;
    const place = (a: Arrow, d: TagDef, y: number, len: number): void => {
      const show = on2 && Math.abs(len) >= 0.1;
      a.grp.visible = show;
      d.wrap.visible = show;
      putArrowX(a, xV, y, 0.56, len);
      d.wrap.position.x = xV + len + Math.sign(len) * (1.6 * halfW(d) + 0.04);
    };
    place(windPush, tWind, 3.28, wl);
    place(damperPush, tPush, 3.07, tl);
    place(speedArrow, tSpeed, 0.26, vl);
  };

  const apply = (): void => {
    const th = K.thOf(tm);
    K.stateAt(sol, th, st);
    if (stage === 0) apply0(Math.cos(th));
    else applyRoom();
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    for (const o of stage0Objs) o.visible = stage === 0;
    room.visible = stage >= 1;
    windFlow.visible = stage === 0;
    sideForceL.grp.visible = sideForceR.grp.visible = stage === 0;
    windPush.grp.visible = damperPush.grp.visible = speedArrow.grp.visible = false;
    for (const d of tagDefs) d.wrap.visible = d.stage === stage;
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
    if ((geo.boundingSphere?.radius ?? 1) < 0.05) m.castShadow = false;
  });
  // 가늘고 고정된 표시(틀·띠·표시·세모)는 그림자를 만들지 않는다(벽에 점무늬가 생김)
  for (const o of [gaugeL, gaugeR, bandL, bandR, ...tickL, ...tickR, pointerL, pointerR]) o.castShadow = false;
  setStage(0);

  // ───────────── 조작과 notes ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    const f = sol.f;
    out.push({ label: '추의 박자(묶은 건물 = 100%)', value: `${tune}%` });
    out.push({ label: '매단 줄의 길이(100%일 때 = 100%)', value: `${(100 / (f * f)).toFixed(0)}%` });
    if (manual) out.push({ label: '모습', value: '새 박자로 일정해진 모습' });
    if (stage === 0) {
      out.push({ label: '묶은 건물의 흔들림', value: '100%(비교 기준)' });
      out.push({ label: '추가 움직이는 건물의 흔들림', value: `${((100 * sol.absX) / K.A0).toFixed(1)}%` });
    } else if (stage === 1) {
      out.push({ label: '추가 건물보다 늦은 정도(건물에서 본 위치)', value: `${((100 * sol.phiDeg) / 360).toFixed(0)}% 박자` });
      out.push({ label: '완충기에서 열이 나는 정도', value: st.heat < 0.05 ? '적음' : '있음' });
    } else {
      const w = st.T * st.xv;
      out.push({ label: '건물의 에너지', value: w < -1e-6 ? '추 쪽으로 옮겨 가는 중' : w > 1e-6 ? '일부 돌아오는 중' : '바뀌는 순간' });
      out.push({ label: '한 번 흔들릴 때 줄어든 에너지', value: '완충기에서 열로 바뀜(건물도 일부)' });
      out.push({ label: '바람 에너지 중 완충기의 열', value: `${(100 * sol.heatFrac).toFixed(0)}%` });
    }
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '같은 바람이어도 추를 묶은 건물은 크게 흔들려요. 추가 움직이면 건물의 에너지 일부가 추로 옮겨 가고 완충기에서 열로 바뀌어요. 건물을 멈춰 세우는 것이 아니라 흔들림을 작게 만들어요.'
          : stage === 1
            ? '줄이 길면 추가 천천히, 짧으면 빨리 흔들려요. 100%에서는 건물에서 본 추의 위치가 4분의 1박자 늦어요. 완충기는 추와 건물 사이의 빠른 움직임을 막으며 열을 내요.'
            : '건물과 힘이 반대로 움직이면 건물의 에너지가 추 쪽으로 가요. 같은 쪽이면 잠깐 돌아올 수도 있어요. 한 번 흔들리는 동안을 모두 더하면 완충기가 에너지를 빼내요.'
    });
    out.push({
      label: '메모',
      value: '두 건물의 흔들림과 추의 움직임을 크게 과장했고, 실제보다 빠르거나 느릴 수 있어요. 추의 무게비 5%와 박자는 모형 값이에요. 두 건물의 전체 무게, 건물의 성질과 바람은 같아요.'
    });
    out.push({
      label: '메모',
      value: '소용돌이가 만드는 옆 힘을 일정한 박자로 단순하게 바꿨어요. 바람의 방향이 좌우로 바뀌는 것은 아니에요. 평균 바람에 휘는 부분은 뺐어요.'
    });
    out.push({
      label: '메모',
      value: '짧고 갑자기 바뀌는 지진에서는 추가 충분히 움직일 시간이 없어 효과가 작을 수 있어요. 지진의 움직임은 바람의 사인 힘과 달라서 이 숫자를 쓰면 안 돼요.'
    });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '층의 높이는 그대로 두고 건물 위쪽일수록 더 크게 휘게 했어요. 묶은 추는 건물과 함께 움직여요. 작은 추와 건물의 비율은 실제와 달라요.'
          : stage === 1
            ? '작은 흔들림의 식으로 크게 과장한 모습을 그렸어요. 네 줄이 나란히 기울고, 줄의 길이를 지키려고 추가 조금 올라가요. 완충기의 앞쪽을 잘랐어요.'
            : '빨간 화살표는 매다는 줄과 완충기가 건물에 주는 옆 힘을 더한 것이에요. 남색과 빨간색은 같은 배율이고 초록색은 빠르기라서 배율이 달라요. 이 모형에서 힘은 빠르기와 늘 정확히 반대인 것은 아니에요.'
    });
    return out;
  };

  const views = [
    { pos: [0.25, 2.1, 5.1] as [number, number, number], target: [0, 1.66, 0] as [number, number, number] },
    { pos: [0.25, 2.0, 4.9] as [number, number, number], target: [0, 1.74, 0] as [number, number, number] },
    { pos: [0.1, 1.95, 5.05] as [number, number, number], target: [0, 1.74, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'compare', label: '두 건물 비교', hint: '같은 바람에서 지붕 위의 흔들린 폭을 비교하세요. 추의 박자를 100%에서 바꾸면 어떻게 되나요?', view: views[0]! },
      { id: 'room', label: '추와 완충기', hint: '건물이 가운데를 지날 때 추는 어디에 있나요? 추가 빨리 움직일 때 완충기의 색을 보세요.', view: views[1]! },
      { id: 'force', label: '늦은 추의 힘', hint: '100%에서 빨간 힘과 초록 빠르기의 방향을 비교하세요. 늘 반대인 것은 아니에요.', view: views[2]! }
    ],
    setStage,
    controls: [{ id: 'tune', label: '박자 맞춤(추의 박자, 건물 = 100)', min: 80, max: 120, step: 5, value: 100, unit: '%' }],
    presets: [
      { label: '느리게', values: { tune: 80 } },
      { label: '맞추기', values: { tune: 100 } },
      { label: '빠르게', values: { tune: 120 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'tune') return;
      tune = Math.max(80, Math.min(120, Math.round(value)));
      sol = K.solve(tune / 100);
      manual = true;
      apply();
    },
    resetControls(): void {
      tune = 100;
      sol = K.solve(1);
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
      room.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
      bigMass.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
