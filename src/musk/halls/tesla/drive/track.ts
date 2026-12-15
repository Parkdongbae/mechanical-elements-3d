// 운전 체험 시험 주행장: 가운데 선(닫힌 곡선) 표본, 땅 높이, 가장 가까운 점 찾기, 그리고 보이는 것(땅·도로·연석·가드레일·표지·충전소·건물·나무).
// 좌표: 1 = 1 m, 주행장 원점이 체험 장면 원점. 방향(yaw) 0 = +z, 앞 벡터 = (sin yaw, cos yaw), 왼쪽 = (cos yaw, −sin yaw).

import * as THREE from 'three';
import { FONT } from '../../../kit/text';
import { textPlane } from '../../../kit/text';
import { emissive } from '../../../kit/mats';
import { DRIVE } from './data';

export const ROAD_HALF = 4.5;
export const CURB_W = 0.9;
export const RAIL_OFF = 14;
export const BOUND = 27;
/** 오른쪽 차로 가운데(왼쪽 + 이므로 음수) */
export const LANE = -2.2;
export const ROAD_LIFT = 0.04;

// 가운데 선 조절점(반시계: 남쪽 긴 직선에서 동쪽으로 → 북쪽 굽은 길 → 서쪽으로 언덕 → 서쪽 머리핀)
const PTS: [number, number][] = [
  [-150, 60],
  [-112, 60],
  [-74, 60],
  [-36, 60],
  [2, 60],
  [40, 60],
  [78, 60],
  [114, 60],
  [165, 53],
  [205, 26],
  [222, -14],
  [209, -55],
  [172, -81],
  [128, -90],
  [80, -79],
  [35, -91],
  [-15, -100],
  [-70, -100],
  [-125, -92],
  [-175, -74],
  [-210, -40],
  [-217, 5],
  [-198, 42]
];

const HILL = { x: -20, z: -100, a: 15, s: 38 };

const smooth = (t: number): number => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};

/** 땅 높이(도로는 이 높이 + ROAD_LIFT) */
export function terrainH(x: number, z: number): number {
  const dx = x - HILL.x;
  const dz = z - HILL.z;
  let h = HILL.a * Math.exp(-(dx * dx + dz * dz) / (2 * HILL.s * HILL.s));
  const r = Math.hypot(x * 0.8, z);
  if (r > 420) {
    const a = Math.atan2(z, x);
    h += smooth((r - 420) / 520) * (30 + 14 * Math.sin(a * 3 + 0.7) + 9 * Math.sin(a * 7 + 2.1));
  }
  return h;
}

export interface Near {
  i: number;
  /** 왼쪽(+)/오른쪽(−) 거리 */
  d: number;
  /** 가운데 선 따라 거리 */
  s: number;
}

/** 정해진 지점들(표본 번호) */
export interface Marks {
  start: number;
  gate: number;
  stop: number;
  crest: number;
  hillEnd: number;
  pad: { x0: number; x1: number; z0: number; z1: number };
  posts: THREE.Vector3[];
  /** 부딪히는 기둥들 [x, z, 반지름] */
  obstacles: [number, number, number][];
}

export class Track {
  readonly n: number;
  readonly ds: number;
  readonly length: number;
  readonly X: Float32Array;
  readonly Z: Float32Array;
  readonly Y: Float32Array;
  readonly TX: Float32Array;
  readonly TZ: Float32Array;
  readonly K: Float32Array;
  readonly railL: Uint8Array;
  readonly railR: Uint8Array;
  readonly curb: Uint8Array;
  readonly marks: Marks;
  private grid = new Map<number, number[]>();

