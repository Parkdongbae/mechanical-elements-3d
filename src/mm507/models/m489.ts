// 489 수직 날개 외륜 — 팔 b 넷의 핀마다 크랭크 c 가 붙고, 크랭크 끝은 고정 편심 e 위를 도는
// 고리 d 의 팔에 이어진다. 편심 거리 = 크랭크 길이(0.24) 라 평행사변형을 이루어
// 바퀴가 돌아도 날개판 a 넷이 늘 세로로 선다(물에 칼날처럼 들어가고 나온다).
// 시간표는 θ 하나뿐, 나머지는 핀 이음의 기하. 설계표 docs/mm507-sheets/489.md
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, markPin, rotArrow, setMM, tag } from '../kit';
import { circlePath, extrude, merge, mesh, shapeFrom, TAU, type V2 } from '../../models/parts/geom';
import { brass, castIron, darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';

const DEG = Math.PI / 180;
const OX = -0.12, OY = 1.75; // 축 중심 O
const EX = 0.12, EY = 1.75; // 편심 중심 E(오른쪽으로 0.24)
const R = 0.948; // 핀 원 반지름(팔 끝 = 고리 팔 끝)
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const frac = (x: number): number => x - Math.floor(x);

/** 상자(x0~x1, y0~y1, z0~z1) */
function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

/** 축이 z 인 원기둥(z0 ~ z1) */
function cylZ(r: number, z0: number, z1: number, seg = 64): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 축이 x 인 원기둥(x0 ~ x1) */
function cylX(r: number, x0: number, x1: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, x1 - x0, 24);
  g.rotateZ(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** +x 또는 −x 끝을 향한 원뿔(xTip = 끝 x) */
function coneX(r: number, h: number, xTip: number): THREE.BufferGeometry {
  const c = new THREE.ConeGeometry(r, h, 24);
  c.rotateZ(xTip > 0 ? -Math.PI / 2 : Math.PI / 2);
  c.translate(xTip - Math.sign(xTip) * (h / 2), 0, 0);
  return c;
}

/** 화살표 겉모습 — layer 1, noAO(이름표·강조 토글 대상) */
function markArrow(o: THREE.Object3D): void {
  o.traverse((c) => {
    c.layers.set(1);
    c.userData.noAO = true;
  });
}

/** 맑은 물 — 흰 광택 없이 색만(m466 과 같은 방식) */
function clearGlass(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

/** 물속 부품·점을 물보다 나중에 한 번 더 그린다 — 본 메시는 불투명 그대로 두고 같은 모양 Over 를 더함(점은 본 메시를 나중에) */
function crispInWater(root: THREE.Object3D, names: string[]): void {
  const found = new Set<THREE.Mesh>();
  root.traverse((o) => {
    if (!names.includes(o.name)) return;
    o.traverse((c) => {
      if ((c as THREE.Mesh).isMesh === true) found.add(c as THREE.Mesh);
    });
  });
  for (const m of found) {
    const mat = m.material as THREE.Material;
    if (/dot/i.test(m.name)) {
      mat.transparent = true;
      m.renderOrder = 3;
      continue;
    }
    const over = mat.clone();
    over.transparent = true;
    let twin: THREE.Mesh;
    if (m instanceof THREE.InstancedMesh) {
      const im = new THREE.InstancedMesh(m.geometry, over, m.count);
      im.instanceMatrix = m.instanceMatrix; // 본 메시와 같은 자리표
      im.frustumCulled = false;
      twin = im;
    } else twin = new THREE.Mesh(m.geometry, over);
    twin.name = `${m.name}Over`;
    twin.receiveShadow = true;
    twin.renderOrder = 3;
    setMM(twin, { kind: 'flow' }); // 겹쳐 그리기 — 검사·지시선에서 뺀다
    m.add(twin);
  }
}

/** 물 점 X(u):바퀴 앞 0.40 → 날개판에서 가속 → 바퀴 뒤 0.68 (설계표 동작 4) */
function waterX(u: number): number {
  if (u < 2.95) return -1.9 + 0.4 * u;
  if (u < 5.2241) return -0.72 + 1.714286 * (Math.exp(0.2333333 * (u - 2.95)) - 1);
  return 0.48 + 0.68 * (u - 5.2241);
}

interface St489 {
  theta: number; // 팔 b 각 = 고리 d 각
  px: number[]; // P_k x
  py: number[]; // P_k y
  gamma: number[]; // 크랭크 각 γ_k
  dots: THREE.Vector3[]; // 물 점 56
  stones: number[]; // 바닥 돌 x 5
}

/** state489(t) — 결정적. θ 하나만 시간표, P·Q·γ 는 핀 이음 기하 */
function state489(t: number): St489 {
  const theta = 45 * DEG + 45 * DEG * t;
  const px: number[] = [];
  const py: number[] = [];
  const gamma: number[] = [];
  for (let k = 0; k < 4; k++) {
    const a = theta + 90 * DEG * k;
    const Px = OX + R * Math.cos(a);
    const Py = OY + R * Math.sin(a);
    const Qx = EX + R * Math.cos(a); // θ_d = θ (평행사변형)
    const Qy = EY + R * Math.sin(a);
    px.push(Px);
    py.push(Py);
    gamma.push(Math.atan2(Qy - Py, Qx - Px)); // 모델 식대로 계산(값은 0)
  }
  const dots: THREE.Vector3[] = [];
  // 밀리는 줄 세 개(y 0.48·0.66·0.84) — 바퀴를 지나며 0.40 → 0.68 로 빨라짐
  for (let k = 0; k < 3; k++) {
    for (let j = 0; j < 14; j++) {
      const u = 7.3124 * frac(j / 14 + k / 42 + t / 7.3124);
      dots.push(v3(waterX(u), 0.48 + 0.18 * k, 0.70));
    }
  }
  // 깊은 줄(y 0.30) — 날개판이 닿지 않아 늘 0.40
  for (let j = 0; j < 14; j++) {
    dots.push(v3(-1.9 + 3.8 * frac(j / 14 + (0.4 * t) / 3.8), 0.30, 0.70));
  }
  // 바닥 돌 다섯 — 물과 같은 빠르기 0.40 로 뒤로
  const stones: number[] = [];
  for (let j = 0; j < 5; j++) stones.push(-1.85 + 3.7 * frac(j / 5 + (0.4 * t) / 3.7));
  return { theta, px, py, gamma, dots, stones };
}

export default function buildM489(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 뒤 축받이(뒤판에 붙음) ──
  const backBearing = mesh(merge([cylZ(0.24, -0.3, -0.25), cylZ(0.17, -0.26, -0.12)]), castIron());
  backBearing.name = 'backBearing';
  backBearing.position.set(OX, OY, 0);
  g.add(backBearing);

  // ── 바퀴 묶음(위치 O, rotation.z = θ) ──
  const wheel = new THREE.Group();
  wheel.name = 'wheel';
  wheel.position.set(OX, OY, 0);
  g.add(wheel);

  const shaft = mesh(cylZ(0.11, -0.28, 0.67), steel());
  shaft.name = 'shaft';
  const shaftMark = mesh(boxGeo(-0.085, 0.085, -0.012, 0.012, 0.668, 0.678), paint(0xd8261c));
  shaftMark.name = 'shaftMark';
  const hub = mesh(cylZ(0.19, 0.16, 0.35), darkSteel());
  hub.name = 'hub';
  const thrustRing = mesh(cylZ(0.15, -0.118, 0.162), brass());
  thrustRing.name = 'thrustRing';
  wheel.add(shaft, shaftMark, hub, thrustRing);

  // 팔 b 넷(끝이 네모, 핀 구멍 0.037) — 구멍 자리에 검사 표식
  const armShape = shapeFrom([
    [0.1, -0.08],
    [1.02, -0.08],
    [1.02, 0.08],
    [0.1, 0.08]
  ]);
  armShape.holes.push(circlePath(R, 0, 0.037));
  const armGeo = extrude(armShape, 0.06);
  for (let k = 0; k < 4; k++) {
    const arm = mesh(armGeo, wood(0x6b4a2e));
    arm.name = `armB${k}`;
    arm.rotation.z = 90 * DEG * k;
    arm.position.z = 0.31;
    wheel.add(arm);
    const pin = markPin(new THREE.Object3D());
    pin.name = `armPin${k}`;
    pin.position.set(R * Math.cos(90 * DEG * k), R * Math.sin(90 * DEG * k), 0.31);
    wheel.add(pin);
  }
  const shaftCenter = markPin(new THREE.Object3D());
  shaftCenter.name = 'shaftCenter';
  shaftCenter.position.set(0, 0, 0.31);
  wheel.add(shaftCenter);

  // ── 크랭크 c 윤곽(눈사람 꼴, 반시계) ──
  const crankPts: V2[] = [];
  for (let i = 0; i < 30; i++) {
    const a = (-145 + 10 * i) * DEG;
    crankPts.push([0.24 + 0.05 * Math.cos(a), 0.05 * Math.sin(a)]);
  }
  for (let i = 0; i < 32; i++) {
    const b = (25 + 10 * i) * DEG;
    crankPts.push([0.07 * Math.cos(b), 0.07 * Math.sin(b)]);
  }
  const crankGeo = extrude(shapeFrom(crankPts), 0.05);

  // ── 날개판 묶음 넷(장면에 직접, 위치 P_k, rotation.z = γ_k) ──
  const buckets: THREE.Group[] = [];
  for (let k = 0; k < 4; k++) {
    const b = new THREE.Group();
    b.name = `bucket${k}`;
    g.add(b);
    buckets.push(b);

    const plate = mesh(boxGeo(-0.03, 0.03, -0.46, 0.46, -0.1, 0.24), k === 0 ? paint(0xf28c28) : paint(0xd8432f));
    plate.name = `bucketPlate${k}`;
    const pin = mesh(cylZ(0.035, 0.2, 0.405), steel());
    pin.name = `bucketPin${k}`;
    const spA = mesh(cylZ(0.058, 0.238, 0.278), brass()); // 날개판과 팔 사이
    spA.name = `spacerA${k}`;
    const spB = mesh(cylZ(0.058, 0.342, 0.362), brass()); // 팔과 크랭크 사이
    spB.name = `spacerB${k}`;
    const crank = mesh(crankGeo, paint(0xf2c230));
    crank.name = `crank${k}`;
    crank.position.z = 0.385;
    const crankPin = mesh(cylZ(0.022, 0.37, 0.53), steel());
    crankPin.name = `crankPin${k}`;
    crankPin.position.x = 0.24;
    const crankCap = mesh(cylZ(0.036, 0.513, 0.533), darkSteel());
    crankCap.name = `crankCap${k}`;
    crankCap.position.x = 0.24;
    const pivotCap = mesh(cylZ(0.04, 0.408, 0.42), darkSteel());
    pivotCap.name = `pivotCap${k}`;
    b.add(plate, pin, spA, spB, crank, crankPin, crankCap, pivotCap);

    const eye = markPin(new THREE.Object3D());
    eye.name = `bucketEye${k}`;
    eye.position.set(0, 0, 0.31);
    const cEnd = markPin(new THREE.Object3D());
    cEnd.name = `crankEnd${k}`;
    cEnd.position.set(0.24, 0, 0.47);
    const cRoot = markPin(new THREE.Object3D());
    cRoot.name = `crankRoot${k}`;
    cRoot.position.set(0, 0, 0.47);
    b.add(eye, cEnd, cRoot);
  }

  // ── 고리 d(위치 E, rotation.z = θ_d) — 팔 넷 달린 파란 윤곽 ──
  const ringPts: V2[] = [];
  for (let k = 0; k < 4; k++) {
    const rot = 90 * DEG * k;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const rp = (x: number, y: number): V2 => [x * c - y * s, x * s + y * c];
    ringPts.push(rp(0.5857, -0.13));
    for (let i = 0; i < 19; i++) {
      const a = (-90 + 10 * i) * DEG;
      ringPts.push(rp(0.948 + 0.05 * Math.cos(a), 0.05 * Math.sin(a)));
    }
    ringPts.push(rp(0.5857, 0.13));
    for (let i = 0; i < 15; i++) {
      const b = (17 + 4 * i) * DEG;
      ringPts.push(rp(0.6 * Math.cos(b), 0.6 * Math.sin(b)));
    }
  }
  const ringShape = shapeFrom(ringPts);
  ringShape.holes.push(circlePath(0, 0, 0.443)); // 편심 구멍
  for (let k = 0; k < 4; k++) {
    ringShape.holes.push(circlePath(R * Math.cos(90 * DEG * k), R * Math.sin(90 * DEG * k), 0.024)); // 크랭크 핀 구멍
  }
  const ringPlate = mesh(extrude(ringShape, 0.08), paint(0x2f6db5));
  ringPlate.name = 'ringPlate';
  ringPlate.position.z = 0.47;
  const ringMark = mesh(boxGeo(0.48, 0.58, -0.012, 0.012, 0.508, 0.518), paint(0xffffff));
  ringMark.name = 'ringMark';
  const ringD = new THREE.Group();
  ringD.name = 'ringD';
  ringD.position.set(EX, EY, 0);
  ringD.add(ringPlate, ringMark);
  for (let k = 0; k < 4; k++) {
    const rp = markPin(new THREE.Object3D());
    rp.name = `ringPin${k}`;
    rp.position.set(R * Math.cos(90 * DEG * k), R * Math.sin(90 * DEG * k), 0.47);
    ringD.add(rp);
  }
  const ringCenter = markPin(new THREE.Object3D());
  ringCenter.name = 'ringCenter';
  ringCenter.position.set(0, 0, 0.31);
  ringD.add(ringCenter);
  g.add(ringD);

  // ── 편심 e(고정, 위치 E) — 원판 + 앞 턱(고리를 앞에서 막음) ──
  const discShape = new THREE.Shape();
  discShape.absarc(0, 0, 0.44, 0, TAU, false);
  discShape.closePath();
  discShape.holes.push(circlePath(-0.24, 0, 0.125)); // 축이 지나는 구멍(O 쪽)
  const disc = mesh(extrude(discShape, 0.091), paint(0x3f9a56));
  disc.name = 'eccDisc';
  disc.position.z = 0.4705;
  const flangeShape = new THREE.Shape();
  flangeShape.absarc(0, 0, 0.465, 0, TAU, false);
  flangeShape.closePath();
  flangeShape.holes.push(circlePath(-0.24, 0, 0.125));
  const flange = mesh(extrude(flangeShape, 0.022), paint(0x58b56f));
  flange.name = 'eccFlange';
  flange.position.z = 0.524;
  const eccentric = new THREE.Group();
  eccentric.name = 'eccentric';
  eccentric.position.set(EX, EY, 0);
  eccentric.add(disc, flange);
  g.add(eccentric);

  // ── 앞 받침(편심을 잡아 주는 축받이 통 + 반투명 기둥 + 밑판) ──
  const fbShape = new THREE.Shape();
  fbShape.absarc(0, 0, 0.19, 0, TAU, false);
  fbShape.closePath();
  fbShape.holes.push(circlePath(0, 0, 0.115));
  const frontBearing = mesh(extrude(fbShape, 0.115), castIron());
  frontBearing.name = 'frontBearing';
  frontBearing.position.set(OX, OY, 0.5875);
  const postMat = paint(0x5f6f7f);
  postMat.transparent = true;
  postMat.opacity = 0.62;
  postMat.depthWrite = false;
  const frontPost = mesh(boxGeo(-0.175, -0.065, 0.22, 1.568, 0.565, 0.625), postMat);
  frontPost.renderOrder = 4; // 물속 부품을 겹쳐 그린 뒤에
  frontPost.name = 'frontPost';
  frontPost.castShadow = false;
  const postFoot = mesh(boxGeo(-0.34, 0.1, 0.18, 0.225, 0.47, 0.66), castIron());
  postFoot.name = 'postFoot';
  g.add(frontBearing, frontPost, postFoot);

  // ── 물(고정) ──
  const waterBody = mesh(boxGeo(-1.95, 1.95, 0.185, 0.998, -0.299, 0.775), clearGlass(0x2f8fe0, 0.5));
  waterBody.name = 'waterBody';
  waterBody.castShadow = false;
  setMM(waterBody, { kind: 'flow' }); // 잠기는 날개판과 겹쳐 보이는 것이 정상(m487 과 같은 방식)
  // 물 면 테두리: 앞쪽 줄 + 양옆 줄(뒤판까지 이어져 붙음)
  const waterLine = mesh(
    merge([
      boxGeo(-1.95, 1.95, 0.99, 1.006, 0.77, 0.784),
      boxGeo(-1.956, -1.944, 0.99, 1.006, -0.302, 0.784),
      boxGeo(1.944, 1.956, 0.99, 1.006, -0.302, 0.784)
    ]),
    paint(0x1f6fd0)
  );
  waterLine.name = 'waterLine';
  waterLine.castShadow = false;
  g.add(waterBody, waterLine);

  // ── 물 점 56 · 바닥 돌 5(flow 표식) ──
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.024, 12, 10), glow(0xeaf8ff, 0.8), 56);
  dots.name = 'waterDots';
  dots.castShadow = false;
  dots.userData.noAO = true;
  dots.frustumCulled = false;
  setMM(dots, { kind: 'flow' });
  const bedStones = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 16, 12), paint(0x5a5f66), 5);
  bedStones.name = 'bedStones';
  bedStones.frustumCulled = false;
  setMM(bedStones, { kind: 'flow' });
  g.add(dots, bedStones);

  // ── 화살표: 물을 미는 방향(초록) · 배가 가는 방향(빨강) · 회전(반시계) ──
  const pushGeo = merge([cylX(0.018, 1.1, 1.6), coneX(0.05, 0.14, 1.74)]);
  pushGeo.translate(0, 0.57, 0.74);
  const pushArrow = mesh(pushGeo, glow(0x1fa35a, 0.9));
  pushArrow.name = 'pushArrow';
  pushArrow.castShadow = false;
  setMM(pushArrow, { kind: 'flow' });
  markArrow(pushArrow);
  const shipGeo = merge([cylX(0.02, -1.7, -1.3), coneX(0.055, 0.14, -1.84)]);
  shipGeo.translate(0, 1.2, 0.1);
  const shipArrow = mesh(shipGeo, glow(0xd8362f, 0.85));
  shipArrow.name = 'shipArrow';
  shipArrow.castShadow = false;
  setMM(shipArrow, { kind: 'arrow' });
  markArrow(shipArrow);
  g.add(pushArrow, shipArrow);
  const rot = rotArrow(0.16, true);
  rot.name = 'rotArrow';
  rot.position.set(OX, OY, 0.72);
  g.add(rot);

  // ── a·b·c 지시선이 닿는 얇은 점 — 넷 가운데 지금 이름표 쪽에 온 부품 위에 놓아 지시선이 바퀴를 가로지르지 않게 ──
  const leadMarks = new THREE.Group();
  leadMarks.name = 'leadMarks';
  const leadMark = (name: string, z: number, mat: THREE.Material): THREE.Mesh => {
    const m = mesh(cylZ(0.008, z - 0.001, z + 0.0004, 16), mat);
    m.name = name;
    leadMarks.add(m);
    return m;
  };
  const markA = leadMark('leadA', 0.24, paint(0xd8432f));
  const markB = leadMark('leadB', 0.34, wood(0x6b4a2e));
  const markC = leadMark('leadC', 0.41, paint(0xf2c230));
  g.add(leadMarks);

  // ── 이름표 8(이름표 표 그대로, leaderTo 로 대상 지정) ──
  g.add(
    leaderTo(tag('a 날개판', v3(-1.55, 2.85, 0.5)), 'leadA'),
    leaderTo(tag('b 팔', v3(-1.65, 2.2, 0.5)), 'leadB'),
    leaderTo(tag('c 크랭크', v3(1.6, 2.75, 0.5)), 'leadC'),
    leaderTo(tag('d 고리', v3(1.65, 2.1, 0.5)), 'ringPlate'),
    leaderTo(tag('e 고정 편심', v3(1.68, 1.55, 0.5)), 'eccFlange'),
    leaderTo(tag('축', v3(-1.7, 1.62, 0.5)), 'shaftMark'),
    leaderTo(tag('받침 기둥', v3(0.95, 0.36, 0.8)), 'frontPost'),
    leaderTo(tag('바닷물', v3(-1.55, 0.6, 0.8)), 'waterLine')
  );

  crispInWater(g, ['wheel', 'bucket0', 'bucket1', 'bucket2', 'bucket3', 'ringD', 'postFoot', 'bedStones', 'waterDots']);

  // ── 자세: 시간 t 만의 결정적 함수(누적 없음) ──
  const mtx = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const one = v3(1, 1, 1);
  const stoneScale = v3(1.3, 0.6, 0.8);
  let st = state489(0);
  const apply = (): void => {
    st = state489(t);
    wheel.rotation.z = st.theta;
    ringD.rotation.z = st.theta; // θ_d = θ
    for (let k = 0; k < 4; k++) {
      buckets[k]!.position.set(st.px[k]!, st.py[k]!, 0);
      buckets[k]!.rotation.z = st.gamma[k]!;
      // 팔 각(0 ~ 360°)이 105° ~ 195° 인 것 = 왼쪽(a·b), 30° ~ 120° 인 것 = 위쪽(c, 고리 팔에 가리지 않는 자리)
      const a = st.theta + 90 * DEG * k;
      const deg = frac(a / TAU) * 360;
      if (deg >= 105 && deg < 195) {
        markA.position.set(st.px[k]!, st.py[k]! + 0.4, 0);
        markB.position.set(OX + 1.0 * Math.cos(a) - 0.06 * Math.sin(a), OY + 1.0 * Math.sin(a) + 0.06 * Math.cos(a), 0);
      }
      if (deg >= 30 && deg < 120) markC.position.set(st.px[k]! + 0.12, st.py[k]!, 0);
    }
    st.dots.forEach((d, i) => {
      mtx.compose(d, quat, one);
      dots.setMatrixAt(i, mtx);
    });
    dots.instanceMatrix.needsUpdate = true;
    st.stones.forEach((x, j) => {
      mtx.compose(v3(x, 0.215, 0.38), quat, stoneScale);
      bedStones.setMatrixAt(j, mtx);
    });
    bedStones.instanceMatrix.needsUpdate = true;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.22, 2.05, 5.22], target: [0.0, 1.68, 0.25] },
    notes: () => [
      { label: '팔 b 의 각', value: `${((st.theta / DEG) % 360).toFixed(0)}°` },
      { label: '고리 d 의 각', value: `${((st.theta / DEG) % 360).toFixed(0)}° (팔과 같음)` },
      { label: '날개판 기울기', value: `${Math.abs(st.gamma[0]! / DEG).toFixed(1)}° (늘 곧음)` },
      {
        label: '메모',
        value:
          '고정 편심 e 의 중심은 축에서 옆으로 비켜 있고, 그 거리가 크랭크 c 의 길이와 같다. 그래서 축·편심 중심·크랭크 두 핀이 늘 평행사변형을 이루어 크랭크가 기울지 않고, 크랭크에 굳게 붙은 날개판 a 도 늘 곧게 선다'
      },
      {
        label: '메모',
        value: '날개판은 물에 칼날처럼 가장자리부터 들어가고 나와 물을 퍼 올리지 않고(487번과 비교), 물속에서는 곧게 서서 물을 뒤로 민다. 배는 왼쪽으로 간다'
      }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
