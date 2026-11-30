// 395 사방 콕 전용 키트 — 상수 K395, 닫힌 식 자세(state395), 마개(plug395)·콕 몸통(cockBody395)·꺾인 관(pipe395)·증기 점(steamDots395),
// 그리고 실린더·피스톤·크로스헤드·안내 막대·연결 막대·플라이휠 묶음. 설계표 docs/mm507-sheets/395.md 의 치수·식 그대로.
// 크랭크 각 θ = π·t 하나만 입력, 마개 ψ = θ/2 − 45°, 나머지는 닫힌 식.
import * as THREE from 'three';
import { brass, castIron, darkSteel, ghost, glass, glow, paint, steel } from '../../models/materials';
import { extrude, lathe, merge, mesh, rodProfile, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';

const PI = Math.PI;
const DEG = PI / 180;

type P3 = [number, number, number];

export const K395 = {
  /** 콕 중심 (x, y) */
  C: [-0.35, 2.2] as V2,
  RP: 0.4,
  R_BODY: [0.402, 0.52] as V2,
  PORT_R: 0.075,
  PASS_C: 0.4,
  PASS_R: [0.325, 0.475] as V2,
  /** 구멍 한쪽 각 반폭(rad) = asin(0.075/0.40) = 10.807° */
  W_HALF: Math.asin(0.075 / 0.4),
  /** 크랭크 축 (x, y) */
  CRANK: [1.45, 0.85] as V2,
  R_CRANK: 0.3,
  L_ROD: 0.85,
  L_PISTON_ROD: 0.95,
  OMEGA: PI,
  PIPE_SUP: [[-0.35, 2.7, 0], [-0.35, 3.15, 0]] as P3[],
  PIPE_EXH: [[-0.35, 1.7, 0], [-0.35, 1.45, 0], [-0.35, 1.45, 0.45]] as P3[],
  PIPE_L: [[-0.85, 2.2, 0], [-1.3, 2.2, 0], [-1.3, 0.85, 0], [-0.78, 0.85, 0]] as P3[],
  PIPE_R: [[0.15, 2.2, 0], [0.3, 2.2, 0], [0.3, 1.4, 0], [0.07, 1.4, 0], [0.07, 1.05, 0]] as P3[],
  DOT_GAP: 0.12,
  DOT_V: 0.6
};

// ───────────── 닫힌 식 ─────────────

export interface State395 {
  theta: number;
  psi: number;
  /** ψ + 45° 를 90° 로 접은 값(rad, −45° ~ 45°) */
  delta: number;
  /** 구멍 열림 몫 0 ~ 1 */
  f: number;
  /** 0 = 왼쪽 끝 증기·오른쪽 끝 배기, 1 = 반대 */
  k: number;
  /** 0 = 통로 A 가 증기, 1 = B */
  k2: number;
  xs: number;
  xp: number;
  pin: V2;
  rodAngle: number;
}

const pmod = (a: number, m: number): number => ((a % m) + m) % m;

export function state395(t: number): State395 {
  const R = K395.R_CRANK;
  const [XC, YC] = K395.CRANK;
  const theta = K395.OMEGA * t;
  const pin: V2 = [XC - R * Math.cos(theta), YC + R * Math.sin(theta)];
  const xs = XC - R * Math.cos(theta) - Math.sqrt(K395.L_ROD * K395.L_ROD - (R * Math.sin(theta)) ** 2);
  const xp = xs - K395.L_PISTON_ROD;
  const rodAngle = Math.atan2(pin[1] - YC, pin[0] - xs);
  const psi = theta / 2 - PI / 4;
  const psiD = psi / DEG;
  const deltaD = pmod(psiD + 45, 90) - 45;
  const hw = K395.W_HALF / DEG;
  const f = Math.max(0, 1 - Math.abs(deltaD) / (2 * hw));
  const k = pmod(Math.floor((psiD + 45) / 90 + 1e-9), 2);
  const k2 = pmod(Math.floor((psiD + 45) / 180 + 1e-9), 2);
  return { theta, psi, delta: deltaD * DEG, f, k, k2, xs, xp, pin, rodAngle };
}

// ───────────── 도우미 ─────────────

const boxG = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

/** z 축 원기둥(로컬 y → +z) */
const zRodG = (r: number, z0: number, z1: number, c = 0, seg = 48): THREE.BufferGeometry => lathe(rodProfile(r, z0, z1, c, c), seg).rotateX(PI / 2);
/** z 축 관 */
const zTubeG = (rIn: number, rOut: number, z0: number, z1: number, seg = 64): THREE.BufferGeometry => lathe(tubeProfile(rIn, rOut, z0, z1), seg).rotateX(PI / 2);
/** x 축 원기둥(로컬 y → +x) */
const xRodG = (r: number, x0: number, x1: number, c = 0, seg = 48): THREE.BufferGeometry => lathe(rodProfile(r, x0, x1, c, c), seg).rotateZ(-PI / 2);
/** x 축 관 */
const xTubeG = (rIn: number, rOut: number, x0: number, x1: number, seg = 64): THREE.BufferGeometry => lathe(tubeProfile(rIn, rOut, x0, x1), seg).rotateZ(-PI / 2);

const named = <T extends THREE.Object3D>(o: T, name: string): T => {
  o.name = name;
  return o;
};

// ───────────── 마개 ─────────────

const dist2 = (a: V2, b: V2): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

function rimArc(R: number, a0: number, a1: number, n = 14): V2[] {
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([R * Math.cos(a), R * Math.sin(a)]);
  }
  return out;
}