  constructor() {
    const curve = new THREE.CatmullRomCurve3(
      PTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      true,
      'centripetal'
    );
    const L = curve.getLength();
    const n = Math.round(L);
    this.n = n;
    this.length = L;
    this.ds = L / n;
    const pts = curve.getSpacedPoints(n);
    this.X = new Float32Array(n);
    this.Z = new Float32Array(n);
    this.Y = new Float32Array(n);
    this.TX = new Float32Array(n);
    this.TZ = new Float32Array(n);
    this.K = new Float32Array(n);
    this.railL = new Uint8Array(n);
    this.railR = new Uint8Array(n);
    this.curb = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      this.X[i] = pts[i]!.x;
      this.Z[i] = pts[i]!.z;
      this.Y[i] = terrainH(pts[i]!.x, pts[i]!.z);
    }
    const yawAt = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = (i + 1) % n;
      const b = (i - 1 + n) % n;
      const tx = this.X[a]! - this.X[b]!;
      const tz = this.Z[a]! - this.Z[b]!;
      const l = Math.hypot(tx, tz) || 1;
      this.TX[i] = tx / l;
      this.TZ[i] = tz / l;
      yawAt[i] = Math.atan2(tx, tz);
    }
    const kRaw = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let d = yawAt[(i + 1) % n]! - yawAt[(i - 1 + n) % n]!;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      kRaw[i] = d / (2 * this.ds);
    }
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let j = -6; j <= 6; j++) s += kRaw[(i + j + n) % n]!;
      this.K[i] = s / 13;
    }
    // 가드레일(굽은 길 바깥), 연석(굽은 길 양쪽)
    const rl = new Uint8Array(n);
    const rr = new Uint8Array(n);
    const cb = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const k = this.K[i]!;
      if (k > 1 / 150) rr[i] = 1;
      if (k < -1 / 150) rl[i] = 1;
      if (Math.abs(k) > 1 / 170) cb[i] = 1;
    }
    const dilate = (src: Uint8Array, dst: Uint8Array, r: number): void => {
      for (let i = 0; i < n; i++) {
        if (!src[i]) continue;
        for (let j = -r; j <= r; j++) dst[(i + j + n) % n] = 1;
      }
    };
    dilate(rl, this.railL, 22);
    dilate(rr, this.railR, 22);
    dilate(cb, this.curb, 8);

    for (let i = 0; i < n; i++) {
      const key = this.key(this.X[i]!, this.Z[i]!);
      let a = this.grid.get(key);
      if (!a) this.grid.set(key, (a = []));
      a.push(i);
    }

    // 표지 자리
    const idxNear = (x: number, z: number): number => this.nearestGlobal(x, z).i;
    const start = idxNear(-98, 60);
    const gate = idxNear(-10, 60);
    const stop = idxNear(100, 60);
    let crest = 0;
    for (let i = 0; i < n; i++) if (this.Y[i]! > this.Y[crest]!) crest = i;
    let hillEnd = crest;
    for (let j = 1; j < n; j++) {
      const i = (crest + j) % n;
      if (this.Y[i]! < 0.6) {
        hillEnd = i;
        break;
      }
    }
    const pad = { x0: -74, x1: -26, z0: ROAD_HALF + 60.1, z1: 86 };
    const posts: THREE.Vector3[] = [];
    for (let k = 0; k < 5; k++) posts.push(new THREE.Vector3(-66 + k * 8, 0, 84.6));
    const obstacles: [number, number, number][] = [];
    for (const i of [start, gate])
      for (const sx of [-1, 1]) {
        const p = this.point(i, sx * (ROAD_HALF + 1.6));
        obstacles.push([p.x, p.z, 0.3]);
      }
    for (const i of [stop - 40, crest - 30, hillEnd]) {
      const p = this.point(i, -(ROAD_HALF + 2.6));
      obstacles.push([p.x, p.z, 0.12]);
    }
    for (const p of posts) obstacles.push([p.x, p.z, 0.3]);
    for (const x of [pad.x0 + 2, pad.x1 - 2]) for (const z of [76.2, 84.9]) obstacles.push([x, z, 0.2]);
    this.marks = { start, gate, stop, crest, hillEnd, pad, posts, obstacles };
  }

  private key(x: number, z: number): number {
    return Math.floor(x / 16) * 4096 + Math.floor(z / 16);
  }

  /** 표본 i 의 왼쪽 벡터 */
  leftX(i: number): number {
    return this.TZ[i]!;
  }
  leftZ(i: number): number {
    return -this.TX[i]!;
  }
  yawAt(i: number): number {
    return Math.atan2(this.TX[i]!, this.TZ[i]!);
  }
  wrap(i: number): number {
    return ((i % this.n) + this.n) % this.n;
  }

  /** 온 곡선에서 가장 가까운 점(처음 놓을 때·지형 만들 때) */
  nearestGlobal(x: number, z: number): Near {
    let best = 0;
    let bd = Infinity;
    const cx = Math.floor(x / 16);
    const cz = Math.floor(z / 16);
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++) {
        const arr = this.grid.get((cx + a) * 4096 + cz + b);
        if (!arr) continue;
        for (const i of arr) {
          const d = (this.X[i]! - x) ** 2 + (this.Z[i]! - z) ** 2;
          if (d < bd) {
            bd = d;
            best = i;
          }
        }
      }
    if (bd === Infinity) {
      for (let i = 0; i < this.n; i += 3) {
        const d = (this.X[i]! - x) ** 2 + (this.Z[i]! - z) ** 2;
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
    }
    return this.refine(best, x, z);
  }

  /** 앞 번호 둘레에서 찾기(매 프레임) */
  nearest(x: number, z: number, hint: number): Near {
    let best = hint;
    let bd = Infinity;
    for (let j = -70; j <= 70; j++) {
      const i = this.wrap(hint + j);
      const d = (this.X[i]! - x) ** 2 + (this.Z[i]! - z) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return this.refine(best, x, z);
  }

  private refine(i: number, x: number, z: number): Near {
    const dx = x - this.X[i]!;
    const dz = z - this.Z[i]!;
    const t = dx * this.TX[i]! + dz * this.TZ[i]!;
    const d = dx * this.leftX(i) + dz * this.leftZ(i);
    return { i, d, s: i * this.ds + t };
  }

  /** 가운데 선 위의 점 + 옆으로 off(왼쪽 +) */
  point(i: number, off = 0, out = new THREE.Vector3()): THREE.Vector3 {
    i = this.wrap(i);
    const x = this.X[i]! + this.leftX(i) * off;
    const z = this.Z[i]! + this.leftZ(i) * off;
    return out.set(x, terrainH(x, z) + ROAD_LIFT, z);
  }

  /** s1 → s2 (앞으로) 거리, 한 바퀴 넘김 처리 */
  ahead(s1: number, s2: number): number {
    let d = s2 - s1;
    if (d < -this.length / 2) d += this.length;
    if (d > this.length / 2) d -= this.length;
    return d;
  }

  /** 도로 위·충전소 판이면 true */
  onPad(x: number, z: number): boolean {
    const p = this.marks.pad;
    return x > p.x0 && x < p.x1 && z > p.z0 - 0.5 && z < p.z1;
  }
}

// ───────── 텍스처(캔버스) ─────────

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function tex(c: HTMLCanvasElement, rx = 1, ry = 1, aniso = 8): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = aniso;
  return t;
}

