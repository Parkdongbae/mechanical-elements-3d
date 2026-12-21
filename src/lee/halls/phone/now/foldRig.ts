// 접히는 화면의 단면 장치(여닫이) — 큰 전화기 모형과 확대 단면판이 같은 코드를 쓴다.
// 옆에서 본 단면(x 가로, y 세로)을 z 방향으로 길게 늘인 모양: 지지판 두 쪽이 한가운데 축(피벗)을 돌고, 그 위에 필름 층과 화면 층이 한 줄로 이어져 있다.
// 접으면 두 판이 서로 마주 서고, 힌지 자리의 화면은 「물방울」 꼴로 말려 들어간다. 「꺾어 접기」는 한 점에서 바로 꺾이는 경우를 보여 주는 비교용이다.
// 펼친 모양(f = 0) → 접은 모양(f = 1). 매 프레임이 아니라 값이 바뀔 때만 다시 계산한다(dirty).

import * as THREE from 'three';

export type FoldMode = 'round' | 'kink';

export interface FoldSpec {
  /** 판 길이(피벗에서 바깥 끝까지) */
  W: number;
  /** 판 반두께 */
  vh: number;
  /** 필름 층·화면 층 두께 */
  filmT: number;
  scrT: number;
  /** z 방향 길이 */
  depth: number;
  /** 둥글게 말 때: 피벗 반간격 p, 피벗 높이(판 가운데 기준 위쪽 +), 곡선 손잡이 길이 k */
  round: { p: number; pivotV: number; k: number };
  /** 꺾어 접을 때 */
  kink: { p: number; pivotV: number; k: number };
  /** 접었을 때 두 판 끝이 얼마나 가까워지는지(0~1, 1이면 맞닿음) */
  tip: number;
}

const NL = 8; // 왼쪽 판 위 표본 수
const NB = 40; // 곡선 구간
const NR = 7;
const N = NL + NB + NR;

export const HEAT_LOW = new THREE.Color(0xaab4c0);
const HEAT_MID = new THREE.Color(0xffc531);
const HEAT_HI = new THREE.Color(0xf0281c);
const TINT_LOW = new THREE.Color(0xffffff);
const TINT_HI = new THREE.Color(0x4f8dff);

export function heat(e: number, out: THREE.Color): THREE.Color {
  const k = Math.max(0, Math.min(1, e));
  if (k < 0.5) return out.copy(HEAT_LOW).lerp(HEAT_MID, k * 2);
  return out.copy(HEAT_MID).lerp(HEAT_HI, (k - 0.5) * 2);
}

interface Layer {
  geo: THREE.BufferGeometry;
  o0: number;
  o1: number;
}

function makeLayer(o0: number, o1: number): Layer {
  const geo = new THREE.BufferGeometry();
  const V = N * 8;
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V * 3), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(V * 3), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(V * 2), 2));
  const col = new Float32Array(V * 3).fill(1);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const idx: number[] = [];
  // 면 4종, 면마다 시료 N 개 × 2 점. 면 f 의 시작 번호 = f * 2N
  for (let j = 0; j < N - 1; j++) {
    const q = (f: number, k: number): number => f * 2 * N + 2 * j + k;
    // 0 앞마개(+z): A=2j, B=2j+1(위 층 쪽)
    idx.push(q(0, 0), q(0, 2), q(0, 3), q(0, 0), q(0, 3), q(0, 1));
    // 1 뒷마개(−z): 반대 방향
    idx.push(q(1, 0), q(1, 3), q(1, 2), q(1, 0), q(1, 1), q(1, 3));
    // 2 바깥면(−n): 점 0 = +z, 점 1 = −z
    idx.push(q(2, 0), q(2, 3), q(2, 2), q(2, 0), q(2, 1), q(2, 3));
    // 3 안쪽면(+n)
    idx.push(q(3, 0), q(3, 2), q(3, 3), q(3, 0), q(3, 3), q(3, 1));
  }
  geo.setIndex(idx);
  return { geo, o0, o1 };
}

export interface FoldState {
  /** 접힘 0~1 */
  f: number;
  /** 0 = 둥글게 말기, 1 = 꺾어 접기(사이 값은 이어 바뀜) */
  kinkK: number;
}