function circArc(c: V2, rho: number, a0: number, a1: number, n = 28): V2[] {
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([c[0] + rho * Math.cos(a), c[1] + rho * Math.sin(a)]);
  }
  return out;
}

/** 원호를 from 에 가까운 끝에서 시작하게 */
function orient(arc: V2[], from: V2): V2[] {
  return dist2(arc[arc.length - 1]!, from) < dist2(arc[0]!, from) ? [...arc].reverse() : arc;
}

/** 이어 붙이되 이어지는 첫 점(앞 조각의 끝과 같음)은 뺀다 */
function chain(parts: V2[][]): V2[] {
  const out: V2[] = [];
  parts.forEach((p, i) => out.push(...(i === 0 ? p : p.slice(1))));
  const a = out[0]!;
  const b = out[out.length - 1]!;
  if (dist2(a, b) < 1e-9) out.pop();
  return out;
}

const centerOf = (dirRad: number): V2 => [K395.PASS_C * Math.SQRT2 * Math.cos(dirRad), K395.PASS_C * Math.SQRT2 * Math.sin(dirRad)];
const DIR_A = 135 * DEG;
const DIR_B = 315 * DEG;

/** 원점 반지름 R 의 테와 중심 c 반지름 rho 원이 만나는 점의 테 위 각 반폭(c 방향 기준) */
const rimHalf = (R: number, c: V2, rho: number): number => {
  const d = Math.hypot(c[0], c[1]);
  return Math.acos((R * R + d * d - rho * rho) / (2 * R * d));
};
/** 같은 두 점이 원 c 위에서 원점 쪽 방향(c→원점)으로 가진 각 반폭 */
const circHalf = (R: number, c: V2, rho: number): number => {
  const d = Math.hypot(c[0], c[1]);
  return Math.acos((rho * rho + d * d - R * R) / (2 * rho * d));
};

