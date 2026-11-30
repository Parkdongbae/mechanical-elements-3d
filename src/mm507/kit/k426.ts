// 426 두 칸막이 회전 기관 전용 키트 — 상수 K426, 벽 반지름 rho426, 피스톤 끝 접촉 식 pistonReach426, 닫힌 식 state426,
// 몸통 네 조각·뒤판·발·받침판, 허브·피스톤·축·관·앞 덮개, 방 채움 띠, 증기 점. 설계표 docs/mm507-sheets/426.md 의 치수·식 그대로.
// 허브 각 θ = 5° + 60°·t(반시계) 하나만 시간표, 나머지는 닫힌 식.
import * as THREE from 'three';
import { brass, castIron, darkSteel, glass, glow, paint, steel } from '../../models/materials';
import { extrude, lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const PI = Math.PI;
const D2R = PI / 180;

export const K426 = {
  B: [0, 1.5] as V2,
  RH: 0.55,
  RO: 0.9,
  RA: 0.553,
  RAMP: 50,
  RC: 1.05,
  /** 피스톤 반두께 = 끝 원 반지름(용수철이 들어가게 0.035 → 0.055, 사용자 지적) */
  RT: 0.055,
  LP: 0.49,
  SLOT: 0.057,
  /** 피스톤 안쪽 끝에 판 용수철 홈: 깊이 · 반폭 */
  POCKET: [0.27, 0.036] as V2,
  /** 용수철: 감은 수 · 코일 반지름 · 철사 반지름 · 축의 z(앞쪽이라 잘 보임) */
  SPRING: { turns: 11, r: 0.025, wire: 0.007, z: 0.074 },
  SLOT_IN: 0.075,
  CH_Y: [0.08, 0.16] as V2,
  PIPE_X: [1.02, 1.7] as V2,
  DOT_GAP: 0.12,
  DOT_V: 0.5,
  FILL_Z: -0.116
};
const BY = K426.B[1];

// ───────────── 벽과 피스톤 끝 ─────────────

const gRamp = (u: number): number => {
  const ph = K426.RAMP;
  if (u <= ph) return (1 - Math.cos((PI * u) / ph)) / 2;
  if (u >= 180 - ph) return (1 - Math.cos((PI * (180 - u)) / ph)) / 2;
  return 1;
};

/** 실린더 안쪽 벽 반지름(축 B 기준, φ 는 세계 +x 에서 반시계 도). 180° 주기 */
export function rho426(phiDeg: number): number {
  const u = ((phiDeg % 180) + 180) % 180;
  return K426.RA + (K426.RO - K426.RA) * gRamp(u);
}

/** φ(피스톤 각, 도) → 끝 원 중심의 축 B 에서 거리 s_c. 벽 점 3600 개와 끝 원이 겹치지 않는 가장 큰 값 */
export function pistonReach426(): (phiDeg: number) => number {
  const NW = 3600;
  const qx = new Float64Array(NW);
  const qy = new Float64Array(NW);
  for (let j = 0; j < NW; j++) {
    const a = (j * 360) / NW;
    const r = rho426(a);
    qx[j] = r * Math.cos(a * D2R);
    qy[j] = r * Math.sin(a * D2R);
  }
  const RT = K426.RT;
  const exact = (phiDeg: number): number => {
    const c = Math.cos(phiDeg * D2R);
    const s = Math.sin(phiDeg * D2R);
    let best = Infinity;
    for (let j = 0; j < NW; j++) {
      const d = -qx[j]! * s + qy[j]! * c;
      if (Math.abs(d) >= RT) continue;
      const p = qx[j]! * c + qy[j]! * s;
      if (p <= 0) continue;
      const v = p - Math.sqrt(RT * RT - d * d);
      if (v < best) best = v;
    }
    return best;
  };
  // 0.1° 간격 표(0 ~ 180°, 180° 주기)를 한 번 만들어 선형 보간
  const N = 1800;
  const tab = new Float64Array(N + 1);
  for (let i = 0; i <= N; i++) tab[i] = exact(i / 10);
  return (phiDeg: number): number => {
    const u = ((phiDeg % 180) + 180) % 180;
    const f = u * 10;
    const i = Math.min(N - 1, Math.floor(f));
    const w = f - i;
    return tab[i]! * (1 - w) + tab[i + 1]! * w;
  };
}

let reachFn: ((phi: number) => number) | null = null;
const reach = (phi: number): number => {
  if (reachFn === null) reachFn = pistonReach426();
  return reachFn(phi);
};

const mod = (x: number, m: number): number => ((x % m) + m) % m;

export interface State426 {
  theta: number;
  phi1: number;
  phi2: number;
  s1: number;
  s2: number;
  /** 위 방(φ 0~180°)에 든 피스톤 각 */
  phiU: number;
  /** 아래 방(φ 180~360°)에 든 피스톤 각 */
  phiL: number;
}

/** 허브 각 θ(도) = 5 + 60 t. 피스톤 각·나온 길이는 모두 θ 에서 */
export function state426(t: number): State426 {
  const theta = 5 + 60 * t;
  const phi1 = mod(theta + 90, 360);
  const phi2 = mod(theta + 270, 360);
  const s1 = reach(phi1);
  const s2 = reach(phi2);
  const upper1 = phi1 < 180;
  return { theta, phi1, phi2, s1, s2, phiU: upper1 ? phi1 : phi2, phiL: upper1 ? phi2 : phi1 };
}

// ───────────── 도우미 ─────────────

const named = <T extends THREE.Object3D>(o: T, name: string): T => {
  o.name = name;
  return o;
};

/** a → b(도)를 step 도 안팎 간격으로, 끝점은 정확히 */
function arcPts(r: (a: number) => number, a: number, b: number, step: number): V2[] {
  const n = Math.max(1, Math.ceil(Math.abs(b - a) / step));
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const ang = a + ((b - a) * i) / n;
    const rr = r(ang);
    out.push([rr * Math.cos(ang * D2R), rr * Math.sin(ang * D2R)]);
  }
  return out;
}
const wallR = (a: number): number => rho426(a);
const outerR = (): number => K426.RC;

