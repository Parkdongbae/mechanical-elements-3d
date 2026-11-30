// 377 사람이 밟는 디딜 방아 바퀴(밟개 바퀴) 전용 키트 — 상수·닫힌 식 운동(state377)·발 위상·다리 코사인 법칙·통·사람
// 설계표 docs/mm507-sheets/377.md 의 치수·식 그대로(「키트 추가」 절)
import * as THREE from 'three';
import { paint, steel, wood } from '../../models/materials';
import { circlePath, merge, mesh } from '../../models/parts/geom';
import { zRod, zTube } from './k336';
import { spurGear } from './gear';

export const K377 = {
  O: [-0.25, 1.4] as [number, number], // 통 중심(굴대)
  R_DRUM: 1.0,
  R_TREAD: 1.12,
  TREAD_T: 0.06,
  N_TREAD: 30,
  PITCH_DEG: 12,
  OMEGA: 0.20944, // rad/s (12°/s)
  HIP: [1.3, 2.075] as [number, number], // 엉덩이: 몸통을 거의 곧게 세우고 다리가 디딤판으로 내려옴
  TILT: 6, // 몸통 기울기(도, 통 쪽으로)
  THIGH: 0.42,
  SHIN: 0.42,
  RF: 1.06,
  LIFT: 0.16,
  RAIL: [0.82, 2.4] as [number, number],
  PLANK_TOP: [0.788, 2.473] as [number, number],
  PLANK_SLOPE: -0.4414
};

const DEG = Math.PI / 180;
const ss = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

export interface FootPose377 {
  p: number;
  alpha: number; // rad
  r: number;
  stance: boolean;
}

/** 발 위상: θ°(통 각, 도)와 발 시프트(도) → 각·반지름 */
export function footPose377(thetaDeg: number, shift: number): FootPose377 {
  const x = (thetaDeg + shift) / 24;
  const p = x - Math.floor(x);
  const base = 12 - 24 * p;
  if (p < 0.75) return { p, alpha: base * DEG, r: K377.RF, stance: true };
  const q = (p - 0.75) / 0.25;
  const L = q < 0.25 ? K377.LIFT * ss(q / 0.25) : q < 0.75 ? K377.LIFT : K377.LIFT * (1 - ss((q - 0.75) / 0.25));
  return { p, alpha: (base + 24 * ss((q - 0.15) / 0.6)) * DEG, r: K377.RF + L, stance: false };
}

/** 발목 → 무릎(코사인 법칙, 무릎이 위·앞) */
export function legIK377(ankle: THREE.Vector2): { knee: THREE.Vector2; d: number } {
  const hx = K377.HIP[0];
  const hy = K377.HIP[1];
  const d = Math.hypot(ankle.x - hx, ankle.y - hy);
  const b = Math.atan2(ankle.y - hy, ankle.x - hx);
  const gam = Math.acos(Math.min(1, d / (K377.THIGH + K377.SHIN)));
  return { knee: new THREE.Vector2(hx + K377.THIGH * Math.cos(b - gam), hy + K377.THIGH * Math.sin(b - gam)), d };
}

export interface Foot377 extends FootPose377 {
  ankle: THREE.Vector2;
  knee: THREE.Vector2;
}
export interface State377 {
  theta: number;
  feet: { L: Foot377; R: Foot377 };
}

function foot(thetaDeg: number, shift: number): Foot377 {
  const f = footPose377(thetaDeg, shift);
  const ux = Math.cos(f.alpha);
  const uy = Math.sin(f.alpha);
  const nx = -uy;
  const ny = ux;
  const ankle = new THREE.Vector2(K377.O[0] + (f.r + 0.08) * ux + 0.08 * nx, K377.O[1] + (f.r + 0.08) * uy + 0.08 * ny);
  return { ...f, ankle, knee: legIK377(ankle).knee };
}

/** t(초) → 자세. 통 각만 시간표, 발·다리는 닫힌 식 */
export function state377(t: number): State377 {
  const theta = K377.OMEGA * t;
  const deg = theta / DEG;
  return { theta, feet: { L: foot(deg, 12), R: foot(deg, 0) } };
}

// ───────────── 통(굴대·디딤판·톱니바퀴) ─────────────

