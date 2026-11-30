// 429 홀리의 이중 타원 회전 기관 전용 키트 — 상수 K429, 닫힌 식(state429), 타원 피스톤(rotor429), 몸통·뒤판·덮개·다리·받침판(casing429),
// 방 채움(roomFill429), 증기 점(steamDots429). 설계표 docs/mm507-sheets/429.md 의 치수·식 그대로.
import * as THREE from 'three';
import { castIron, darkSteel, glass, glow, paint } from '../../models/materials';
import { extrude, merge, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { ellipticalOutline, ovalPitch, pitchRoll } from './gear2';
import { setMM } from './mm';

const DEG = Math.PI / 180;

export const K429 = {
  M: [0, 1.55] as V2,
  C1: [-0.54, 1.55] as V2,
  C2: [0.54, 1.55] as V2,
  A: 0.62,
  B: 0.46,
  NT: 22,
  THICK: 0.22,
  W: 0.2,
  R_CAS: 0.674,
  R_OUT: 0.764,
  PIPE_HALF: 0.09,
  WALL: 0.04,
  WAIST: 36.754,
  FILL_Z: -0.115
};

export const PIT429 = ovalPitch(K429.A, K429.B);

export type P3 = [number, number, number];

/** z0 ~ z1 로 압출한 판 */
function slab(pts: V2[], z0: number, z1: number): THREE.BufferGeometry {
  const geo = extrude(shapeFrom(pts), z1 - z0);
  geo.translate(0, 0, (z0 + z1) / 2);
  return geo;
}

/** 중심 (cx, cy) 반지름 r 의 호 a0 → a1(도), 최대 3° 간격(끝점 정확) */
function arc(cx: number, cy: number, r: number, a0: number, a1: number): V2[] {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 3));
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (a0 + ((a1 - a0) * i) / n) * DEG;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}

// ───────────── 닫힌 식 ─────────────

export interface State429 {
  th1: number;
  th2: number;
  ratio: number;
}

export function state429(t: number): State429 {
  const th1 = (40 + 45 * t) * DEG;
  const th2 = pitchRoll(PIT429, th1, PIT429.L / 4);
  const r1 = PIT429.r(-th1);
  return { th1, th2, ratio: r1 / (PIT429.d - r1) };
}

// ───────────── 타원 피스톤 ─────────────

/** 타원 피스톤 그룹(축 = 로컬 원점, 위치는 호출자가). 몸 메시 이름 = name('rotorL'·'rotorR'), 그룹 이름 = name + 'Group', 패킹 둘 pack{L|R}0·1 */
export function rotor429(color: number, name: string): THREE.Group {
  const side = name.endsWith('L') ? 'L' : 'R';
  const g = new THREE.Group();
  g.name = name + 'Group';
  const outline = ellipticalOutline(PIT429, K429.NT, false, K429.THICK);
  const body = mesh(extrude(shapeFrom(outline), K429.W), paint(color));
  body.name = name;
  body.userData.outline = outline;
  setMM(body, { kind: 'gear', teeth: K429.NT, module: PIT429.L / K429.NT / Math.PI, noncircular: true });
  g.add(body);
  // 허브: 정면을 보는 원판이라 CylinderGeometry
  const hubGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.21, 48);
  hubGeo.rotateX(Math.PI / 2);
  const hub = mesh(hubGeo, darkSteel());
  hub.name = 'hub' + side;
  g.add(hub);
  // 끝 패킹: 긴 끝 이 꼭대기 속에 박은 검은 고무 띠(반지름 0.645 ~ 0.668, 접선 ±0.012)
  for (let k = 0; k < 2; k++) {
    const geo = new THREE.BoxGeometry(0.023, 0.024, 0.204);
    geo.translate(0.6565, 0, 0);
    geo.rotateZ(k * Math.PI);
    const pk = mesh(geo, paint(0x2b2b2b, { roughness: 0.8, metalness: 0 }));
    pk.name = 'pack' + side + k;
    g.add(pk);
  }
  return g;
}

// ───────────── 몸통 ─────────────