/** 마른 풀밭(로비 배경 그림의 평원과 맞춘 올리브색) */
function grassTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(512, 512);
  g.fillStyle = '#7f8a4a';
  g.fillRect(0, 0, 512, 512);
  const cols = ['#6f7b3c', '#8d9653', '#9a9a5c', '#6a7438', '#a49c6a', '#75823f', '#8a8a4e', '#b0a476'];
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = cols[i % cols.length]!;
    g.globalAlpha = 0.18 + Math.random() * 0.35;
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * (i < 300 ? 18 : 3.5);
    g.beginPath();
    g.ellipse(x, y, r, r * (0.4 + Math.random() * 0.8), Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  // 가는 풀잎
  g.globalAlpha = 0.35;
  for (let i = 0; i < 2500; i++) {
    g.strokeStyle = cols[(i * 7) % cols.length]!;
    g.lineWidth = 1;
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (Math.random() - 0.5) * 4, y - 3 - Math.random() * 5);
    g.stroke();
  }
  g.globalAlpha = 1;
  return tex(c, 1, 1, 8);
}

/** 아스팔트 + 가장자리 흰 선 + 가운데 점선(가로 = 도로 폭, 세로 = 12 m) */
function roadTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 1024;
  const [c, g] = canvas(W, H);
  g.fillStyle = '#4a4d52';
  g.fillRect(0, 0, W, H);
  // 바퀴 자리(조금 어둡고 매끈)
  for (const u of [0.27, 0.73]) {
    const gr = g.createLinearGradient((u - 0.09) * W, 0, (u + 0.09) * W, 0);
    gr.addColorStop(0, 'rgba(30,32,36,0)');
    gr.addColorStop(0.5, 'rgba(30,32,36,0.35)');
    gr.addColorStop(1, 'rgba(30,32,36,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
  }
  for (let i = 0; i < 26000; i++) {
    const v = Math.random();
    g.fillStyle = v < 0.5 ? `rgba(20,22,25,${0.25 + Math.random() * 0.3})` : `rgba(170,170,165,${0.12 + Math.random() * 0.25})`;
    g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 1.6, 1 + Math.random() * 1.6);
  }
  // 이음 자국 몇 줄
  g.strokeStyle = 'rgba(25,26,28,0.5)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(W * 0.62, 0);
  g.bezierCurveTo(W * 0.6, H * 0.3, W * 0.66, H * 0.6, W * 0.63, H);
  g.stroke();
  // 선
  g.fillStyle = '#ecebe4';
  g.fillRect(W * 0.03, 0, W * 0.028, H);
  g.fillRect(W * 0.942, 0, W * 0.028, H);
  g.fillRect(W * 0.493, 0, W * 0.016, H * 0.5);
  // 선도 살짝 닳게
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = `rgba(70,72,76,${Math.random() * 0.5})`;
    const x = [W * 0.04, W * 0.955, W * 0.5][i % 3]!;
    g.fillRect(x - 4 + Math.random() * 8, Math.random() * H, 1.5, 1.5);
  }
  return tex(c, 1, 1, 8);
}

function curbTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(32, 64);
  g.fillStyle = '#d32b2b';
  g.fillRect(0, 0, 32, 32);
  g.fillStyle = '#f2f2ee';
  g.fillRect(0, 32, 32, 32);
  return tex(c, 1, 1, 4);
}

/** 충전소 콘크리트 판 + 주차 칸 선 */
function padTexture(m: Marks): THREE.CanvasTexture {
  const p = m.pad;
  const W = 1024;
  const H = Math.round((W * (p.z1 - p.z0)) / (p.x1 - p.x0));
  const [c, g] = canvas(W, H);
  g.fillStyle = '#a7a6a1';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 14000; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(80,80,78,0.18)' : 'rgba(230,230,225,0.18)';
    g.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }
  const kx = W / (p.x1 - p.x0);
  const kz = H / (p.z1 - p.z0);
  g.fillStyle = '#f4f4ef';
  for (let k = 0; k <= 5; k++) {
    const x = (-70 + k * 8 - p.x0) * kx;
    g.fillRect(x - 3, (78.5 - p.z0) * kz, 6, (p.z1 - 78.5) * kz);
  }
  g.fillStyle = 'rgba(200,40,40,0.55)';
  for (let k = 0; k < 5; k++) {
    const x = (-66 + k * 8 - p.x0) * kx;
    g.fillRect(x - 56, (83.5 - p.z0) * kz, 112, 8);
  }
  const t = tex(c, 1, 1, 8);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/** 건물 유리창 */
function windowTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#d9dde2';
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 4; x++) {
      const gr = g.createLinearGradient(0, y * 64, 0, y * 64 + 52);
      gr.addColorStop(0, '#3d5d7c');
      gr.addColorStop(1, '#1b2b3d');
      g.fillStyle = gr;
      g.fillRect(x * 64 + 5, y * 64 + 8, 54, 46);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(x * 64 + 8, y * 64 + 10, 12, 40);
    }
  return tex(c, 1, 1, 4);
}

function solarTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 128);
  g.fillStyle = '#16243a';
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#5b7092';
  g.lineWidth = 2;
  for (let x = 0; x <= 256; x += 32) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 128);
    g.stroke();
  }
  for (let y = 0; y <= 128; y += 32) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(256, y);
    g.stroke();
  }
  return tex(c, 4, 2, 4);
}

function checkerTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 32);
  for (let x = 0; x < 16; x++)
    for (let y = 0; y < 2; y++) {
      g.fillStyle = (x + y) % 2 ? '#111' : '#f4f4f4';
      g.fillRect(x * 16, y * 16, 16, 16);
    }
  const t = tex(c, 1, 1, 4);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// ───────── 장면 만들기 ─────────

export interface TrackScene {
  group: THREE.Group;
  /** 예상 정지 자리(초록 막대) */
  predict: THREE.Mesh;
  /** 충전 케이블(동적으로 다시 만든다) */
  cableMat: THREE.Material;
  postGlow: THREE.MeshStandardMaterial[];
  /** 충전소 기둥·지붕 기둥(3인칭 카메라를 가리면 반투명하게): 평면 자리·반지름, 바꿀 재질 */
  chargerSolids: [number, number, number][];
  chargerMats: THREE.Material[];
}

