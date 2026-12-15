// 유조선 공법 구역의 모형들: 선형 곡면 유조선(녹슨 폐선), 예인선, 덤프트럭, 방조제 단면, 돌.
// 좌표: 배는 x = 길이(고물 -L/2 → 뱃머리 +L/2), y = 위(용골 y = 0 → 갑판 y = D), z = 폭. 1 = 1 m(장면 기준).
// 배·회사 이름 글자는 쓰지 않는다. 흘수 눈금은 숫자 없는 눈금 줄만 칠한다.

import * as THREE from 'three';
import { hullHalf } from './sim';

const rand = (a: number, b: number): number => a + Math.random() * (b - a);

// ───────── 선체 곡면 ─────────

export interface HullOpts {
  /** 고물 쪽 바닥이 들리는 높이 비(D 기준) */
  sternRise?: number;
  /** 뱃머리 아래가 들리는 높이 비 */
  bowRise?: number;
  /** 위로 갈수록 벌어지는 정도(뱃머리 플레어) */
  flare?: number;
  /** 빌지(바닥 모서리) 둥글기 — 반폭에 대한 비 */
  bilge?: number;
  /** 길이 방향 단면 수 */
  seg?: number;
  /** 반폭 비 함수(u: 0 고물 → 1 뱃머리). 없으면 판정과 같은 hullHalf */
  half?: (u: number) => number;
}

export interface HullGeo {
  /** 옆면·바닥(UV: u = 길이, v = y / D) */
  shell: THREE.BufferGeometry;
  /** 갑판(y = D) */
  deck: THREE.BufferGeometry;
  /** 고물 끝판(트랜섬) */
  transom: THREE.BufferGeometry;
}