/** 통로 한쪽 띠(고리 띠 ∩ 원판) 윤곽 — 반지름 rhoIn ~ rhoOut, 원판 반지름 R */
function bandOutline(dir: number, rhoIn: number, rhoOut: number, R: number): V2[] {
  const c = centerOf(dir);
  const ph0 = dir + PI;
  const bo = circHalf(R, c, rhoOut);
  const bi = circHalf(R, c, rhoIn);
  const ao = rimHalf(R, c, rhoOut);
  const ai = rimHalf(R, c, rhoIn);
  const outer = circArc(c, rhoOut, ph0 - bo, ph0 + bo);
  const end = outer[outer.length - 1]!;
  // 바깥 호의 끝이 테의 어느 쪽인지 → 그쪽 안 호 끝으로 테를 따라 이동
  const endAng = Math.atan2(end[1], end[0]);
  const useHigh = Math.abs(wrap(endAng - (dir + ao))) < Math.abs(wrap(endAng - (dir - ao)));
  const inner = circArc(c, rhoIn, ph0 - bi, ph0 + bi);
  const innerO = useHigh ? orient(inner, rimPt(R, dir + ai)) : orient(inner, rimPt(R, dir - ai));
  const a0 = useHigh ? dir + ao : dir - ao;
  const a1 = useHigh ? dir + ai : dir - ai;
  const b0 = useHigh ? dir - ai : dir + ai;
  const b1 = useHigh ? dir - ao : dir + ao;
  return chain([outer, rimArc(R, a0, a1, 4), innerO, rimArc(R, b0, b1, 4)]);
}
const rimPt = (R: number, a: number): V2 => [R * Math.cos(a), R * Math.sin(a)];
const wrap = (a: number): number => {
  let x = a;
  while (x > PI) x -= 2 * PI;
  while (x < -PI) x += 2 * PI;
  return x;
};

/** 마개 몸(놋쇠): 뒤 얇은 원판 + 통로 홈 둘을 앞에서 판 본체(핵심 + 섬 둘) */
function plugGeometry(): THREE.BufferGeometry {
  const R = K395.RP;
  const [rin, rout] = K395.PASS_R;
  const cA = centerOf(DIR_A);
  const cB = centerOf(DIR_B);
  const ao = rimHalf(R, cA, rout);
  const ai = rimHalf(R, cA, rin);
  const bo = circHalf(R, cA, rout);
  const bi = circHalf(R, cA, rin);
  // 핵심: 테를 따라가다 홈 어귀에서 바깥 호(반지름 rout)로 파고든다
  const arcOuter = (c: V2, dir: number, from: V2): V2[] => orient(circArc(c, rout, dir + PI - bo, dir + PI + bo), from);
  const p1 = rimArc(R, DIR_B + ao, DIR_A - ao + 2 * PI);
  const a1 = arcOuter(cA, DIR_A, p1[p1.length - 1]!);
  const p2 = rimArc(R, DIR_A + ao, DIR_B - ao);
  const b1 = arcOuter(cB, DIR_B, p2[p2.length - 1]!);
  const core = chain([p1, a1, p2, b1]);
  // 섬: 홈과 테 사이 조각(노란 표시가 앉는 곳)
  const island = (c: V2, dir: number): V2[] => {
    const r = rimArc(R, dir - ai, dir + ai);
    const arc = orient(circArc(c, rin, dir + PI - bi, dir + PI + bi), r[r.length - 1]!);
    return chain([r, arc]);
  };
  const coreGeo = extrude(shapeFrom(core), 0.17).translate(0, 0, 0.005); // z −0.08 ~ 0.09
  const isA = extrude(shapeFrom(island(cA, DIR_A)), 0.17).translate(0, 0, 0.005);
  const isB = extrude(shapeFrom(island(cB, DIR_B)), 0.17).translate(0, 0, 0.005);
  const back = zRodG(R, -0.09, -0.075, 0, 64);
  return merge([coreGeo, isA, isB, back]);
}

/** 마개 묶음(그룹 이름 plugGroup, 원점 = 콕 중심) — 몸 plug, 노란 표시 plugMark, 통로 빛 passageGlowA·B */
export function plug395(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'plugGroup';
  g.position.set(K395.C[0], K395.C[1], 0);
  g.add(named(mesh(plugGeometry(), brass()), 'plug'));
  // 노란 표시: 섬 A(각 135°) 앞면 반지름 0.33
  const markGeo = boxG(-0.03, 0.03, -0.01, 0.01, 0.089, 0.093).rotateZ(DIR_A);
  markGeo.translate(0.33 * Math.cos(DIR_A), 0.33 * Math.sin(DIR_A), 0);
  g.add(named(mesh(markGeo, paint(0xf2b619)), 'plugMark'));
  // 통로 빛: 홈보다 0.002 안쪽, 바닥은 홈 바닥 아래로 묻는다
  const [rin, rout] = K395.PASS_R;
  const mk = (dir: number, name: string): THREE.Mesh => {
    const geo = extrude(shapeFrom(bandOutline(dir, rin + 0.002, rout - 0.002, K395.RP - 0.002)), 0.138).translate(0, 0, -0.009); // z −0.078 ~ 0.06
    const m = glow(0xffffff, 0.9);
    m.transparent = true;
    m.depthWrite = false;
    m.opacity = 0.5;
    const o = mesh(geo, m);
    o.castShadow = false;
    return named(o, name);
  };
  g.add(mk(DIR_A, 'passageGlowA'), mk(DIR_B, 'passageGlowB'));
  return g;
}