export class FoldRig {
  readonly group = new THREE.Group();
  readonly film: THREE.Mesh;
  readonly display: THREE.Mesh;
  readonly plateL = new THREE.Group();
  readonly plateR = new THREE.Group();
  private plateLM: THREE.Mesh;
  private plateRM: THREE.Mesh;
  private filmL: Layer;
  private scrL: Layer;
  private px = new Float32Array(N);
  private py = new Float32Array(N);
  private nx = new Float32Array(N);
  private ny = new Float32Array(N);
  private sArc = new Float32Array(N);
  private eps = new Float32Array(N);
  private tx = new Float32Array(N);
  private ty = new Float32Array(N);
  private st: FoldState = { f: 0, kinkK: 0 };
  private dirty = true;
  /** 힘 화살표(선택) */
  arrows: THREE.InstancedMesh | null = null;
  /** 지금 가장 센 늘어남 정도(둥글게 말 때 0.2 안팎, 꺾을 때 1 이상) */
  maxEps = 0;
  private col = new THREE.Color();

  constructor(
    readonly spec: FoldSpec,
    mats: { plate: THREE.Material; film: THREE.Material; display: THREE.Material },
    withArrows = false
  ) {
    const s = spec;
    this.filmL = makeLayer(0, s.filmT);
    this.scrL = makeLayer(s.filmT, s.filmT + s.scrT);
    this.film = new THREE.Mesh(this.filmL.geo, mats.film);
    this.display = new THREE.Mesh(this.scrL.geo, mats.display);
    this.film.frustumCulled = this.display.frustumCulled = false;
    const pg = new THREE.BoxGeometry(s.W, s.vh * 2, s.depth);
    pg.translate(-s.W / 2, 0, 0);
    this.plateLM = new THREE.Mesh(pg, mats.plate);
    const pg2 = new THREE.BoxGeometry(s.W, s.vh * 2, s.depth);
    pg2.translate(s.W / 2, 0, 0);
    this.plateRM = new THREE.Mesh(pg2, mats.plate);
    this.plateL.add(this.plateLM);
    this.plateR.add(this.plateRM);
    this.group.add(this.plateL, this.plateR, this.film, this.display);
    if (withArrows) {
      const shaft = new THREE.CylinderGeometry(0.1, 0.1, 0.78, 6);
      shaft.rotateZ(-Math.PI / 2);
      shaft.translate(0.39, 0, 0);
      const head = new THREE.ConeGeometry(0.28, 0.3, 8);
      head.rotateZ(-Math.PI / 2);
      head.translate(0.9, 0, 0);
      const merged = mergeTwo(shaft, head);
      const m = new THREE.MeshBasicMaterial({ color: 0xff3b2f, toneMapped: false });
      this.arrows = new THREE.InstancedMesh(merged, m, 26);
      this.arrows.frustumCulled = false;
      this.arrows.count = 0;
      this.group.add(this.arrows);
    }
    this.setState(0, 0, true);
  }

  get state(): FoldState {
    return this.st;
  }

  /** 접힘 f(0~1), 꺾기 정도 kinkK(0~1) */
  setState(f: number, kinkK: number, force = false): void {
    if (!force && Math.abs(f - this.st.f) < 1e-5 && Math.abs(kinkK - this.st.kinkK) < 1e-5) return;
    this.st.f = f;
    this.st.kinkK = kinkK;
    this.dirty = true;
    this.update();
  }

  /** 접었을 때 판 각도(각 판이 펼친 자리에서 돌아가는 양, rad) */
  phi(): number {
    return this.st.f * this.phiMax();
  }

  private params(): { p: number; pv: number; k: number } {
    const a = this.spec.round;
    const b = this.spec.kink;
    const t = this.st.kinkK;
    return { p: a.p + (b.p - a.p) * t, pv: a.pivotV + (b.pivotV - a.pivotV) * t, k: a.k + (b.k - a.k) * t };
  }

  private phiMax(): number {
    const { p, pv } = this.params();
    const g0 = Math.max(0.0005, p - (this.spec.vh - pv));
    const sd = Math.min(0.3, (this.spec.tip * g0) / this.spec.W);
    return Math.PI / 2 + Math.asin(sd);
  }