/** 단면 곡선 점들(z, y) — 왼쪽 갑판 끝에서 내려가 바닥을 지나 오른쪽 갑판 끝까지 */
function section(u: number, L: number, B: number, D: number, o: Required<Omit<HullOpts, 'half' | 'seg'>> & { half: (u: number) => number }): [number, number][] {
  void L;
  const sr = u < 0.12 ? o.sternRise * Math.pow(1 - u / 0.12, 2) : 0;
  const br = u > 0.9 ? o.bowRise * Math.pow((u - 0.9) / 0.1, 2) : 0;
  const y0 = D * Math.max(sr, br);
  // 아래로 갈수록 뱃머리 끝 쪽(좁은 쪽)으로 당겨진 폭 — 플레어
  const halfAt = (y: number): number => {
    const k = 1 - (y - y0) / Math.max(1e-3, D - y0);
    const uu = u > 0.5 ? Math.min(1, u + k * o.flare) : u;
    return (B / 2) * o.half(uu);
  };
  const bLow = halfAt(y0 + 0.001);
  const r = Math.min(bLow * o.bilge * 2, bLow * 0.9, (D - y0) * 0.6);
  const pts: [number, number][] = [];
  const side: [number, number][] = [];
  const NS = 5;
  for (let i = 0; i <= NS; i++) {
    const y = D - (i / NS) * (D - y0 - r);
    side.push([-halfAt(y), y]);
  }
  pts.push(...side);
  const NA = 5;
  const cx = -(bLow - r);
  const cy = y0 + r;
  for (let i = 1; i <= NA; i++) {
    const a = Math.PI + (i / NA) * (Math.PI / 2);
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  pts.push([0, y0]);
  // 오른쪽(거울)
  const n = pts.length;
  for (let i = n - 2; i >= 0; i--) pts.push([-pts[i]![0], pts[i]![1]]);
  return pts;
}

/** 단면 곡선을 길이 방향으로 이어 만든 선체(상자 조합이 아님) */
export function hullGeometry(L: number, B: number, D: number, opts: HullOpts = {}): HullGeo {
  const o = { sternRise: 0.42, bowRise: 0.35, flare: 0.05, bilge: 0.16, half: hullHalf, ...opts };
  const seg = opts.seg ?? 72;
  const rings: [number, number][][] = [];
  const us: number[] = [];
  for (let i = 0; i <= seg; i++) {
    // 끝 쪽 단면을 촘촘히
    const t = i / seg;
    const u = t < 0.5 ? 0.5 - 0.5 * Math.cos(t * Math.PI) * 1 : 0.5 + 0.5 * -Math.cos(t * Math.PI);
    us.push(u);
    rings.push(section(u, L, B, D, o));
  }
  const M = rings[0]!.length;
  const pos: number[] = [];
  const uv: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const x = (us[i]! - 0.5) * L;
    for (let j = 0; j < M; j++) {
      const [z, y] = rings[i]![j]!;
      pos.push(x, y, z);
      uv.push(us[i]!, y / D);
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < M - 1; j++) {
      const a = i * M + j;
      const b = a + 1;
      const c = a + M;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  shell.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shell.setIndex(idx);
  shell.computeVertexNormals();
  // 면 방향이 안쪽을 보면 뒤집는다(가운데 바닥 법선이 아래를 봐야 한다)
  const mid = Math.floor(seg / 2) * M + Math.floor(M / 2);
  const ny = shell.getAttribute('normal').getY(mid);
  if (ny > 0) {
    for (let k = 0; k < idx.length; k += 3) {
      const t = idx[k + 1]!;
      idx[k + 1] = idx[k + 2]!;
      idx[k + 2] = t;
    }
    shell.setIndex(idx);
    shell.computeVertexNormals();
  }

  // 갑판: 갑판 끝 테두리(평면도)
  const deckShape = new THREE.Shape();
  for (let i = 0; i <= seg; i++) {
    const x = (us[i]! - 0.5) * L;
    const z = rings[i]![0]![0];
    if (i === 0) deckShape.moveTo(x, z);
    else deckShape.lineTo(x, z);
  }
  for (let i = seg; i >= 0; i--) deckShape.lineTo((us[i]! - 0.5) * L, -rings[i]![0]![0]);
  const deck = new THREE.ShapeGeometry(deckShape, 1);
  deck.rotateX(Math.PI / 2); // (x, z) 평면 → 위를 보게: shape y → z
  deck.translate(0, D, 0);
  // 법선이 위로
  const dn = deck.getAttribute('normal');
  for (let k = 0; k < dn.count; k++) dn.setXYZ(k, 0, 1, 0);
  fixWinding(deck, new THREE.Vector3(0, 1, 0));

  // 트랜섬(고물 끝판)
  const ts = new THREE.Shape();
  rings[0]!.forEach(([z, y], j) => (j === 0 ? ts.moveTo(z, y) : ts.lineTo(z, y)));
  const transom = new THREE.ShapeGeometry(ts, 1);
  transom.rotateY(-Math.PI / 2);
  transom.translate((us[0]! - 0.5) * L, 0, 0);
  fixWinding(transom, new THREE.Vector3(-1, 0, 0));
  // 트랜섬 UV: 선체 그림의 고물 끝 색을 쓰게
  const tp = transom.getAttribute('position');
  const tuv = transom.getAttribute('uv');
  for (let k = 0; k < tp.count; k++) tuv.setXY(k, 0.004, tp.getY(k) / D);
  return { shell, deck, transom };
}

/** 삼각형이 want 쪽을 보게 감기 순서를 맞춘다 */
function fixWinding(g: THREE.BufferGeometry, want: THREE.Vector3): void {
  const p = g.getAttribute('position');
  const index = g.getIndex();
  const get = (i: number): number => (index ? index.getX(i) : i);
  if ((index ? index.count : p.count) < 3) return;
  const a = new THREE.Vector3().fromBufferAttribute(p, get(0));
  const b = new THREE.Vector3().fromBufferAttribute(p, get(1));
  const c = new THREE.Vector3().fromBufferAttribute(p, get(2));
  const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
  if (n.dot(want) >= 0) return;
  if (index) {
    const arr = index.array as Uint16Array | Uint32Array;
    for (let k = 0; k < arr.length; k += 3) {
      const t = arr[k + 1]!;
      arr[k + 1] = arr[k + 2]!;
      arr[k + 2] = t;
    }
    index.needsUpdate = true;
  }
  const nn = g.getAttribute('normal');
  if (nn) for (let k = 0; k < nn.count; k++) nn.setXYZ(k, want.x, want.y, want.z);
}

// ───────── 녹슨 선체 그림 ─────────

export interface HullPaint {
  top: string;
  bottom: string;
  boot: string;
  /** 녹 정도 0~1 */
  rust: number;
  /** 물 아래 칠(빨강)이 끝나는 높이 비(v) */
  line: number;
  /** 흘수 눈금(숫자 없음) */
  marks?: boolean;
}

/** 선체 옆면 그림(u = 길이, v = 높이 비). 녹 얼룩·흘러내린 녹 줄·흘수 눈금 */
export function hullTexture(p: HullPaint, w = 2048, h = 512): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const yOf = (v: number): number => (1 - v) * h;
  g.fillStyle = p.top;
  g.fillRect(0, 0, w, h);
  g.fillStyle = p.bottom;
  g.fillRect(0, yOf(p.line), w, h);
  g.fillStyle = p.boot;
  g.fillRect(0, yOf(p.line + 0.035), w, 0.035 * h);
  // 칠이 벗겨진 얼룩
  for (let i = 0; i < 900 * p.rust; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = rand(2, 22) * (Math.random() < 0.1 ? 3 : 1);
    const a = rand(0.08, 0.35);
    g.fillStyle = Math.random() < 0.6 ? `rgba(122,68,34,${a})` : `rgba(70,40,24,${a})`;
    g.beginPath();
    g.ellipse(x, y, r * rand(0.6, 1.6), r * rand(0.4, 1), rand(0, Math.PI), 0, Math.PI * 2);
    g.fill();
  }
  // 위에서 흘러내린 녹 줄
  for (let i = 0; i < 520 * p.rust; i++) {
    const x = Math.random() * w;
    const y0 = Math.random() < 0.55 ? rand(0, 12) : rand(0, h * 0.6);
    const len = rand(20, h * 0.55);
    const gr = g.createLinearGradient(0, y0, 0, y0 + len);
    gr.addColorStop(0, `rgba(140,74,30,${rand(0.25, 0.6)})`);
    gr.addColorStop(1, 'rgba(140,74,30,0)');
    g.fillStyle = gr;
    g.fillRect(x, y0, rand(1.5, 5), len);
  }
  // 이음매(외판 용접선) 가는 줄
  g.strokeStyle = 'rgba(0,0,0,0.16)';
  g.lineWidth = 2;
  for (let x = 0; x < w; x += w / 34) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, h);
    g.stroke();
  }
  for (const v of [0.22, 0.48, 0.74]) {
    g.beginPath();
    g.moveTo(0, yOf(v));
    g.lineTo(w, yOf(v));
    g.stroke();
  }
  // 갑판 끝 어두운 띠
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillRect(0, 0, w, 6);
  // 흘수 눈금: 뱃머리·고물 가까이 흰 가로 눈금(숫자 없음)
  if (p.marks) {
    g.fillStyle = 'rgba(235,235,225,0.85)';
    for (const u of [0.035, 0.955]) {
      for (let k = 1; k <= 14; k++) {
        const v = k * 0.05;
        const long = k % 2 === 0;
        g.fillRect(u * w, yOf(v) - 3, long ? 26 : 14, 6);
      }
      g.fillRect(u * w - 2, yOf(0.72), 4, yOf(0.05) - yOf(0.72));
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 녹슨 갑판 그림 */
export function deckTexture(base = '#5d3a2a'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = Math.random() < 0.5 ? `rgba(120,70,36,${rand(0.1, 0.4)})` : `rgba(40,30,24,${rand(0.08, 0.3)})`;
    g.beginPath();
    g.ellipse(Math.random() * 1024, Math.random() * 256, rand(2, 16), rand(1, 8), rand(0, 3), 0, Math.PI * 2);
    g.fill();
  }
  // 가운데 통로(초록 칠이 남은 길)
  g.fillStyle = 'rgba(70,96,70,0.55)';
  g.fillRect(0, 118, 1024, 20);
  g.strokeStyle = 'rgba(0,0,0,0.2)';
  for (let x = 0; x < 1024; x += 32) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 256);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 거친 돌 그림(방조제·돌무더기) */
export function rockTexture(tone = 0): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = tone ? '#6d6253' : '#7a776f';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 520; i++) {
    const l = rand(70, 150);
    g.fillStyle = `rgba(${l},${l * 0.95},${l * 0.88},${rand(0.25, 0.7)})`;
    g.beginPath();
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = rand(3, 14);
    g.moveTo(x + r, y);
    for (let k = 1; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const rr = r * rand(0.6, 1.1);
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(30,28,24,0.35)';
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// ───────── 유조선 ─────────

export interface TankerRig {
  group: THREE.Group;
  /** 녹 낀 재질들(밝기 조절용) */
  mats: THREE.MeshStandardMaterial[];
}

/** 폐유조선: 선체 곡면 + 갑판 배관 + 고물 선실 + 굴뚝. 크기는 L·B·D(장면 1 m 기준) */
export function buildTanker(L: number, B: number, D: number, detail = 1): TankerRig {
  const g = new THREE.Group();
  const hg = hullGeometry(L, B, D, { seg: detail > 0.5 ? 72 : 40 });
  const shellMat = new THREE.MeshStandardMaterial({ map: hullTexture({ top: '#34383b', bottom: '#6e2c20', boot: '#1c1d1e', rust: 1, line: 0.29, marks: true }), roughness: 0.82, metalness: 0.25 });
  const deckMat = new THREE.MeshStandardMaterial({ map: deckTexture(), roughness: 0.9, metalness: 0.15 });
  const shell = new THREE.Mesh(hg.shell, shellMat);
  const transom = new THREE.Mesh(hg.transom, shellMat);
  // 갑판 UV: 평면도 그대로(길이 x, 폭 z)
  const dp = hg.deck.getAttribute('position');
  const duv = hg.deck.getAttribute('uv');
  for (let k = 0; k < dp.count; k++) duv.setXY(k, dp.getX(k) / L + 0.5, dp.getZ(k) / B + 0.5);
  const deck = new THREE.Mesh(hg.deck, deckMat);
  g.add(shell, transom, deck);

  const steel = new THREE.MeshStandardMaterial({ color: 0x7d7468, roughness: 0.75, metalness: 0.45 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x6f5a44, roughness: 0.7, metalness: 0.5 });
  const white = new THREE.MeshStandardMaterial({ color: 0xc9c2b4, roughness: 0.78, metalness: 0.1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1f2124, roughness: 0.6, metalness: 0.3 });
  const funnelMat = new THREE.MeshStandardMaterial({ color: 0x8a5b3c, roughness: 0.8, metalness: 0.3 });

  // 갑판 배관 세 줄과 받침
  const pipeLen = L * 0.62;
  const px0 = -L * 0.22;
  for (const z of [-B * 0.08, 0, B * 0.08]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.012, B * 0.012, pipeLen, 10), pipeMat);
    p.rotation.z = Math.PI / 2;
    p.position.set(px0 + L * 0.31 + L * 0.02, D + B * 0.03, z);
    g.add(p);
  }
  if (detail > 0.5) {
    // 배관 받침(작은 축소 모형에서는 보이지 않아 뺀다)
    const ribGeo = new THREE.BoxGeometry(B * 0.01, B * 0.03, B * 0.22);
    const ribs = new THREE.InstancedMesh(ribGeo, steel, 22);
    const mm = new THREE.Matrix4();
    for (let i = 0; i < 22; i++) {
      mm.makeTranslation(px0 + L * 0.02 + (i / 21) * pipeLen, D + B * 0.015, 0);
      ribs.setMatrixAt(i, mm);
    }
    g.add(ribs);
  }
  // 가운데 하역 장치(매니폴드)와 작은 크레인 기둥
  const man = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.03, B * 0.035, B * 0.12, 12), steel);
  man.position.set(L * 0.02, D + B * 0.06, 0);
  g.add(man);
  for (const sd of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.012, B * 0.015, B * 0.32, 8), steel);
    post.position.set(L * 0.02, D + B * 0.16, sd * B * 0.3);
    g.add(post);
    const jib = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.006, B * 0.008, B * 0.3, 6), steel);
    jib.position.set(L * 0.02 + B * 0.1, D + B * 0.28, sd * B * 0.3);
    jib.rotation.z = -1.0;
    g.add(jib);
  }
  // 뱃머리 앞 갑판(조금 높은 선수루)과 돛대
  const fcs = new THREE.Shape();
  const xb = L * 0.5;
  fcs.moveTo(xb - L * 0.1, -B * 0.42);
  fcs.quadraticCurveTo(xb - L * 0.02, -B * 0.3, xb - L * 0.005, 0);
  fcs.quadraticCurveTo(xb - L * 0.02, B * 0.3, xb - L * 0.1, B * 0.42);
  fcs.closePath();
  const fcGeo = new THREE.ExtrudeGeometry(fcs, { depth: D * 0.1, bevelEnabled: false, curveSegments: 10 });
  fcGeo.rotateX(-Math.PI / 2);
  fcGeo.translate(0, D + 0.02 * D, 0);
  const fc = new THREE.Mesh(fcGeo, funnelMat);
  g.add(fc);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.01, B * 0.016, D * 0.9, 8), steel);
  mast.position.set(xb - L * 0.06, D * 1.55, 0);
  g.add(mast);

  // 고물 선실(층층이 물러선 건물) — 앞면 모서리가 둥근 평면도를 밀어 만든다
  const houseX = -L * 0.5 + L * 0.06;
  const levels = [
    { w: B * 0.84, d: L * 0.075, h: D * 0.3 },
    { w: B * 0.74, d: L * 0.065, h: D * 0.28 },
    { w: B * 0.66, d: L * 0.058, h: D * 0.28 },
    { w: B * 0.62, d: L * 0.05, h: D * 0.26 }
  ];
  const winTex = windowTexture();
  const houseMat = new THREE.MeshStandardMaterial({ color: 0xd8d0bf, map: winTex, roughness: 0.75, metalness: 0.1 });
  let y = D;
  levels.forEach((lv, i) => {
    const s = new THREE.Shape();
    const r = Math.min(lv.w, lv.d) * 0.18;
    const x0 = -lv.d / 2;
    const x1 = lv.d / 2;
    const z0 = -lv.w / 2;
    const z1 = lv.w / 2;
    s.moveTo(x0, z0);
    s.lineTo(x1 - r, z0);
    s.quadraticCurveTo(x1, z0, x1, z0 + r);
    s.lineTo(x1, z1 - r);
    s.quadraticCurveTo(x1, z1, x1 - r, z1);
    s.lineTo(x0, z1);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: lv.h, bevelEnabled: false, curveSegments: 6 });
    geo.rotateX(-Math.PI / 2);
    // 옆면 UV: 창문 줄이 층 높이에 한 줄
    const pp = geo.getAttribute('position');
    const uvA = geo.getAttribute('uv');
    for (let k = 0; k < pp.count; k++) uvA.setXY(k, (pp.getX(k) + pp.getZ(k)) / (B * 0.2), pp.getY(k) / lv.h);
    const m = new THREE.Mesh(geo, i === levels.length - 1 ? houseMat : houseMat);
    m.position.set(houseX - i * L * 0.004, y + (i === 0 ? 0.001 * D : 0), 0);
    g.add(m);
    y += lv.h;
  });
  // 선교 날개
  const wing = new THREE.Mesh(new THREE.BoxGeometry(L * 0.03, D * 0.04, B * 1.02), white);
  wing.position.set(houseX + L * 0.005, y - D * 0.04, 0);
  g.add(wing);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(L * 0.054, D * 0.025, B * 0.66), dark);
  roof.position.set(houseX - L * 0.012, y + D * 0.012, 0);
  g.add(roof);
  // 굴뚝: 앞뒤로 긴 타원 단면을 위로 좁혀 쌓은 곡면
  const fun = new THREE.CylinderGeometry(B * 0.1, B * 0.13, D * 0.75, 20, 1);
  fun.scale(1.6, 1, 1);
  const funnel = new THREE.Mesh(fun, funnelMat);
  funnel.position.set(houseX - L * 0.045, y + D * 0.3, 0);
  funnel.rotation.z = 0.08;
  g.add(funnel);
  const capGeo = new THREE.CylinderGeometry(B * 0.098, B * 0.102, D * 0.12, 20, 1, true);
  capGeo.scale(1.6, 1, 1);
  const cap = new THREE.Mesh(capGeo, dark);
  cap.position.set(funnel.position.x + D * 0.025, y + D * 0.64, 0);
  cap.rotation.z = 0.08;
  g.add(cap);
  // 고물 계류 장치(말뚝 몇 개)
  for (const sd of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const bit = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.012, B * 0.012, D * 0.06, 8), dark);
      bit.position.set(-L * 0.47 + k * L * 0.015, D + D * 0.03, sd * B * 0.36);
      g.add(bit);
    }
  }
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  return { group: g, mats: [shellMat, deckMat] };
}