/** 통로 빛 한 칸의 색·불투명도 */
export function setGlow395(m: THREE.Mesh, steam: boolean, f: number): void {
  const mat = m.material as THREE.MeshStandardMaterial;
  const c = steam ? 0xffffff : 0x8a8a8a;
  mat.color.setHex(c);
  mat.emissive.setHex(c);
  mat.opacity = steam ? 0.15 + 0.6 * f : 0.15 + 0.5 * f;
}

// ───────────── 콕 몸통 ─────────────

/** 둘레벽(반지름 rIn ~ rOut, z ±hz)에 반지름 방향 원구멍 넷(각 0·90·180·270°)을 뚫은 고리. 둘레면은 구멍을 한가운데 둔 4장 조각 */
function portedRing(rIn: number, rOut: number, hz: number, portR: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const Ns = 16;
  const N = Ns * 4;
  const M = 6;
  const tri = (a: number, b: number, c: number): void => {
    const A = new THREE.Vector3(pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]);
    const B = new THREE.Vector3(pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]);
    const C = new THREE.Vector3(pos[c * 3], pos[c * 3 + 1], pos[c * 3 + 2]);
    const n = B.sub(A).cross(C.sub(A));
    const dot = n.x * nor[a * 3]! + n.y * nor[a * 3 + 1]! + n.z * nor[a * 3 + 2]!;
    if (dot >= 0) idx.push(a, b, c);
    else idx.push(a, c, b);
  };
  const quad = (a: number, b: number, c: number, d: number): void => {
    tri(a, b, c);
    tri(b, d, c);
  };
  const tile = (rad: number, sign: number, phic: number): void => {
    const Wu = (PI / 4) * rad;
    const Q: V2[] = [];
    for (let i = 0; i < Ns; i++) Q.push([Wu, -hz + (2 * hz * i) / Ns]);
    for (let i = 0; i < Ns; i++) Q.push([Wu - (2 * Wu * i) / Ns, hz]);
    for (let i = 0; i < Ns; i++) Q.push([-Wu, hz - (2 * hz * i) / Ns]);
    for (let i = 0; i < Ns; i++) Q.push([-Wu + (2 * Wu * i) / Ns, -hz]);
    const H: V2[] = Q.map(([u, z]) => {
      const a = Math.atan2(z, u);
      const t = portR * Math.cos(a);
      return [rad * Math.asin(t / rad), portR * Math.sin(a)];
    });
    const base = pos.length / 3;
    for (let m = 0; m <= M; m++) {
      const w = m / M;
      for (let k = 0; k < N; k++) {
        const u = H[k]![0] + (Q[k]![0] - H[k]![0]) * w;
        const z = H[k]![1] + (Q[k]![1] - H[k]![1]) * w;
        const ph = phic + u / rad;
        pos.push(rad * Math.cos(ph), rad * Math.sin(ph), z);
        nor.push(sign * Math.cos(ph), sign * Math.sin(ph), 0);
      }
    }
    for (let m = 0; m < M; m++) {
      for (let k = 0; k < N; k++) {
        const k1 = (k + 1) % N;
        quad(base + m * N + k, base + m * N + k1, base + (m + 1) * N + k, base + (m + 1) * N + k1);
      }
    }
  };
  const wall = (phic: number): void => {
    const rad: V2 = [Math.cos(phic), Math.sin(phic)];
    const tan: V2 = [-Math.sin(phic), Math.cos(phic)];
    const base = pos.length / 3;
    for (let k = 0; k <= N; k++) {
      const a = (k / N) * 2 * PI;
      const t = portR * Math.cos(a);
      const z = portR * Math.sin(a);
      for (const r of [rOut, rIn]) {
        const s = Math.sqrt(r * r - t * t);
        pos.push(rad[0] * s + tan[0] * t, rad[1] * s + tan[1] * t, z);
        nor.push(-tan[0] * Math.cos(a), -tan[1] * Math.cos(a), -Math.sin(a));
      }
    }
    for (let k = 0; k < N; k++) quad(base + k * 2, base + k * 2 + 1, base + (k + 1) * 2, base + (k + 1) * 2 + 1);
  };
  for (let i = 0; i < 4; i++) {
    const ph = (i * PI) / 2;
    tile(rOut, 1, ph);
    tile(rIn, -1, ph);
    wall(ph);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}

