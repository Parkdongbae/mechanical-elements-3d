// 064 옆으로도 가는 바퀴 — 바퀴 둘레에 45° 로 기운 롤러 열 개가 달려 있다. 바닥에 닿은 롤러는 축에 수직인 쪽으로 저절로 구르고,
// 바닥은 바퀴를 주로 롤러 축 방향으로 민다. 네 바퀴의 회전 방향과 빠르기를 바꿔 차를 앞·옆·비스듬히 보내거나 제자리에서 돌린다.
// 설계표 docs/modern100-sheets/064.md · 식은 kit/k064.ts. 모든 움직임은 시각 t 만의 닫힌 식(T = 14.4 초, 조작 없음).
// 좌표: 차의 앞 +x, 위 +y, 오른쪽 +z. 그룹 차례 car(위치 (X, 0, Z), rotation.y = ψ) → wheelStill(바퀴 중심) → spin(rotation.z = −φ) → rollerHolder(rotation.z = β_j) → rollerTilt → 롤러.
// 크기: 길이 약 90cm 의 작은 운반차로 보면 1단위 ≈ 50cm(특정 제품이 아님). 움직임은 천천히 한 동작씩 보이게 했다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, plastic, steel } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, shapeFrom, stadiumShape, tint } from '../../models/parts/geom';
import { boxGeo, cylGeo, named, rboxGeo } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k064';

const PI = Math.PI;
const DEG = K.DEG;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const RED = 0xe03a2e;
const GREEN = 0x0f8a3c;
const TEAL = 0x12958f;
const SKY = 0x55b9e8;
const YELLOW = 0xf2b619;
const ROLLER_BODY = 0x3a4450;
const ROLLER_ACTIVE = 0xf2c94c;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const SQ2 = Math.SQRT2;

/** 지시선이 닿는 자리: 부품 면 위의 보이지 않는 작은 삼각형 */
function tip(parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  parent.add(m);
  return m;
}