/** 몸통 조각: 안쪽 벽(반시계) 이어서 바깥 원(시계) — 원점 B, z −0.12 ~ 0.12 */
function casingPiece(name: string, inA: number, inB: number, outA: number, outB: number, mat: THREE.Material): THREE.Mesh {
  const pts = [...arcPts(wallR, inA, inB, 1), ...arcPts(outerR, outA, outB, 3)];
  const geo = extrude(shapeFrom(pts), 0.24, 0);
  const m = mesh(geo, mat);
  m.position.set(0, BY, 0);
  return named(m, name);
}

/** 몸통 네 조각 + 뒤판 + 발 둘 + 받침판. 이름: casingTop, abutL, casingBottom, abutR, casingBack, feet, basePlate */
export function casingPieces426(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'casing426';
  const iron = (): THREE.Material => castIron();
  const blue = (): THREE.Material => paint(0x5b6e7a);
  g.add(casingPiece('casingTop', 14.872, 165.128, 171.235, 8.765, iron()));
  g.add(casingPiece('abutL', 171.995, 188.005, 184.37, 175.63, blue()));
  g.add(casingPiece('casingBottom', 194.872, 345.128, 351.235, 188.765, iron()));
  g.add(casingPiece('abutR', -8.005, 8.005, 4.37, -4.37, blue()));

  // 뒤판: z −0.16 ~ −0.12(원판 앞면은 방사 무늬가 나오게 CylinderGeometry). 축은 이 판에 박혀 나온다
  const back = mesh(new THREE.CylinderGeometry(K426.RC, K426.RC, 0.04, 96).rotateX(PI / 2), iron());
  back.position.set(0, BY, -0.14);
  g.add(named(back, 'casingBack'));

  // 발 둘(한 메시): 윗변이 몸통 바깥 원에 0.03 박힌다
  const yc = (x: number): number => BY - Math.sqrt(K426.RC * K426.RC - x * x);
  const foot = (x0: number, x1: number): THREE.BufferGeometry =>
    extrude(
      shapeFrom([
        [x0, 0.25],
        [x1, 0.25],
        [x1, yc(x1) + 0.03],
        [x0, yc(x0) + 0.03]
      ]),
      0.22,
      0
    );
  const feet = mesh(merge([foot(-0.8, -0.5), foot(0.5, 0.8)]), iron());
  g.add(named(feet, 'feet'));

  const plate = mesh(new THREE.BoxGeometry(2, 0.08, 0.4), iron());
  plate.position.set(0, 0.22, 0);
  g.add(named(plate, 'basePlate'));
  return g;
}