/** 콕 몸통 묶음 — cockBody(무쇠: 구멍 넷 둘레벽 + 앞 테 면 + 뒤 판), cockCover(투명 앞 덮개). 원점 = 콕 중심 */
export function cockBody395(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'cockGroup';
  g.position.set(K395.C[0], K395.C[1], 0);
  const [rin, rout] = K395.R_BODY;
  const ring = portedRing(rin, rout, 0.1, K395.PORT_R);
  const face = new THREE.RingGeometry(rin, rout, 96, 1).translate(0, 0, 0.1);
  const plate = zTubeG(0.036, 0.522, -0.14, -0.098, 96); // 가운데 구멍 0.036(축 0.035)
  g.add(named(mesh(merge([ring, face, plate]), castIron()), 'cockBody'));
  const cover = mesh(zRodG(0.521, 0.098, 0.12, 0, 96), glass(0xcfe8ff, 0.22));
  cover.castShadow = false;
  g.add(named(cover, 'cockCover'));
  return g;
}

/** 콕 받침 팔 둘(한 메시) — 뒤판에서 나와 콕 뒤 판에 박힌다 */
export function cockBracket395(): THREE.Mesh {
  const geo = merge([boxG(-0.45, -0.25, 2.53, 2.63, -0.3, -0.13), boxG(-0.75, -0.6, 1.8, 1.9, -0.3, -0.13)]);
  return named(mesh(geo, castIron()), 'cockBracket');
}

// ───────────── 관 ─────────────

/** 꺾인 구리 관(안 0.075 바깥 0.095) — 꺾임마다 구 0.095, 끝 테 고리 선택. 한 메시, 이름 name */
export function pipe395(points: P3[], name: string, flange: 'start' | 'end' | null = null): THREE.Mesh {
  const geos: THREE.BufferGeometry[] = [];
  const pts = points.map((p) => new THREE.Vector3(...p));
  const up = new THREE.Vector3(0, 1, 0);
  const along = (a: THREE.Vector3, dir: THREE.Vector3, g: THREE.BufferGeometry): THREE.BufferGeometry => {
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir));
    return g.translate(a.x, a.y, a.z);
  };
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const len = a.distanceTo(b);
    const dir = b.clone().sub(a).normalize();
    geos.push(along(a, dir, lathe(tubeProfile(0.075, 0.095, 0, len), 32)));
    if (i > 0) geos.push(new THREE.SphereGeometry(0.095, 24, 16).translate(a.x, a.y, a.z));
  }
  if (flange !== null) {
    const e = flange === 'end' ? pts[pts.length - 1]! : pts[0]!;
    const q = flange === 'end' ? pts[pts.length - 2]! : pts[1]!;
    const dir = e.clone().sub(q).normalize(); // 바깥(끝) 쪽 방향
    // 테 고리는 끝 면에서 0.03 안쪽까지
    const g = lathe(tubeProfile(0.095, 0.13, -0.03, 0, 0), 40);
    geos.push(along(e, dir, g));
  }
  const mat = paint(0xb87333, { roughness: 0.4 });
  mat.transparent = true;
  mat.opacity = 0.6; // 속의 증기 점이 비치되, 이름표 지시선 대상(불투명도 0.6 이상)은 유지
  return named(mesh(merge(geos), mat), name);
}