/** 왼쪽 몸통 조각 윤곽(세계 좌표). 오른쪽은 x 부호를 뒤집어 쓴다 */
function casingOutline(): V2[] {
  const [mx, my] = K429.M;
  const [cx, cy] = K429.C1;
  const pts: V2[] = [];
  const push = (x: number, y: number): void => void pts.push([mx + x, my + y]);
  push(-0.09, 1.25);
  push(-0.09, 0.5018);
  for (const p of arc(cx, cy, K429.R_CAS, 48.08, 311.92)) pts.push(p);
  push(-0.09, -0.5018);
  push(-0.09, -1.1);
  push(-0.13, -1.1);
  push(-0.13, -0.6447);
  for (const p of arc(cx, cy, K429.R_OUT, 302.45, 57.55)) pts.push(p);
  push(-0.13, 0.6447);
  push(-0.13, 1.25);
  return pts;
}

/** 뒤판·덮개 윤곽 */
function plateOutline(): V2[] {
  const [mx, my] = K429.M;
  const [c1x, c1y] = K429.C1;
  const [c2x, c2y] = K429.C2;
  const pts: V2[] = [];
  for (const p of arc(c1x, c1y, K429.R_OUT, 57.55, 302.45)) pts.push(p);
  pts.push([mx - 0.13, my - 0.6447], [mx - 0.13, my - 1.1], [mx + 0.13, my - 1.1], [mx + 0.13, my - 0.6447]);
  for (const p of arc(c2x, c2y, K429.R_OUT, 237.55, 482.45)) pts.push(p);
  pts.push([mx + 0.13, my + 0.6447], [mx + 0.13, my + 1.25], [mx - 0.13, my + 1.25]);
  return pts;
}

/** 몸통 두 조각·뒤판·덮개·다리·받침판 — 모두 고정 부품 */
export function casing429(): THREE.Group {
  const g = new THREE.Group();
  const left = casingOutline();
  const right: V2[] = left.map(([x, y]) => [-x, y] as V2).reverse();
  const cL = mesh(slab(left, -0.12, 0.12), castIron());
  cL.name = 'casingL';
  const cR = mesh(slab(right, -0.12, 0.12), castIron());
  cR.name = 'casingR';
  const back = mesh(slab(plateOutline(), -0.16, -0.12), castIron({ color: 0x5c5f66 }));
  back.name = 'casingBack';
  const cover = mesh(slab(plateOutline(), 0.13, 0.145), glass(0xcfe8ff, 0.18));
  cover.name = 'cover';
  cover.castShadow = false;
  // 받침판
  const base = mesh(new THREE.BoxGeometry(2.4, 0.08, 0.4), castIron());
  base.position.set(0, 0.22, 0);
  base.name = 'basePlate';
  // 다리 둘(몸통에 0.03 박힘). 몸통 면과 같은 자리 면이 안 생기게 z 를 0.002 줄임
  const yc = (x: number): number => 1.55 - Math.sqrt(0.764 * 0.764 - (x - 0.54) * (x - 0.54));
  const x0 = 0.7;
  const x1 = 1.0;
  const legR = slab([[x0, 0.26], [x1, 0.26], [x1, yc(x1) + 0.03], [x0, yc(x0) + 0.03]], -0.118, 0.118);
  const legL = slab([[-x0, 0.26], [-x0, yc(x0) + 0.03], [-x1, yc(x1) + 0.03], [-x1, 0.26]], -0.118, 0.118);
  const legs = mesh(merge([legR, legL]), castIron());
  legs.name = 'legs';
  g.add(cL, cR, back, cover, base, legs);
  return g;
}

// ───────────── 방 채움 ─────────────

const COL_STEAM = new THREE.Color(0xffffff);
const COL_TRAP = new THREE.Color(0xdfe9f5);
const COL_EXH = new THREE.Color(0x8a8a8a);

export { COL_STEAM, COL_TRAP, COL_EXH };

/** 방 판정 색(a = 그 피스톤 축 둘레 각(도, 몸통 벽이 도는 쪽을 반시계로 본 것), tip = 긴 끝 한쪽의 각(도)) */
export function roomColor429(a: number, tip: number): THREE.Color {
  const W = K429.WAIST;
  const na = ((a % 360) + 360) % 360;
  if (na < W || na > 360 - W) return (na < 180 ? na : na - 360) >= 0 ? COL_STEAM : COL_EXH;
  const tips = [((tip % 360) + 360) % 360, (((tip + 180) % 360) + 360) % 360].filter((x) => x >= W && x <= 360 - W).sort((p, q) => p - q);
  const ta = tips[0] ?? W;
  const tb = tips.length > 1 ? tips[1]! : null;
  if (na <= ta) return COL_STEAM;
  if (tb !== null && na <= tb) return COL_TRAP;
  return COL_EXH;
}