/** 통 그룹 — 원점 = 굴대 중심, 축 z. drum·drumBands·treads·treadMark·axle·collar·gearG(gear) */
export function drum377(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'drumG';
  const drum = mesh(zRod(K377.R_DRUM, -0.22, 0.38, 0, 0, 96), wood(0x6e4a2a));
  drum.name = 'drum';
  g.add(drum);

  // 앞 끝면 밝은 띠 넷(0.381 가운데 → 0.379 ~ 0.383, 통 끝면 0.38 에 묻힘)
  const bands: THREE.BufferGeometry[] = [];
  for (const a of [0, 45, 90, 135]) {
    const b = new THREE.BoxGeometry(0.9, 0.04, 0.004);
    b.rotateZ(a * DEG);
    b.translate(0, 0, 0.381);
    bands.push(b);
  }
  const bandMesh = mesh(merge(bands), paint(0xc8a46a));
  bandMesh.name = 'drumBands';
  g.add(bandMesh);

  // 디딤판 30: 반지름 0.98(통에 묻음) ~ 1.12, 두께 0.06, z 끝면은 통 끝면보다 0.004 나옴
  const z0 = -0.224;
  const z1 = 0.384;
  const treadGeo = (k: number): THREE.BufferGeometry => {
    const b = new THREE.BoxGeometry(1.12 - 0.98, K377.TREAD_T, z1 - z0);
    b.translate((1.12 + 0.98) / 2, 0, (z0 + z1) / 2);
    b.rotateZ(k * K377.PITCH_DEG * DEG);
    return b;
  };
  const rest: THREE.BufferGeometry[] = [];
  for (let k = 1; k < K377.N_TREAD; k++) rest.push(treadGeo(k));
  const treads = mesh(merge(rest), wood(0xe0c088));
  treads.name = 'treads';
  g.add(treads);
  const mark = mesh(treadGeo(0), paint(0xd03a2a));
  mark.name = 'treadMark';
  g.add(mark);

  const axle = mesh(zRod(0.06, -0.31, 0.72, 0, 0.003), steel());
  axle.name = 'axle';
  g.add(axle);
  // 칼라 + 톱니바퀴 허브 받침(기어 허브 구멍이 굴대보다 커서 사이를 메움): 관 안 0.055 바깥 0.10, z 0.378 ~ 0.56
  const collar = mesh(zTube(0.055, 0.1, 0.378, 0.562, 0.002), steel());
  collar.name = 'collar';
  g.add(collar);

  const gearG = spurGear(20, 0.07, { width: 0.1, spokes: 4 });
  gearG.name = 'gearG';
  gearG.position.z = 0.49;
  (gearG.children[0] as THREE.Mesh).name = 'gear';
  g.add(gearG);
  return g;
}

// ───────────── 사람 ─────────────

/** 두 점 사이를 잇는 원기둥 자세 맞춤(높이 = 길이 고정 지오메트리용) */
export function placeCyl377(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3): void {
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
}

function cylBetween(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material): THREE.Mesh {
  const m = mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 20), mat);
  placeCyl377(m, a, b);
  return m;
}

export interface Leg377 {
  group: THREE.Group;
  thigh: THREE.Mesh;
  shin: THREE.Mesh;
  knee: THREE.Mesh;
  ankle: THREE.Mesh;
  foot: THREE.Mesh;
  z: number;
}

const HIP_Z = { L: 0.06, R: 0.18 };

function leg(side: 'L' | 'R'): Leg377 {
  const z = HIP_Z[side];
  const pants = paint(0x5a7aa8);
  const group = new THREE.Group();
  group.name = 'leg' + side;
  const thigh = mesh(new THREE.CylinderGeometry(0.05, 0.05, K377.THIGH, 24), pants);
  const shin = mesh(new THREE.CylinderGeometry(0.04, 0.04, K377.SHIN, 20), pants);
  const knee = mesh(new THREE.SphereGeometry(0.05, 20, 14), pants);
  const ankle = mesh(new THREE.SphereGeometry(0.04, 16, 12), pants);
  const hip = mesh(new THREE.SphereGeometry(0.05, 20, 14), pants);
  hip.position.set(K377.HIP[0], K377.HIP[1], z);
  group.add(thigh, shin, knee, ankle, hip);
  const footMesh = mesh(new THREE.BoxGeometry(0.12, 0.05, 0.08), paint(0x3a2a20));
  footMesh.name = 'foot' + side;
  return { group, thigh, shin, knee, ankle, foot: footMesh, z };
}

export interface Person377 {
  group: THREE.Group;
  legs: { L: Leg377; R: Leg377 };
}