/** 앞 덮개(반투명 유리) z 0.14 ~ 0.155 */
export function cover426(): THREE.Mesh {
  // 맑은 유리: 겉 반사를 끄고 앞면만 그려 피스톤·용수철 색이 뿌옇지 않게
  const gm = glass(0xffffff, 0.04) as THREE.MeshPhysicalMaterial;
  gm.clearcoat = 0;
  gm.roughness = 0.9;
  gm.side = THREE.FrontSide;
  gm.depthWrite = false;
  const m = mesh(new THREE.CylinderGeometry(K426.RC, K426.RC, 0.015, 96).rotateX(PI / 2), gm);
  m.castShadow = false;
  m.position.set(0, BY, 0.1475);
  return named(m, 'cover');
}

/** 통로 관 하나: 관 축 x, 안 반지름 0.04 바깥 0.052, 바깥 끝 테 고리 반지름 0.075 · 길이 0.03. 중심선 y, x 범위 [x0, x1], flangeAtX1 이면 x1 쪽이 바깥 끝 */
export function pipe426(name: string, y: number, x0: number, x1: number, flangeAtX1: boolean): THREE.Mesh {
  const xRod = (rIn: number, rOut: number, a: number, b: number): THREE.BufferGeometry => lathe(tubeProfile(rIn, rOut, a, b, 0), 32).rotateZ(-PI / 2);
  const f0 = flangeAtX1 ? x1 - 0.03 : x0;
  const f1 = flangeAtX1 ? x1 : x0 + 0.03;
  const m = mesh(merge([xRod(0.04, 0.052, x0, x1), xRod(0.04, 0.075, f0, f1)]), paint(0xb87333));
  m.position.set(0, y, 0);
  return named(m, name);
}

/** 네 관 한 묶음 */
export function pipes426(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pipes426';
  const [xa, xb] = K426.PIPE_X;
  g.add(pipe426('pipeInUpper', BY + 0.12, xa, xb, true));
  g.add(pipe426('pipeExUpper', BY + 0.12, -xb, -xa, false));
  g.add(pipe426('pipeInLower', BY - 0.12, -xb, -xa, false));
  g.add(pipe426('pipeExLower', BY - 0.12, xa, xb, true));
  return g;
}

/** 주축 B(고정, 뒤판 보스에서 나옴) — 뒤판 쪽 보스 darkSteel */
export function shaft426(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'shaft426';
  const shaft = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.178, 40).rotateX(PI / 2), steel());
  shaft.position.set(0, BY, (-0.29 - 0.112) / 2);
  g.add(named(shaft, 'shaftB'));
  const boss = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 40).rotateX(PI / 2), darkSteel());
  boss.position.set(0, BY, -0.27);
  g.add(named(boss, 'shaftBoss'));
  return g;
}

