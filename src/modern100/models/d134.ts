// 134 선반 드는 창고 로봇 — 납작한 로봇이 선반 밑으로 들어가 올림 판으로 선반을 통째로 들어 일하는 자리로 옮긴다.
// 올림 판(너트)은 몸에 박힌 나사 기둥 둘레를 돌며 오른나사로 오른다(몸에 대해 한 바퀴 → 리드 .09). 판이 바닥에 대해 돌면 선반도 돌아 버리므로
// 두 바퀴가 반대로 구르게 해 몸이 제자리에서 같은 각만큼 반대로 돈다(ψp = ψb + φg = 0). 설계표 docs/modern100-sheets/134.md · 식은 kit/k134.ts.
// 자동 움직임은 시각 t 만의 닫힌 식(T = 16 초).
// 조작 칸 둘(모든 단계): 「올림」(판 높이 0~100 %) · 「돌림」(돌림 방법: 몸이 반대로 / 판만 돎). 실물의 차례를 지킨다 — 판을 올리고 내리는 일은
// 늘 선반 밑에서, 방법을 바꾸려면 먼저 옛 방법으로 판을 내린다(K.manStep). 정지 중 조작은 바로 목표 자세, 조작한 직후 정지해도 목표 자세로 간다(notes).
// 「자동으로 보기」는 조작에 들어간 시각의 자동 자세로 같은 규칙으로 찾아간 뒤 그 시각부터 자동을 잇는다(튀지 않음).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint, steel } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import { circlePath, extrude, lathe, merge, mesh, pathFrom, shapeFrom, type V2 } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k134';

const DEG = K.DEG;
const TAU = K.TAU;
const CUT = 0xf2c79b;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 평면 모양(x, y = 세계 z)을 y0 ~ y1 높이의 수평 입체로 */
function prism(shape: THREE.Shape, y0: number, y1: number, segs = 24): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, 0, segs);
  g.rotateX(Math.PI / 2); // 모양 (x, y) → 세계 (x, ·, z = y)
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 기어: 외곽(위에서 보아 반시계 각 = dir 각)을 눕혀 y0 ~ y1 */
function gearGeo(n: number, ra: number, rf: number, phase: number, y0: number, y1: number, hole: number): THREE.BufferGeometry {
  const shape = shapeFrom(involuteOutline(n, ra, rf, phase));
  shape.holes.push(circlePath(0, 0, hole));
  const g = extrude(shape, y1 - y0, 0, 8);
  g.rotateX(-Math.PI / 2); // (x, y, z) → (x, z, −y): 외곽 각 a 가 dir(a) = (cos a, ·, −sin a)
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 닫힌 (r, y) 단면을 돌린 몸. half 면 z ≤ 0 반쪽과 z = 0 의 잘린 면(양쪽 두 장) */
function revolve(profile: V2[], half: boolean, segs = 64): { body: THREE.BufferGeometry; cut: THREE.BufferGeometry | null } {
  const closed: V2[] = [...profile, profile[0]!];
  if (!half) return { body: lathe(closed, segs), cut: null };
  // LatheGeometry 는 φ 에서 x = r sinφ, z = r cosφ 이므로 φ π/2 ~ 3π/2 가 z ≤ 0 쪽
  const body = lathe(closed, segs / 2, Math.PI / 2, Math.PI);
  const right = new THREE.ShapeGeometry(shapeFrom(profile.map(([r, y]) => [r, y] as V2)));
  const left = new THREE.ShapeGeometry(shapeFrom(profile.map(([r, y]) => [-r, y] as V2)));
  return { body, cut: merge([right, left]) };
}

/** 둥근 네모 둘레 점(반 폭 hw, 모서리 반지름 r, 반시계) */
function rrPts(hw: number, r: number, n = 8): V2[] {
  const out: V2[] = [];
  const corners: [number, number, number][] = [
    [hw - r, -hw + r, -90],
    [hw - r, hw - r, 0],
    [-hw + r, hw - r, 90],
    [-hw + r, -hw + r, 180]
  ];
  for (const [cx, cy, a0] of corners) for (let k = 0; k <= n; k++) out.push([cx + r * Math.cos((a0 + (90 * k) / n) * DEG), cy + r * Math.sin((a0 + (90 * k) / n) * DEG)]);
  return out;
}

/** 바닥 판: 둥근 네모에 바퀴 홈(양옆으로 트인 홈)과 굴림 공 구멍 */
function chassisShape(): THREE.Shape {
  const W = 0.35;
  const r = 0.08;
  const nx = 0.085;
  const nz = 0.235;
  const n = 8;
  const pts: V2[] = [];
  const arc = (cx: number, cy: number, a0: number): void => {
    for (let k = 0; k <= n; k++) pts.push([cx + r * Math.cos((a0 + (90 * k) / n) * DEG), cy + r * Math.sin((a0 + (90 * k) / n) * DEG)]);
  };
  // 아래 변(z = −W)을 오른쪽으로: 바퀴 홈
  pts.push([-nx, -W], [-nx, -nz], [nx, -nz], [nx, -W]);
  arc(W - r, -W + r, -90);
  arc(W - r, W - r, 0);
  // 위 변(z = +W)을 왼쪽으로: 바퀴 홈
  pts.push([nx, W], [nx, nz], [-nx, nz], [-nx, W]);
  arc(-W + r, W - r, 90);
  arc(-W + r, -W + r, 180);
  const s = shapeFrom(pts);
  for (const cx of [-0.25, 0.25]) s.holes.push(circlePath(cx, 0, 0.0365));
  return s;
}

/**
 * 나선 막대(관) 한 줄: 중심 반지름 rc, 관 반지름 tr, y = yStart + c·s, 각 θ = s + th0 (c = 리드/2π, 오른나사).
 * half 면 z ≤ 0 쪽(sinθ ≥ 0)만 만들고 잘린 끝에 뚜껑(살구)을 붙인다.
 */
function helixRib(rc: number, tr: number, yStart: number, yEnd: number, th0: number, half: boolean): { tube: THREE.BufferGeometry[]; caps: THREE.BufferGeometry[] } {
  const c = K.LEAD / TAU;
  const S = (yEnd - yStart) / c;
  const at = (s: number): THREE.Vector3 => {
    const th = s + th0;
    return v3(rc * Math.cos(th), yStart + c * s, -rc * Math.sin(th));
  };
  const tan = (s: number): THREE.Vector3 => {
    const th = s + th0;
    return v3(-rc * Math.sin(th), c, -rc * Math.cos(th)).normalize();
  };
  const tube: THREE.BufferGeometry[] = [];
  const caps: THREE.BufferGeometry[] = [];
  const piece = (s0: number, s1: number, capLo: boolean, capHi: boolean, ball0: boolean, ball1: boolean): void => {
    const n = Math.max(4, Math.ceil((s1 - s0) / (TAU / 40)));
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= n; k++) pts.push(at(s0 + ((s1 - s0) * k) / n));
    tube.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, tr, 8, false));
    const cap = (s: number, sign: number): void => {
      const g = new THREE.CircleGeometry(tr, 12);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), tan(s).multiplyScalar(sign)));
      const p = at(s);
      g.translate(p.x, p.y, p.z);
      caps.push(g);
    };
    if (capLo) cap(s0, -1);
    if (capHi) cap(s1, 1);
    for (const [b, s] of [
      [ball0, s0],
      [ball1, s1]
    ] as [boolean, number][]) {
      if (!b) continue;
      const g = new THREE.SphereGeometry(tr, 8, 6);
      const p = at(s);
      g.translate(p.x, p.y, p.z);
      tube.push(g);
    }
  };
  if (!half) {
    piece(0, S, false, false, true, true);
    return { tube, caps };
  }
  // sinθ ≥ 0 ⇔ θ ∈ [2πk, 2πk + π]
  const t0 = th0;
  const t1 = th0 + S;
  for (let k = Math.floor(t0 / TAU) - 1; k <= Math.ceil(t1 / TAU); k++) {
    const a = Math.max(t0, k * TAU);
    const b = Math.min(t1, k * TAU + Math.PI);
    if (b - a < 0.08) continue;
    piece(a - th0, b - th0, a > t0 + 1e-9, b < t1 - 1e-9, a <= t0 + 1e-9, b >= t1 - 1e-9);
  }
  return { tube, caps };
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tipMesh(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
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
}