// ───────────── 롤러 하나: 윤곽을 둘레 40칸으로 돌린다. 마주 보는 두 곳의 4칸씩은 흰색 무늬 ─────────────
function rollerGeo(body: number): THREE.BufferGeometry {
  const lg = lathe(K.rollerProfile(), 40);
  const g = lg.index ? lg.toNonIndexed() : lg;
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const cb = new THREE.Color(body);
  const cw = new THREE.Color(0xffffff);
  for (let t = 0; t + 2 < pos.count; t += 3) {
    let cx = 0;
    let cz = 0;
    for (let k = 0; k < 3; k++) {
      cx += pos.getX(t + k);
      cz += pos.getZ(t + k);
    }
    let ph = Math.atan2(cx, cz); // LatheGeometry: x = r sin φ, z = r cos φ
    if (ph < 0) ph += 2 * PI;
    const seg = Math.floor(ph / ((2 * PI) / 40));
    const white = seg < 4 || (seg >= 20 && seg < 24);
    const c = white ? cw : cb;
    for (let k = 0; k < 3; k++) {
      col[(t + k) * 3] = c.r;
      col[(t + k) * 3 + 1] = c.g;
      col[(t + k) * 3 + 2] = c.b;
    }
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** 극좌표(바퀴 로컬): 바닥 쪽에서 +x 쪽으로 잰 각 θ, 반지름 r → (x, y) */
const polar = (r: number, th: number): [number, number] => [r * Math.sin(th), -r * Math.cos(th)];

/** 옆판: 원판(r 0.03~0.185)과 팔 10개. sp = +1 이면 +z 판(z 0.128~0.150), −1 이면 −z 판. 팔은 β_j + sp·σ·27.484° 쪽이다 */
function plateGeo(sp: number, sg: number): THREE.BufferGeometry {
  const T = K.PLATE_Z1 - K.PLATE_Z0;
  const zc = (sp * (K.PLATE_Z0 + K.PLATE_Z1)) / 2;
  const parts: THREE.BufferGeometry[] = [];
  const disc = new THREE.Shape();
  disc.absarc(0, 0, 0.185, 0, 2 * PI, false);
  disc.holes.push(circlePath(0, 0, 0.03));
  parts.push(extrude(disc, T, 0, 48));
  for (let j = 0; j < K.NR; j++) {
    const th = 2 * K.TAU * j + sp * sg * K.ARM_ANG;
    const a = polar(0.17, th);
    const b = polar(0.3012, th);
    parts.push(extrude(stadiumShape(a[0], a[1], b[0], b[1], 0.015), T, 0, 12));
  }
  const geo = merge(parts);
  geo.translate(0, 0, zc);
  return geo;
}

/** 롤러 핀: 롤러 축 위에서 안쪽은 S = ±0.1387 에서 시작해 바깥쪽은 |z| = 0.145 까지. 바퀴의 롤러 열 개를 한 메시로 */
function pinsGeo(sg: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const len = K.PIN_S_END - K.S_END;
  const mid = (K.PIN_S_END + K.S_END) / 2;
  const yAxis = v3(0, 1, 0);
  for (let j = 0; j < K.NR; j++) {
    const b = 2 * K.TAU * j;
    const A = v3(Math.cos(b), Math.sin(b), sg).multiplyScalar(1 / SQ2);
    const P0 = v3(K.RC * Math.sin(b), -K.RC * Math.cos(b), 0);
    const q = new THREE.Quaternion().setFromUnitVectors(yAxis, A);
    for (const e of [1, -1]) {
      const cg = new THREE.CylinderGeometry(K.PIN_R, K.PIN_R, len, 12);
      cg.applyQuaternion(q);
      const c = P0.clone().addScaledVector(A, e * mid);
      cg.translate(c.x, c.y, c.z);
      parts.push(cg);
    }
  }
  return merge(parts);
}

// ───────────── 납작한 화살표(위에서 보아 세모) ─────────────
const HEADL = 0.09;
interface Flat {
  grp: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
}
function finishArrow(grp: THREE.Group, meshes: THREE.Mesh[]): void {
  for (const m of meshes) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 8;
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
}
function arrowMat(color: number): THREE.MeshStandardMaterial {
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  return m;
}
/** 로컬 +x 로 뻗는 납작한 화살표(줄기 폭 0.030, 화살촉 폭 0.09·길이 0.09, 두께 0.002. 두꺼우면 옆면이 겹쳐 끊겨 보인다) */
function makeFlat(color: number, name: string): Flat {
  const mat = arrowMat(color);
  const grp = named(new THREE.Group(), name);
  const sg = new THREE.BoxGeometry(1, 0.002, 0.03);
  sg.translate(0.5, 0, 0);
  const hg = extrude(shapeFrom([[HEADL, 0], [0, -0.045], [0, 0.045]]), 0.002, 0, 1);
  hg.rotateX(-PI / 2); // 위에서 보아 세모, 두께는 y
  const shaft = mesh(sg, mat);
  const head = mesh(hg, mat);
  grp.add(shaft, head);
  finishArrow(grp, [shaft, head]);
  grp.visible = false;
  return { grp, shaft, head };
}
/** 길이를 정한다. 짧으면 화살촉을 min(0.09, 길이·0.55)로 줄이고 0.05 이하는 숨긴다 */
function setFlat(a: Flat, len: number, on: boolean): void {
  const vis = on && len > 0.05;
  a.grp.visible = vis;
  if (!vis) return;
  const hl = Math.min(HEADL, len * 0.55);
  const s = hl / HEADL;
  a.head.scale.set(s, 1, s);
  a.head.position.x = len - hl;
  a.shaft.scale.x = Math.max(1e-4, len - hl);
}
/** 위치 (x, y, z), 방향 (dx, dz) 로 화살표를 놓는다(차 로컬이나 세계) */
function aimFlat(a: Flat, x: number, y: number, z: number, dx: number, dz: number): void {
  a.grp.position.set(x, y, z);
  a.grp.rotation.y = Math.atan2(-dz, dx);
}

/** 차를 돌리는 힘: 반지름 0.30, 110° 의 납작한 둥근 화살표. sign > 0 이 위에서 보아 반시계 */
function turnArrow(sign: number, color: number, name: string): THREE.Group {
  const r = 0.3;
  const hw = 0.015;
  const span = 110 * DEG;
  const headA = 0.1 / r;
  const n = 24;
  const outer: [number, number][] = [];
  const inner: [number, number][] = [];
  for (let k = 0; k <= n; k++) {
    const s = -span / 2 + ((span - headA) * k) / n;
    const th = sign * s;
    outer.push([(r + hw) * Math.cos(th), (r + hw) * Math.sin(th)]);
    inner.push([(r - hw) * Math.cos(th), (r - hw) * Math.sin(th)]);
  }
  const thB = sign * (span / 2 - headA);
  const thA = sign * (span / 2);
  const ribbon = extrude(shapeFrom([...outer, ...inner.reverse()]), 0.012, 0, 1);
  const head = extrude(
    shapeFrom([
      [(r + 0.06) * Math.cos(thB), (r + 0.06) * Math.sin(thB)],
      [r * Math.cos(thA), r * Math.sin(thA)],
      [(r - 0.06) * Math.cos(thB), (r - 0.06) * Math.sin(thB)]
    ]),
    0.012,
    0,
    1
  );
  const geo = merge([ribbon, head]);
  geo.rotateX(-PI / 2); // (x, y) → (x, −z): θ 가 늘면 위에서 보아 반시계
  const grp = named(new THREE.Group(), name);
  const m = mesh(geo, arrowMat(color));
  grp.add(m);
  finishArrow(grp, [m]);
  grp.visible = false;
  return grp;
}

export default function buildD064(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 4.0));

  // ───────────── 재질 ─────────────
  const matTray = paint(0x8b9aa5);
  const matMotor = paint(0x3f4a54);
  const matBattery = paint(0x3a4650);
  const matDeck = paint(0xe6ebef);
  const matPost = paint(0xb9c6cf);
  const matCargo = paint(0xe7bd67);
  const matMark = paint(YELLOW);
  const matAxle = steel();
  const matPin = paint(0xc9d2d8);
  const matCap = paint(0xd5dde2);
  const matRoller = plastic(0xffffff, { grain: false, roughness: 0.55 });
  matRoller.vertexColors = true;
  const matWheel = [paint(BLUE), paint(ORANGE)];
  const matPlate = [paint(0x77acde), paint(0xf1b66b)];
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);

  // ───────────── 바닥 타일(한 메시) ─────────────
  {
    const matTiles = plastic(0xffffff, { grain: false, roughness: 0.9 });
    matTiles.vertexColors = true;
    const cells: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 10; i++) {
      for (let j = 0; j < 9; j++) {
        cells.push(
          tint(boxGeo(-2 + 0.4 * i, -2 + 0.4 * (i + 1), K.YF - 0.02, K.YF, -1.8 + 0.4 * j, -1.8 + 0.4 * (j + 1)), (i + j) % 2 === 0 ? 0xc7d3db : 0xaebfca)
        );
      }
    }
    g.add(named(mesh(merge(cells), matTiles), 'floorTiles'));
  }

  // ───────────── 차 몸통 ─────────────
  const car = named(new THREE.Group(), 'car');
  g.add(car);
  car.add(named(mesh(rboxGeo(-0.86, 0.86, 0.32, 0.37, -0.37, 0.37, 0.05), matTray), 'carTray'));
  for (let i = 0; i < 4; i++) {
    const z0 = K.WZ[i]! > 0 ? 0.11 : -0.37;
    const z1 = K.WZ[i]! > 0 ? 0.37 : -0.11;
    const mg = merge([cylGeo('z', 0.11, z0, z1, K.WX[i]!, K.WY, 32), boxGeo(K.WX[i]! - 0.08, K.WX[i]! + 0.08, 0.37, 0.42, z0, z1)]);
    car.add(named(mesh(mg, matMotor), `motor${i}`));
  }
  car.add(named(mesh(boxGeo(-0.28, 0.28, 0.37, 0.55, -0.2, 0.2), matBattery), 'battery'));

  // 0단계: 윗판·기둥·짐·앞쪽 표시
  const deckG = named(new THREE.Group(), 'deckSet');
  car.add(deckG);
  deckG.add(named(mesh(rboxGeo(-0.86, 0.86, 0.7, 0.76, -0.37, 0.37, 0.05), matDeck), 'carDeck'));
  {
    const posts: THREE.BufferGeometry[] = [];
    for (const sx of [1, -1]) for (const sz of [1, -1]) posts.push(cylGeo('y', 0.025, 0.37, 0.7, sx * 0.8, sz * 0.32, 16));
    deckG.add(named(mesh(merge(posts), matPost), 'deckPosts'));
  }
  deckG.add(named(mesh(boxGeo(-0.35, 0.25, 0.76, 1.06, -0.24, 0.24), matCargo), 'cargo'));
  {
    const geo = extrude(shapeFrom([[0.84, 0], [0.64, 0.12], [0.64, -0.12]]), 0.006, 0, 1);
    geo.rotateX(-PI / 2);
    geo.translate(0, 0.763, 0);
    deckG.add(named(mesh(geo, matMark), 'frontMarkDeck'));
  }
  // 1단계: 밑판 위의 앞쪽 표시
  const trayMark = (() => {
    const geo = extrude(shapeFrom([[0.84, 0], [0.72, 0.09], [0.72, -0.09]]), 0.006, 0, 1);
    geo.rotateX(-PI / 2);
    geo.translate(0, 0.373, 0);
    return named(mesh(geo, matMark), 'frontMarkTray');
  })();
  car.add(trayMark);

  // ───────────── 바퀴 넷 ─────────────
  const wheelStill: THREE.Group[] = [];
  const spins: THREE.Group[] = [];
  /** [바퀴][롤러] 롤러 메시 */
  const rollers: THREE.Mesh[][] = [];
  const outerPlate: THREE.Mesh[] = [];
  const capMesh: THREE.Mesh[] = [];
  const geoDark = rollerGeo(ROLLER_BODY);
  const geoActive = rollerGeo(ROLLER_ACTIVE);
  const hubGeo = (() => {
    const p: [number, number][] = [[0.03, -0.128], [0.12, -0.128], [0.12, 0.128], [0.03, 0.128], [0.03, -0.128]];
    const geo = lathe(p, 48);
    geo.rotateX(PI / 2);
    return geo;
  })();
  const plateCache = new Map<string, THREE.BufferGeometry>();
  const pinCache = new Map<number, THREE.BufferGeometry>();
  const capGeo = [cylGeo('z', 0.055, 0.15, 0.16, 0, 0, 32), cylGeo('z', 0.055, -0.16, -0.15, 0, 0, 32)];
  const quat = new Map<number, THREE.Quaternion>();
  for (const sg of [1, -1]) quat.set(sg, new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), v3(1, 0, sg).multiplyScalar(1 / SQ2)));
  for (let i = 0; i < 4; i++) {
    const sg = K.SG[i]!;
    const right = K.WZ[i]! > 0;
    const ci = sg > 0 ? 0 : 1; // 파랑(σ +1) · 주황(σ −1)
    const ws = named(new THREE.Group(), `wheelStill${i}`);
    ws.position.set(K.WX[i]!, K.WY, K.WZ[i]!);
    car.add(ws);
    const sp = named(new THREE.Group(), `wheelSpin${i}`);
    ws.add(sp);
    wheelStill.push(ws);
    spins.push(sp);
    sp.add(named(mesh(hubGeo, matWheel[ci]!), `wheelHub${i}`));
    // 바퀴 굴대: 차 밑판 쪽(|z| 0.37)에서 바깥 옆판 면(|z| 0.150)까지
    const zIn = right ? -(K.WZ[i]! - 0.37) : -(K.WZ[i]! + 0.37);
    const zOut = right ? 0.15 : -0.15;
    sp.add(named(mesh(cylGeo('z', 0.03, Math.min(zIn, zOut), Math.max(zIn, zOut), 0, 0, 24), matAxle), `wheelAxle${i}`));
    for (const plus of [true, false]) {
      const key = `${plus ? 1 : -1}_${sg}`;
      let pg = plateCache.get(key);
      if (!pg) {
        pg = plateGeo(plus ? 1 : -1, sg);
        plateCache.set(key, pg);
      }
      const isOuter = plus === right;
      const pm = named(mesh(pg, matPlate[ci]!), isOuter ? `sidePlateOuter${i}` : `sidePlateInner${i}`);
      sp.add(pm);
      if (isOuter) outerPlate.push(pm);
    }
    let pn = pinCache.get(sg);
    if (!pn) {
      pn = pinsGeo(sg);
      pinCache.set(sg, pn);
    }
    sp.add(named(mesh(pn, matPin), `rollerPins${i}`));
    const cap = named(mesh(capGeo[right ? 0 : 1]!, matCap), `hubCap${i}`);
    sp.add(cap);
    capMesh.push(cap);
    const row: THREE.Mesh[] = [];
    for (let j = 0; j < K.NR; j++) {
      const holder = named(new THREE.Group(), `rollerHolder${i}_${j}`);
      holder.rotation.z = 2 * K.TAU * j;
      const tilt = named(new THREE.Group(), `rollerTilt${i}_${j}`);
      tilt.position.set(0, -K.RC, 0);
      tilt.quaternion.copy(quat.get(sg)!);
      const rm = named(mesh(geoDark, matRoller), `roller${i}_${j}`);
      tilt.add(rm);
      holder.add(tilt);
      sp.add(holder);
      row.push(rm);
    }
    rollers.push(row);
  }

  // ───────────── 화살표 ─────────────
  const groundA: Flat[] = [];
  const rollA: Flat[] = [];
  for (let i = 0; i < 4; i++) {
    groundA.push(makeFlat(RED, `groundForce${i}`));
    rollA.push(makeFlat(GREEN, `rollingWay${i}`));
    car.add(groundA[i]!.grp, rollA[i]!.grp);
  }
  const sumA = makeFlat(TEAL, 'sumForce');
  const turnCCW = turnArrow(1, TEAL, 'turnForceCCW');
  const turnCW = turnArrow(-1, TEAL, 'turnForceCW');
  turnCCW.position.set(0, 0.6, 0);
  turnCW.position.set(0, 0.6, 0);
  sumA.grp.position.set(0, 0.6, 0);
  car.add(sumA.grp, turnCCW, turnCW);
  const contactA = makeFlat(RED, 'contactForce');
  const freeA = makeFlat(SKY, 'freeRollWay0');
  const freeB = makeFlat(SKY, 'freeRollWay1');
  car.add(contactA.grp, freeA.grp, freeB.grp);

  // ───────────── 지시선이 닿는 자리 ─────────────
  tip(car, 'tipDeck', 0.4, 0.761, 0.1);
  tip(car, 'tipMarkDeck', 0.72, 0.767, 0);
  tip(car, 'tipMotor', -0.58, 0.631, -0.24);
  for (let i = 0; i < 4; i++) tip(wheelStill[i]!, `tipTop${i}`, 0, 0.305, 0);
  const tipActive = tip(wheelStill[3]!, 'tipActiveRoller', 0, -0.3, 0);
  const tipPinTop = tip(wheelStill[3]!, 'tipPinTop', 0, 0.3, 0.146);
  tip(wheelStill[3]!, 'tipHub', 0.07, 0.07, 0.129);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  const ps = K.newPose();
  const phi = new Float64Array(4);
  const uArr = new Float64Array(4);
  const uA = new Float64Array(4);
  const cts = [K.newContact(), K.newContact(), K.newContact(), K.newContact()];
  let activeJ = -1; // 2단계에서 노랑으로 바꾼 롤러(뒤 오른쪽 바퀴)
  let c3 = 0;
  let s3 = 0;
  const follow: [number, number, number] = [0, 0, 0];
  const w3: [number, number, number] = [0, 0, 0];
  const hp = [0, 0, 0];

  /** 차 로컬 점 → 세계 */
  const toW = (x: number, y: number, z: number): number[] => {
    hp[0] = ps.X + x * c3 + z * s3;
    hp[1] = y;
    hp[2] = ps.Z - x * s3 + z * c3;
    return hp;
  };

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  interface Lab {
    w: THREE.Group;
    stage: number;
    place: (w: THREE.Group) => void;
    show: () => boolean;
  }
  const labs: Lab[] = [];
  const addLab = (st: number, text: string, k: number, target: string | null, place: (w: THREE.Group) => void, show: () => boolean = () => true): void => {
    const wr = named(new THREE.Group(), `label${st}_${text}`);
    wr.add(leaderTo(tag(text, v3(0, 0, 0)), target === null ? noLeader : target));
    wr.scale.setScalar(k);
    tagRoot.add(wr);
    labs.push({ w: wr, stage: st, place, show });
  };
  const putR = (l: THREE.Group, x: number, y: number, z: number): void => {
    const p = toW(x, y, z);
    l.position.set(p[0]!, p[1]!, p[2]!);
  };

  // 화살표 끝의 세계 자리(힘 이름표가 쓴다)
  const gTip: [number, number, number] = [0, 0, 0];
  const sTip: [number, number, number] = [0, 0, 0];
  const cTip: [number, number, number] = [0, 0, 0];
  let contactOn = false;
  const fTip: [number, number, number] = [0, 0, 0];
  let forceOn = false; // 1·2단계에서 |uA3| > 0.8

  // 0단계
  addLab(0, '차 몸통', 0.65, 'tipDeck', (l) => l.position.set(ps.X, 1.2, ps.Z - 0.05));
  addLab(0, '비스듬한 롤러 바퀴', 0.65, 'tipTop3', (l) => putR(l, -0.58, 1.0, 0.61));
  addLab(0, '앞쪽 표시', 0.65, 'tipMarkDeck', (l) => putR(l, 0.95, 1.15, 0));
  // 1단계
  addLab(1, '앞 왼쪽 바퀴', 0.55, 'tipTop0', (l) => putR(l, 1.1, 0.5, -0.78));
  addLab(1, '앞 오른쪽 바퀴', 0.55, 'tipTop1', (l) => putR(l, 1.1, 0.5, 0.78));
  addLab(1, '뒤 왼쪽 바퀴', 0.55, 'tipTop2', (l) => putR(l, -1.1, 0.5, -0.78));
  addLab(1, '뒤 오른쪽 바퀴', 0.55, 'tipTop3', (l) => putR(l, -1.1, 0.5, 0.78));
  addLab(1, '모터', 0.55, 'tipMotor', (l) => putR(l, -1.08, 0.5, 0));
  // 1단계 힘 이름표: 표의 (dx, dz)(다리 L, 다리 안의 앞·뒤 e)
  const OFF_SUM = [
    [[-0.05, -0.07], [-0.05, -0.07]],
    [[0.16, 0], [-0.05, -0.07]],
    [[-0.05, -0.07], [0.16, 0]],
    [[0.03, 0.08], [0.03, 0.08]]
  ];
  const OFF_GRD = [
    [[0.26, 0], [-0.05, -0.07]],
    [[0.26, 0], [-0.05, -0.07]],
    [[-0.05, -0.07], [0.26, 0]],
    [[0.26, 0], [-0.18, -0.14]]
  ];
  const eNow = (): number => (ps.hm - 1.8 * ps.L > 0.9 ? 1 : 0);
  addLab(
    1,
    '바닥이 미는 힘',
    0.45,
    null,
    (l) => {
      const o = OFF_GRD[ps.L]![eNow()]!;
      l.position.set(gTip[0] + o[0]!, gTip[1] + 0.05, gTip[2] + o[1]!);
    },
    () => forceOn
  );
  addLab(
    1,
    '힘의 합',
    0.45,
    null,
    (l) => {
      const o = OFF_SUM[ps.L]![eNow()]!;
      l.position.set(sTip[0] + o[0]!, sTip[1] + 0.05, sTip[2] + o[1]!);
    },
    () => forceOn && ps.L < 3
  );
  addLab(
    1,
    '차를 돌리는 힘',
    0.45,
    null,
    (l) => {
      const o = OFF_SUM[3]![eNow()]!;
      l.position.set(ps.X + o[0]!, 0.65, ps.Z + o[1]!);
    },
    () => forceOn && ps.L === 3
  );
  // 2단계
  const wc = (): number[] => {
    putWheel3();
    return w3;
  };
  addLab(2, '바닥에 닿은 롤러', 0.26, 'tipActiveRoller', (l) => l.position.set(wc()[0]! - 0.28, 0.2, w3[2]! + 0.25));
  addLab(2, '바퀴 통', 0.26, 'tipHub', (l) => l.position.set(wc()[0]! - 0.36, 0.78, w3[2]! + 0.1));
  addLab(2, '롤러 핀', 0.26, 'tipPinTop', (l) => l.position.set(wc()[0]! - 0.1, 0.98, w3[2]! + 0.1));
  addLab(2, '저절로 구르는 쪽', 0.26, null, (l) => l.position.set(fTip[0]! + 0.17, 0.22, fTip[2]! + 0.02));
  addLab(
    2,
    '바닥이 미는 힘',
    0.22,
    null,
    (l) => {
      wc();
      const dx = cTip[0] - w3[0];
      const left = dx < 0;
      let z = cTip[2];
      if (ps.g < 0 && ps.L === 3 && z - w3[2] > 0) z += 0.03; // 돌기의 뒤 구간에서 끝이 바퀴 중심보다 +z 쪽이면
      l.position.set(cTip[0] + (left ? -0.16 : 0.1), left ? 0.29 : 0.2, left ? z : z + 0.06);
    },
    () => contactOn
  );

  function putWheel3(): void {
    const p = toW(K.WX[3]!, 0, K.WZ[3]!);
    w3[0] = p[0]!;
    w3[1] = 0;
    w3[2] = p[2]!;
  }

  // ───────────── 그리기 ─────────────
  const rollerOnTime = (): void => {
    for (let i = 0; i < 4; i++) {
      const row = rollers[i]!;
      for (let j = 0; j < K.NR; j++) row[j]!.rotation.y = K.rollerAngle(i, j, ps.hm);
    }
  };

  const apply = (): void => {
    K.pose(tm, ps);
    c3 = Math.cos(ps.psi);
    s3 = Math.sin(ps.psi);
    car.position.set(ps.X, 0, ps.Z);
    car.rotation.y = ps.psi;
    for (let i = 0; i < 4; i++) {
      phi[i] = K.wheelPhi(i, ps.hm);
      spins[i]!.rotation.z = -phi[i]!;
      K.contactOf(i, phi[i]!, cts[i]!);
      uArr[i] = K.uOf(i, ps.vx, ps.vz, ps.w);
      uA[i] = K.uOf(i, ps.ax, ps.az, ps.aps);
    }
    rollerOnTime();

    // 단계마다 보이는 것
    deckG.visible = stage === 0;
    trayMark.visible = stage === 1;
    const s1 = stage === 1;
    const s2 = stage === 2;
    outerPlate[3]!.visible = !s2;
    capMesh[3]!.visible = !s2;
    // 2단계: 뒤 오른쪽 바퀴의 닿은 롤러만 노랑(미리 만든 노랑 지오메트리로 바꿔 끼운다)
    const want = s2 ? cts[3]!.j : -1;
    if (want !== activeJ) {
      if (activeJ >= 0) rollers[3]![activeJ]!.geometry = geoDark;
      if (want >= 0) rollers[3]![want]!.geometry = geoActive;
      activeJ = want;
    }

    // 힘 화살표
    const c0 = cts[3]!;
    const fOn = Math.abs(uA[3]!) > 0.8;
    forceOn = (s1 || s2) && fOn;
    const dirS = Math.sign(uA[3]!);
    for (let i = 0; i < 4; i++) {
      const sg = K.SG[i]!;
      const on1 = s1 && Math.abs(uA[i]!) > 0.8;
      const gd = Math.sign(uA[i]!);
      aimFlat(groundA[i]!, K.WX[i]!, 0.215, K.WZ[i]!, gd / SQ2, (gd * sg) / SQ2);
      setFlat(groundA[i]!, 0.075 * Math.abs(uA[i]!), on1);
      const u = uArr[i]!;
      const lenR = (0.45 * Math.abs(u)) / 1.885;
      const dr = Math.sign(u);
      const half = lenR / 2;
      aimFlat(rollA[i]!, K.WX[i]! - dr * half, 0.22, K.WZ[i]! > 0 ? 0.88 : -1, dr, 0);
      setFlat(rollA[i]!, lenR, s1 && lenR >= 0.05);
    }
    // 힘의 합(앞·옆·비스듬히)과 차를 돌리는 힘
    const sumLen = 0.1 * Math.hypot(ps.ax, ps.az);
    const sumOn = s1 && fOn && ps.L < 3;
    const sl = Math.hypot(ps.ax, ps.az);
    aimFlat(sumA, 0, 0.6, 0, sl > 1e-9 ? ps.ax / sl : 1, sl > 1e-9 ? ps.az / sl : 0);
    setFlat(sumA, sumLen, sumOn);
    const turnOn = s1 && fOn && ps.L === 3;
    turnCCW.visible = turnOn && ps.aps > 0;
    turnCW.visible = turnOn && ps.aps < 0;
    // 이름표가 쓰는 화살표 끝의 세계 자리
    {
      const gl = 0.075 * Math.abs(uA[3]!);
      const sgn3 = K.SG[3]!;
      let p = toW(K.WX[3]! + (dirS * gl) / SQ2, 0.215, K.WZ[3]! + (dirS * sgn3 * gl) / SQ2);
      gTip[0] = p[0]!;
      gTip[1] = 0.215;
      gTip[2] = p[2]!;
      if (sl > 1e-9) {
        p = toW((ps.ax / sl) * sumLen, 0.6, (ps.az / sl) * sumLen);
        sTip[0] = p[0]!;
        sTip[1] = 0.6;
        sTip[2] = p[2]!;
      }
    }
    // 2단계: 닿은 점의 힘(빨강)과 저절로 구르는 쪽(하늘색)
    {
      const zc = c0.zc;
      const cx = K.WX[3]!;
      const cz = K.WZ[3]! + zc;
      const cl = 0.045 * Math.abs(uA[3]!);
      contactOn = s2 && fOn && cl > 0.05;
      aimFlat(contactA, cx, 0.207, cz, dirS / SQ2, dirS / SQ2);
      setFlat(contactA, cl, s2 && fOn);
      aimFlat(freeA, cx, 0.212, cz, -1 / SQ2, 1 / SQ2);
      aimFlat(freeB, cx, 0.212, cz, 1 / SQ2, -1 / SQ2);
      setFlat(freeA, 0.14, s2);
      setFlat(freeB, 0.14, s2);
      const q = toW(cx + 0.14 / SQ2, 0.212, cz - 0.14 / SQ2);
      fTip[0] = q[0]!;
      fTip[2] = q[2]!;
      const p = toW(cx + (dirS * cl) / SQ2, 0.207, cz + (dirS * cl) / SQ2);
      cTip[0] = p[0]!;
      cTip[1] = 0.207;
      cTip[2] = p[2]!;
    }
    // 2단계의 이름표 지시선 자리: 닿은 롤러와 위쪽 롤러 핀의 끝
    {
      const r0 = c0.r0;
      const s = Math.sin(r0);
      const c = Math.cos(r0);
      tipActive.position.set(K.RC * s - (0.0528 * c) / SQ2, -K.RC * c - (0.0528 * s) / SQ2, 0.0528 / SQ2);
      tipPinTop.position.set(-K.RC * s - 0.145 * c, K.RC * c - 0.145 * s, 0.146);
    }
    putWheel3();
    follow[0] = stage === 2 ? w3[0] : ps.X;
    follow[1] = 0;
    follow[2] = stage === 2 ? w3[2] : ps.Z;

    for (const l of labs) {
      const on = l.stage === stage && l.show();
      l.w.visible = on;
      if (on) l.place(l.w);
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true) return;
    if (m.geometry.boundingSphere === null) m.geometry.computeBoundingSphere();
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const word = (u: number): string => (u > 0.01 ? '앞으로' : u < -0.01 ? '뒤로' : '멈춤');
  const DIRS = [
    ['앞으로', '뒤로'],
    ['오른쪽으로', '왼쪽으로'],
    ['뒤 왼쪽으로', '앞 오른쪽으로'],
    ['시계 반대 방향', '시계 방향']
  ];
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '가는 쪽', value: ps.x > 0 && ps.x < 1.4 ? DIRS[ps.L]![ps.g > 0 ? 0 : 1]! : '멈춤' });
    if (stage >= 1) {
      out.push({ label: '앞 왼쪽 / 앞 오른쪽 바퀴', value: `${word(uArr[0]!)} / ${word(uArr[1]!)}` });
      out.push({ label: '뒤 왼쪽 / 뒤 오른쪽 바퀴', value: `${word(uArr[2]!)} / ${word(uArr[3]!)}` });
      const c = ps.c;
      out.push({
        label: '힘을 보이는 때',
        value: Math.abs(uA[3]!) <= 0.8 ? '빠르기를 거의 바꾸지 않음' : c - 1.8 * Math.floor(c / 1.8) < 0.9 ? '출발할 때' : '멈출 때'
      });
    }
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '바퀴 둘레의 비스듬한 롤러와 네 모터를 함께 쓰면, 차의 앞쪽을 돌리지 않고 다른 방향으로 갈 수 있어요.'
          : stage === 1
            ? '앞으로 출발할 때는 네 빨간 힘의 옆 몫이 지워져요. 오른쪽으로 출발할 때는 앞뒤 몫이 지워지고 오른쪽 몫이 남아요. 제자리에서 돌 때는 네 힘의 합이 0이어도 차를 돌려요. 멈출 때는 힘의 방향이 반대로 바뀌어요.'
            : '롤러는 축에 수직인 쪽으로 쉽게 굴러요. 그래서 롤러의 회전 마찰을 빼면, 바닥은 닿은 롤러의 축 쪽으로만 밀어요. 위쪽 롤러의 축은 바닥 쪽 롤러와 반대로 기울어 보여요.'
    });
    out.push({ label: '메모', value: '한 바퀴에는 롤러가 10개 있어요. 실제 롤러 수와 바퀴 모양은 제품마다 달라요. 닿은 롤러만 돌렸고, 공중의 롤러가 조금 도는 것은 뺐어요.' });
    out.push({ label: '메모', value: '같은 길에서 보통 바퀴보다 힘을 더 많이 잃을 수 있어요. 틈이나 턱, 거친 바닥에서는 떨리거나 미끄러질 수 있어요.' });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '출발하고 멈추는 움직임을 천천히 나누어 보여요. 바닥을 고르게 누르는 장치와 전지는 자세히 그리지 않았어요.'
          : stage === 1
            ? '빨간 화살표는 빠르기를 바꿀 때의 힘이에요. 마찰을 빼고 보면 일정한 빠르기에서는 힘의 합이 0이에요. 네 힘의 길이만 비교하고 돌기와 다른 움직임의 길이는 비교하지 마세요.'
            : '바깥 옆판을 뺐어요. 실제 롤러는 양쪽에서 받쳐요. 롤러가 차례로 바뀔 때 닿는 자리도 조금 움직이며 작은 미끄러짐이 생길 수 있어요.'
    });
    if (stage === 2) out.push({ label: '메모', value: '바닥에 닿은 롤러만 노란색으로 바꿨어요.' });
    return out;
  };

  const views = [
    { pos: [0.26, 2.95, 3.35] as [number, number, number], target: [0, 0.48, 0.02] as [number, number, number] },
    { pos: [0, 3.9, 2.0] as [number, number, number], target: [0, 0.3, 0.06] as [number, number, number] },
    { pos: [0.36, 1.0, 1.28] as [number, number, number], target: [0.02, 0.48, 0] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'look', label: '움직이는 차', hint: '차가 몸을 돌리지 않고 옆과 비스듬한 쪽으로 가는 것을 보세요. 마지막에는 제자리에서 돌아요.', view: views[0]! },
      { id: 'forces', label: '네 힘 더하기', hint: '초록은 바퀴가 구르는 쪽, 빨강은 바닥의 힘이에요. 빨간 힘을 더한 청록 화살표를 보세요.', view: views[1]! },
      { id: 'roller', label: '닿은 롤러', hint: '하늘색은 롤러가 저절로 구르는 쪽이에요. 출발하고 멈출 때 바닥은 롤러 축 쪽으로 밀어요.', view: views[2]! }
    ],
    setStage,
    notes,
    followPoint(): readonly [number, number, number] | null {
      return stage >= 1 ? follow : null;
    },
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