/** 허브 그룹(허브 + 노란 표시 + 축 끝 덮개 + 피스톤 둘). 위치 B, rotation.z = φ1 */
export function hub426(): {
  group: THREE.Group;
  piston1: THREE.Mesh;
  piston2: THREE.Mesh;
  spring1: Spring426;
  spring2: Spring426;
} {
  const g = new THREE.Group();
  g.name = 'hubGroup';
  g.position.set(0, BY, 0);
  const R = K426.RH;
  const sl = K426.SLOT;
  const xe = Math.sqrt(R * R - sl * sl);
  const a0 = Math.asin(sl / R) / D2R;
  const arc = (from: number, to: number): V2[] => {
    const n = Math.max(1, Math.ceil((to - from) / 3));
    const out: V2[] = [];
    for (let i = 0; i <= n; i++) {
      const a = (from + ((to - from) * i) / n) * D2R;
      out.push([R * Math.cos(a), R * Math.sin(a)]);
    }
    return out;
  };
  const si = K426.SLOT_IN;
  const pts: V2[] = [[si, sl], [xe, sl], ...arc(a0, 180 - a0), [-xe, sl], [-si, sl], [-si, -sl], [-xe, -sl], ...arc(180 + a0, 360 - a0), [xe, -sl], [si, -sl]];
  const hub = mesh(extrude(shapeFrom(pts), 0.234, 0), brass({ color: 0xe3b84a }));
  g.add(named(hub, 'hub'));

  // 노란 표시: 홈과 90° 어긋난 자리
  const mark = mesh(new THREE.BoxGeometry(0.06, 0.02, 0.004), paint(0xf2b619));
  mark.position.set(0, 0.4, 0.1185);
  mark.castShadow = false;
  g.add(named(mark, 'hubMark'));

  // 축 끝 덮개(허브에 0.005 박힘)
  const cap = mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.023, 32).rotateX(PI / 2), steel());
  cap.position.set(0, 0, (0.112 + 0.135) / 2);
  g.add(named(cap, 'shaftCap'));

  // 피스톤: 로컬(원점 = 끝 원 중심, +x 바깥)
  const RT = K426.RT;
  const L = K426.LP - RT;
  const [pd, ph] = K426.POCKET;
  const pp: V2[] = [[-L + pd, -ph], [-L, -ph], [-L, -RT], [0, -RT]];
  for (let k = 1; k <= 12; k++) {
    const a = (-90 + (180 * k) / 13) * D2R;
    pp.push([RT * Math.cos(a), RT * Math.sin(a)]);
  }
  pp.push([0, RT], [-L, RT], [-L, ph], [-L + pd, ph]);
  const pistonGeo = extrude(shapeFrom(pp), 0.224, 0);
  const p1 = named(mesh(pistonGeo, paint(0xd8432f)), 'pistonA1');
  const p2 = named(mesh(pistonGeo.clone(), paint(0xd8432f)), 'pistonA2');
  p2.rotation.z = PI;
  g.add(p1, p2);

  // 용수철 둘: 홈 바닥(축 쪽)과 피스톤 속 홈 바닥 사이. 길이는 set 으로 피스톤 자리에 맞춘다
  const spring1 = spring426('spring1');
  const spring2 = spring426('spring2');
  spring2.group.rotation.z = PI;
  g.add(spring1.group, spring2.group);
  return { group: g, piston1: p1, piston2: p2, spring1, spring2 };
}

// ───────────── 용수철(판화·원문에 없는 보충) ─────────────

export interface Spring426 {
  group: THREE.Group;
  /** s = 피스톤 끝 원 중심의 축에서 거리. 용수철 길이를 돌려준다 */
  set: (s: number) => number;
}

/** 용수철 길이 = 피스톤 속 홈 바닥 − 허브 홈 바닥 */
export function springLen426(s: number): number {
  return s - (K426.LP - K426.RT) + K426.POCKET[0] - K426.SLOT_IN;
}