  update(): void {
    if (!this.dirty) return;
    this.dirty = false;
    const s = this.spec;
    const { p, pv, k: k0 } = this.params();
    const phiMax = this.phiMax();
    const phi = this.st.f * phiMax;
    const cs = Math.cos(phi);
    const sn = Math.sin(phi);
    // 판 위치·각도
    this.plateL.position.set(-p, 0, 0);
    this.plateR.position.set(p, 0, 0);
    this.plateL.rotation.z = -phi;
    this.plateR.rotation.z = phi;
    this.plateLM.position.y = -pv;
    this.plateRM.position.y = -pv;
    const vt = s.vh - pv + s.vh * 0.015; // 판 윗면(피벗 기준) — 같은 면이 겹쳐 깜박이지 않게 살짝 띄운다
    // 표본: 왼쪽 판 윗면(바깥 → 피벗)
    let n = 0;
    const put = (x: number, y: number): void => {
      this.px[n] = x;
      this.py[n] = y;
      n++;
    };
    // R(−φ)·(−u, vt) = (−u cosφ + vt sinφ, u sinφ + vt cosφ)
    for (let i = 0; i < NL; i++) {
      const u = s.W * (1 - i / (NL - 1));
      put(-p - u * cs + vt * sn, u * sn + vt * cs);
    }
    const p0x = this.px[NL - 1]!;
    const p0y = this.py[NL - 1]!;
    const p3x = -p0x;
    const p3y = p0y;
    // 반쯤 접었을 때 손잡이(k)가 길면 두 손잡이가 가운데서 엇갈려 바닥이 뾰족한 V(꺾임)가 된다 — 「둥글게 말기」인데 한 점에 힘이 몰리는 오개념.
    // 두 끝을 잇는 원호의 손잡이 길이(4/3·tan(Δ/4)·R, Δ = 2φ, R = |p0x| / sinφ)를 넘지 않게 하고, 다 접을 때 원래 k(물방울 꼴)로 이어 준다.
    const hArc = sn > 1e-4 ? (4 / 3) * Math.tan(phi / 2) * (Math.abs(p0x) / sn) : k0;
    const tDrop = Math.min(1, Math.max(0, (phi - 1.2) / Math.max(1e-3, phiMax - 1.2)));
    const k = Math.min(k0, hArc + (k0 - hArc) * tDrop * tDrop);
    // 안쪽으로 들어오는 방향: 왼쪽 판은 (cosφ, −sinφ), 오른쪽 판은 (cosφ, sinφ)
    const c1x = p0x + cs * k;
    const c1y = p0y - sn * k;
    const c2x = p3x - cs * k;
    const c2y = p3y - sn * k;
    for (let j = 1; j <= NB; j++) {
      const t = j / NB;
      const u = 1 - t;
      const b0 = u * u * u;
      const b1 = 3 * u * u * t;
      const b2 = 3 * u * t * t;
      const b3 = t * t * t;
      put(b0 * p0x + b1 * c1x + b2 * c2x + b3 * p3x, b0 * p0y + b1 * c1y + b2 * c2y + b3 * p3y);
    }
    // 오른쪽 판 윗면(피벗 → 바깥): R(φ)·(u, vt) = (u cosφ − vt sinφ, u sinφ + vt cosφ)
    for (let i = 1; i <= NR; i++) {
      const u = (s.W * i) / NR;
      put(p + u * cs - vt * sn, u * sn + vt * cs);
    }
    // 접선·법선·호 길이·곡률
    let S = 0;
    this.sArc[0] = 0;
    for (let j = 1; j < N; j++) {
      S += Math.hypot(this.px[j]! - this.px[j - 1]!, this.py[j]! - this.py[j - 1]!);
      this.sArc[j] = S;
    }
    for (let j = 0; j < N; j++) {
      const a = Math.max(0, j - 1);
      const b = Math.min(N - 1, j + 1);
      let dx = this.px[b]! - this.px[a]!;
      let dy = this.py[b]! - this.py[a]!;
      const l = Math.hypot(dx, dy) || 1;
      dx /= l;
      dy /= l;
      this.tx[j] = dx;
      this.ty[j] = dy;
      this.nx[j] = -dy;
      this.ny[j] = dx;
    }
    const dNeutral = (s.filmT + s.scrT) / 2;
    this.maxEps = 0;
    for (let j = 0; j < N; j++) {
      const a = Math.max(0, j - 1);
      const b = Math.min(N - 1, j + 1);
      const ds = this.sArc[b]! - this.sArc[a]! || 1;
      let da = Math.atan2(this.ty[b]!, this.tx[b]!) - Math.atan2(this.ty[a]!, this.tx[a]!);
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      const kap = Math.abs(da / ds);
      const e = kap * dNeutral;
      this.eps[j] = e;
      if (e > this.maxEps) this.maxEps = e;
    }
    this.fillLayer(this.filmL, S, false);
    this.fillLayer(this.scrL, S, true);
    this.fillArrows(s);
  }

