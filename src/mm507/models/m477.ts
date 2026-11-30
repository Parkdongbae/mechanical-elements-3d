// 477 증기 트랩(1) — 속 빈 밸브 D 의 액체가 증기에 데워져 부풀면 막이 다리 위에서 밸브를 들어 올려 자리 a·a 를 닫고(증기를 가둠),
// 응축수가 고여 식으면 액체가 줄어 밸브가 내려와 물이 빠진다. 액체 온도 τ(t) 하나만 시간표, 나머지는 t 의 닫힌 식.
// 설계표 docs/mm507-sheets/477.md · 키트 kit/k477.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { setMM } from '../kit/mm';
import {
  cutPlate477,
  diaphragm477,
  flowArrow477,
  halfLathe477,
  innerBell477,
  liquid477,
  mod477,
  state477,
  type State477
} from '../kit/k477';
import { extrude, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { copper, glass, glow, paint, rubber, steel, wood } from '../../models/materials';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const mirror = (p: V2[]): V2[] => p.map(([x, y]) => [-x, y] as V2).reverse();

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
/** 좌우 한 쌍(x 부호 바꿈) */
function boxPair(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry[] {
  return [boxGeo(x0, x1, y0, y1, z0, z1), boxGeo(-x1, -x0, y0, y1, z0, z1)];
}

/** 흐림 없는 맑은 물 — 광택막을 꺼서 뒤가 뿌옇게 보이지 않게 */
function clearWater(color: number, opacity: number): THREE.MeshPhysicalMaterial {
  const m = glass(color, opacity);
  m.clearcoat = 0;
  m.roughness = 0.9;
  return m;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 꺾은선 위 호장 s 의 점 */
function walk(path: THREE.Vector3[], s: number, out: THREE.Vector3): THREE.Vector3 {
  let rest = s;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const l = a.distanceTo(b);
    if (rest <= l || i === path.length - 1) {
      const u = l > 0 ? Math.min(1, rest / l) : 0;
      return out.copy(a).lerp(b, u);
    }
    rest -= l;
  }
  return out.copy(path[path.length - 1]!);
}
function pathLen(path: THREE.Vector3[]): number {
  let L = 0;
  for (let i = 1; i < path.length; i++) L += path[i - 1]!.distanceTo(path[i]!);
  return L;
}

/** 앞변 가운데에 반원 구멍(반지름 r, 중심 z 0.448)이 난 판: x ±hx, y0 ~ y1, z z0 ~ 0.446 — 둥근 관 둘레에 틈이 없다 */
function notchPlate(hx: number, r: number, y0: number, y1: number, z0: number): THREE.BufferGeometry {
  const pts: V2[] = [[-hx, z0], [hx, z0], [hx, 0.446]];
  for (let k = 0; k <= 48; k++) {
    const a = (Math.PI * k) / 48;
    pts.push([r * Math.cos(a), Math.min(0.446, 0.448 - r * Math.sin(a))]);
  }
  pts.push([-hx, 0.446]);
  const geo = extrude(shapeFrom(pts), y1 - y0);
  geo.rotateX(Math.PI / 2); // (x, z, 두께) → (x, y, z)
  geo.translate(0, (y0 + y1) / 2, 0);
  return geo;
}

/** 꺾은선의 호장 sa ~ sb 구간을 따라가는 얇은 물 띠(xy 평면, 반폭 hw, 높이 z) */
function ribbon(path: THREE.Vector3[], sa: number, sb: number, hw: number, z: number): THREE.BufferGeometry {
  const cuts = [sa];
  let acc = 0;
  for (let i = 1; i < path.length; i++) {
    acc += path[i - 1]!.distanceTo(path[i]!);
    if (acc > sa + 1e-4 && acc < sb - 1e-4) cuts.push(acc);
  }
  cuts.push(sb);
  const pts = cuts.map((c) => walk(path, c, v3(0, 0, 0)));
  const pos: number[] = [];
  const idx: number[] = [];
  pts.forEach((p, i) => {
    const d0 = i > 0 ? p.clone().sub(pts[i - 1]!).normalize() : null;
    const d1 = i + 1 < pts.length ? pts[i + 1]!.clone().sub(p).normalize() : null;
    const n0 = d0 ?? d1!;
    const n1 = d1 ?? d0!;
    const m = v3(-(n0.y + n1.y), n0.x + n1.x, 0).normalize();
    const k = hw / Math.max(0.5, m.x * -n1.y + m.y * n1.x);
    pos.push(p.x + m.x * k, p.y + m.y * k, z, p.x - m.x * k, p.y - m.y * k, z);
    if (i > 0) {
      const b = 2 * i;
      idx.push(b - 2, b - 1, b, b - 1, b + 1, b);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  geo.setIndex(idx);
  return geo;
}

export default function buildM477(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 기둥 다리 둘 ──
  const legs = named(mesh(merge(boxPair(0.66, 0.82, 0.18, 0.80, -0.15, 0.40)), paint(0x4a5560)), 'legs');
  g.add(legs);

  // ── 상자(한 메시) + 자른 면 ──
  const boxParts: THREE.BufferGeometry[] = [
    boxGeo(-0.84, 0.84, 0.80, 2.12, -0.25, -0.17),
    ...boxPair(0.74, 0.84, 0.80, 2.12, -0.17, 0.446),
    notchPlate(0.74, 0.22, 0.80, 0.90, -0.17),
    ...boxPair(0.84, 1.02, 2.03, 2.12, -0.17, 0.446)
  ];
  g.add(named(mesh(merge(boxParts), paint(0x6b8796)), 'box'));
  const boxCutR: V2[] = [
    [0.22, 0.80], [0.84, 0.80], [0.84, 2.03], [1.02, 2.03], [1.02, 2.12], [0.74, 2.12], [0.74, 0.90], [0.22, 0.90]
  ];
  g.add(named(mesh(cutPlate477([boxCutR, mirror(boxCutR)], 0.446, 0.452), paint(0xc0562c)), 'boxCut'));

  // ── 뚜껑 + 관 A ──
  const lidMat = paint(0x3f5f78);
  g.add(named(mesh(notchPlate(1.02, 0.36, 2.12, 2.25, -0.25), lidMat), 'lid'));
  const pipeAProfile: V2[] = [
    [0.285, 2.04], [0.35, 2.04], [0.49, 2.12], [0.49, 2.13], [0.36, 2.24], [0.36, 3.10], [0.24, 3.10], [0.24, 2.0767], [0.285, 2.04]
  ];
  g.add(named(mesh(halfLathe477(pipeAProfile), lidMat), 'pipeA'));
  const lidCutR: V2[] = [
    [0.285, 2.04], [0.35, 2.04], [0.49, 2.12], [1.02, 2.12], [1.02, 2.25], [0.36, 2.25], [0.36, 3.10], [0.24, 3.10], [0.24, 2.0767]
  ];
  g.add(named(mesh(cutPlate477([lidCutR, mirror(lidCutR)], 0.446, 0.452), paint(0x5fa845)), 'lidCut'));
  const seatPoly: V2[] = [[0.285, 2.04], [0.307, 2.067], [0.262, 2.1037], [0.240, 2.0767]];
  const seatMat = paint(0xd8261c);
  g.add(named(mesh(cutPlate477([seatPoly], 0.4535, 0.4575), seatMat), 'seatR'));
  g.add(named(mesh(cutPlate477([mirror(seatPoly)], 0.4535, 0.4575), seatMat), 'seatL'));

  // ── 출구관 B ──
  g.add(named(mesh(halfLathe477([[0.13, 0.50], [0.22, 0.50], [0.22, 0.90], [0.13, 0.90], [0.13, 0.50]]), copper()), 'pipeB'));
  const pipeBCutR: V2[] = [[0.13, 0.50], [0.22, 0.50], [0.22, 0.90], [0.13, 0.90]];
  g.add(named(mesh(cutPlate477([pipeBCutR, mirror(pipeBCutR)], 0.446, 0.452), paint(0xe8c080)), 'pipeBCut'));

  // ── 다리(브리지) ──
  const bp: V2[] = [[-0.22, 0.90]];
  for (let i = -22; i <= 25; i++) bp.push([i / 100, 1.27 - 1.2 * (i / 100) ** 2]);
  bp.push([0.25, 1.095]);
  for (let i = 25; i >= -13; i--) bp.push([i / 100, 1.17 - 1.2 * (i / 100) ** 2]);
  bp.push([-0.13, 0.90]);
  const bridgeGeo = extrude(shapeFrom(bp), 0.446 - 0.39); // 얇게 — 둥근 막 아랫면과 가운데에서만 닿는다
  bridgeGeo.translate(0, 0, (0.446 + 0.39) / 2);
  g.add(named(mesh(bridgeGeo, steel({ color: 0xe6edf5 })), 'bridge'));

  // ── 밸브 D 묶음 ──
  const valveGroup = new THREE.Group();
  valveGroup.name = 'valveGroup';
  g.add(valveGroup);
  const teal = paint(0x2e8b74);
  const yellow = paint(0xf2c23a);
  const outer: V2[] = [[0.42, 0.012], [0.57, 0.012], [0.57, 0.11]];
  const bellOut: V2[] = [];
  for (let k = 0; k <= 12; k++) {
    const r = 0.462 - 0.025 * k;
    bellOut.push([r, 0.11 + 0.2 * Math.sqrt(Math.max(0, 1 - ((r - 0.162) / 0.3) ** 2))]);
  }
  const upper: V2[] = [[0.162, 0.60], [0.31, 0.70], [0.31, 0.7896], [0.162, 0.9103], [0.162, 1.66]];
  const bellIn: V2[] = [];
  for (let k = 0; k <= 16; k++) {
    const r = 0.063 + ((0.42 - 0.063) * k) / 16;
    bellIn.push([r, innerBell477(r)]);
  }
  const valveProfile: V2[] = [...outer, ...bellOut, ...upper, [0, 1.66], [0, 1.58], [0.063, 1.58], ...bellIn];
  valveGroup.add(named(mesh(halfLathe477(valveProfile), teal), 'valveD'));
  // 자른 면: 오른쪽 바깥 → 윗면 → 왼쪽 바깥 → 왼쪽 안쪽 종 → 속 구멍 → 오른쪽 안쪽 종
  const rightOuter: V2[] = [...outer, ...bellOut, ...upper];
  const leftOuter: V2[] = rightOuter.map(([x, y]) => [-x, y] as V2).reverse();
  const leftIn: V2[] = bellIn.map(([x, y]) => [-x, y] as V2).reverse();
  const valvePoly: V2[] = [...rightOuter, ...leftOuter, ...leftIn, [-0.063, 1.58], [0.063, 1.58], ...bellIn];
  valveGroup.add(named(mesh(cutPlate477([valvePoly], 0.448, 0.454), yellow), 'valveCut'));

  valveGroup.add(named(mesh(halfLathe477([[0.42, -0.09], [0.57, -0.09], [0.57, 0], [0.42, 0], [0.42, -0.09]]), teal), 'clampRing'));
  const clampR: V2[] = [[0.42, -0.09], [0.57, -0.09], [0.57, 0], [0.42, 0]];
  valveGroup.add(named(mesh(cutPlate477([clampR, mirror(clampR)], 0.448, 0.454), yellow), 'clampCut'));

  const blackRubber = rubber({ color: 0x161616 });
  const diaphragm = named(mesh(new THREE.BufferGeometry(), blackRubber), 'diaphragm');
  const diaphragmCut = named(mesh(new THREE.BufferGeometry(), paint(0x161616)), 'diaphragmCut');
  const liquidMat = paint(0x6a4fc8);
  const liquid = named(mesh(new THREE.BufferGeometry(), liquidMat), 'liquid');
  liquid.castShadow = false;
  valveGroup.add(diaphragm, diaphragmCut, liquid);

  // ── 물받이 통 ──
  const trayParts: THREE.BufferGeometry[] = [
    boxGeo(-0.55, 0.55, 0.18, 0.21, 0.05, 0.65),
    boxGeo(-0.55, -0.52, 0.21, 0.42, 0.05, 0.65),
    boxGeo(0.52, 0.55, 0.21, 0.42, 0.05, 0.65),
    boxGeo(-0.52, 0.52, 0.21, 0.42, 0.05, 0.08),
    boxGeo(-0.52, 0.52, 0.21, 0.36, 0.62, 0.65)
  ];
  g.add(named(mesh(merge(trayParts), wood(0x8a6a48)), 'tray'));

  // ── 물(표시용 몸체, kind 'flow') ──
  const flow = <T extends THREE.Mesh>(m: T): T => {
    m.castShadow = false;
    setMM(m, { kind: 'flow' });
    return m;
  };
  const trayWater = flow(named(mesh(boxGeo(-0.518, 0.518, 0.212, 0.33, 0.082, 0.618), clearWater(0x3a8fd8, 0.6)), 'trayWater'));
  g.add(trayWater);
  const unit = new THREE.BoxGeometry(1, 1, 1);
  unit.translate(0, 0.5, 0);
  const poolMat = clearWater(0x2f86e0, 0.85);
  const poolL = flow(named(mesh(unit, poolMat), 'poolL'));
  const poolR = flow(named(mesh(unit, poolMat), 'poolR'));
  poolR.position.set(0.201, 2.15, 0.4345);
  poolL.position.set(-0.201, 2.15, 0.4345);
  g.add(poolL, poolR);
  const fw = (cx: number, w: number): THREE.BufferGeometry => {
    const p = new THREE.PlaneGeometry(w, 0.045);
    p.translate(cx, 0.9225, 0.4565);
    return p;
  };
  const floorWater = flow(named(mesh(merge([fw(0.405, 0.67), fw(-0.48, 0.52)]), clearWater(0x1672d8, 0.95)), 'floorWater'));
  g.add(floorWater);
  // 빠지는 물줄기: 좌우 틈 → 상자 바닥까지의 띠 둘, 출구관으로 떨어지는 띠 하나(매 프레임 다시 만듦)
  const streamMat = new THREE.MeshStandardMaterial({ color: 0x1672d8, roughness: 0.9, side: THREE.DoubleSide });
  const streams = ['streamR', 'streamL', 'streamOut'].map((n) => flow(named(mesh(new THREE.BufferGeometry(), streamMat), n)));
  for (const m of streams) m.receiveShadow = false;
  g.add(...streams);

  // ── 온도계(보충) ──
  g.add(named(mesh(boxGeo(1.30, 1.50, 0.18, 1.10, 0.25, 0.38), wood(0x6a4a2a)), 'thermoPost'));
  g.add(named(mesh(boxGeo(1.28, 1.52, 1.10, 2.60, 0.30, 0.34), paint(0xf4efe0)), 'thermoBoard'));
  const redUnit = new THREE.BoxGeometry(0.03, 1, 0.014);
  redUnit.translate(0, 0.5, 0);
  const thermoRed = named(mesh(redUnit, paint(0xd8261c)), 'thermoRed');
  thermoRed.position.set(1.40, 1.25, 0.345);
  // 아래 빨간 구는 판 앞으로 나온 앞 반쪽(뒤 반쪽은 판에 묻혀 어차피 안 보임)
  const bulb = named(mesh(new THREE.SphereGeometry(0.05, 24, 16, 0, Math.PI), paint(0xd8261c)), 'thermoBulb');
  bulb.position.set(1.40, 1.20, 0.34);
  g.add(thermoRed, bulb);
  g.add(named(mesh(boxGeo(1.30, 1.50, 2.322, 2.338, 0.338, 0.346), paint(0x111111)), 'thermoMark'));

  // ── 점(표시용) ──
  const waterDotGeo = new THREE.SphereGeometry(0.02, 10, 8);
  const steamDotGeo = new THREE.SphereGeometry(0.022, 10, 8);
  const waterDotMat = glow(0x8fd0ff, 0.5);
  const steamDotMat = glow(0xffffff, 0.9);
  const dots = (n: number, geo: THREE.BufferGeometry, mat: THREE.Material, name: string): THREE.Mesh[] => {
    const out: THREE.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      const m = flow(named(mesh(geo, mat), name));
      m.visible = false;
      g.add(m);
      out.push(m);
    }
    return out;
  };
  const inWater = [dots(3, waterDotGeo, waterDotMat, 'waterDots'), dots(3, waterDotGeo, waterDotMat, 'waterDots')];
  const outWater = [dots(28, waterDotGeo, waterDotMat, 'waterDots'), dots(28, waterDotGeo, waterDotMat, 'waterDots')];
  const inSteam = [dots(8, steamDotGeo, steamDotMat, 'steamDots'), dots(8, steamDotGeo, steamDotMat, 'steamDots')];
  const trapSteam = [dots(4, steamDotGeo, steamDotMat, 'steamDots'), dots(4, steamDotGeo, steamDotMat, 'steamDots')];
  const boxSteam = [dots(15, steamDotGeo, steamDotMat, 'steamDots'), dots(15, steamDotGeo, steamDotMat, 'steamDots')];
  for (const m of [...inWater.flat(), ...outWater.flat(), ...inSteam.flat(), ...trapSteam.flat(), ...boxSteam.flat()]) {
    (m.material as THREE.Material).transparent = true;
    m.renderOrder = 3;
  }

  // ── 흐름 화살표 ──
  const arrowIn = flowArrow477([v3(-0.5, 3.05, 0.5), v3(-0.5, 2.7, 0.5)], 0x2f7fd8);
  arrowIn.name = 'arrowIn';
  const arrowOut = flowArrow477([v3(0.34, 0.76, 0.52), v3(0.34, 0.5, 0.52)], 0x2f7fd8);
  arrowOut.name = 'arrowOut';
  g.add(arrowIn, arrowOut);

  // ── 이름표 아홉 ──
  g.add(
    leaderTo(tag('A 코일에서 옴', v3(1.25, 3.12, 0.6)), 'pipeA'),
    leaderTo(tag('B 출구관', v3(-1.25, 0.60, 0.7)), 'pipeB'),
    leaderTo(tag('D 속 빈 밸브', v3(-1.35, 2.96, 0.6)), 'valveCut'),
    leaderTo(tag('a 왼쪽 자리', v3(-1.58, 1.86, 0.6)), 'seatL'),
    leaderTo(tag('a 오른쪽 자리', v3(1.35, 2.76, 0.6)), 'seatR'),
    leaderTo(tag('유연한 막', v3(-1.55, 1.22, 0.65)), 'diaphragmCut'),
    leaderTo(tag('다리(브리지)', v3(1.60, 0.70, 0.7)), 'bridge'),
    leaderTo(tag('밸브 속 액체', v3(-1.40, 2.54, 0.6)), 'liquid'),
    leaderTo(tag('온도계', v3(2.10, 1.75, 0.6)), 'thermoBoard')
  );

  // ── 자세: t 하나에서 매번 다시 계산(결정적) ──
  let s: State477 = state477(0);
  let lastB = -1;
  const colA = new THREE.Color(0x6a4fc8);
  const colB = new THREE.Color(0xe8382a);
  const tmp = v3(0, 0, 0);

  const exitR = (lift: number): THREE.Vector3[] => [
    v3(0.2, 2.16, 0.462), v3(0.2, 2.1, 0.462), v3(0.262, 2.06 - (0.1 - lift) / 2, 0.462), v3(0.335, 1.92, 0.462),
    v3(0.37, 1.48, 0.462), v3(0.6, 1.3, 0.462), v3(0.64, 0.94, 0.462), v3(0.3, 0.93, 0.462), v3(0, 0.93, 0.462), v3(0, 0.34, 0.462)
  ];
  const exitL = (lift: number): THREE.Vector3[] => [
    ...exitR(lift).slice(0, 7).map((p) => v3(-p.x, p.y, p.z)),
    v3(-0.3, 0.93, 0.462), v3(-0.28, 0.93, 0.22), v3(0, 0.93, 0.22), v3(0, 0.93, 0.4), v3(0, 0.34, 0.4)
  ];
  const steamPath = (sg: number, lift: number): THREE.Vector3[] => [
    v3(sg * 0.2, 3.08, 0.462), v3(sg * 0.2, 2.12, 0.462), v3(sg * 0.262, 2.06 - (0.1 - lift) / 2, 0.462),
    v3(sg * 0.36, 1.95, 0.462), v3(sg * 0.55, 1.8, 0.462)
  ];
  const frac = (x: number): number => x - Math.floor(x);

  const apply = (): void => {
    s = state477(t);
    const { tc, tau, lift, yF, b, yL, q } = s;
    valveGroup.position.y = yF;

    // 막·액체(b 가 바뀔 때만 다시 만듦 — b 는 t 만의 함수)
    if (Math.abs(b - lastB) > 1e-6) {
      lastB = b;
      const d = diaphragm477(b);
      const o1 = diaphragm.geometry;
      const o2 = diaphragmCut.geometry;
      const o3 = liquid.geometry;
      diaphragm.geometry = d.body;
      diaphragmCut.geometry = d.cut;
      liquid.geometry = liquid477(b);
      o1.dispose();
      o2.dispose();
      o3.dispose();
    }
    liquidMat.color.copy(colA).lerp(colB, tau);
    thermoRed.scale.y = Math.max(1e-4, 1.2 * tau);

    // 고인 물
    const poolOn = s.f >= 0.01;
    for (const p of [poolL, poolR]) {
      p.visible = poolOn;
      p.scale.set(0.074, Math.max(1e-4, yL - 2.15), 0.019);
    }

    // 들어오는 물 점
    for (let side = 0; side < 2; side++) {
      const x = side === 0 ? 0.215 : -0.215;
      for (let j = 0; j < 3; j++) {
        const m = inWater[side]![j]!;
        const y = 3.06 - (3.06 - yL - 0.07) * frac(j / 3 + t / 1.2);
        m.position.set(x, y, 0.462);
        m.visible = true;
      }
    }

    // 빠지는 물 점
    const pathsOut = [exitR(lift), exitL(lift)];
    const head = 1.6 * (tc - 3.7); // 물 앞끝·뒤끝의 호장
    const tail = Math.max(0, 3.0 * (tc - 6.3));
    const pour = tc >= 3.75 && tc <= 7.3;
    const LR = pathLen(pathsOut[0]!);
    const sFloor = pathLen(pathsOut[0]!.slice(0, 7)); // 상자 바닥에 닿는 호장
    const sDrop = LR - 0.59; // 출구관으로 떨어지기 시작하는 호장
    const bits: [THREE.Vector3[], number, number, number, number][] = [
      [pathsOut[0]!, 0, sFloor, 0.026, 0.4565],
      [pathsOut[1]!, 0, sFloor, 0.026, 0.4565],
      [pathsOut[0]!, sDrop, LR, 0.07, 0.444]
    ];
    streams.forEach((m, i) => {
      const [p, s0, s1, hw, z] = bits[i]!;
      const a = Math.max(s0, tail);
      const e = Math.min(s1, head);
      m.visible = pour && e - a > 0.01;
      if (!m.visible) return;
      const old = m.geometry;
      m.geometry = ribbon(p, a, e, hw, z);
      old.dispose();
    });
    floorWater.visible = pour && head > sFloor && tail < sDrop;
    arrowOut.visible = pour && head > sDrop;
    for (let side = 0; side < 2; side++) {
      const path = pathsOut[side]!;
      const L = pathLen(path);
      for (let j = 0; j < 28; j++) {
        const m = outWater[side]![j]!;
        const sj = mod477((L * j) / 28 + 1.1 * t, L);
        const vis = pour && sj < head && sj > tail;
        m.visible = vis;
        if (vis) m.position.copy(walk(path, sj, tmp));
      }
    }

    // 들어오는 증기 점 / 관 A 속에 갇힌 증기 점
    const steamOpen = tc >= 6.5 && tc < 9.72;
    const trapped = tc >= 9.72 || tc < 3.65;
    for (let side = 0; side < 2; side++) {
      const sg = side === 0 ? 1 : -1;
      const path = steamPath(sg, lift);
      const L = pathLen(path);
      for (let j = 0; j < 8; j++) {
        const m = inSteam[side]![j]!;
        m.visible = steamOpen;
        if (steamOpen) m.position.copy(walk(path, mod477((L * j) / 8 + 0.7 * t, L), tmp));
      }
      for (let i = 0; i < 4; i++) {
        const m = trapSteam[side]![i]!;
        m.visible = trapped;
        if (trapped) m.position.set(sg * 0.2, yL + 0.1 + ((2.92 - yL) * (i + 0.5)) / 4 + 0.015 * Math.sin(3 * t + i), 0.462);
      }
    }

    // 상자 속 증기 점
    for (let side = 0; side < 2; side++) {
      const sg = side === 0 ? 1 : -1;
      for (let i = 0; i < 15; i++) {
        const m = boxSteam[side]![i]!;
        m.visible = frac(0.37 * i) < q;
        if (!m.visible) continue;
        if (i < 8) m.position.set(sg * (0.4 + 0.04 * i), 1.52 + 0.4 * frac(0.618 * i) + 0.02 * Math.sin(2 * t + i), 0.462);
        else m.position.set(sg * (0.66 + 0.03 * Math.sin(1.7 * i + t)), 1.02 + 0.065 * (i - 8) + 0.02 * Math.sin(2 * t + i), 0.462);
      }
    }
  };
  apply();

  return {
    group: g,
    view: { pos: [0.2, 1.85, 6.0], target: [0.2, 1.66, 0.3] },
    notes: () => [
      { label: '밸브 속 온도', value: (100 * s.tau).toFixed(0) + ' 퍼센트' },
      { label: '밸브', value: s.lift >= 0.0999 ? '닫힘(증기를 가둠)' : '열림' },
      {
        label: '지금',
        value:
          s.tc < 3.65
            ? '응축된 물이 고여 밸브가 식는 중'
            : s.tc < 6.5
              ? '밸브가 열려 물이 빠지는 중'
              : s.tc < 9.72
                ? '증기가 들어와 밸브를 데우는 중'
                : '닫힌 채 물이 고이는 중'
      },
      { label: '메모', value: '막이 다리 위에 얹혀 있어서, 속 액체가 부풀면 밸브가 위로 밀려 자리에 닿고(닫힘), 식어서 줄면 밸브가 내려온다(열림)' },
      { label: '메모', value: '액체가 부푸는 크기는 잘 보이게 크게 그렸다. 온도계와 물받이 통은 판화에 없는 보충' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