// ───────────── 증기 점 ─────────────

export interface SteamDots395 {
  group: THREE.Group;
  /** s_j = (간격·j + 빠르기·t) mod 길이. reverse 면 길 끝에서 거꾸로. 불투명도 opacity */
  place(t: number, speed: number, reverse: boolean, opacity: number): void;
}

export function steamDots395(path: THREE.Vector3[], count: number, color: number, name = ''): SteamDots395 {
  const g = new THREE.Group();
  g.name = name;
  const cum: number[] = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1]! + path[i]!.distanceTo(path[i - 1]!));
  const len = cum[cum.length - 1]!;
  const mat = glow(color, 0.9);
  mat.transparent = true;
  mat.depthTest = false; // 관 속에서도 보이게
  mat.depthWrite = false;
  const geo = new THREE.SphereGeometry(0.028, 14, 10);
  const dots: THREE.Mesh[] = [];
  for (let j = 0; j < count; j++) {
    const d = mesh(geo, mat);
    d.castShadow = false;
    d.receiveShadow = false;
    d.renderOrder = 6;
    d.name = `${name}_${j}`;
    dots.push(d);
    g.add(d);
  }
  const pointAt = (s: number, out: THREE.Vector3): void => {
    let i = 1;
    while (i < cum.length - 1 && cum[i]! < s) i++;
    const s0 = cum[i - 1]!;
    const s1 = cum[i]!;
    const u = s1 > s0 ? (s - s0) / (s1 - s0) : 0;
    out.copy(path[i - 1]!).lerp(path[i]!, u);
  };
  return {
    group: g,
    place(t, speed, reverse, opacity) {
      mat.opacity = Math.max(0, Math.min(1, opacity));
      g.visible = opacity > 0.01;
      for (let j = 0; j < dots.length; j++) {
        let s = pmod(K395.DOT_GAP * j + speed * t, len);
        if (reverse) s = len - s;
        pointAt(s, dots[j]!.position);
      }
    }
  };
}

// ───────────── 실린더·피스톤·증기 ─────────────

const CY = 0.85;

/** 실린더 묶음: cylinder(투명), cylCovers(덮개 둘 + 막대 패킹), cylFeet(발 둘) */
export function cylinder395(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'cylinderGroup';
  const tube = mesh(xTubeG(0.18, 0.22, -0.752, 0.122), glass(0xcfe8ff, 0.3));
  tube.castShadow = false;
  tube.position.y = CY;
  g.add(named(tube, 'cylinder'));
  const covers = mesh(merge([xRodG(0.24, -0.8, -0.75), xTubeG(0.031, 0.24, 0.12, 0.17), xTubeG(0.031, 0.06, 0.168, 0.23)]), castIron());
  covers.position.y = CY;
  g.add(named(covers, 'cylCovers'));
  const feet = mesh(merge([boxG(-0.7, -0.6, 0.178, 0.632, -0.08, 0.08), boxG(-0.05, 0.05, 0.178, 0.632, -0.08, 0.08)]), castIron());
  g.add(named(feet, 'cylFeet'));
  return g;
}

/** 피스톤(빨강) — 원점 = 피스톤 중심(x 이동은 position.x) */
export function piston395(): THREE.Mesh {
  const m = mesh(xRodG(0.178, -0.03, 0.03, 0.004), paint(0xd8432f));
  m.position.set(0, CY, 0);
  return named(m, 'piston');
}

/** 실린더 속 증기 둘 — 단위 길이(x 0 ~ 1)이고 position.x·scale.x 로 늘인다 */
export function steamVolumes395(): { left: THREE.Mesh; right: THREE.Mesh } {
  const mk = (geo: THREE.BufferGeometry, name: string): THREE.Mesh => {
    const m = mesh(geo, ghost(0xffffff, 0.25));
    m.castShadow = false;
    m.receiveShadow = false;
    m.position.y = CY;
    return named(m, name);
  };
  return {
    left: mk(xRodG(0.175, 0, 1, 0, 48), 'steamLeft'),
    right: mk(xTubeG(0.032, 0.175, 0, 1, 48), 'steamRight')
  };
}