/** 선실 창문 줄 그림 */
function windowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d4ccbb';
  g.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 80; i++) {
    g.fillStyle = `rgba(120,72,36,${rand(0.06, 0.25)})`;
    g.fillRect(Math.random() * 256, Math.random() * 64, rand(1, 3), rand(6, 30));
  }
  g.fillStyle = '#1c242c';
  for (let x = 10; x < 256; x += 32) g.fillRect(x, 22, 20, 18);
  g.fillStyle = 'rgba(160,190,210,0.25)';
  for (let x = 10; x < 256; x += 32) g.fillRect(x, 22, 20, 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ───────── 예인선 ─────────

/** 예인선(통통한 선형 + 선교 + 굴뚝 + 고무 방현재). 뱃머리 +x. 크기 L(장면 m) */
export function buildTug(L: number): THREE.Group {
  const g = new THREE.Group();
  const B = L * 0.34;
  const D = L * 0.16;
  const half = (u: number): number => {
    if (u <= 0.15) return 0.8 + 0.2 * (u / 0.15);
    if (u <= 0.55) return 1;
    const t = (u - 0.55) / 0.45;
    return Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.6)));
  };
  const hg = hullGeometry(L, B, D, { half, sternRise: 0.25, bowRise: 0.55, flare: 0.12, bilge: 0.3, seg: 36 });
  const paint = hullTexture({ top: '#b2322a', bottom: '#2a2d30', boot: '#e8e4da', rust: 0.25, line: 0.42 }, 512, 128);
  const hm = new THREE.MeshStandardMaterial({ map: paint, roughness: 0.6, metalness: 0.2 });
  g.add(new THREE.Mesh(hg.shell, hm), new THREE.Mesh(hg.transom, hm));
  const dm = new THREE.MeshStandardMaterial({ color: 0x55585b, roughness: 0.85, metalness: 0.2 });
  g.add(new THREE.Mesh(hg.deck, dm));
  const white = new THREE.MeshStandardMaterial({ color: 0xeeeae2, roughness: 0.55, metalness: 0.1 });
  const glassM = new THREE.MeshStandardMaterial({ color: 0x1b2a36, roughness: 0.15, metalness: 0.6 });
  // 선실 두 층(위로 갈수록 좁게)
  const h1 = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.3, B * 0.34, D * 0.9, 4, 1), white);
  h1.rotation.y = Math.PI / 4;
  h1.scale.set(1.5, 1, 1);
  h1.position.set(L * 0.02, D + D * 0.45, 0);
  const h2 = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.24, B * 0.3, D * 0.8, 4, 1), white);
  h2.rotation.y = Math.PI / 4;
  h2.scale.set(1.2, 1, 1);
  h2.position.set(L * 0.06, D + D * 1.3, 0);
  const win = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.245, B * 0.27, D * 0.3, 4, 1, true), glassM);
  win.rotation.y = Math.PI / 4;
  win.scale.set(1.2, 1, 1);
  win.position.set(L * 0.06, D + D * 1.42, 0);
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.09, B * 0.11, D * 1.1, 14), new THREE.MeshStandardMaterial({ color: 0xb2322a, roughness: 0.6 }));
  funnel.position.set(-L * 0.12, D + D * 1.0, 0);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.092, B * 0.092, D * 0.22, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.6 }));
  band.position.set(-L * 0.12, D + D * 1.45, 0);
  // 앞 방현재(고무)
  const fender = new THREE.Mesh(new THREE.TorusGeometry(B * 0.42, D * 0.22, 8, 20, Math.PI), new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9 }));
  fender.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
  fender.position.set(L * 0.33, D * 0.82, 0);
  // 고물 예인 고리
  const hook = new THREE.Mesh(new THREE.TorusGeometry(D * 0.2, D * 0.05, 6, 12), new THREE.MeshStandardMaterial({ color: 0x2b2d30, metalness: 0.7, roughness: 0.4 }));
  hook.position.set(-L * 0.32, D + D * 0.25, 0);
  hook.rotation.y = Math.PI / 2;
  g.add(h1, h2, win, funnel, band, fender, hook);
  g.userData.D = D;
  return g;
}