/** 축 둘레 2° 쐐기 180 개. paint(th) = 그 피스톤 각 th(rad, 왼쪽은 θ1, 오른쪽은 θ2)로 색을 칠한다 */
export function roomFill429(side: 'L' | 'R'): { mesh: THREE.Mesh; paint: (th: number) => void } {
  const [cx, cy] = side === 'L' ? K429.C1 : K429.C2;
  const N = 180;
  const pos = new Float32Array(N * 9);
  const col = new Float32Array(N * 9);
  const rho = (a: number): number => {
    const c = Math.cos(a);
    const toMid = side === 'L' ? c > 0 : c < 0;
    return toMid ? Math.min(0.671, 0.54 / Math.abs(c)) : 0.671;
  };
  const pAt = (a: number): V2 => [cx + rho(a) * Math.cos(a), cy + rho(a) * Math.sin(a)];
  for (let i = 0; i < N; i++) {
    const a0 = i * 2 * DEG;
    const p0 = pAt(a0);
    const p1 = pAt(a0 + 2 * DEG);
    pos.set([cx, cy, K429.FILL_Z, p0[0], p0[1], K429.FILL_Z, p1[0], p1[1], K429.FILL_Z], i * 9);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
  const m = new THREE.Mesh(geo, mat);
  m.name = side === 'L' ? 'fillL' : 'fillR';
  m.frustumCulled = false;
  m.renderOrder = 1;
  const attr = geo.getAttribute('color') as THREE.BufferAttribute;
  const paintFn = (th: number): void => {
    const thDeg = th / DEG;
    for (let i = 0; i < N; i++) {
      const ac = i * 2 + 1;
      const c = side === 'L' ? roomColor429(ac, thDeg) : roomColor429(180 - ac, 180 - thDeg);
      for (let k = 0; k < 3; k++) attr.setXYZ(i * 3 + k, c.r, c.g, c.b);
    }
    attr.needsUpdate = true;
  };
  return { mesh: m, paint: paintFn };
}

// ───────────── 증기 점 ─────────────

export interface Dots429 {
  group: THREE.Group;
  dots: THREE.Mesh[];
  /** 경로 위 점 자리 갱신(시간 t 만의 함수) */
  move(t: number): void;
}

const dotGeo = new THREE.SphereGeometry(0.022, 14, 10);

export function makeDot429(color: number, name: string): THREE.Mesh {
  const m = mesh(dotGeo, glow(color, 0.9));
  m.castShadow = false;
  m.receiveShadow = false;
  m.renderOrder = 6;
  m.name = name;
  return m;
}

export function setDotColor429(d: THREE.Mesh, c: THREE.Color): void {
  const mat = d.material as THREE.MeshStandardMaterial;
  mat.color.copy(c);
  mat.emissive.copy(c);
}

/** 경로(꺾은선)를 따라 간격 0.12, 빠르기 0.5/초로 흐르는 점 count 개 */
export function steamDots429(path: P3[], count: number, color: number, name: string): Dots429 {
  const g = new THREE.Group();
  g.name = name;
  const cum: number[] = [0];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const len = cum[cum.length - 1]!;
  const dots: THREE.Mesh[] = [];
  for (let j = 0; j < count; j++) {
    const d = makeDot429(color, `${name}_${j}`);
    dots.push(d);
    g.add(d);
  }
  const move = (t: number): void => {
    dots.forEach((d, j) => {
      const s = (((0.12 * j + 0.5 * t) % len) + len) % len;
      let i = 1;
      while (i < cum.length - 1 && cum[i]! < s) i++;
      const s0 = cum[i - 1]!;
      const s1 = cum[i]!;
      const u = s1 > s0 ? (s - s0) / (s1 - s0) : 0;
      const a = path[i - 1]!;
      const b = path[i]!;
      d.position.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u);
    });
  };
  move(0);
  return { group: g, dots, move };
}