/** 도로 띠(가운데 선에서 off1 ~ off2) — mask 가 있으면 그 구간만. step 표본마다 */
function ribbon(tr: Track, off1: number, off2: number, lift: number, vScale: number, mask: Uint8Array | null, step = 2, yTop?: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let run = -1;
  const n = tr.n;
  const pa = new THREE.Vector3();
  const pb = new THREE.Vector3();
  const list: number[] = [];
  for (let i = 0; i < n; i += step) list.push(i);
  list.push(n);
  for (const i of list) {
    const ii = i % n;
    const on = !mask || mask[ii];
    if (!on) {
      run = -1;
      continue;
    }
    tr.point(ii, off1, pa);
    tr.point(ii, off2, pb);
    const base = pos.length / 3;
    if (yTop !== undefined) {
      // 세운 띠(가드레일): off1 == off2, 아래 lift ~ 위 yTop
      pos.push(pa.x, pa.y - ROAD_LIFT + lift, pa.z, pa.x, pa.y - ROAD_LIFT + yTop, pa.z);
    } else pos.push(pa.x, pa.y - ROAD_LIFT + lift, pa.z, pb.x, pb.y - ROAD_LIFT + lift, pb.z);
    const v = (i * tr.ds) / vScale;
    uv.push(0, v, 1, v);
    if (run >= 0) idx.push(run, run + 1, base, run + 1, base + 1, base);
    run = base;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 땅 격자(도로·충전소 아래는 살짝 낮춰 겹침 깜박임이 없게) */
function terrainGeo(tr: Track, x0: number, z0: number, w: number, d: number, step: number, inner: { x: number; z: number } | null): THREE.BufferGeometry {
  const nx = Math.round(w / step);
  const nz = Math.round(d / step);
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
  const col = new Float32Array((nx + 1) * (nz + 1) * 3);
  const uv = new Float32Array((nx + 1) * (nz + 1) * 2);
  const c = new THREE.Color();
  let k = 0;
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const x = x0 + i * step;
      const z = z0 + j * step;
      let y = terrainH(x, z);
      if (inner) {
        if (Math.abs(x) < inner.x - 0.01 && Math.abs(z) < inner.z - 0.01) y -= 4;
      } else {
        const nr = tr.nearestGlobal(x, z);
        const ad = Math.abs(nr.d);
        if (ad < ROAD_HALF + 4 && Math.abs(nr.s - nr.i * tr.ds) < 3) y -= 0.32 * smooth((ROAD_HALF + 4 - ad) / 3);
        if (tr.onPad(x, z) || (x > tr.marks.pad.x0 - 3 && x < tr.marks.pad.x1 + 3 && z > tr.marks.pad.z0 - 2 && z < tr.marks.pad.z1 + 3)) y -= 0.3;
      }
      pos[k * 3] = x;
      pos[k * 3 + 1] = y;
      pos[k * 3 + 2] = z;
      uv[k * 2] = x / 22;
      uv[k * 2 + 1] = z / 22;
      // 큰 얼룩(색 변화) — 값 노이즈 대신 사인 합
      const m = 0.5 + 0.22 * Math.sin(x * 0.021 + Math.sin(z * 0.013) * 2) + 0.18 * Math.sin(z * 0.027 - x * 0.009) + 0.1 * Math.sin((x + z) * 0.07);
      c.setRGB(0.86 + m * 0.2, 0.88 + m * 0.16, 0.8 + (1 - m) * 0.2);
      col[k * 3] = c.r;
      col[k * 3 + 1] = c.g;
      col[k * 3 + 2] = c.b;
      k++;
    }
  const idx: number[] = [];
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      const b = a + 1;
      const cc = a + nx + 1;
      const dd = cc + 1;
      idx.push(a, cc, b, b, cc, dd);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 표본 i 자리에 서서 진행 방향을 보는 틀(Object3D) */
function frameAt(tr: Track, i: number, off = 0): THREE.Group {
  const g = new THREE.Group();
  tr.point(i, off, g.position);
  g.position.y -= ROAD_LIFT;
  g.rotation.y = tr.yawAt(i);
  return g;
}

/** 도로 위 칠한 띠(정지선 등) */
function paint(tr: Track, i: number, len: number, mat: THREE.Material, width = ROAD_HALF * 2 - 0.4): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, len), mat);
  const p = tr.point(i, 0);
  m.position.set(p.x, p.y + 0.012, p.z);
  m.rotation.order = 'YXZ';
  m.rotation.y = tr.yawAt(i);
  m.rotation.x = -Math.PI / 2;
  // 비탈 기울기
  const a = tr.point(i + 2, 0);
  const b = tr.point(i - 2, 0);
  m.rotation.x -= Math.atan2(a.y - b.y, 4 * tr.ds);
  m.receiveShadow = true;
  m.renderOrder = 1;
  return m;
}

function decalMat(map: THREE.Texture | null, color = 0xffffff, opacity = 1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map, color, roughness: 0.7, transparent: opacity < 1 || !!map, opacity, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, depthWrite: false });
}

/** 문(가로 보) — 두 기둥 + 보 + 양면 글 */
function gantry(tr: Track, i: number, label: string, color: string, light: number): THREE.Group {
  const g = frameAt(tr, i);
  const metal = new THREE.MeshStandardMaterial({ color: 0x2b3038, metalness: 0.7, roughness: 0.4 });
  const span = ROAD_HALF + 1.6;
  const postGeo = new THREE.CylinderGeometry(0.22, 0.26, 6.2, 14);
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(postGeo, metal);
    p.position.set(sx * span, 3.1, 0);
    p.castShadow = true;
    g.add(p);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 0.6, 1.3, 0.5), metal);
  beam.position.y = 5.9;
  beam.castShadow = true;
  g.add(beam);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 0.62, 0.08, 0.52), emissive(light, 3));
  strip.position.y = 5.2;
  g.add(strip);
  for (const side of [1, -1]) {
    const t = textPlane(label, 0.9, { bg: color, color: '#ffffff', size: 80, pad: 22, radius: 10 });
    t.position.set(0, 5.95, side * 0.27);
    // 차는 -z 쪽에서 다가온다 → -z 면은 뒤집어(π) 그쪽에서 바로 읽히게
    t.rotation.y = side > 0 ? 0 : Math.PI;
    g.add(t);
  }
  return g;
}