/** 증기 칸의 색·불투명도 */
export function setSteam395(m: THREE.Mesh, steam: boolean, f: number): void {
  const mat = m.material as THREE.MeshStandardMaterial;
  mat.color.setHex(steam ? 0xffffff : 0x8a8a8a);
  mat.emissive.setHex(steam ? 0xffffff : 0x444444);
  mat.emissiveIntensity = steam ? 0.35 : 0.2;
  mat.opacity = steam ? 0.25 + 0.35 * f : 0.2;
}

/** 피스톤 막대(x 0 ~ 0.95, position.x = x_p) */
export function pistonRod395(): THREE.Mesh {
  const m = mesh(xRodG(0.03, 0, K395.L_PISTON_ROD, 0.004), steel());
  m.position.set(0, CY, 0);
  return named(m, 'pistonRod');
}

/** 크로스헤드와 핀 — position.x = x_s */
export function crosshead395(): { head: THREE.Mesh; pin: THREE.Mesh } {
  const head = named(mesh(boxG(-0.06, 0.06, 0.792 - CY, 0.908 - CY, -0.06, 0.06), darkSteel()), 'crosshead');
  head.position.set(0, CY, 0);
  const pin = named(mesh(zRodG(0.025, 0.05, 0.14, 0.003, 24), steel()), 'crossPin');
  pin.position.set(0, CY, 0);
  return { head, pin };
}

/** 안내 막대 둘(한 메시)과 받침 */
export function guide395(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'guideGroup';
  g.add(named(mesh(merge([boxG(0.235, 1.01, 0.73, 0.79, -0.06, 0.06), boxG(0.235, 1.01, 0.91, 0.97, -0.06, 0.06)]), steel()), 'guideBars'));
  const frame = merge([boxG(0.235, 0.295, 0.178, 0.732, -0.06, 0.06), boxG(0.95, 1.01, 0.178, 0.732, -0.06, 0.06), boxG(0.55, 0.65, 0.91, 0.97, -0.3, -0.058)]);
  g.add(named(mesh(frame, castIron()), 'guideFrame'));
  return g;
}

/** 연결 막대 — 그룹 위치 (x_s, 0.85, 0), rotation.z = 막대 각. 로컬 +x 가 크로스헤드 핀 → 크랭크 핀 */
export function conRod395(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'conRod';
  const L = K395.L_ROD;
  const geo = merge([zTubeG(0.026, 0.045, 0.085, 0.115, 40), zTubeG(0.026, 0.045, 0.085, 0.115, 40).translate(L, 0, 0), boxG(0.04, L - 0.04, -0.025, 0.025, 0.085, 0.115)]);
  g.add(named(mesh(geo, paint(0x2f6db5)), 'conRodBody'));
  g.position.set(0, CY, 0);
  return g;
}

/** 플라이휠 묶음(그룹 flywheelGroup, 위치 크랭크 축, rotation.z = −θ): flywheel(테+허브+바퀴살), flywheelMark, crankPin */
export function flywheel395(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'flywheelGroup';
  g.position.set(K395.CRANK[0], K395.CRANK[1], 0);
  const parts: THREE.BufferGeometry[] = [zTubeG(0.34, 0.4, -0.05, 0.05, 96), zTubeG(0.041, 0.07, -0.05, 0.05, 40)];
  for (let i = 0; i < 4; i++) parts.push(boxG(0.065, 0.345, -0.025, 0.025, -0.04, 0.04).rotateZ((i * PI) / 2));
  g.add(named(mesh(merge(parts), castIron()), 'flywheel'));
  g.add(named(mesh(boxG(-0.025, 0.025, 0.355, 0.385, 0.049, 0.053), paint(0xf2b619)), 'flywheelMark'));
  const pin = mesh(zRodG(0.025, 0.03, 0.14, 0.003, 24), steel());
  pin.position.set(-K395.R_CRANK, 0, 0);
  g.add(named(pin, 'crankPin'));
  return g;
}