  private fillLayer(L: Layer, S: number, isDisplay: boolean): void {
    const pos = L.geo.getAttribute('position') as THREE.BufferAttribute;
    const nor = L.geo.getAttribute('normal') as THREE.BufferAttribute;
    const uv = L.geo.getAttribute('uv') as THREE.BufferAttribute;
    const col = L.geo.getAttribute('color') as THREE.BufferAttribute;
    const h = this.spec.depth / 2;
    const c = this.col;
    for (let j = 0; j < N; j++) {
      const ax = this.px[j]! + this.nx[j]! * L.o0;
      const ay = this.py[j]! + this.ny[j]! * L.o0;
      const bx = this.px[j]! + this.nx[j]! * L.o1;
      const by = this.py[j]! + this.ny[j]! * L.o1;
      const e = this.eps[j]!;
      if (isDisplay) c.copy(TINT_LOW).lerp(TINT_HI, Math.min(1, e / 0.9));
      else heat(e / 0.9, c);
      const u = this.sArc[j]! / S;
      const nxj = this.nx[j]!;
      const nyj = this.ny[j]!;
      // 면 0: 앞마개 A(a,+z) B(b,+z) / 면 1: 뒷마개 / 면 2: 바깥면(a, ±z) / 면 3: 안쪽면(b, ±z)
      const set = (f: number, k: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, uu: number, vv: number): void => {
        const i = f * 2 * N + 2 * j + k;
        pos.setXYZ(i, x, y, z);
        nor.setXYZ(i, nx, ny, nz);
        uv.setXY(i, uu, vv);
        col.setXYZ(i, c.r, c.g, c.b);
      };
      // 마개 쪽은 그림 가장자리의 어두운 칸을 가리키게
      set(0, 0, ax, ay, h, 0, 0, 1, 0.004, 0.004);
      set(0, 1, bx, by, h, 0, 0, 1, 0.004, 0.004);
      set(1, 0, ax, ay, -h, 0, 0, -1, 0.004, 0.004);
      set(1, 1, bx, by, -h, 0, 0, -1, 0.004, 0.004);
      set(2, 0, ax, ay, h, -nxj, -nyj, 0, 0.004, 0.004);
      set(2, 1, ax, ay, -h, -nxj, -nyj, 0, 0.004, 0.004);
      set(3, 0, bx, by, h, nxj, nyj, 0, 0.02 + 0.96 * u, 1);
      set(3, 1, bx, by, -h, nxj, nyj, 0, 0.02 + 0.96 * u, 0);
    }
    pos.needsUpdate = nor.needsUpdate = uv.needsUpdate = col.needsUpdate = true;
    L.geo.computeBoundingSphere();
  }

  private fillArrows(s: FoldSpec): void {
    const A = this.arrows;
    if (!A) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    let cnt = 0;
    const off = -s.vh * 0.9 - 0.02;
    for (let j = NL; j <= NL + NB && cnt < 26; j += 2) {
      const e = this.eps[j]!;
      const L = Math.min(0.26, e * 0.4);
      if (L < 0.03) continue;
      // 접선 방향: 가운데(x = 0)에서 바깥으로
      const dir = this.px[j]! < 0 ? -1 : 1;
      const dx = this.tx[j]! * dir;
      const dy = this.ty[j]! * dir;
      q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(dx, dy, 0));
      v.set(this.px[j]! - this.nx[j]! * (s.filmT + 0.03), this.py[j]! - this.ny[j]! * (s.filmT + 0.03), 0);
      sc.set(L, 0.14, 0.14);
      m.compose(v, q, sc);
      A.setMatrixAt(cnt++, m);
    }
    void off;
    A.count = cnt;
    A.instanceMatrix.needsUpdate = true;
  }

  /** 화면 그림이 놓이는 면의 호 길이 0~1 → 위치(디버그·표지용) */
  dispose(): void {
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
  }
}

function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const A = a.toNonIndexed();
  const B = b.toNonIndexed();
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const aa = A.getAttribute(name).array as Float32Array;
    const bb = B.getAttribute(name).array as Float32Array;
    const arr = new Float32Array(aa.length + bb.length);
    arr.set(aa, 0);
    arr.set(bb, aa.length);
    out.setAttribute(name, new THREE.BufferAttribute(arr, 3));
  }
  a.dispose();
  b.dispose();
  A.dispose();
  B.dispose();
  return out;
}