/** 길가 표지판(오른쪽) */
function roadSign(tr: Track, i: number, label: string, color: string): THREE.Group {
  const g = frameAt(tr, i, -(ROAD_HALF + 2.6));
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.8, roughness: 0.35 }));
  pole.position.y = 1.3;
  pole.castShadow = true;
  g.add(pole);
  const t = textPlane(label, 0.7, { bg: color, color: '#ffffff', size: 72, pad: 20, radius: 12 });
  t.position.set(0, 2.55, -0.07);
  t.rotation.y = Math.PI;
  g.add(t);
  const back = new THREE.Mesh(new THREE.PlaneGeometry((t.geometry as THREE.PlaneGeometry).parameters.width, 0.7), new THREE.MeshStandardMaterial({ color: 0x5c636c, metalness: 0.6, roughness: 0.5 }));
  back.position.set(0, 2.55, -0.05);
  g.add(back);
  return g;
}

export function buildTrackScene(tr: Track, quality: 'high' | 'low'): TrackScene {
  const group = new THREE.Group();
  group.name = 'drive-track';
  const m = tr.marks;

  // 땅: 안쪽 5 m 격자 + 바깥 40 m 격자(먼 언덕)
  const grass = new THREE.MeshStandardMaterial({ map: grassTexture(), vertexColors: true, roughness: 1, metalness: 0 });
  const IN = { x: 400, z: 320 };
  const inner = new THREE.Mesh(terrainGeo(tr, -IN.x, -IN.z, IN.x * 2, IN.z * 2, quality === 'high' ? 5 : 8, null), grass);
  inner.receiveShadow = true;
  group.add(inner);
  const outer = new THREE.Mesh(terrainGeo(tr, -1600, -1600, 3200, 3200, 40, IN), grass);
  group.add(outer);

  // 도로
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTexture(), roughness: 0.82, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const road = new THREE.Mesh(ribbon(tr, ROAD_HALF, -ROAD_HALF, ROAD_LIFT, 12, null, 2), roadMat);
  road.receiveShadow = true;
  group.add(road);
  // 길어깨(흙빛 띠) — 도로와 풀 사이
  const shoulderMat = new THREE.MeshStandardMaterial({ color: 0x8b8068, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  for (const sgn of [1, -1]) {
    const sh = new THREE.Mesh(ribbon(tr, sgn * ROAD_HALF, sgn * (ROAD_HALF + 1.6), ROAD_LIFT - 0.02, 12, null, 2), shoulderMat);
    sh.receiveShadow = true;
    group.add(sh);
  }
  // 연석(굽은 길)
  const curbMat = new THREE.MeshStandardMaterial({ map: curbTexture(), roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3 });
  for (const sgn of [1, -1]) {
    const cb = new THREE.Mesh(ribbon(tr, sgn * ROAD_HALF, sgn * (ROAD_HALF + CURB_W), ROAD_LIFT + 0.03, 3, tr.curb, 1), curbMat);
    cb.receiveShadow = true;
    group.add(cb);
  }
  // 가드레일(굽은 길 바깥): 띠 + 기둥(인스턴스)
  const railMat = new THREE.MeshStandardMaterial({ color: 0xc4cad1, metalness: 0.85, roughness: 0.32, side: THREE.DoubleSide });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x8e949b, metalness: 0.7, roughness: 0.45 });
  const posts: THREE.Vector3[] = [];
  for (const [mask, sgn] of [
    [tr.railL, 1],
    [tr.railR, -1]
  ] as [Uint8Array, number][]) {
    const r1 = new THREE.Mesh(ribbon(tr, sgn * RAIL_OFF, sgn * RAIL_OFF, 0.48, 4, mask, 2, 0.82), railMat);
    r1.castShadow = true;
    r1.receiveShadow = true;
    group.add(r1);
    for (let i = 0; i < tr.n; i += 4) if (mask[i]) posts.push(tr.point(i, sgn * (RAIL_OFF + 0.12)));
  }
  const postGeo = new THREE.BoxGeometry(0.14, 0.9, 0.14);
  postGeo.translate(0, 0.45 - ROAD_LIFT, 0);
  const postIM = new THREE.InstancedMesh(postGeo, postMat, posts.length);
  const mtx = new THREE.Matrix4();
  posts.forEach((p, k) => postIM.setMatrixAt(k, mtx.makeTranslation(p.x, p.y - 0.05, p.z)));
  postIM.castShadow = true;
  group.add(postIM);

  // 칠한 띠: 출발(체크 무늬), 가속 구간 끝(초록), 정지선(흰색)
  const check = checkerTexture();
  group.add(paint(tr, m.start, 1.6, decalMat(check)));
  group.add(paint(tr, m.gate, 0.8, decalMat(null, 0x34d27a, 0.9)));
  group.add(paint(tr, m.stop, 0.6, decalMat(null, 0xf4f4f0, 0.95)));
  // 「정지선」 글자(차가 다가오는 쪽에서 읽히게)
  const stopTxt = textPlane(DRIVE.signs.stop, 1.3, { color: '#f4f4f0', size: 96, pad: 10 });
  const sp = tr.point(m.stop - 5, LANE);
  stopTxt.position.set(sp.x, sp.y + 0.015, sp.z);
  stopTxt.rotation.order = 'YXZ';
  stopTxt.rotation.set(-Math.PI / 2, tr.yawAt(m.stop) + Math.PI, 0);
  (stopTxt.material as THREE.MeshBasicMaterial).polygonOffset = true;
  (stopTxt.material as THREE.MeshBasicMaterial).polygonOffsetFactor = -4;
  group.add(stopTxt);
  // 가속 구간 화살표(초록 갈매기) — 출발~문 사이 도로에
  const chevGeo = new THREE.BufferGeometry();
  const cv = [-1.4, 0, 0, 0, 0, 0.9, 1.4, 0, 0, 1.4, 0, 0.55, 0, 0, 1.45, -1.4, 0, 0.55];
  chevGeo.setAttribute('position', new THREE.Float32BufferAttribute(cv, 3));
  chevGeo.setIndex([0, 1, 5, 1, 4, 5, 1, 2, 4, 2, 3, 4]);
  chevGeo.computeVertexNormals();
  const chevMat = new THREE.MeshBasicMaterial({ color: 0x3fdc86, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide });
  const chevs: THREE.Vector3[] = [];
  for (let i = m.start + 12; tr.ahead(i * tr.ds, m.gate * tr.ds) > 6; i += 14) chevs.push(new THREE.Vector3(i, 0, 0));
  const chevIM = new THREE.InstancedMesh(chevGeo, chevMat, chevs.length * 2);
  let ci = 0;
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3(1, 1, 1);
  for (const c of chevs) {
    for (const off of [LANE, -LANE]) {
      const p = tr.point(c.x, off);
      p.y += 0.02;
      q.setFromEuler(new THREE.Euler(0, tr.yawAt(c.x), 0));
      chevIM.setMatrixAt(ci++, mtx.compose(p, q, sc));
    }
  }
  chevIM.renderOrder = 1;
  group.add(chevIM);

  // 문들
  group.add(gantry(tr, m.start, DRIVE.signs.start, '#c8102e', 0xff4a4a));
  group.add(gantry(tr, m.gate, DRIVE.signs.gate, '#1f9d5a', 0x46f08f));
  group.add(roadSign(tr, m.stop - 40, DRIVE.signs.stop, '#c8102e'));
  group.add(roadSign(tr, m.crest - 30, DRIVE.signs.hill, '#d98a1c'));
  group.add(roadSign(tr, m.hillEnd, DRIVE.signs.hillEnd, '#2a7fd4'));

  // 예상 정지 자리(초록 막대) — 체험이 옮긴다
  const predict = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2 - 1, 0.5), new THREE.MeshBasicMaterial({ color: 0x46f08f, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
  predict.rotation.order = 'YXZ';
  predict.visible = false;
  predict.renderOrder = 3;
  group.add(predict);

  // 충전소
  const { cableMat, postGlow, chargerSolids, chargerMats } = buildCharger(tr, group);

  // 건물·관람석
  buildBuildings(group);

  // 나무
  buildTrees(tr, group, quality === 'high' ? 420 : 220);

  return { group, predict, cableMat, postGlow, chargerSolids, chargerMats };
}

function buildCharger(tr: Track, group: THREE.Group): Pick<TrackScene, 'cableMat' | 'postGlow' | 'chargerSolids' | 'chargerMats'> {
  const p = tr.marks.pad;
  const w = p.x1 - p.x0;
  const d = p.z1 - p.z0;
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: padTexture(tr.marks), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set((p.x0 + p.x1) / 2, ROAD_LIFT, (p.z0 + p.z1) / 2);
  pad.receiveShadow = true;
  group.add(pad);
  // 충전기 기둥 5개
  const white = new THREE.MeshPhysicalMaterial({ color: 0xeef0f2, roughness: 0.25, clearcoat: 0.8, metalness: 0.05 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.5, metalness: 0.4 });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.55 });
  const postGlow: THREE.MeshStandardMaterial[] = [];
  const chargerSolids: [number, number, number][] = [];
  const bodyGeo = new THREE.CapsuleGeometry(0.2, 1.3, 6, 16);
  bodyGeo.scale(1, 1, 0.62);
  for (const pt of tr.marks.posts) {
    const g = new THREE.Group();
    g.position.set(pt.x, ROAD_LIFT, pt.z);
    chargerSolids.push([pt.x, pt.z, 0.3]);
    const body = new THREE.Mesh(bodyGeo, white);
    body.position.y = 0.85;
    body.castShadow = true;
    g.add(body);
    const glowM = emissive(0xff3b3b, 2.2);
    postGlow.push(glowM);
    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.05, 0.03), glowM);
    glowStrip.position.set(0, 0.95, -0.125);
    g.add(glowStrip);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.36), dark);
    foot.position.y = 0.05;
    g.add(foot);
    // 걸어 둔 케이블(고리 모양)
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.12, 1.05, -0.12), new THREE.Vector3(0.28, 0.55, -0.32), new THREE.Vector3(0.05, 0.35, -0.38), new THREE.Vector3(-0.12, 0.8, -0.14)]);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.028, 6), cableMat);
    cable.castShadow = true;
    g.add(cable);
    group.add(g);
  }
  // 지붕(태양광 판) + 기둥
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w - 2, 0.22, 10), [dark, dark, new THREE.MeshStandardMaterial({ map: solarTexture(), metalness: 0.4, roughness: 0.3 }), dark, dark, dark]);
  roof.position.set((p.x0 + p.x1) / 2, 4.6, 80.5);
  roof.castShadow = true;
  group.add(roof);
  const colGeo = new THREE.CylinderGeometry(0.16, 0.16, 4.5, 12);
  const colMat = new THREE.MeshStandardMaterial({ color: 0xd8dadd, metalness: 0.6, roughness: 0.35 });
  for (const x of [p.x0 + 2, p.x1 - 2])
    for (const z of [76.2, 84.9]) {
      const c = new THREE.Mesh(colGeo, colMat);
      c.position.set(x, 2.3, z);
      c.castShadow = true;
      group.add(c);
      chargerSolids.push([x, z, 0.2]);
    }
  const sign = textPlane(DRIVE.signs.charge, 1.1, { bg: '#c8102e', color: '#ffffff', size: 84, pad: 20, radius: 14 });
  sign.position.set((p.x0 + p.x1) / 2, 5.4, 75.6);
  sign.rotation.y = Math.PI;
  group.add(sign);
  return { cableMat, postGlow, chargerSolids, chargerMats: [white, colMat, ...postGlow] };
}