// ───────── 덤프트럭 ─────────

export interface TruckRig {
  group: THREE.Group;
  /** 짐칸(뒤 끝을 축으로 들린다) */
  bed: THREE.Group;
  /** 짐칸 속 돌 */
  load: THREE.Object3D;
}

/** 덤프트럭: 앞이 +x. 길이 약 9 m(장면 단위 그대로) */
export function buildTruck(color = 0xf0b21a, s = 1): TruckRig {
  const g = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.7, metalness: 0.4 });
  const tire = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.95 });
  const glassM = new THREE.MeshStandardMaterial({ color: 0x24394a, roughness: 0.1, metalness: 0.7 });
  // 차대
  const frame = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.5, 1.4), dark);
  frame.position.set(0, 1.25, 0);
  g.add(frame);
  // 운전석: 옆모습을 밀어 만든다(앞 유리가 비스듬한 상자형 캡)
  const cab = new THREE.Shape();
  cab.moveTo(0, 0);
  cab.lineTo(2.2, 0);
  cab.lineTo(2.2, 1.2);
  cab.lineTo(1.9, 2.3);
  cab.lineTo(0.15, 2.4);
  cab.lineTo(0, 2.3);
  cab.closePath();
  const cabGeo = new THREE.ExtrudeGeometry(cab, { depth: 2.3, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
  cabGeo.translate(0, 0, -1.15);
  const cabM = new THREE.Mesh(cabGeo, yellow);
  cabM.position.set(1.85, 1.5, 0);
  g.add(cabM);
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.0), glassM);
  ws.position.set(1.85 + 2.06 + 0.05, 1.5 + 1.75, 0);
  ws.rotation.set(0, Math.PI / 2, 0);
  ws.rotateX(-0.27);
  g.add(ws);
  // 짐칸: 바닥이 좁고 위가 넓은 U 단면을 밀어 만든 통(뒤 끝 축 기준)
  const bed = new THREE.Group();
  bed.position.set(-3.9, 1.55, 0);
  const sec = new THREE.Shape();
  sec.moveTo(-1.25, 1.6);
  sec.lineTo(-1.05, 0);
  sec.lineTo(1.05, 0);
  sec.lineTo(1.25, 1.6);
  sec.lineTo(1.12, 1.6);
  sec.lineTo(0.94, 0.12);
  sec.lineTo(-0.94, 0.12);
  sec.lineTo(-1.12, 1.6);
  sec.closePath();
  const bedGeo = new THREE.ExtrudeGeometry(sec, { depth: 5.4, bevelEnabled: false });
  bedGeo.rotateY(Math.PI / 2); // 밀기 방향 → +x
  const bedM = new THREE.Mesh(bedGeo, yellow);
  bedM.position.set(0.05, 0, 0);
  bed.add(bedM);
  // 앞판(차 쪽 막힌 벽)
  const front = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.75, 2.5), yellow);
  front.position.set(5.4, 0.85, 0);
  bed.add(front);
  // 짐: 돌 더미
  const load = new THREE.Group();
  const rg = rockGeometry(1);
  const rm = new THREE.MeshStandardMaterial({ map: rockTexture(1), roughness: 0.95 });
  for (let i = 0; i < 7; i++) {
    const r = new THREE.Mesh(rg, rm);
    r.scale.setScalar(rand(0.5, 0.8));
    r.position.set(rand(0.8, 4.6), rand(0.7, 1.4), rand(-0.6, 0.6));
    r.rotation.set(rand(0, 3), rand(0, 3), 0);
    load.add(r);
  }
  bed.add(load);
  g.add(bed);
  // 바퀴 6개(앞 2, 뒤 4)
  const wg = new THREE.CylinderGeometry(0.62, 0.62, 0.5, 16);
  wg.rotateX(Math.PI / 2);
  for (const x of [2.6, -1.9, -3.3]) {
    for (const sd of [-1, 1]) {
      const w = new THREE.Mesh(wg, tire);
      w.position.set(x, 0.62, sd * 1.05);
      g.add(w);
    }
  }
  g.scale.setScalar(s);
  return { group: g, bed, load };
}