/** 로컬 +x 로 뻗는 코일 용수철. 철사 굵기는 그대로 두고 간격만 바꾼다(꼭짓점을 다시 계산) */
export function spring426(name: string): Spring426 {
  const { turns, r, wire, z } = K426.SPRING;
  const PER = 20;
  const RAD = 8;
  const N = turns * PER;
  const pos = new Float32Array((N + 1) * (RAD + 1) * 3);
  const nor = new Float32Array(pos.length);
  const idx: number[] = [];
  for (let i = 0; i < N; i++)
    for (let j = 0; j < RAD; j++) {
      const a = i * (RAD + 1) + j;
      const b = a + RAD + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  const coil = mesh(geo, paint(0x18c8d8));
  coil.frustumCulled = false;
  const group = new THREE.Group();
  group.name = `${name}Group`;
  group.add(named(coil, name));
  const T = new THREE.Vector3();
  const A = new THREE.Vector3();
  const B2 = new THREE.Vector3();
  let last = -1;
  const set = (s: number): number => {
    const len = springLen426(s);
    if (Math.abs(len - last) < 1e-6) return len;
    last = len;
    // 양 끝 철사가 홈 바닥에 닿게 중심선은 철사 반지름만큼 안쪽에서 시작해 끝난다
    const x0 = K426.SLOT_IN + wire;
    const run = len - 2 * wire;
    const dx = run / (turns * 2 * PI);
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * turns * 2 * PI;
      const cy = Math.cos(u);
      const cz = Math.sin(u);
      T.set(dx, -r * cz, r * cy).normalize();
      A.set(0, cy, cz);
      B2.crossVectors(T, A);
      for (let j = 0; j <= RAD; j++) {
        const v = (j / RAD) * 2 * PI;
        const ca = Math.cos(v);
        const sa = Math.sin(v);
        const o = (i * (RAD + 1) + j) * 3;
        const nx = ca * A.x + sa * B2.x;
        const ny = ca * A.y + sa * B2.y;
        const nz = ca * A.z + sa * B2.z;
        nor[o] = nx;
        nor[o + 1] = ny;
        nor[o + 2] = nz;
        pos[o] = x0 + dx * u + wire * nx;
        pos[o + 1] = r * cy + wire * ny;
        pos[o + 2] = z + r * cz + wire * nz;
      }
    }
    (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (geo.getAttribute('normal') as THREE.BufferAttribute).needsUpdate = true;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return len;
  };
  set(K426.RO - K426.RT);
  return { group, set };
}

// ───────────── 방 채움 ─────────────

/** 방 채움 띠: 각도 a0 ~ a1(도)을 N 칸으로, 안쪽 반지름 0.554, 바깥 max(0.554, ρ − 0.004). 꼭짓점 수 고정, set 으로 위치만 고친다 */
export function chamberFill426(
  N = 48,
  steam = true,
  name = ''
): { mesh: THREE.Mesh; set: (a0Deg: number, a1Deg: number) => void } {
  const pos = new Float32Array((N + 1) * 2 * 3);
  const idx: number[] = [];
  for (let i = 0; i < N; i++) {
    const a = 2 * i;
    idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({
    color: steam ? 0xffffff : 0x8a8a8a,
    transparent: true,
    opacity: steam ? 0.55 : 0.5,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = 1;
  m.position.set(0, BY, 0);
  m.name = name;
  const z = K426.FILL_Z;
  const set = (a0: number, a1: number): void => {
    for (let i = 0; i <= N; i++) {
      const a = a0 + ((a1 - a0) * i) / N;
      const c = Math.cos(a * D2R);
      const s = Math.sin(a * D2R);
      const ro = Math.max(0.554, rho426(a) - 0.004);
      const o = i * 6;
      pos[o] = 0.554 * c;
      pos[o + 1] = 0.554 * s;
      pos[o + 2] = z;
      pos[o + 3] = ro * c;
      pos[o + 4] = ro * s;
      pos[o + 5] = z;
    }
    (geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  };
  set(0, 0);
  return { mesh: m, set };
}

// ───────────── 증기 점 ─────────────

const dotGeo = new THREE.SphereGeometry(0.026, 14, 10);

/** 길 위 점 묶음. 길 = 꺾은선 (x, y), 세계 z 0. place(t, opacity): s_j = (0.12 j + 0.5 t) mod 길이 */
export function steamDots426(
  path: V2[],
  count: number,
  color: number,
  name = ''
): { group: THREE.Group; place: (t: number, opacity?: number) => void } {
  const g = new THREE.Group();
  g.name = name;
  const mat = color === 0xffffff ? glow(0xffffff, 0.9) : paint(color, { roughness: 0.9 });
  const dots: THREE.Mesh[] = [];
  for (let j = 0; j < count; j++) {
    const d = mesh(dotGeo, mat);
    d.castShadow = false;
    d.receiveShadow = false;
    d.name = `${name}_${j}`;
    dots.push(d);
    g.add(d);
  }
  const cum: number[] = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1]! + Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]));
  const len = cum[cum.length - 1]!;
  const place = (t: number, opacity = 1): void => {
    if (opacity !== 1) {
      mat.transparent = true;
      mat.opacity = opacity;
    }
    dots.forEach((d, j) => {
      const s = mod(K426.DOT_GAP * j + K426.DOT_V * t, len);
      let i = 1;
      while (i < cum.length - 1 && cum[i]! < s) i++;
      const u = cum[i]! > cum[i - 1]! ? (s - cum[i - 1]!) / (cum[i]! - cum[i - 1]!) : 0;
      const a = path[i - 1]!;
      const b = path[i]!;
      d.position.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 0);
    });
  };
  place(0);
  return { group: g, place };
}