function buildBuildings(group: THREE.Group): void {
  const win = windowTexture();
  const wall = new THREE.MeshStandardMaterial({ color: 0xe9eaec, roughness: 0.7 });
  const roofM = new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.8 });
  const box = (x: number, z: number, w: number, h: number, d: number, ry: number, glassy: boolean): THREE.Mesh => {
    const t = win.clone();
    t.repeat.set(Math.max(1, Math.round(w / 6)), Math.max(1, Math.round(h / 4)));
    t.needsUpdate = true;
    const side = glassy ? new THREE.MeshStandardMaterial({ map: t, roughness: 0.25, metalness: 0.3 }) : wall;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, roofM, roofM, side, side]);
    m.position.set(x, h / 2, z);
    m.rotation.y = ry;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  // 시험 센터(유리 건물) + 정비고
  box(40, 14, 44, 11, 18, 0, true);
  box(-95, 16, 52, 7, 14, 0, false);
  const doorsTex = (() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 64;
    const g = c.getContext('2d')!;
    g.fillStyle = '#e9eaec';
    g.fillRect(0, 0, 512, 64);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = '#5e6670';
      g.fillRect(16 + i * 82, 14, 68, 50);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      for (let y = 18; y < 64; y += 6) g.fillRect(16 + i * 82, y, 68, 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const doorPlane = new THREE.Mesh(new THREE.PlaneGeometry(52, 6.5), new THREE.MeshStandardMaterial({ map: doorsTex, roughness: 0.7 }));
  doorPlane.position.set(-95, 3.25, 23.02);
  group.add(doorPlane);
  // 관제탑
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 16, 20), wall);
  tower.position.set(-30, 8, 20);
  tower.castShadow = true;
  group.add(tower);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(4, 3.2, 3.2, 20), new THREE.MeshStandardMaterial({ color: 0x223448, metalness: 0.6, roughness: 0.15 }));
  cab.position.set(-30, 17.6, 20);
  cab.castShadow = true;
  group.add(cab);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 0.5, 20), roofM);
  cap.position.set(-30, 19.4, 20);
  group.add(cap);
  // 시험 센터 이름
  const name = textPlane(DRIVE.signs.center, 1.6, { color: '#c8102e', size: 96, pad: 8 });
  name.position.set(40, 9.4, 23.05);
  group.add(name);
  // 관람석(긴 직선 남쪽)
  const stand = new THREE.Group();
  stand.position.set(70, 0, 98);
  const seatM = new THREE.MeshStandardMaterial({ color: 0xbfc4cb, roughness: 0.75 });
  const seatRed = new THREE.MeshStandardMaterial({ color: 0xb3262e, roughness: 0.6 });
  for (let k = 0; k < 7; k++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(60, 0.7, 1.4), k % 2 ? seatM : seatRed);
    st.position.set(0, 0.35 + k * 0.7, k * 1.4);
    st.castShadow = true;
    st.receiveShadow = true;
    stand.add(st);
    const under = new THREE.Mesh(new THREE.BoxGeometry(60, k * 0.7 + 0.01, 1.4), seatM);
    under.position.set(0, (k * 0.7) / 2, k * 1.4);
    if (k > 0) stand.add(under);
  }
  const sroof = new THREE.Mesh(new THREE.BoxGeometry(62, 0.3, 11), roofM);
  sroof.position.set(0, 9.5, 4.6);
  sroof.rotation.x = -0.06;
  sroof.castShadow = true;
  stand.add(sroof);
  for (const x of [-29, -10, 10, 29]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 9.6, 10), seatM);
    c.position.set(x, 4.8, 9.4);
    stand.add(c);
  }
  const banner = textPlane(DRIVE.signs.stand, 2.2, { bg: '#c8102e', color: '#ffffff', size: 96, pad: 24, radius: 8 });
  banner.position.set(0, 8.6, -0.6);
  banner.rotation.y = Math.PI;
  stand.add(banner);
  group.add(stand);
}