/** 위에서 보아 도는 방향을 보이는 굽은 화살표(dir 각 −135° ~ −45°, 반지름 r). 촉 둘 중 도는 쪽 하나만 보인다 */
interface CArrow {
  grp: THREE.Group;
  /** dir 각이 늘어나는 쪽(반시계)으로 도는 촉 */
  ccw: THREE.Mesh;
  cw: THREE.Mesh;
}
function curvedArrow(name: string, color: number, r: number): CArrow {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const a0 = -135 * DEG;
  const a1 = -45 * DEG;
  const P = (a: number): THREE.Vector3 => v3(r * Math.cos(a), 0, -r * Math.sin(a));
  const pts: THREE.Vector3[] = [];
  for (let k = 0; k <= 20; k++) pts.push(P(a0 + ((a1 - a0) * k) / 20));
  const tube = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.014, 8, false), m);
  const head = (a: number, sign: number): THREE.Mesh => {
    // a 가 늘어나는 쪽의 접선 (−sin a, −cos a)
    const t = v3(-Math.sin(a), 0, -Math.cos(a)).multiplyScalar(sign);
    const geo = new THREE.ConeGeometry(0.05, 0.1, 16);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), t));
    const p = P(a);
    geo.translate(p.x + t.x * 0.04, 0, p.z + t.z * 0.04);
    return mesh(geo, m);
  };
  const ccw = head(a1, 1);
  const cw = head(a0, -1);
  for (const o of [tube, ccw, cw]) {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
    grp.add(o);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return { grp, ccw, cw };
}

interface TagDef {
  stages: number[];
  text: string;
  k: number;
  /** 세계 자리 */
  pos: (p: K.Pose) => [number, number, number];
  target: string | null;
  show?: () => boolean;
}

