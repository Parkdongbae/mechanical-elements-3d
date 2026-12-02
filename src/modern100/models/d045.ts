// 045 기차 바퀴의 원뿔 모양 — 한 축에 단단히 붙은 두 원뿔 바퀴가 레일 위를 구른다. 옆으로 쏠린 쪽은 큰 반지름, 반대쪽은 작은 반지름으로 굴러
// 축이 방향을 바꾸고 가운데로 돌아오며 조금씩 흔들린다. 굽은 길에서는 바깥으로 알맞게 쏠려 바깥 바퀴가 더 긴 길을 간다.
// 설계표 docs/modern100-sheets/045.md · 식은 kit/k045.ts. 자동 움직임은 시각 t 만의 닫힌 식(T = 10 초), 굽은 길의 쏠린 거리만 조작한다.
// 좌표: 오른쪽 +x, 위 +y, 앞 = −z. 그룹 차례 yaw(위치 (u, YR + h, 0), rotation.y = ψ) → tilt(rotation.z = φ) → spin(rotation.x, 바퀴와 축).
// 크기: 원뿔 기울기를 흔한 예(1/20)의 8배로 과장했고, 옆 이동·좌우 기울어짐·굽은 길도 크게 그렸다(하나의 배율이 아니다).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { darkSteel, glow, paint, plastic, wood } from '../../models/materials';
import { extrude, lathe, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k045';

const PI = Math.PI;
const DEG = PI / 180;
const BLUE = 0x2f7fd8;
const ORANGE = 0xf08c1e;
const RED = 0xe03a2e;
const GREEN = 0x2fae5a;
const PEACH = 0xf2c79b;
const PATH_BLUE = 0x27a5e8;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 굽은 길의 보이는 구간(설계표는 0.44 까지이나 그러면 바닥 끝(z −2.1)을 넘어서 0.40 으로 줄였다) */
const A_MIN = -0.22;
const A_MAX = 0.4;
const SP = K.LAMBDA / 10; // 곧은 길 침목 간격
const Z_START = -1.98;

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function makeTip(name: string, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}

/** 흐름·설명선 표시: 그림자·AO 없음, kind flow(지시선 대상에서 빠진다) */
function flowify<T extends THREE.Object3D>(o: T): T {
  o.traverse((c) => {
    c.userData.noAO = true;
    const m = c as THREE.Mesh;
    if (m.isMesh === true) {
      m.castShadow = false;
      m.receiveShadow = false;
    }
  });
  setMM(o, { kind: 'flow' });
  return o;
}

const basic = (color: number, depthTest = true): THREE.MeshBasicMaterial => {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, depthTest });
  m.toneMapped = false;
  if (!depthTest) m.depthWrite = false;
  return m;
};

/** +x 방향의 납작한 화살표(위에서 봐도 화살촉이 세모로 보임. 길이를 바꿔 쓴다). 깊이 검사를 끄고 나중에 그린다 */
function makeArrow(name: string, color: number): { grp: THREE.Group; set: (len: number) => void } {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const HEAD = 0.26;
  const sg = new THREE.BoxGeometry(1, 0.01, 0.045);
  sg.translate(0.5, 0, 0);
  const hg = new THREE.ConeGeometry(0.1, HEAD, 24);
  hg.rotateZ(-PI / 2);
  hg.scale(1, 0.06, 1);
  hg.translate(HEAD / 2, 0, 0);
  const shaft = named(mesh(sg, m), `${name}Shaft`);
  const head = named(mesh(hg, m), `${name}Head`);
  grp.add(shaft, head);
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
    const ms = o as THREE.Mesh;
    if (ms.isMesh === true) {
      ms.castShadow = false;
      ms.receiveShadow = false;
      ms.renderOrder = 8;
    }
  });
  setMM(grp, { kind: 'arrow' });
  const set = (len: number): void => {
    grp.visible = len > HEAD;
    if (len <= HEAD) return;
    shaft.scale.x = Math.max(0.001, len - HEAD);
    head.position.x = len - HEAD;
  };
  set(0);
  return { grp, set };
}

/** 레일 단면(중심 x = 0): 둥근 윗면(반지름 ρ, 중심 높이 YR), 머리 아래 y 0.50, 기둥 ±0.025, 받침 ±0.11(y 0.30~0.36). 닫힌 반시계 */
function railSection(): V2[] {
  const pts: V2[] = [
    [-0.11, 0.3],
    [0.11, 0.3],
    [0.11, 0.36],
    [0.025, 0.36],
    [0.025, 0.5],
    [K.RHO, 0.5],
    [K.RHO, K.YR]
  ];
  const n = 24;
  for (let i = 1; i < n; i++) pts.push([K.RHO * Math.cos((PI * i) / n), K.YR + K.RHO * Math.sin((PI * i) / n)]);
  pts.push([-K.RHO, K.YR], [-K.RHO, 0.5], [-0.025, 0.5], [-0.025, 0.36], [-0.11, 0.36]);
  return pts;
}

/** 곧은 레일 두 줄(z0 ~ z1) */
function straightRails(z0: number, z1: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const q of [1, -1]) {
    const g = extrude(shapeFrom(railSection()), z1 - z0, 0, 1);
    g.translate(q * K.C, 0, (z0 + z1) / 2);
    parts.push(g);
  }
  return merge(parts);
}