/** 방 속 점 한 방 몫: 흰 5 + 회색 5. setRoom(aSteam0, aSteam1, aEx0, aEx1, pistonDeg) — 각 구간 안 균등 5 점, 피스톤 각 6° 안은 숨김, 좁은 곳은 투명 */
export function roomDots426(name: string): {
  group: THREE.Group;
  setRoom: (s0: number, s1: number, e0: number, e1: number, pistonDeg: number) => void;
} {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(0, BY, 0);
  const whites: THREE.Mesh[] = [];
  const grays: THREE.Mesh[] = [];
  for (let j = 0; j < 5; j++) {
    const w = mesh(dotGeo, glow(0xffffff, 0.9));
    const gr = mesh(dotGeo, paint(0x8a8a8a, { roughness: 0.9 }));
    for (const d of [w, gr]) {
      d.castShadow = false;
      d.receiveShadow = false;
      (d.material as THREE.Material).transparent = true;
      g.add(d);
    }
    w.name = `${name}_w${j}`;
    gr.name = `${name}_g${j}`;
    whites.push(w);
    grays.push(gr);
  }
  const put = (d: THREE.Mesh, a: number, pDeg: number): void => {
    const r = rho426(a);
    const op = Math.min(1, Math.max(0, (r - 0.55 - 0.04) / 0.1));
    const dd = Math.abs(mod(a - pDeg + 180, 360) - 180);
    if (op <= 0.001 || dd < 8) {
      d.visible = false;
      return;
    }
    d.visible = true;
    (d.material as THREE.Material).opacity = op;
    const rr = (0.55 + r) / 2;
    d.position.set(rr * Math.cos(a * D2R), rr * Math.sin(a * D2R), 0);
  };
  const setRoom = (s0: number, s1: number, e0: number, e1: number, pDeg: number): void => {
    for (let j = 0; j < 5; j++) {
      put(whites[j]!, s0 + ((s1 - s0) * (j + 0.5)) / 5, pDeg);
      put(grays[j]!, e0 + ((e1 - e0) * (j + 0.5)) / 5, pDeg);
    }
  };
  return { group: g, setRoom };
}