export default function buildD134(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.4, 3.2));

  // ───────────── 재질 ─────────────
  const paint2 = (color: number, o: { roughness?: number; metalness?: number } = {}): THREE.MeshPhysicalMaterial => {
    const m = paint(color, o);
    m.side = THREE.DoubleSide;
    return m;
  };
  const matChassis = paint2(0x4d5a64);
  const matCover = paint2(0x2f7fd8);
  const matTire = paint2(0x27313a);
  const matHub = paint2(0x7d8a96);
  const matWhite = paint(0xf4f6f8);
  const matCaster = paint(0x9aa6b0);
  const matBattery = paint(0x56606a);
  const matPost = steel();
  const matRibPost = paint(0x4d5a64);
  const matRibNut = paint(0xc96f12);
  const matMotor = paint(0x4d5a64);
  const matPinion = paint(0x7d8a96);
  const matBigGear = paint2(0xe8c25a);
  const matNut = paint2(0xc96f12);
  const matPlate = paint2(0xf08c1e);
  const matCut = paint2(CUT, { roughness: 0.6 });
  const matPostLeg = paint(0xc9d1d8);
  const matBase = paint(0x9aa6b0);
  const matShelf = paint(0xd8dee3);
  const matBins = [paint(0xe0d2b0), paint(0xb8c9d6), paint(0xd7e3c4)];
  const matFlag = paint(0x2fae5a);
  const matMarkDark = paint(0x27313a);
  const matStation = paint(0x9aa6b0);
  const matBand = paint(0xf2e6a0);
  const matLamp = paint(0x9aa6b0);
  matLamp.emissive.set(0x2fae5a);
  matLamp.emissiveIntensity = 0;
  const GRAY = new THREE.Color(0x9aa6b0);
  const GREEN = new THREE.Color(0x2fae5a);

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string, parent: THREE.Object3D = g): THREE.Mesh => {
    const m = named(mesh(geo, mat), name);
    parent.add(m);
    return m;
  };

  // ───────────── 바닥 표식과 일하는 자리 ─────────────
  let station!: THREE.Mesh;
  {
    const spots: [number, number][] = [
      [-1.75, 0],
      [-1.15, 0],
      [-0.55, 0],
      [0.2, 0],
      [0.95, 0],
      [-1.75, 1.0],
      [-1.75, -1.0],
      [-0.55, 1.0],
      [-0.55, -1.0],
      [0.95, 1.0],
      [0.95, -1.0]
    ];
    const dark: THREE.BufferGeometry[] = [];
    const white: THREE.BufferGeometry[] = [];
    for (const [px, pz] of spots) {
      dark.push(boxGeo(px - 0.07, px + 0.07, 0.18, 0.182, pz - 0.07, pz + 0.07));
      white.push(boxGeo(px - 0.055, px + 0.055, 0.182, 0.184, pz - 0.055, pz - 0.045));
      white.push(boxGeo(px - 0.055, px + 0.055, 0.182, 0.184, pz + 0.045, pz + 0.055));
      white.push(boxGeo(px - 0.055, px - 0.045, 0.182, 0.184, pz - 0.045, pz + 0.045));
      white.push(boxGeo(px + 0.045, px + 0.055, 0.182, 0.184, pz - 0.045, pz + 0.045));
      white.push(boxGeo(px + 0.012, px + 0.032, 0.182, 0.184, pz + 0.012, pz + 0.032));
    }
    const md = add(merge(dark), matMarkDark, 'markers');
    md.castShadow = false;
    const mw = add(merge(white), matWhite, 'markersMark');
    mw.castShadow = false;
  }
  tipMesh('tipMarker', g, -0.55, 0.185, 0.03);
  {
    const band = add(boxGeo(0.45, 1.45, 0.18, 0.183, -0.55, 0.55), matBand, 'workBand');
    band.castShadow = false;
    station = add(
      merge([boxGeo(1.6, 1.66, 0.18, 1.6, 0.57, 0.63), boxGeo(1.6, 1.66, 0.18, 1.6, -0.63, -0.57), boxGeo(1.6, 1.66, 1.55, 1.6, -0.57, 0.57)]),
      matStation,
      'station'
    );
  }
  const stationLamp = add(cylGeo('y', 0.05, 1.6, 1.66, 1.63, 0, 24), matLamp, 'lamp');
  tipMesh('tipLamp', g, 1.63, 1.661, 0);

  // ───────────── 로봇 ─────────────
  const bot = named(new THREE.Group(), 'bot');
  g.add(bot);
  const body = named(new THREE.Group(), 'body');
  bot.add(body);
  const liftG = named(new THREE.Group(), 'lift');
  bot.add(liftG);
  // 판과 함께 오르기만 하고 돌지 않는 묶음: 나사와 기어 단계의 반쪽 통·판(돌림 몸이라 돌려도 모양이 같다)을 두어
  // 「판만 돎」 비교에서도 잘린 쪽이 늘 카메라를 보게 하고, 지시선 끝도 여기 둔다
  const liftFix = named(new THREE.Group(), 'liftFix');
  bot.add(liftFix);

  // 몸: 바닥 판(굴림 공 구멍, 바퀴 홈), 덮개, 배터리
  add(prism(chassisShape(), 0.22, 0.25, 8), matChassis, 'chassis', body);
  const cover = (() => {
    const ring = shapeFrom(rrPts(0.35, 0.08));
    ring.holes.push(pathFrom(rrPts(0.33, 0.06).reverse()));
    const top = shapeFrom(rrPts(0.35, 0.08));
    top.holes.push(circlePath(0, 0, 0.1));
    return add(merge([prism(ring, 0.25, 0.5, 8), prism(top, 0.5, 0.52, 8)]), matCover, 'cover', body);
  })();
  const triGeo = (cx: number, y0: number, y1: number): THREE.BufferGeometry => prism(shapeFrom([[cx + 0.0577, 0], [cx - 0.0289, 0.05], [cx - 0.0289, -0.05]]), y0, y1, 4);
  const coverArrow = add(triGeo(0.25, 0.52, 0.525), matWhite, 'coverArrow', body);
  coverArrow.castShadow = false;
  add(boxGeo(-0.27, -0.08, 0.25, 0.33, -0.15, 0.15), matBattery, 'battery', body);
  for (const cx of [-0.25, 0.25]) {
    const ball = named(mesh(new THREE.SphereGeometry(0.035, 20, 14), matCaster), 'caster');
    ball.position.set(cx, 0.215, 0);
    body.add(ball);
  }

  // 바퀴(속에 모터): 타이어 고리 + 허브 모터 원판 + 흰 줄. 몸 로컬 z ±.27
  const wheels: THREE.Group[] = [];
  {
    const tireGeo = lathe([[0.045, -0.025], [0.07, -0.025], [0.07, 0.025], [0.045, 0.025], [0.045, -0.025]], 40);
    tireGeo.rotateX(Math.PI / 2); // y 축 → z 축
    const hubGeo = merge([cylGeo('z', 0.045, -0.0275, 0.0275, 0, 0, 32)]);
    const stripe = merge([boxGeo(0.004, 0.042, -0.005, 0.005, 0.0275, 0.0305), boxGeo(0.004, 0.042, -0.005, 0.005, -0.0305, -0.0275)]);
    for (const sz of [-1, 1]) {
      const wg = named(new THREE.Group(), sz < 0 ? 'wheelLeft' : 'wheelRight');
      wg.position.set(0, 0.25, sz * K.WHEEL_Z);
      const spin = new THREE.Group();
      wg.add(spin);
      spin.add(named(mesh(tireGeo.clone(), matTire), 'tire'));
      spin.add(named(mesh(hubGeo.clone(), matHub), 'hubMotor'));
      const st = named(mesh(stripe.clone(), matWhite), 'hubMark');
      st.castShadow = false;
      spin.add(st);
      body.add(wg);
      wheels.push(spin);
    }
  }

  // 나사 기둥(몸에 고정)과 세 줄 나선
  add(cylGeo('y', 0.05, 0.25, 0.51, 0, 0, 40), matPost, 'screwPost', body);
  {
    const parts: THREE.BufferGeometry[] = [];
    for (let j = 0; j < 3; j++) parts.push(...helixRib(0.052, 0.006, 0.27, 0.5, (TAU * j) / 3, false).tube);
    add(merge(parts), matRibPost, 'postThread', body);
  }
  // 올림 모터와 작은 기어(12 이, 몸 기준으로 −2φg)
  const PX = 0.1909;
  const PZ = -0.1909;
  add(cylGeo('y', 0.05, 0.25, 0.34, PX, PZ, 32), matMotor, 'liftMotor', body);
  add(cylGeo('y', 0.015, 0.34, 0.51, PX, PZ, 16), matPost, 'pinionShaft', body);
  const pinion = named(new THREE.Group(), 'pinionG');
  pinion.position.set(PX, 0, PZ);
  body.add(pinion);
  add(gearGeo(12, 0.105, 0.07125, 0, 0.34, 0.5, 0.016), matPinion, 'pinion', pinion);

  // ───────────── 올림 판 묶음(몸의 자식이 아님: 바닥 기준 각 ψp, 높이 h) ─────────────
  // 통(작은 쪽 .075, 큰 쪽 .09, 안지름 .06 의 너트 몸)과 판(r .20). 단면(r, y)
  const SLEEVE: V2[] = [
    [0.06, 0.3],
    [0.075, 0.3],
    [0.075, 0.4],
    [0.09, 0.4],
    [0.09, 0.53],
    [0.06, 0.53]
  ];
  const PLATE: V2[] = [
    [0, 0.53],
    [0.2, 0.53],
    [0.2, 0.56],
    [0, 0.56]
  ];
  const sleeveFull = add(revolve(SLEEVE, false).body, matNut, 'sleeveFull', liftG);
  const plateFull = add(revolve(PLATE, false).body, matPlate, 'plateFull', liftG);
  const sleeveHalfR = revolve(SLEEVE, true);
  const plateHalfR = revolve(PLATE, true);
  const sleeveHalf = add(sleeveHalfR.body, matNut, 'sleeveHalf', liftFix);
  const plateHalf = add(plateHalfR.body, matPlate, 'plateHalf', liftFix);
  const nutCut = add(merge([sleeveHalfR.cut!, plateHalfR.cut!]), matCut, 'nutCut', liftFix);
  nutCut.castShadow = false;
  add(gearGeo(24, 0.195, 0.16125, 0, 0.36, 0.4, 0.075), matBigGear, 'bigGear', liftG);
  // 너트의 나선 돌기(기둥의 나선 사이로 반 칸 어긋나 끼움)
  const nutRibsFull = (() => {
    const parts: THREE.BufferGeometry[] = [];
    for (let j = 0; j < 3; j++) parts.push(...helixRib(0.056, 0.0045, 0.315, 0.515, (TAU * j) / 3, false).tube);
    return add(merge(parts), matRibNut, 'nutThread', liftG);
  })();
  const { nutRibsHalf, nutRibCaps } = (() => {
    const parts: THREE.BufferGeometry[] = [];
    const caps: THREE.BufferGeometry[] = [];
    for (let j = 0; j < 3; j++) {
      const r = helixRib(0.056, 0.0045, 0.315, 0.515, (TAU * j) / 3, true);
      parts.push(...r.tube);
      caps.push(...r.caps);
    }
    return { nutRibsHalf: add(merge(parts), matRibNut, 'nutThreadHalf', liftG), nutRibCaps: add(merge(caps), matCut, 'nutThreadCut', liftG) };
  })();
  nutRibCaps.castShadow = false;
  const plateArrow = add(triGeo(0.12, 0.56, 0.565), matWhite, 'plateArrow', liftG);
  plateArrow.castShadow = false;

  // ───────────── 선반(pod 묶음: 위치 (선반 x, 들린 높이, 0), 각 = 선반 각) ─────────────
  const pod = named(new THREE.Group(), 'pod');
  g.add(pod);
  const LEGS: [number, number][] = [
    [-0.45, -0.45],
    [-0.45, 0.45],
    [0.45, -0.45],
    [0.45, 0.45]
  ];
  const podFrame = add(
    merge([
      ...LEGS.map(([cx, cz]) => boxGeo(cx - 0.03, cx + 0.03, 0.18, 2.15, cz - 0.03, cz + 0.03)),
      // 앞 다리 둘을 잇는 가로대(칸 판 아래, 상자 위)
      boxGeo(0.42, 0.48, 0.97, 1.09, -0.42, 0.42)
    ]),
    matPostLeg,
    'podFrame',
    pod
  );
  // 위에서 보는 단계용: 다리 윗부분을 가로대 바로 위(y 1.14)에서 잘라 낸 틀(긴 다리가 카메라 앞을 가리지 않게). 잘린 면은 살구색
  const LEG_CUT = 1.14;
  const podFrameLow = add(
    merge([...LEGS.map(([cx, cz]) => boxGeo(cx - 0.03, cx + 0.03, 0.18, LEG_CUT, cz - 0.03, cz + 0.03)), boxGeo(0.42, 0.48, 0.97, 1.09, -0.42, 0.42)]),
    matPostLeg,
    'podFrameLow',
    pod
  );
  const podLegCut = add(merge(LEGS.map(([cx, cz]) => boxGeo(cx - 0.0295, cx + 0.0295, LEG_CUT - 0.0015, LEG_CUT + 0.002, cz - 0.0295, cz + 0.0295))), matCut, 'podLegCut', pod);
  podLegCut.castShadow = false;
  // 선반 방향 표지: 가로대 앞면(+x)에서 앞으로 내민 초록 혀
  add(boxGeo(0.48, 0.58, 1.06, 1.09, -0.15, 0.15), matFlag, 'podFlag', pod);
  const podBase = add(boxGeo(-0.48, 0.48, 0.59, 0.63, -0.48, 0.48), matBase, 'podBase', pod);
  const podShelves = add(
    merge([boxGeo(-0.48, 0.48, 1.1, 1.13, -0.48, 0.48), boxGeo(-0.48, 0.48, 1.61, 1.64, -0.48, 0.48), boxGeo(-0.48, 0.48, 2.12, 2.15, -0.48, 0.48)]),
    matShelf,
    'podShelves',
    pod
  );
  const binGroups: THREE.BufferGeometry[][] = [[], [], []];
  const bin = (k: number, x0: number, x1: number, y0: number, y1: number): void => {
    binGroups[k % 3]!.push(boxGeo(x0, x1, y0, y1, -0.4, 0.4));
  };
  bin(0, -0.42, -0.02, 0.63, 0.95);
  bin(1, 0.02, 0.42, 0.63, 0.95);
  bin(2, -0.435, -0.165, 1.13, 1.4);
  bin(0, -0.135, 0.135, 1.13, 1.4);
  bin(1, 0.165, 0.435, 1.13, 1.4);
  bin(2, -0.42, -0.02, 1.64, 1.92);
  bin(0, 0.02, 0.42, 1.64, 1.92);
  const podBins = new THREE.Group();
  podBins.name = 'podBins';
  pod.add(podBins);
  binGroups.forEach((arr, i) => {
    if (arr.length > 0) add(merge(arr), matBins[i]!, `bins${i}`, podBins);
  });
  const podBulk = [podBase, podShelves, podBins];

  // ───────────── 화살표(나사와 기어 단계 밖: 몸이 도는 쪽) ─────────────
  const turnArrow = curvedArrow('bodyTurnArrow', 0x59a8ff, 0.45);
  turnArrow.grp.position.y = 0.62;
  bot.add(turnArrow.grp);

  // ───────────── 지시선 끝 ─────────────
  // 덮개 앞면 왼쪽(선반 다리 뒤에 숨지 않는 자리)
  tipMesh('tipCover', bot, -0.22, 0.4, 0.3505);
  const tipPlateSide = tipMesh('tipPlateSide', bot, 0.2, 0.545, 0);
  tipMesh('tipLeg', pod, -0.45, 1.4, 0.48);
  // 올림 모터 옆면·작은 기어 윗면: 몸과 함께 돌지만 늘 카메라 쪽 면에 닿게 apply 에서 자리를 정한다(bot 기준)
  const tipMotor = tipMesh('tipMotor', bot, PX, 0.3, PZ);
  const tipPinion = tipMesh('tipPinion', bot, PX, 0.5005, PZ);
  // 큰 기어 윗면 앞쪽·판의 잘린 면: 돌지 않는 묶음에 두어 「판만 돎」에서도 앞쪽에 있다
  tipMesh('tipBigGear', liftFix, 0, 0.4005, 0.13);
  tipMesh('tipPlateCut', liftFix, 0.14, 0.545, 0.0006);
  // 나사 기둥: 몸과 함께 돌지 않는 자리(늘 카메라 쪽 앞면). 큰 기어 아래(y .28)라 판이 다 올라가도 가리지 않는다
  tipMesh('tipPost', bot, 0.01, 0.28, 0.0515);
  // 바퀴: 둘 중 카메라 쪽 바퀴의 바깥 면(apply 에서 자리를 정함)
  const tipWheelFront = tipMesh('tipWheelFront', bot, 0, 0.25, 0.2985);
  tipMesh('tipBodyArrow', body, 0.27, 0.5255, 0);
  tipMesh('tipPlateArrow', liftG, 0.16, 0.5655, 0);
  tipMesh('tipFlag', pod, 0.53, 1.091, 0);

  // ───────────── 이름표 ─────────────
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const cur = { pose: K.poseOf(K.XS, 0, 0), rate: 0, phase: 'wait' as K.PhaseId };
  const fp: [number, number, number] = [0, 0, 0];
  /** 몸 로컬 (lx, lz) 의 세계 자리 */
  const bodyAt = (p: K.Pose, lx: number, lz: number): [number, number] => [p.x + lx * Math.cos(p.psib) + lz * Math.sin(p.psib), -lx * Math.sin(p.psib) + lz * Math.cos(p.psib)];
  const liftAt = (p: K.Pose, lx: number, lz: number): [number, number] => [p.x + lx * Math.cos(p.psip) + lz * Math.sin(p.psip), -lx * Math.sin(p.psip) + lz * Math.cos(p.psip)];
  const turnShown = (): boolean => Math.abs(cur.rate) > 0.05;
  // 나사와 기어 단계의 카메라가 보는 쪽(수평, 로봇 → 카메라)
  const CAM1: [number, number] = [0.75 / Math.hypot(0.75, 1.25), 1.25 / Math.hypot(0.75, 1.25)];
  /** 작은 기어 축의 로봇 기준 수평 방향(단위) */
  const pinionDir = (p: K.Pose): [number, number] => {
    const [wx, wz] = bodyAt(p, PX, PZ);
    const r = Math.hypot(PX, PZ);
    return [(wx - p.x) / r, wz / r];
  };
  /** 작은 기어·올림 모터가 큰 기어 뒤로 숨지 않았나(몸이 돌아 카메라 반대쪽으로 가면 이름표를 숨긴다 — 지시선이 큰 기어를 가리키지 않게) */
  const pinionSeen = (): boolean => {
    const [ux, uz] = pinionDir(cur.pose);
    return ux * CAM1[0] + uz * CAM1[1] > -0.75; // 바로 뒤(±40°)에 있을 때만 숨김

  };
  const TAGS: TagDef[] = [
    { stages: [0], text: '창고 로봇', k: 0.62, pos: (p) => [p.x - 0.5, 0.42, 0.8], target: 'tipCover' },
    { stages: [0], text: '선반', k: 0.62, pos: (p) => [p.shelfX - 0.62, 1.3 + p.lift, 0.55], target: 'tipLeg' },
    // 판은 선반 밑판에 가려 선반 밑에 들어간 동안은 어느 쪽에서도 보이지 않으므로, 판이 밖에 나와 있을 때만 이름표를 낸다
    { stages: [0], text: '올림 판', k: 0.58, pos: (p) => [p.x + 0.4, 0.92, 0.5], target: 'tipPlateSide', show: () => cur.pose.x < K.X0 - 0.7 },
    // 선반 밑(x −.55)의 표식을 가리킨다. 로봇이 그 위를 덮는 동안은 숨긴다. 카메라가 따라가므로 화면 밖으로 나가는 때도 숨긴다
    { stages: [0], text: '바닥 표식', k: 0.55, pos: () => [-0.2, 0.3, 0.75], target: 'tipMarker', show: () => cur.pose.x < -1.0 },
    { stages: [0], text: '일하는 자리', k: 0.58, pos: () => [1.55, 1.3, 0.3], target: 'tipLamp', show: () => cur.pose.x > 0.55 },
    { stages: [1], text: '바퀴(속에 모터)', k: 0.4, pos: (p) => [p.x + 0.45, 0.2, 0.6], target: 'tipWheelFront' },
    // 작은 기어·올림 모터는 몸과 함께 축 둘레를 돌므로 이름표도 그 바깥쪽에 따라 두고, 큰 기어 뒤로 숨으면 숨긴다
    {
      stages: [1],
      text: '올림 모터',
      k: 0.4,
      pos: (p) => {
        const [ux, uz] = pinionDir(p);
        return [p.x + ux * 0.62 + 0.12, 0.36, uz * 0.62 + 0.08];
      },
      target: 'tipMotor',
      show: pinionSeen
    },
    {
      stages: [1],
      text: '작은 기어',
      k: 0.4,
      pos: (p) => {
        const [ux, uz] = pinionDir(p);
        return [p.x + ux * 0.55 + 0.1, 0.7, uz * 0.55];
      },
      target: 'tipPinion',
      show: pinionSeen
    },
    { stages: [1], text: '큰 기어', k: 0.4, pos: (p) => [p.x - 0.38, 0.5 + p.h, 0.5], target: 'tipBigGear' },
    { stages: [1], text: '올림 판', k: 0.4, pos: (p) => [p.x - 0.35, 0.85 + p.h, 0.35], target: 'tipPlateCut' },
    { stages: [1], text: '나사 기둥(몸에 고정)', k: 0.3, pos: (p) => [p.x + 0.12, 0.34, 0.85], target: 'tipPost' }
  ];
  const wraps: { w: THREE.Group; def: TagDef }[] = [];
  const makeTag = (def: TagDef): void => {
    const w = new THREE.Group();
    w.name = `tagWrap_${def.stages.join('')}_${def.text}`;
    const t = tag(def.text, v3(0, 0, 0));
    // 지시선 없는 이름표: 대상을 빈 자기 그룹으로 정해 자동 고르기를 막는다
    w.add(def.target === null ? leaderTo(t, w) : leaderTo(t, def.target));
    w.scale.set(def.k, def.k, 1);
    tagRoot.add(w);
    wraps.push({ w, def });
  };
  for (const def of TAGS) makeTag(def);
  // 위에서 보는 단계: 몸·판의 방향 화살표 끝 옆, 선반 깃, 몸이 도는 쪽
  const TAGS2: TagDef[] = [
    // 두 화살표가 같은 쪽을 볼 때(처음 자세)도 겹치지 않게 몸 것은 화면 아래(+z), 판 것은 화면 위(−z)로 뗀다
    {
      stages: [2],
      text: '몸의 방향',
      k: 0.5,
      pos: (p) => {
        const [x, z] = bodyAt(p, 0.31, 0);
        return [x, 0.66, z + 0.24];
      },
      target: 'tipBodyArrow'
    },
    {
      stages: [2],
      text: '판의 방향',
      k: 0.5,
      pos: (p) => {
        const [x, z] = liftAt(p, 0.18, 0);
        return [x, 0.78 + p.h, z - 0.26];
      },
      target: 'tipPlateArrow'
    },
    {
      stages: [2],
      text: '선반의 방향',
      k: 0.5,
      pos: (p) => {
        // 깃 끝(선반 로컬 .53, 1.09)에서 화면 위쪽(−z)·안쪽으로 뗀다 — 선반이 돌아도 깃 곁에 있다
        // 「판만 돎」으로 선반이 돌면 깃이 화면 위로 가므로 z 를 화면 안(−.35 ~ .62)으로 묶는다
        const a = p.shelfAng;
        return [p.shelfX + 0.53 * Math.cos(a) - 0.3, 1.15 + p.lift, K.clamp(-0.53 * Math.sin(a) - 0.32, -0.35, 0.62)];
      },
      target: 'tipFlag',
      // 로봇이 선반 밖 멀리 있으면 깃이 화면 오른쪽 끝에 걸리므로 숨긴다
      show: () => cur.pose.shelfX - cur.pose.x < 0.44 // 깃과 카메라 가운데(로봇·선반 가운데)의 거리 < .75
    },
    {
      stages: [2],
      text: '몸이 도는 쪽',
      k: 0.46,
      pos: (p) => (cur.rate > 0 ? [p.x + 0.5, 0.74, 0.5] : [p.x - 0.5, 0.74, 0.5]),
      target: null,
      show: turnShown
    }
  ];
  for (const def of TAGS2) makeTag(def);

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  // 정지 단추를 누르면 update 가 오지 않으므로 마지막 update 뒤 250ms 가 지나면 정지로 본다(그때 조작은 바로 목표 자세로)
  let lastSpeed = -1;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let manual = false;
  /** 자동으로 돌아가는 중: 조작에 들어간 시각 tm 의 자동 자세로 찾아간 뒤 그 시각부터 자동을 잇는다(tm 은 조작 동안 멈춰 있다) */
  let returning = false;
  const ms: K.Drive = { x: K.XS, g: 0, w: 0 };
  const ctl = { lift: 0, way: 0 as K.Way };
  let act: K.ManAct = 'hold';
  let mrate = 0;

  const autoTarget = (): K.Drive => {
    const a = K.autoAt(tm);
    return { x: a.x, g: a.g, w: 0 };
  };
  /** 지금 조작이 가려는 자세 */
  const target = (): K.Drive => (returning ? autoTarget() : { x: K.X0, g: K.gOfLift(ctl.lift), w: ctl.way });
  const enterManual = (): void => {
    if (!manual) {
      const a = autoTarget();
      ms.x = a.x;
      ms.g = a.g;
      ms.w = 0;
      manual = true;
      act = 'hold';
      mrate = 0;
    }
    returning = false;
  };
  const finishReturn = (): void => {
    manual = false;
    returning = false;
    act = 'hold';
    mrate = 0;
  };
  /** 목표 자세로 곧바로(정지 중) */
  const snapToTarget = (): void => {
    if (returning) {
      finishReturn();
      return;
    }
    const f = K.manFinal(target());
    ms.x = f.x;
    ms.g = f.g;
    ms.w = f.w;
    act = 'hold';
    mrate = 0;
  };

  const apply = (): void => {
    let p: K.Pose;
    let phase: K.PhaseId;
    let lampOn: boolean;
    if (manual) {
      p = K.poseOf(ms.x, ms.g, ms.w);
      phase = 'wait';
      lampOn = false;
      cur.rate = stopped() ? 0 : mrate;
    } else {
      const a = K.autoAt(tm);
      p = K.poseOf(a.x, a.g, 0);
      phase = a.phase;
      lampOn = a.lamp;
      cur.rate = K.psibRateAt(tm);
    }
    cur.pose = p;
    cur.phase = phase;

    bot.position.x = p.x;
    body.rotation.y = p.psib;
    liftG.position.y = p.h;
    liftG.rotation.y = p.psip;
    liftFix.position.y = p.h;
    {
      // 지시선 끝: 카메라 쪽 바퀴 바깥 면, 올림 모터 옆면·작은 기어 윗면의 카메라 쪽
      const c = Math.cos(p.psib);
      const s = Math.sin(p.psib);
      const sd = 0.6 * s + c >= 0 ? 1 : -1; // 몸 로컬 z = sd·.2985 바퀴의 세계 자리 (lz sinψ, lz cosψ)
      tipWheelFront.position.set(sd * 0.2985 * s, 0.25, sd * 0.2985 * c);
      const mx = PX * c + PZ * s;
      const mz = -PX * s + PZ * c;
      tipMotor.position.set(mx + 0.05 * CAM1[0], 0.3, mz + 0.05 * CAM1[1]);
      tipPinion.position.set(mx + 0.06 * CAM1[0], 0.5005, mz + 0.06 * CAM1[1]);
    }
    pinion.rotation.y = -2 * p.g;
    wheels[0]!.rotation.z = -p.travL / K.WHEEL_R;
    wheels[1]!.rotation.z = -p.travR / K.WHEEL_R;
    pod.position.set(p.shelfX, p.lift, 0);
    pod.rotation.y = p.shelfAng;
    tipPlateSide.position.y = 0.545 + p.h;
    matLamp.color.copy(lampOn ? GREEN : GRAY);
    matLamp.emissiveIntensity = lampOn ? 0.9 : 0;

    // 나사와 기어 단계: 덮개를 떼고, 통·판·나선 돌기의 앞쪽 반(z > 0)을 자르고, 선반의 밑판·칸 판·상자를 숨긴다
    const cut = stage === 1;
    cover.visible = !cut;
    coverArrow.visible = !cut;
    plateArrow.visible = !cut;
    sleeveFull.visible = !cut;
    plateFull.visible = !cut;
    nutRibsFull.visible = !cut;
    sleeveHalf.visible = cut;
    plateHalf.visible = cut;
    nutCut.visible = cut;
    nutRibsHalf.visible = cut;
    // 너트 나선은 판과 함께 돈다(나사산 자리가 맞아야 하므로). 「판만 돎」으로 판이 돌면 나선의 잘린 끝이 앞으로 돌아 나오므로 그때는 끝 뚜껑을 숨긴다
    nutRibCaps.visible = cut && Math.abs(Math.sin(p.psip / 2)) < 1e-3;
    for (const o of podBulk) o.visible = stage === 0;
    pod.visible = stage !== 1;
    podFrame.visible = stage === 0;
    podFrameLow.visible = stage === 2;
    podLegCut.visible = stage === 2;
    station.visible = stage !== 1;
    stationLamp.visible = stage !== 1;

    // 몸이 도는 쪽(위에서 보는 단계)
    const showTurn = stage === 2 && turnShown();
    turnArrow.grp.visible = showTurn;
    turnArrow.ccw.visible = cur.rate > 0;
    turnArrow.cw.visible = cur.rate <= 0;

    for (const { w: wrap, def } of wraps) {
      const pos = def.pos(p);
      wrap.position.set(pos[0], pos[1], pos[2]);
      wrap.visible = def.stages.includes(stage) && (def.show === undefined || def.show());
    }
    // 카메라가 따라간다(모든 단계) — 길이 넓어도 로봇이 작아지지 않는다. 나사와 기어 단계는 로봇을,
    // 선반이 보이는 두 단계는 로봇과 선반의 가운데를 따라간다(선반 밖에 있을 때 둘 다 화면에 들고, 든 뒤에는 둘이 같은 자리)
    fp[0] = stage === 1 ? p.x : (p.x + p.shelfX) / 2;
    fp[1] = 0;
    fp[2] = 0;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const deg = (a: number): number => {
    const r = Math.round(a / DEG);
    return r === 0 ? 0 : r;
  };
  const PHASE: Record<K.PhaseId, string> = {
    enter: '선반 밑으로 들어감',
    raise: '판을 올려 선반을 듦',
    carry: '선반을 옮김',
    station: '일하는 자리에서 기다림(등이 켜짐)',
    back: '선반을 가지고 돌아옴',
    lower: '판을 내려 선반을 내려놓음',
    leave: '선반 밑에서 나옴',
    wait: '기다림'
  };
  const phaseText = (): string => {
    if (!manual) return PHASE[cur.phase];
    if (returning) return '자동 움직임으로 돌아가는 중';
    if (stopped()) return '손으로 조작: 멈춤';
    if (act === 'drive') return '손으로 조작: 선반 밑으로 달림';
    if (act === 'raise') return '손으로 조작: 판이 오름';
    if (act === 'lower') return '손으로 조작: 판이 내려감';
    return '손으로 조작: 멈춤';
  };
  const notes = (): MovementNote[] => {
    // 조작한 직후 정지 단추를 누르면 update 가 오지 않으므로, 여기서 도중 자세 대신 목표 자세로 놓는다
    if (manual && stopped() && (returning || !K.sameDrive(ms, K.manFinal(target())))) {
      snapToTarget();
      apply();
    }
    const out: MovementNote[] = [];
    const p = cur.pose;
    out.push({ label: '지금', value: phaseText() });
    out.push({ label: '판 높이', value: p.h.toFixed(3) });
    out.push({ label: '선반 들린 높이', value: p.lift.toFixed(3) });
    out.push({ label: '몸이 돈 각', value: `${deg(p.psib)}°` });
    out.push({ label: '판이 몸에 대해 돈 각', value: `${deg(p.g)}°` });
    out.push({ label: '판의 방향(바닥 기준)', value: `${deg(p.psip)}°` });
    out.push({ label: '선반의 방향', value: `${deg(p.shelfAng)}°` });
    if (manual && !returning) {
      out.push({
        label: '조작',
        value: ctl.way === 1 ? '판만 돌려 올리는 비교예요. 선반이 판과 함께 돌아 버려요(실제 로봇은 이렇게 하지 않아요).' : '판은 올림 높이만큼 오르고, 몸이 같은 각만큼 반대로 돌아요.'
      });
    }
    const principle = [
      '로봇은 선반 밑으로 들어가 판을 올려 선반을 통째로 들어요. 사람이 걸어 다니지 않고 선반이 사람에게 와요.',
      '판이 몸에 대해 한 바퀴 돌면 나사산이 판을 0.09 밀어 올려요. 작은 기어가 두 바퀴 돌면 큰 기어가 한 바퀴 돌아요.',
      '판만 돌리면 선반도 돌아 버려요. 몸이 바퀴로 반대로 한 바퀴 돌면, 판은 몸에 대해서는 돌아 올라가지만 바닥에 대해서는 돌지 않아요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '나사와 기어를 크게, 잇수를 줄여 그렸어요. 리드와 드는 높이는 모형 값이에요. 기둥의 나선과 너트의 나선은 반 칸 어긋나게 끼워 맞춰 그렸어요.' });
    out.push({ label: '메모', value: '판의 고무 패드, 선반 맞춤 핀, 센서와 충전 단자를 뺐어요. 사람 대신 일하는 자리의 등이 켜져요(초록 = 사람이 일하는 때).' });
    out.push({ label: '메모', value: '한 차례가 끝나면 선반을 처음 자리에 되돌려 놓아요. 바퀴는 미끄러지지 않는다고 보았어요. 손으로 조작하면 판은 늘 선반 밑에서 올리고 내려요.' });
    if (stage === 0) {
      out.push({ label: '메모', value: '로봇이 선반 밑에 들어가면 올림 판이 선반 밑판에 가려져요. 그래서 「올림 판」 이름표는 판이 밖에 나와 있을 때만 보여요. 카메라는 로봇과 선반을 따라가요(선반을 옮기는 동안은 바닥이 뒤로 흘러가요).' });
    }
    if (stage === 1) {
      out.push({
        label: '메모',
        value:
          '속을 보이려고 몸의 덮개를 떼고, 선반과 일하는 자리의 기둥을 치우고, 판과 통, 너트 나선의 앞쪽 반을 잘라 냈어요(잘린 면은 살구색, 큰 기어는 자르지 않았어요). 판을 올릴 때는 몸이 반대로 돌아, 모터와 작은 기어가 나사 기둥과 함께 판 둘레를 돌아요. 판은 바닥에 대해서는 돌지 않아요. 작은 기어와 모터가 큰 기어 뒤로 가면 그 이름표는 숨겨요.' +
          (manual && cur.pose.w === 1 ? ' 「판만 돎」에서는 너트 나선이 판과 함께 돌아 잘린 쪽 앞으로도 나와 보여요(잘린 통은 그대로 앞을 보게 두었어요).' : '')
      });
    }
    if (stage === 2) {
      out.push({
        label: '메모',
        value:
          '선반의 밑판·칸 판·상자는 위에서 보이게 숨기고, 다리는 가로대 바로 위에서 잘라 냈어요(잘린 면은 살구색. 다리와 가로대, 초록 깃은 보여요). 하얀 삼각형은 방향 표시예요(파란 덮개 위 = 몸, 주황 판 위 = 판). 초록 깃은 선반 앞쪽 가로대에서 내민 선반의 방향 표시예요. 파란 굽은 화살표는 몸이 도는 쪽이에요.'
      });
    }
    return out;
  };

  // 선반 전체(높이 1.97)와 다리 밑의 틈이 함께 보이게 조금 낮게, 물러서서 본다
  const VIEW0 = { pos: [0.95, 1.45, 3.4] as [number, number, number], target: [0.1, 1.12, 0] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'carry', label: '선반 옮기기', hint: '로봇이 선반 밑으로 들어가 판으로 선반을 들고 일하는 자리로 옮겨요. 들 때 몸이 한 바퀴 도는 것을 보세요.', view: VIEW0 },
      {
        id: 'inside',
        label: '나사와 기어',
        hint: '올림 모터의 작은 기어가 판의 큰 기어를 돌려요. 판이 나사 기둥 둘레를 돌면 나사산에 밀려 올라가요.',
        view: { pos: [0.75, 0.95, 1.25], target: [0, 0.43, 0] }
      },
      {
        id: 'top',
        label: '몸은 돌고 판은 그대로',
        hint: '파란 몸의 화살표는 한 바퀴 돌지만 주황 판의 화살표와 초록 깃발은 그대로예요.',
        view: { pos: [0, 2.7, 0.6], target: [0, 0.5, 0] }
      }
    ],
    setStage,
    controls: [
      { id: 'lift', label: '올림 (판 높이)', min: 0, max: 100, step: 1, value: 0, unit: '%' },
      // 휴대전화에서는 첫 낱말만 보이므로 「돌림방법」을 붙여 쓴다(「돌림」만으로는 뜻이 약하다)
      { id: 'way', label: '돌림방법 (0 몸이 반대로 · 1 판만)', min: 0, max: 1, step: 1, value: 0 }
    ],
    presets: [
      { label: '내림', values: { lift: 0 } },
      { label: '닿음', values: { lift: 33 } },
      { label: '다 올림', values: { lift: 100 } },
      { label: '몸이 반대로(실제)', values: { way: 0 } },
      { label: '판만 돎(비교)', values: { way: 1 } }
    ],
    setControl(id: string, v: number): void {
      if (id === 'lift') ctl.lift = K.clamp(v, 0, 100);
      else if (id === 'way') ctl.way = v >= 0.5 ? 1 : 0;
      else return;
      enterManual();
      if (stopped()) snapToTarget();
      apply();
    },
    resetControls(): void {
      ctl.lift = 0;
      ctl.way = 0;
      if (!manual || returning) return;
      if (stopped()) finishReturn(); // 정지 중이면 조작에 들어간 시각의 자동 자세로 바로
      else returning = true;
      apply();
    },
    isManual: () => manual && !returning,
    notes,
    followPoint: () => fp,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      if (manual) {
        const d = Math.abs(dt * speed);
        const b0 = K.poseOf(ms.x, ms.g, ms.w).psib;
        act = K.manStep(ms, target(), d);
        const b1 = K.poseOf(ms.x, ms.g, ms.w).psib;
        mrate = d > 0 ? (b1 - b0) / d : 0;
        if (returning && K.sameDrive(ms, target())) finishReturn(); // 자동 자세에 닿았다 — 여기서부터 시각만의 식
      } else tm += dt * speed;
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