/** 단면 하나를 (x 만큼 옮겨) 얇은 판으로 */
function sectionPlates(xs: number[], thick: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const x of xs) {
    const g = extrude(shapeFrom(railSection().map(([a, b]) => [a + x, b] as V2)), thick, 0, 1);
    parts.push(g);
  }
  return merge(parts);
}

/** 굽은 레일 한 줄(중심 반지름 rc, 앵글 A_MIN ~ A_MAX). 돌림 중심은 (−RC, 0, 0) */
function curvedRail(rc: number): THREE.BufferGeometry {
  const sec = railSection().map(([a, b]) => [rc + a, b] as V2);
  const g = lathe([...sec, sec[0]!], 28, PI / 2 + A_MIN, A_MAX - A_MIN);
  g.translate(-K.RC, 0, 0);
  return g;
}

/** 폭이 있는 띠를 담을 정점 버퍼(구간 n, 정점 쌍 n + 1 개). 위에서 보인다 */
function stripGeo(n: number): THREE.BufferGeometry {
  const pos = new Float32Array((n + 1) * 6);
  const nor = new Float32Array((n + 1) * 6);
  for (let i = 0; i < (n + 1) * 2; i++) nor[i * 3 + 1] = 1;
  const idx: number[] = [];
  for (let k = 0; k < n; k++) idx.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 8);
  return geo;
}

/** 굽은 길 위의 점: 길의 가운데에서 잰 반지름 q, 각 a(앞이 +) */
const arcX = (q: number, a: number): number => -K.RC + q * Math.cos(a);
const arcZ = (q: number, a: number): number => -q * Math.sin(a);

/** 띠의 정점을 채운다: 반지름 q(폭 w), 각 0 ~ a1 를 n 구간으로 */
function fillArc(geo: THREE.BufferGeometry, n: number, q: number, w: number, y: number, a0: number, a1: number): void {
  const pa = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let k = 0; k <= n; k++) {
    const a = a0 + ((a1 - a0) * k) / n;
    pa.setXYZ(2 * k, arcX(q - w / 2, a), y, arcZ(q - w / 2, a));
    pa.setXYZ(2 * k + 1, arcX(q + w / 2, a), y, arcZ(q + w / 2, a));
  }
  pa.needsUpdate = true;
}

/**
 * 굽은 길 침목: 길이는 반지름 방향(x = q), 폭 0.20 은 접선 방향(z, 앞이 −z). 보이는 구간의 두 끝(방사선 a = A_MIN, A_MAX)에서 정확히 잘린 기둥.
 * 윗면·아랫면 6점과 옆면 6장(정점 36개)을 미리 만들고 값만 고쳐 쓴다.
 */
function makePrism(): THREE.BufferGeometry {
  const idx: number[] = [];
  for (let k = 1; k <= 4; k++) idx.push(0, k + 1, k, 6, 6 + k, 6 + k + 1);
  for (let i = 0; i < 6; i++) {
    const b = 12 + 4 * i;
    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(36 * 3), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(36 * 3), 3));
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(K.RC, 0.24, 0), 1.3);
  return geo;
}
const prismOut = new Float64Array(12);
const PR_Q0 = K.RC - 1.15;
const PR_Q1 = K.RC + 1.15;
/** 중심각 a 인 침목의 정점을 채운다. 보이는 구간 밖이면 false */
function fillPrism(geo: THREE.BufferGeometry, a: number): boolean {
  const tF = Math.tan(A_MAX - a);
  const tB = Math.tan(a - A_MIN);
  let qb = PR_Q1;
  if (tF < 0) qb = Math.min(qb, 0.1 / -tF);
  if (tB < 0) qb = Math.min(qb, 0.1 / -tB);
  if (qb - PR_Q0 < 1e-3) return false;
  const kF = tF > 1e-9 ? Math.min(qb, Math.max(PR_Q0, 0.1 / tF)) : (PR_Q0 + qb) / 2;
  const kB = tB > 1e-9 ? Math.min(qb, Math.max(PR_Q0, 0.1 / tB)) : (PR_Q0 + qb) / 2;
  const o = prismOut;
  o[0] = PR_Q0; o[1] = Math.max(-0.1, -PR_Q0 * tF);
  o[2] = kF; o[3] = Math.max(-0.1, -kF * tF);
  o[4] = qb; o[5] = Math.max(-0.1, -qb * tF);
  o[6] = qb; o[7] = Math.min(0.1, qb * tB);
  o[8] = kB; o[9] = Math.min(0.1, kB * tB);
  o[10] = PR_Q0; o[11] = Math.min(0.1, PR_Q0 * tB);
  const pa = geo.getAttribute('position') as THREE.BufferAttribute;
  const na = geo.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < 6; i++) {
    pa.setXYZ(i, o[2 * i]!, 0.3, o[2 * i + 1]!);
    na.setXYZ(i, 0, 1, 0);
    pa.setXYZ(6 + i, o[2 * i]!, 0.18, o[2 * i + 1]!);
    na.setXYZ(6 + i, 0, -1, 0);
    const j = (i + 1) % 6;
    const dx = o[2 * j]! - o[2 * i]!;
    const dz = o[2 * j + 1]! - o[2 * i + 1]!;
    const l = Math.hypot(dx, dz);
    const nx = l > 1e-9 ? dz / l : 1;
    const nz = l > 1e-9 ? -dx / l : 0;
    const b = 12 + 4 * i;
    pa.setXYZ(b, o[2 * i]!, 0.18, o[2 * i + 1]!);
    pa.setXYZ(b + 1, o[2 * i]!, 0.3, o[2 * i + 1]!);
    pa.setXYZ(b + 2, o[2 * j]!, 0.18, o[2 * j + 1]!);
    pa.setXYZ(b + 3, o[2 * j]!, 0.3, o[2 * j + 1]!);
    for (let k = 0; k < 4; k++) na.setXYZ(b + k, nx, 0, nz);
  }
  pa.needsUpdate = true;
  na.needsUpdate = true;
  return true;
}