// ───────── 돌·방조제 ─────────

/** 울퉁불퉁한 돌 한 개(반지름 r) */
export function rockGeometry(r: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(r, 1);
  const p = geo.getAttribute('position');
  const v = new THREE.Vector3();
  // 같은 꼭짓점은 같은 만큼 밀어 갈라지지 않게
  const seen = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    let k = seen.get(key);
    if (k === undefined) {
      k = rand(0.72, 1.12);
      seen.set(key, k);
    }
    v.multiplyScalar(k);
    v.y *= 0.8;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** 방조제 단면(z, y): 마루 반폭 c, 마루 높이 top, 바닥 bottom, 비탈 기울기 k(가로/세로) */
export function dikeSection(c: number, top: number, bottom: number, k: number, kIn = k, shift = 0): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-c - (top - bottom) * k + shift, bottom);
  s.lineTo(c + (top - bottom) * kIn + shift, bottom);
  s.lineTo(c + shift, top);
  s.lineTo(-c + shift, top);
  s.closePath();
  return s;
}

/** 단면을 x 방향으로 길이 len 만큼 민 방조제 토막(x = 0 → len). UV 는 미터 단위 반복 */
export function dikeGeometry(shape: THREE.Shape, len: number, uvScale = 0.05): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, steps: 1 });
  geo.rotateY(Math.PI / 2); // 밀기 +z → +x, 단면 (x,y) → (−z?, y)
  // rotateY(π/2) 로 단면 x 가 -z 로 간다 → 다시 뒤집어 단면 x = +z
  geo.scale(1, 1, -1);
  const idx = geo.getIndex();
  if (idx) {
    const a = idx.array as Uint16Array | Uint32Array;
    for (let k = 0; k < a.length; k += 3) {
      const t = a[k + 1]!;
      a[k + 1] = a[k + 2]!;
      a[k + 2] = t;
    }
  } else {
    const p = geo.getAttribute('position');
    const arr = p.array as Float32Array;
    for (let k = 0; k < p.count; k += 3) {
      for (let c = 0; c < 3; c++) {
        const t = arr[(k + 1) * 3 + c]!;
        arr[(k + 1) * 3 + c] = arr[(k + 2) * 3 + c]!;
        arr[(k + 2) * 3 + c] = t;
      }
    }
  }
  geo.computeVertexNormals();
  const p = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  const n = geo.getAttribute('normal');
  for (let i = 0; i < p.count; i++) {
    const ny = Math.abs(n.getY(i));
    // 윗면은 (x, z), 비탈은 (x, 비탈 길이 ≈ y·z)
    if (ny > 0.9) uv.setXY(i, p.getX(i) * uvScale, p.getZ(i) * uvScale);
    else uv.setXY(i, p.getX(i) * uvScale, (p.getY(i) + Math.abs(p.getZ(i))) * uvScale);
  }
  return geo;
}

/** 방조제 머리(틈 쪽 끝의 반원뿔 비탈): 단면 반쪽을 반 바퀴 돌린 곡면. 열린 쪽이 -x(틈 쪽) */
export function dikeHead(c: number, top: number, bottom: number, k: number, uvScale = 0.05): THREE.BufferGeometry {
  const pts = [new THREE.Vector2(0.001, top), new THREE.Vector2(c, top), new THREE.Vector2(c + (top - bottom) * k, bottom), new THREE.Vector2(0.001, bottom)];
  const geo = new THREE.LatheGeometry(pts, 24, Math.PI, Math.PI);
  // Lathe 각 φ: x = r sin φ, z = r cos φ. φ ∈ [π, 2π] → x ≤ 0 쪽 반
  const p = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * uvScale, (p.getZ(i) + p.getY(i)) * uvScale);
  geo.computeVertexNormals();
  return geo;
}