/** 사람(몸통·머리·팔·손·다리·발). 다리·발은 posePerson377 로 매 프레임 맞춘다 */
export function person377(): Person377 {
  const g = new THREE.Group();
  g.name = 'person';
  const jacket = paint(0xece4d4);
  const skin = paint(0xd8b08a);
  const tr = K377.TILT * DEG;
  const dir = new THREE.Vector2(-Math.sin(tr), Math.cos(tr));
  const [hx, hy] = K377.HIP;
  const body = mesh(new THREE.BoxGeometry(0.18, 0.58, 0.2), jacket);
  body.name = 'personBody';
  body.position.set(hx + 0.264 * dir.x, hy + 0.264 * dir.y, 0.12);
  body.rotation.z = tr;
  const head = mesh(new THREE.SphereGeometry(0.1, 28, 20), skin);
  head.name = 'personHead';
  head.position.set(hx + 0.645 * dir.x, hy + 0.645 * dir.y, 0.12);
  g.add(body, head);
  const sh = (z: number): THREE.Vector3 => new THREE.Vector3(hx + 0.53 * dir.x, hy + 0.53 * dir.y, z);
  const hd = (z: number): THREE.Vector3 => new THREE.Vector3(K377.RAIL[0], K377.RAIL[1], z);
  for (const [nm, z] of [['armL', 0.04], ['armR', 0.2]] as const) {
    const arm = cylBetween(sh(z), hd(z), 0.035, jacket);
    arm.name = nm;
    const hand = mesh(new THREE.SphereGeometry(0.045, 18, 14), skin);
    hand.name = nm === 'armL' ? 'handL' : 'handR';
    hand.position.copy(hd(z));
    g.add(arm, hand);
  }
  const L = leg('L');
  const R = leg('R');
  g.add(L.group, R.group, L.foot, R.foot);
  return { group: g, legs: { L, R } };
}

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 상태 → 발·다리 자세 */
export function posePerson377(p: Person377, st: State377): void {
  for (const side of ['L', 'R'] as const) {
    const f = st.feet[side];
    const l = p.legs[side];
    const z = l.z;
    const H = v3(K377.HIP[0], K377.HIP[1], z);
    const K = v3(f.knee.x, f.knee.y, z);
    const A = v3(f.ankle.x, f.ankle.y, z);
    placeCyl377(l.thigh, H, K);
    placeCyl377(l.shin, K, A);
    l.knee.position.copy(K);
    l.ankle.position.copy(A);
    const ux = Math.cos(f.alpha);
    const uy = Math.sin(f.alpha);
    l.foot.position.set(K377.O[0] + f.r * ux - 0.055 * uy, K377.O[1] + f.r * uy + 0.055 * ux, z);
    l.foot.rotation.z = f.alpha;
  }
}

// ───────────── 고정부 ─────────────

/** 앞 받침대(베어링 덩이 + 다리 둘 + 발 둘) — 한 메시 */
export function pedestalGeo377(): THREE.BufferGeometry {
  const [ox, oy] = K377.O;
  const z0 = 0.58;
  const z1 = 0.7;
  const parts: THREE.BufferGeometry[] = [];
  const blk = new THREE.Shape();
  blk.moveTo(ox - 0.15, oy - 0.12);
  blk.lineTo(ox + 0.15, oy - 0.12);
  blk.lineTo(ox + 0.15, oy + 0.12);
  blk.lineTo(ox - 0.15, oy + 0.12);
  blk.closePath();
  blk.holes.push(circlePath(ox, oy, 0.062));
  const bg = new THREE.ExtrudeGeometry(blk, { depth: z1 - z0, bevelEnabled: false, curveSegments: 32 });
  bg.translate(0, 0, z0);
  parts.push(bg);
  const legQuad = (x0: number, y0: number, x1: number, y1: number): THREE.BufferGeometry => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const L = Math.hypot(dx, dy);
    const nx = (-dy / L) * 0.04;
    const ny = (dx / L) * 0.04;
    const s = new THREE.Shape();
    s.moveTo(x0 + nx, y0 + ny);
    s.lineTo(x1 + nx, y1 + ny);
    s.lineTo(x1 - nx, y1 - ny);
    s.lineTo(x0 - nx, y0 - ny);
    s.closePath();
    const e = new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false });
    e.translate(0, 0, z0);
    return e;
  };
  // 위 끝은 덩이 안(1.30 < 덩이 아래 1.28 … 1.30 은 덩이 속), 아래 끝은 발 속(0.20)
  parts.push(legQuad(-0.35, 1.3, -0.65, 0.2), legQuad(-0.15, 1.3, 0.15, 0.2));
  for (const fx of [-0.65, 0.15]) {
    const f = new THREE.BoxGeometry(0.2, 0.044, 0.2);
    f.translate(fx, 0.2, 0.64);
    parts.push(f);
  }
  return merge(parts);
}

/** 비스듬한 판자(기울어진 기둥) 모양 — 가운데선 (1.80,0.18) → (0.8442,2.62), 폭 0.12, z 0.46 ~ 0.52 */
export function plankGeo377(): THREE.BufferGeometry {
  const x0 = 1.8;
  const y0 = 0.18;
  const x1 = K377.PLANK_TOP[0];
  const y1 = K377.PLANK_TOP[1];
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = Math.hypot(dx, dy);
  const nx = (-dy / L) * 0.06;
  const ny = (dx / L) * 0.06;
  const s = new THREE.Shape();
  s.moveTo(x0 + nx, y0 + ny);
  s.lineTo(x1 + nx, y1 + ny);
  s.lineTo(x1 - nx, y1 - ny);
  s.lineTo(x0 - nx, y0 - ny);
  s.closePath();
  const e = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false });
  e.translate(0, 0, 0.46);
  return e;
}