export default function buildD045(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(3.4, 4.2));

  // ───────────── 재질 ─────────────
  const matCone = paint(0xaebdc8, { roughness: 0.45, metalness: 0.25 });
  const matMark = paint(0xf7f7f7, { roughness: 0.5, metalness: 0.1 });
  const matDisc = paint(0x8798a6, { roughness: 0.5, metalness: 0.25 });
  const matFlange = paint(0x12958f, { roughness: 0.45, metalness: 0.2 });
  const matAxle = darkSteel();
  const matBand = paint(0xd8362f, { roughness: 0.5, metalness: 0 });
  const matRail = paint(0x536979, { roughness: 0.45, metalness: 0.35 });
  const matSleeper = wood(0x966a43);
  const matCut = plastic(PEACH, { roughness: 0.8 });

  // ───────────── 단계 묶음 ─────────────
  const stG = [named(new THREE.Group(), 'stage0'), named(new THREE.Group(), 'stage1'), named(new THREE.Group(), 'stage2')];
  g.add(...stG);
  const noLeader = named(new THREE.Group(), 'noLeader');
  g.add(noLeader);

  // ═════════════ 바퀴 쌍(모든 단계) ═════════════
  const yaw = named(new THREE.Group(), 'yaw');
  const tilt = named(new THREE.Group(), 'tilt');
  const spin = named(new THREE.Group(), 'spin');
  g.add(yaw);
  yaw.add(tilt);
  tilt.add(spin);

  const AX = 1.22;
  spin.add(named(mesh(cylGeo('x', 0.07, -AX, AX, 0, 0, 32), matAxle), 'wheelAxle'));
  spin.add(named(mesh(cylGeo('x', 0.072, -0.006, 0.006, 0, 0, 32), matBand), 'axleMark'));

  const rA = K.R0 - K.GAMMA * (0.34 - K.S_W);
  const rB = K.R0 - K.GAMMA * (1.1 - K.S_W);
  const coneSec: V2[] = [
    [0.07, 0.34],
    [rA, 0.34],
    [rB, 1.1],
    [0.07, 1.1]
  ];
  const discSec: V2[] = [
    [0.07, 0.26],
    [0.3, 0.26],
    [0.3, 0.34],
    [0.07, 0.34]
  ];
  const flangeSec: V2[] = [
    [0.3, 0.26],
    [0.69, 0.26],
    [0.69, 0.34],
    [0.3, 0.34]
  ];
  /** 닫힌 [r, w] 단면을 돌려 만든 뒤 오른쪽은 rotateZ(−π/2), 왼쪽은 rotateZ(π/2) (로컬 +y 가 바퀴의 바깥쪽) */
  const turned = (sec: V2[], sgn: number, segs: number, phi0 = 0, phiLen = 2 * PI): THREE.BufferGeometry => {
    const geo = lathe([...sec, sec[0]!], segs, phi0, phiLen);
    geo.rotateZ(sgn > 0 ? -PI / 2 : PI / 2);
    return geo;
  };
  for (const [sgn, nm] of [
    [1, 'R'],
    [-1, 'L']
  ] as const) {
    spin.add(named(mesh(turned(coneSec, sgn, 93, 6 * DEG, 348 * DEG), matCone), `wheelCone${nm}`));
    spin.add(named(mesh(turned(coneSec, sgn, 4, -6 * DEG, 12 * DEG), matMark), `wheelMark${nm}`));
    spin.add(named(mesh(turned(discSec, sgn, 96), matDisc), `wheelDisc${nm}`));
    spin.add(named(mesh(turned(flangeSec, sgn, 96), matFlange), `flange${nm}`));
  }

  // 닿는 자리 표시(tilt 의 자식, 구름에는 돌지 않는다)
  const ringGeo = new THREE.TorusGeometry(1, 0.026, 10, 96);
  ringGeo.rotateY(PI / 2);
  const ringMatR = glow(ORANGE, 0.9);
  const ringMatL = glow(BLUE, 0.9);
  const ringR = flowify(named(new THREE.Mesh(ringGeo, ringMatR), 'contactRingR'));
  const ringL = flowify(named(new THREE.Mesh(ringGeo, ringMatL), 'contactRingL'));
  tilt.add(ringR, ringL);

  // 1단계: 반지름 막대(축의 중심에서 닿는 곳까지)
  const barGeo = new THREE.CylinderGeometry(0.014, 0.014, 1, 12);
  barGeo.translate(0, -0.5, 0);
  const mkBar = (color: number, name: string): THREE.Mesh => {
    const m = glow(color, 0.9);
    m.depthTest = false;
    m.depthWrite = false;
    const b = named(new THREE.Mesh(barGeo, m), name);
    b.renderOrder = 8;
    b.layers.set(1);
    b.userData.noAO = true;
    b.castShadow = false;
    b.receiveShadow = false;
    setMM(b, { kind: 'arrow' });
    return b;
  };
  const barR = mkBar(ORANGE, 'radiusBarR');
  const barL = mkBar(BLUE, 'radiusBarL');
  const barGroup = named(new THREE.Group(), 'radiusBars');
  barGroup.add(barR, barL);
  tilt.add(barGroup);

  // ═════════════ 곧은 선로(0·1단계) ═════════════
  interface Straight {
    grp: THREE.Group;
    sleepers: THREE.Mesh[];
    zEnd: number;
  }
  const sleeperGeo = boxGeo(-1.15, 1.15, 0.18, 0.3, -0.5, 0.5);
  const buildStraight = (st: number, zEnd: number): Straight => {
    const grp = named(new THREE.Group(), `straight${st}`);
    stG[st]!.add(grp);
    grp.add(named(mesh(straightRails(Z_START, zEnd), matRail), `rails${st}`));
    const sleepers: THREE.Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const s = named(mesh(sleeperGeo, matSleeper), `sleeper${st}_${i}`);
      grp.add(s);
      sleepers.push(s);
    }
    return { grp, sleepers, zEnd };
  };
  const str0 = buildStraight(0, 1.98);
  const str1 = buildStraight(1, 0.13);
  // 1단계: 레일의 자른 앞면(살구색)
  {
    const g1 = sectionPlates([K.C, -K.C], 0.004);
    g1.translate(0, 0, 0.132);
    str1.grp.add(named(mesh(g1, matCut), 'railCut'));
  }
  const updSleepers = (s: Straight, S: number): void => {
    for (let i = 0; i < 8; i++) {
      const c = -2.1 + K.mod(i * SP + S, 8 * SP);
      const lo = Math.max(c - 0.1, Z_START);
      const hi = Math.min(c + 0.1, s.zEnd);
      const m = s.sleepers[i]!;
      m.visible = hi - lo > 0.0005;
      if (m.visible) {
        m.position.z = (lo + hi) / 2;
        m.scale.z = hi - lo;
      }
    }
  };

  // 0단계: 지나온 길(축의 가운데가 지나온 자리를 잇는 설명선)
  const RIB_N = 60;
  const ribGeo = stripGeo(RIB_N);
  const ribbon = flowify(named(new THREE.Mesh(ribGeo, basic(PATH_BLUE)), 'pathRibbon'));
  ribbon.frustumCulled = false;
  stG[0]!.add(ribbon);
  const ribPos = ribGeo.getAttribute('position') as THREE.BufferAttribute;
  const updRibbon = (S: number): void => {
    for (let k = 0; k <= RIB_N; k++) {
      const z = (1.9 * k) / RIB_N;
      const x = bl > 0 ? (1 - bl) * K.uAtTravel(S - z) + bl * pathU : K.uAtTravel(S - z);
      ribPos.setXYZ(2 * k, x - 0.017, 0.306, z);
      ribPos.setXYZ(2 * k + 1, x + 0.017, 0.306, z);
    }
    ribPos.needsUpdate = true;
  };

  // 0단계: 화살표
  const rollL = makeArrow('rollArrowL', BLUE);
  const rollR = makeArrow('rollArrowR', ORANGE);
  rollL.grp.rotation.y = PI / 2;
  rollR.grp.rotation.y = PI / 2;
  const pushArrow = makeArrow('pushArrow', GREEN);
  pushArrow.grp.rotation.y = PI / 2;
  stG[0]!.add(rollL.grp, rollR.grp, pushArrow.grp);

  // ═════════════ 굽은 선로(2단계) ═════════════
  const curveG = named(new THREE.Group(), 'curve');
  stG[2]!.add(curveG);
  curveG.add(named(mesh(merge([curvedRail(K.RC + K.C), curvedRail(K.RC - K.C)]), matRail), 'curveRails'));
  {
    const pg = sectionPlates([K.RC + K.C, K.RC - K.C], 0.004);
    for (const [a, zc, nm] of [
      [A_MAX, -0.002, 'curveCutFront'],
      [A_MIN, 0.002, 'curveCutBack']
    ] as const) {
      const pv = named(new THREE.Group(), `${nm}Pivot`);
      pv.position.set(-K.RC, 0, 0);
      pv.rotation.y = a;
      const pm = named(mesh(pg, matCut), nm);
      pm.position.z = zc;
      pv.add(pm);
      curveG.add(pv);
    }
  }
  const NCS = 6;
  const cSleepers: { pv: THREE.Group; m: THREE.Mesh }[] = [];
  for (let i = 0; i < NCS; i++) {
    const pv = named(new THREE.Group(), `curveSleeperPivot${i}`);
    pv.position.set(-K.RC, 0, 0);
    const m = named(mesh(makePrism(), matSleeper), `curveSleeper${i}`);
    m.frustumCulled = false;
    pv.add(m);
    curveG.add(pv);
    cSleepers.push({ pv, m });
  }
  const updCurveSleepers = (tm: number, omega: number): void => {
    for (let i = 0; i < NCS; i++) {
      const a = -0.25 + K.mod(i * K.SLEEPER_STEP - (omega * tm + sleeperOff), NCS * K.SLEEPER_STEP);
      const e = cSleepers[i]!;
      e.pv.rotation.y = a;
      e.m.visible = fillPrism(e.m.geometry, a);
    }
  };
  // 길의 가운데 선(흰색)
  {
    const n = 40;
    const geo = stripGeo(n);
    fillArc(geo, n, K.RC, 0.018, 0.307, A_MIN, A_MAX);
    const m = flowify(named(new THREE.Mesh(geo, basic(0xffffff)), 'curveCentre'));
    m.frustumCulled = false;
    curveG.add(m);
  }
  // 반 바퀴 구른 띠(바깥 주황, 안쪽 파랑)
  const BAND_N = 60;
  const bandO = stripGeo(BAND_N);
  const bandI = stripGeo(BAND_N);
  const bandOM = flowify(named(new THREE.Mesh(bandO, basic(ORANGE)), 'bandOuter'));
  const bandIM = flowify(named(new THREE.Mesh(bandI, basic(BLUE)), 'bandInner'));
  bandOM.frustumCulled = false;
  bandIM.frustumCulled = false;
  curveG.add(bandOM, bandIM);
  // 지금부터 반 바퀴 뒤의 축 자리(흰 점선): 중심에서 RC − 1.05 ~ RC + 1.05
  const endLine = named(new THREE.Group(), 'axleEndLine');
  endLine.position.set(-K.RC, 0, 0);
  {
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 14; i++) {
      const q0 = K.RC - 1.05 + 0.16 * i;
      const q1 = Math.min(q0 + 0.1, K.RC + 1.05);
      parts.push(boxGeo(q0, q1, 0.672, 0.675, -0.01, 0.01));
    }
    const m = flowify(named(new THREE.Mesh(merge(parts), basic(0xffffff)), 'axleEndDashes'));
    endLine.add(m);
  }
  curveG.add(endLine);
  // 쏠린 거리 막대(x 0 ~ u)
  const shiftG = named(new THREE.Group(), 'shiftBar');
  const shiftBody = flowify(named(new THREE.Mesh(boxGeo(0, 1, 1.2025, 1.2375, 0.0925, 0.1275), basic(ORANGE, false)), 'shiftBody'));
  const shiftEnds = flowify(named(new THREE.Mesh(merge([boxGeo(-0.006, 0.006, 1.16, 1.28, 0.09, 0.13)]), basic(ORANGE, false)), 'shiftEndA'));
  const shiftEndB = flowify(named(new THREE.Mesh(shiftEnds.geometry, shiftEnds.material), 'shiftEndB'));
  for (const m of [shiftBody, shiftEnds, shiftEndB]) m.renderOrder = 8;
  shiftG.add(shiftBody, shiftEnds, shiftEndB);
  curveG.add(shiftG);

  // ═════════════ 이름표 ═════════════
  const tipHere = (parent: THREE.Object3D, name: string, x: number, y: number, z: number): THREE.Mesh => {
    const t = makeTip(name, x, y, z);
    parent.add(t);
    return t;
  };
  // 바퀴 위의 이름표는 tilt 의 자식(바퀴와 함께 흔들리되 구르지 않는다). 단계마다 따로 묶어 숨긴다
  const tl = [named(new THREE.Group(), 'tiltTags0'), named(new THREE.Group(), 'tiltTags1'), named(new THREE.Group(), 'tiltTags2')];
  tilt.add(...tl);
  const wl = [named(new THREE.Group(), 'worldTags0'), named(new THREE.Group(), 'worldTags1'), named(new THREE.Group(), 'worldTags2')];
  g.add(...wl);
  const addLab = (parent: THREE.Group, text: string, k: number, pos: [number, number, number], target: string | null): THREE.Group => {
    const lg = named(new THREE.Group(), `label_${parent.name}_${text}`);
    lg.scale.setScalar(k);
    lg.position.set(...pos);
    const sp = tag(text, v3(0, 0, 0));
    lg.add(leaderTo(sp, target === null ? noLeader : target));
    parent.add(lg);
    return lg;
  };

  // 0단계
  tipHere(tl[0]!, 'tipCone', -0.75, 0.348, 0.2437);
  tipHere(tl[0]!, 'tipAxle', -0.05, 0.051, 0.051);
  tipHere(tl[0]!, 'tipFlange', 0.3, 0.566, 0.3963);
  tipHere(wl[0]!, 'tipRail', K.C, 0.661, 0.7);
  const tipPath = tipHere(wl[0]!, 'tipPath', 0, 0.308, 0.85);
  addLab(tl[0]!, '원뿔 바퀴', 0.5, [-0.95, 0.62, 0], 'tipCone');
  addLab(tl[0]!, '이음 축', 0.5, [-0.02, -0.1, 0.45], 'tipAxle');
  addLab(tl[0]!, '바퀴 턱', 0.5, [0.62, 0.88, 0], 'tipFlange');
  addLab(wl[0]!, '레일', 0.5, [1.12, 0.62, 0.62], 'tipRail');
  addLab(wl[0]!, '지나온 길', 0.5, [-0.38, 0.4, 0.98], 'tipPath');
  const lbRollL = addLab(wl[0]!, '왼쪽이 구르는 거리', 0.45, [-1.25, 0.66, -0.8], null);
  const lbRollR = addLab(wl[0]!, '오른쪽이 구르는 거리', 0.45, [1.25, 0.66, -0.8], null);
  const lbPush = addLab(wl[0]!, '열차가 미는 힘', 0.45, [0, 1.15, -0.95], null);

  // 1단계
  const tipRadL = tipHere(tl[1]!, 'tipRadL', -K.S_W, -0.2, 0);
  const tipRadR = tipHere(tl[1]!, 'tipRadR', K.S_W, -0.2, 0);
  tipHere(tl[1]!, 'tipFlange1', 0.3, -0.4, 0.563);
  tipHere(tl[1]!, 'tipAxle1', 0, 0.02, 0.0681);
  tipHere(wl[1]!, 'tipRailL1', -K.C, 0.55, 0.135);
  tipHere(wl[1]!, 'tipRailR1', K.C, 0.55, 0.135);
  addLab(wl[1]!, '왼쪽의 닿는 반지름', 0.42, [-0.9, 1.72, 0.2], 'tipRadL');
  addLab(wl[1]!, '오른쪽의 닿는 반지름', 0.42, [0.9, 1.72, 0.2], 'tipRadR');
  addLab(wl[1]!, '바퀴 턱(레일에 안 닿음)', 0.4, [0, 0.46, 0.3], 'tipFlange1');
  addLab(tl[1]!, '이음 축', 0.42, [0, 0.28, 0], 'tipAxle1');
  addLab(wl[1]!, '왼쪽 레일', 0.42, [-1.08, 0.42, 0.2], 'tipRailL1');
  addLab(wl[1]!, '오른쪽 레일', 0.42, [1.08, 0.42, 0.2], 'tipRailR1');

  // 2단계
  tipHere(tl[2]!, 'tipOuter', 0.95, 0.2438, 0.2438);
  tipHere(tl[2]!, 'tipInner', -0.95, 0.2438, 0.2438);
  const tipBandO = tipHere(wl[2]!, 'tipBandO', 0, 0.669, 0);
  const tipBandI = tipHere(wl[2]!, 'tipBandI', 0, 0.669, 0);
  const tipEnd = tipHere(wl[2]!, 'tipEndLine', 0, 0.676, 0);
  const tipShift = tipHere(wl[2]!, 'tipShift', 0, 1.22, 0.13);
  addLab(tl[2]!, '바깥 바퀴', 0.52, [1.0, -0.1, 0.5], 'tipOuter');
  addLab(tl[2]!, '안쪽 바퀴', 0.52, [-1.0, -0.1, 0.5], 'tipInner');
  addLab(wl[2]!, '바깥 바퀴가 구른 길', 0.48, [arcX(K.RC + K.C + 0.36, 0.2), 0.62, arcZ(K.RC + K.C + 0.36, 0.2)], 'tipBandO');
  addLab(wl[2]!, '안쪽 바퀴가 구른 길', 0.48, [arcX(K.RC - K.C - 0.34, 0.22), 0.62, arcZ(K.RC - K.C - 0.34, 0.22)], 'tipBandI');
  const lbEnd = addLab(wl[2]!, '반 바퀴 뒤의 축 자리', 0.48, [0, 0.7, 0], 'tipEndLine');
  const lbShift = addLab(wl[2]!, '쏠린 거리', 0.48, [0, 1.62, 0.45], 'tipShift');

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  const st = K.newStraight();
  const cv = K.solveCurve(K.SHIFT_AUTO, K.newCurve());
  /** 조작과 자동 사이를 0.45초에 걸쳐 잇는 상태: bl = 곧은 길의 조작 자세 섞임(0~1), cv 는 지금 보이는 쏠린 거리(pTgt 로 다가감) */
  const TRANS = 0.45;
  let bl = 0;
  let pTgt = K.SHIFT_AUTO;
  let sleeperOff = 0;
  let pathU = 0;
  const cb = K.newContact();
  const setP = (p: number): void => {
    const oldOmega = cv.omega;
    K.solveCurve(p, cv);
    sleeperOff += (oldOmega - cv.omega) * tm; // 굽은 길 침목의 각 = Ω·t + off 가 Ω 가 바뀌어도 이어지게
    refreshCurve();
  };
  const stepTransition = (dt: number): void => {
    const d = Math.min(Math.max(dt, 0), 0.1) / TRANS;
    const bt = manual ? 1 : 0;
    bl = bl < bt ? Math.min(bt, bl + d) : Math.max(bt, bl - d);
    const dp = 100 * d;
    if (Math.abs(cv.p - pTgt) > 1e-9) setP(cv.p < pTgt ? Math.min(pTgt, cv.p + dp) : Math.max(pTgt, cv.p - dp));
  };

  /** 굽은 길의 값이 바뀔 때만 다시 그리는 것(미리 만든 버퍼를 고쳐 쓴다) */
  const refreshCurve = (): void => {
    fillArc(bandO, BAND_N, K.RC + K.C, 0.07, 0.668, 0, cv.thO);
    fillArc(bandI, BAND_N, K.RC - K.C, 0.07, 0.668, 0, cv.thI);
    endLine.rotation.y = cv.thA;
    tipBandO.position.set(arcX(K.RC + K.C, 0.75 * cv.thO), 0.669, arcZ(K.RC + K.C, 0.75 * cv.thO));
    tipBandI.position.set(arcX(K.RC - K.C, 0.75 * cv.thI), 0.669, arcZ(K.RC - K.C, 0.75 * cv.thI));
    const aE = cv.thA;
    tipEnd.position.set(arcX(K.RC + 0.1, aE), 0.676, arcZ(K.RC + 0.1, aE));
    lbEnd.position.set(arcX(K.RC - 0.02, aE + 0.075), 0.7, arcZ(K.RC - 0.02, aE + 0.075));
    shiftBody.scale.x = Math.max(1e-4, cv.u);
    shiftEndB.position.x = cv.u;
    shiftG.visible = cv.u >= 0.005;
    lbShift.visible = cv.u >= 0.005;
    lbShift.position.set(cv.u, 1.62, 0.45);
    tipShift.position.set(cv.u / 2, 1.22, 0.13);
  };
  refreshCurve();

  const apply = (): void => {
    let u: number;
    let h: number;
    let phi: number;
    let psi: number;
    let spinX: number;
    let wR: K.Side;
    let wL: K.Side;
    pathU = cv.u;
    if (stage < 2) {
      K.straightAt(tm, st);
      if (bl > 0) {
        // 조작 중: 바퀴 쌍을 조작 값의 쏠린 거리(굽은 길과 같은 접촉식의 φ, ψ = 0)에 붙잡고 곧은 길을 구른다.
        // 자동 자세(φ, ψ)에서 조작 자세로 bl(0~1)만큼 잇고, 접촉식은 섞은 φ, ψ 로 다시 풀어 늘 레일에 닿는다
        phi = (1 - bl) * st.phi + bl * cv.phi;
        psi = (1 - bl) * st.psi;
        K.solve(phi, psi, cb);
        u = cb.u;
        h = cb.h;
        wR = cb.R;
        wL = cb.L;
      } else {
        u = st.c.u;
        h = st.c.h;
        phi = st.phi;
        psi = st.psi;
        wR = st.c.R;
        wL = st.c.L;
      }
      spinX = st.spin;
      // 곧은 길에서는 고리 색을 원래대로
      ringMatR.color.set(ORANGE);
      ringMatR.emissive.set(ORANGE);
      ringMatL.color.set(BLUE);
      ringMatL.emissive.set(BLUE);
    } else {
      u = cv.u;
      h = cv.h;
      phi = cv.phi;
      psi = 0;
      spinX = -K.SPIN_RATE * tm;
      wR = cv.c.R;
      wL = cv.c.L;
      const col = cv.ok ? null : RED;
      ringMatR.color.set(col ?? ORANGE);
      ringMatR.emissive.set(col ?? ORANGE);
      ringMatL.color.set(col ?? BLUE);
      ringMatL.emissive.set(col ?? BLUE);
    }
    yaw.position.set(u, K.YR + h, 0);
    yaw.rotation.y = psi;
    tilt.rotation.z = phi;
    spin.rotation.x = spinX;
    ringR.position.x = wR.wc;
    ringR.scale.set(wR.rc, wR.rc + 0.004, wR.rc + 0.004);
    ringL.position.x = -wL.wc;
    ringL.scale.set(wL.rc, wL.rc + 0.004, wL.rc + 0.004);

    if (stage === 0) {
      updSleepers(str0, st.S);
      updRibbon(st.S);
      // 구르는 거리 화살표: 같은 시간에 구르는 거리의 비(길이 1.5·rc)
      rollL.grp.position.set(-1.25, 0.66, 0);
      rollR.grp.position.set(1.25, 0.66, 0);
      rollL.set(1.5 * wL.rc);
      rollR.set(1.5 * wR.rc);
      lbRollL.position.set(-1.25, 0.66, -1.5 * wL.rc - 0.18);
      lbRollR.position.set(1.25, 0.66, -1.5 * wR.rc - 0.18);
      pushArrow.grp.position.set(u, 1.19, -0.08);
      pushArrow.set(0.72);
      lbPush.position.set(u, 1.19, -1.02);
      const ua = K.uAtTravel(st.S - 0.85);
      tipPath.position.set(bl > 0 ? (1 - bl) * ua + bl * pathU : ua, 0.308, 0.85);
    } else if (stage === 1) {
      updSleepers(str1, st.S);
      barR.position.set(wR.wc, 0, 0);
      barR.scale.y = wR.rc;
      barL.position.set(-wL.wc, 0, 0);
      barL.scale.y = wL.rc;
      tipRadR.position.set(wR.wc, -wR.rc / 2, 0);
      tipRadL.position.set(-wL.wc, -wL.rc / 2, 0);
    } else {
      updCurveSleepers(tm, cv.omega);
    }
  };

  const setStage = (n: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(n)));
    stG.forEach((s, i) => (s.visible = i === stage));
    tl.forEach((s, i) => (s.visible = i === stage));
    wl.forEach((s, i) => (s.visible = i === stage));
    barGroup.visible = stage === 1;
    apply();
  };
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh !== true) return;
    const geo = m.geometry;
    if (geo.boundingSphere === null) geo.computeBoundingSphere();
  });
  setStage(0);

  // ───────────── 화면 글 ─────────────
  const r = Math.round;
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    if (stage < 2) {
      const cc = bl > 0 ? cb : st.c;
      const dpsi = bl > 0 ? 0 : st.dpsi;
      out.push({ label: '쏠린 방향', value: Math.abs(cc.u) < 0.005 ? '가운데' : cc.u > 0 ? '오른쪽' : '왼쪽' });
      out.push({ label: '왼쪽의 닿는 반지름(가운데일 때 = 100%)', value: `${r((100 * cc.L.rc) / K.R0)}%` });
      out.push({ label: '오른쪽의 닿는 반지름(가운데일 때 = 100%)', value: `${r((100 * cc.R.rc) / K.R0)}%` });
      out.push({ label: '축이 도는 방향', value: Math.abs(dpsi) < 0.001 ? '그대로' : dpsi > 0 ? '왼쪽으로 돎' : '오른쪽으로 돎' });
      if (manual) out.push({ label: '조작 중', value: `쏠린 거리 ${r(pTgt)}%에 붙잡아 두었어요. 곧은 길에서는 두 바퀴가 구르는 거리가 달라 미끄러져요.` });
    } else {
      const dDeg = (cv.thO - cv.thI) / DEG;
      out.push({ label: '쏠린 거리(턱이 닿기 조금 전 = 100%)', value: `${r(cv.p)}%` });
      out.push({ label: '바깥 바퀴와 안쪽 바퀴의 닿는 반지름 비', value: `${(cv.ro / cv.ri).toFixed(2)}배` });
      out.push({ label: '바깥 레일과 안쪽 레일의 길이 비', value: `${((K.RC + cv.xo) / (K.RC + cv.xi)).toFixed(2)}배` });
      out.push({
        label: '미끄럼(모형)',
        value: Math.abs(dDeg) <= 0.1 ? '거의 없음' : cv.thO < cv.thI ? '쏠린 거리가 모자라 두 바퀴가 미끄러짐' : '너무 쏠려 두 바퀴가 미끄러짐'
      });
    }
    out.push({
      label: '원리',
      value:
        stage === 0
          ? '쏠린 쪽 바퀴는 더 큰 반지름으로 굴러 더 멀리 가요. 그래서 축이 가운데 쪽으로 방향을 바꿔요. 가운데를 지나쳐 다시 흔들려요.'
          : stage === 1
            ? '두 바퀴는 같은 횟수로 돌지만, 레일에 닿는 반지름은 달라요. 안쪽에 있는 바퀴 턱은 많이 쏠렸을 때 레일에 닿아 벗어나지 않게 막아요.'
            : '바퀴 쌍은 곧게 가려고 해서 굽은 길의 바깥쪽으로 쏠려요. 알맞게 쏠리면 두 바퀴가 같은 횟수로 돌면서도 바깥쪽이 더 긴 길을 가요.'
    });
    out.push({ label: '메모', value: '원뿔 기울기를 흔한 예(1/20)의 8배로 과장했어요. 쏠린 거리와 굽은 길, 좌우 기울어짐도 크게 그렸어요. 실제 모양은 차량마다 달라요.' });
    out.push({ label: '메모', value: '바퀴 쌍의 앞뒤 자리는 화면에 두고 선로를 뒤로 움직였어요. 열차와 바퀴를 잡는 틀은 뺐어요. 10초에 한 번씩 천천히 흔들려요.' });
    out.push({
      label: '메모',
      value:
        stage === 0
          ? '파란 곡선은 축의 가운데가 지나온 길이에요. 실제 빠른 열차의 흔들림은 틀과 레일의 상태에 따라 더 복잡해요.'
          : stage === 1
            ? '닿는 곳을 보려고 바퀴 뒤쪽의 레일을 잘랐어요. 급한 굽은 길에서는 턱이 실제로 닿기도 해요.'
            : '값을 바꾸면 바퀴 쌍을 그 자리에 붙잡고 비교해요. 그래서 70%보다 작거나 크면 미끄러져요. 이 값은 과장한 모형의 값이에요.'
    });
    return out;
  };

  const views = [
    { pos: [0.45, 2.95, 2.85] as [number, number, number], target: [0, 0.8, -0.22] as [number, number, number] },
    { pos: [0, 1.02, 3.1] as [number, number, number], target: [0, 1.02, 0] as [number, number, number] },
    { pos: [0.05, 4.6, 0.22] as [number, number, number], target: [0, 0.65, -0.43] as [number, number, number] }
  ];

  return {
    group: g,
    stages: [
      { id: 'straight', label: '곧은 길', hint: '쏠린 바퀴 쌍이 방향을 바꿔 가운데를 지나요. 반대쪽으로 얼마나 넘어가는지 보세요.', view: views[0]! },
      { id: 'contact', label: '닿는 곳', hint: '오른쪽으로 쏠릴 때 두 반지름을 비교하세요. 바퀴 턱은 레일에 닿지 않아요.', view: views[1]! },
      { id: 'curve', label: '굽은 길', hint: '띠는 반 바퀴 동안 구른 길이에요. 두 띠의 끝을 흰 점선에 맞춰 보세요.', view: views[2]! }
    ],
    controls: [{ id: 'shift', label: '바깥쪽으로 쏠린 거리(턱이 닿기 조금 전 = 100)', min: 0, max: 100, step: 5, value: K.SHIFT_AUTO, unit: '%' }],
    presets: [
      { label: '가운데', values: { shift: 0 } },
      { label: '딱 맞게', values: { shift: 70 } },
      { label: '너무 많이', values: { shift: 100 } }
    ],
    setControl(id: string, value: number): void {
      if (id !== 'shift') return;
      manual = true;
      pTgt = Math.min(100, Math.max(0, value));
      apply();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      pTgt = K.SHIFT_AUTO;
      apply();
    },
    isManual: () => manual,
    setStage,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      stepTransition(dt);
      apply();
    },
    view: views[0]!,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