function buildTrees(tr: Track, group: THREE.Group, count: number): void {
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.26, 3, 7);
  trunkGeo.translate(0, 1.5, 0);
  const crownGeo = new THREE.IcosahedronGeometry(1.9, 1);
  // 둥근 왕관을 살짝 울퉁불퉁하게
  const pa = crownGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i);
    const y = pa.getY(i);
    const z = pa.getZ(i);
    const k = 1 + 0.12 * Math.sin(x * 3.1 + z * 2.3) + 0.08 * Math.cos(y * 4.2);
    pa.setXYZ(i, x * k, y * k * 1.15, z * k);
  }
  crownGeo.computeVertexNormals();
  crownGeo.translate(0, 4.3, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x5b4632, roughness: 0.95 }), count);
  const crowns = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), count);
  const greens = [0x4f6b2c, 0x5d7a33, 0x6b8237, 0x48642a, 0x75873e, 0x587034];
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const c = new THREE.Color();
  const blocked = (x: number, z: number): boolean => {
    if (x > -126 && x < -64 && z > 4 && z < 30) return true; // 정비고
    if (x > 12 && x < 68 && z > 0 && z < 30) return true; // 시험 센터
    if (Math.hypot(x + 30, z - 20) < 9) return true; // 관제탑
    if (x > 34 && x < 106 && z > 92 && z < 112) return true; // 관람석
    if (x > -80 && x < -20 && z > 60 && z < 92) return true; // 충전소
    return false;
  };
  let k = 0;
  let tries = 0;
  // 숲 뭉치 + 흩어진 나무
  while (k < count && tries < count * 40) {
    tries++;
    const cluster = k % 3 !== 0;
    let x: number;
    let z: number;
    if (cluster) {
      const cxs = [-60, 120, -150, 260, -280, 60, -20, 300, -300];
      const czs = [-30, -10, 150, -120, 120, -180, 170, 60, -150];
      const ci = k % cxs.length;
      x = cxs[ci]! + (Math.random() - 0.5) * 90;
      z = czs[ci]! + (Math.random() - 0.5) * 70;
    } else {
      x = (Math.random() - 0.5) * 760;
      z = (Math.random() - 0.5) * 600;
    }
    if (blocked(x, z)) continue;
    const nr = tr.nearestGlobal(x, z);
    if (Math.abs(nr.d) < BOUND + 4 || Math.hypot(tr.X[nr.i]! - x, tr.Z[nr.i]! - z) < BOUND + 4) continue;
    const sz = 0.75 + Math.random() * 0.7;
    p.set(x, terrainH(x, z) - 0.1, z);
    e.set((Math.random() - 0.5) * 0.08, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.08);
    q.setFromEuler(e);
    s.set(sz, sz * (0.85 + Math.random() * 0.4), sz);
    mtx.compose(p, q, s);
    trunks.setMatrixAt(k, mtx);
    crowns.setMatrixAt(k, mtx);
    c.setHex(greens[k % greens.length]!).multiplyScalar(0.85 + Math.random() * 0.3);
    crowns.setColorAt(k, c);
    k++;
  }
  trunks.count = k;
  crowns.count = k;
  trunks.castShadow = true;
  crowns.castShadow = true;
  crowns.receiveShadow = true;
  group.add(trunks, crowns);
}

/** 벽 패널 도해: 주행장 평면도 */
export function drawTrackMap(tr: Track, g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < tr.n; i++) {
    minX = Math.min(minX, tr.X[i]!);
    maxX = Math.max(maxX, tr.X[i]!);
    minZ = Math.min(minZ, tr.Z[i]!);
    maxZ = Math.max(maxZ, tr.Z[i]!);
  }
  maxZ = Math.max(maxZ, tr.marks.pad.z1);
  const pad = 28;
  const k = Math.min((w - pad * 2) / (maxX - minX), (h - pad * 2) / (maxZ - minZ));
  const ox = x + w / 2 - ((minX + maxX) / 2) * k;
  const oz = y + h / 2 - ((minZ + maxZ) / 2) * k;
  const P = (i: number): [number, number] => [ox + tr.X[i]! * k, oz + tr.Z[i]! * k];
  // 언덕 그림자
  const hc = P(tr.marks.crest);
  const hg = g.createRadialGradient(hc[0], hc[1], 2, hc[0], hc[1], 38 * k * 1.6);
  hg.addColorStop(0, 'rgba(217,138,28,0.55)');
  hg.addColorStop(1, 'rgba(217,138,28,0)');
  g.fillStyle = hg;
  g.fillRect(x, y, w, h);
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(255,255,255,0.15)';
  g.lineWidth = 22;
  g.beginPath();
  for (let i = 0; i <= tr.n; i += 3) {
    const [px, pz] = P(i % tr.n);
    if (i === 0) g.moveTo(px, pz);
    else g.lineTo(px, pz);
  }
  g.closePath();
  g.stroke();
  g.strokeStyle = '#e8ecf2';
  g.lineWidth = 9;
  g.stroke();
  // 가속 구간
  g.strokeStyle = '#46f08f';
  g.lineWidth = 9;
  g.beginPath();
  for (let i = tr.marks.start; i <= tr.marks.gate; i += 2) {
    const [px, pz] = P(i);
    if (i === tr.marks.start) g.moveTo(px, pz);
    else g.lineTo(px, pz);
  }
  g.stroke();
  // 충전소
  const pd = tr.marks.pad;
  g.fillStyle = '#5fb8ff';
  g.fillRect(ox + pd.x0 * k, oz + pd.z0 * k, (pd.x1 - pd.x0) * k, (pd.z1 - pd.z0) * k);
  const dot = (i: number, col: string, label: string, dy: number): void => {
    const [px, pz] = P(i);
    g.fillStyle = col;
    g.beginPath();
    g.arc(px, pz, 9, 0, Math.PI * 2);
    g.fill();
    g.font = `800 26px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic'; // 패널 글이 남긴 'top' 이면 「출발」(dy < 0)이 길 위로 내려와 겹친다
    g.fillStyle = '#ffffff';
    g.fillText(label, px, pz + dy);
    g.textBaseline = 'top';
  };
  const L = DRIVE.mapLabels;
  dot(tr.marks.start, '#ff4a4a', L.start, -18);
  dot(tr.marks.stop, '#ffffff', L.stop, 34);
  dot(tr.marks.crest, '#d98a1c', L.hill, 38);
  const [cx, cz] = [ox + ((pd.x0 + pd.x1) / 2) * k, oz + pd.z1 * k];
  g.font = `800 24px ${FONT}`;
  g.fillStyle = '#9fd6ff';
  g.textAlign = 'center';
  g.fillText(L.charge, cx, cz + 28);
}
