// 배 선체 곡면 만들기: 단면 곡선(초타원)을 선체 길이를 따라 이어 붙인다 — 상자 조합이 아니라 선형 곡면.
// 정점 색으로 칠해 한 메시로 합친다(그리기 호출을 줄이려고). x = 선체 길이(+x 가 이물), z = 폭, y = 위.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface HullSpec {
  L: number;
  B: number;
  D: number;
  /** 물선(흘수선) 높이 비율 */
  draftK: number;
  /** 이물 좁아지기 시작하는 곳(0~1)과 곡선 지수 */
  bowStart: number;
  bowP: number;
  /** 고물 좁아지기 끝나는 곳(0~1)과 곡선 지수, 고물 끝 폭 비율 */
  sternEnd: number;
  sternP: number;
  transom: number;
  /** 가운데 단면 모서리 둥글기 지수(클수록 각진 바닥), 이물 쪽 지수 */
  bilgeN: number;
  bowN: number;
  /** 이물 위쪽이 바깥으로 벌어지는 정도, 이물 갑판이 올라가는 정도, 이물 기울기, 고물 바닥 올라감 */
  flare: number;
  sheer: number;
  rake: number;
  bottomRise: number;
  /** 구상 선수(물속 둥근 이물) 크기 비율 — 0 이면 없음 */
  bulb: number;
  colors: { under: number; top: number; deck: number };
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 평면 모양: t(0 고물 ~ 1 이물)에서의 폭 비율 */
function planF(s: HullSpec, t: number): number {
  let f = 1;
  if (t > s.bowStart) f = 1 - Math.pow((t - s.bowStart) / (1 - s.bowStart), s.bowP);
  if (t < s.sternEnd) f = Math.min(f, s.transom + (1 - s.transom) * (1 - Math.pow((s.sternEnd - t) / s.sternEnd, s.sternP)));
  return Math.max(0, f);
}

const col = new THREE.Color();
function paint(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  col.set(hex);
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = col.r;
    a[i * 3 + 1] = col.g;
    a[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/** 색 칠한 조각 모으기 → 한 메시 */
export class Bag {
  private list: THREE.BufferGeometry[] = [];
  push(g: THREE.BufferGeometry, hex: number, m?: THREE.Matrix4): this {
    let c = g.index ? g.toNonIndexed() : g.clone();
    if (c.getAttribute('uv')) c.deleteAttribute('uv');
    if (!c.getAttribute('normal')) c.computeVertexNormals();
    if (m) c.applyMatrix4(m);
    paint(c, hex);
    this.list.push(c);
    if (c !== g) g.dispose();
    return this;
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, hex: number, ry = 0): this {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y + h / 2, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(1, 1, 1));
    return this.push(new THREE.BoxGeometry(w, h, d), hex, m);
  }
  /** 세운 원기둥(바닥 y). rb 아래 반지름, rt 위 반지름 */
  cyl(rt: number, rb: number, h: number, x: number, y: number, z: number, hex: number, seg = 14): this {
    return this.push(new THREE.CylinderGeometry(rt, rb, h, seg), hex, new THREE.Matrix4().makeTranslation(x, y + h / 2, z));
  }
  /** x 방향으로 누운 원기둥 */
  pipe(r: number, len: number, x: number, y: number, z: number, hex: number, seg = 10): this {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2), new THREE.Vector3(1, 1, 1));
    return this.push(new THREE.CylinderGeometry(r, r, len, seg), hex, m);
  }
  sphere(r: number, x: number, y: number, z: number, hex: number, sx = 1, sy = 1, sz = 1, seg = 14): this {
    return this.push(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 4)), hex, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz)));
  }
  mesh(mat: THREE.Material): THREE.Mesh | null {
    if (!this.list.length) return null;
    const g = mergeGeometries(this.list, false);
    this.list.forEach((l) => l.dispose());
    this.list = [];
    if (!g) return null;
    const m = new THREE.Mesh(g, mat);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

export function hullMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.12, side: THREE.DoubleSide });
}

/** 선체 곡면을 bag 에 넣는다. 원점 = 고물에서 L/2 앞(배 가운데), 바닥 y = 0 */
export function addHull(bag: Bag, s: HullSpec, NI = 44): { deckY(t: number): number; halfBreadth(t: number): number; waterY: number } {
  const yw = s.D * s.draftK;
  const bandRows = [6, 3];
  interface Sec { x: number; hb: number; y0: number; yd: number; n: number; fl: number; rake: number }
  const sections: Sec[] = [];
  for (let i = 0; i <= NI; i++) {
    // 양 끝을 촘촘하게
    const u = i / NI;
    const t = u * 0.65 + (0.5 - 0.5 * Math.cos(u * Math.PI)) * 0.35;
    const bf = smooth(s.bowStart - 0.1, 1, t);
    sections.push({
      x: (t - 0.5) * s.L,
      hb: (s.B / 2) * planF(s, t),
      y0: s.bottomRise * s.D * Math.pow(Math.max(0, 1 - t / 0.28), 2),
      yd: s.D * (1 + s.sheer * Math.pow(bf, 2)),
      n: THREE.MathUtils.lerp(s.bilgeN, s.bowN, Math.pow(bf, 1.5)),
      fl: s.flare * bf,
      rake: s.rake * s.L * Math.pow(smooth(0.8, 1, t), 2)
    });
  }
  const ring = (sec: Sec, y: number): [number, number, number] => {
    const span = Math.max(1e-4, sec.yd - sec.y0);
    const q = Math.min(1, Math.max(0, (sec.yd - y) / span));
    const half = sec.hb * Math.pow(Math.max(0, 1 - Math.pow(q, sec.n)), 1 / sec.n) * (1 + sec.fl * (1 - q));
    const rk = sec.rake * (1 - q);
    return [sec.x + rk, y, half];
  };
  const bandY = (sec: Sec, band: number, k: number): number => {
    const rows = bandRows[band]!;
    const a = band === 0 ? sec.y0 : yw;
    const b = band === 0 ? yw : sec.yd;
    const u = k / rows;
    // 아래 띠는 바닥 쪽을 촘촘하게
    return band === 0 ? a + (b - a) * (1 - Math.pow(1 - u, 1.8)) : a + (b - a) * u;
  };
  const buildFixed = (band: number, hex: number): void => {
    const rows = bandRows[band]!;
    const W = rows + 1;
    const per = sections.length * W;
    const pos: number[] = [];
    const idx: number[] = [];
    for (const side of [1, -1]) {
      const base = side === 1 ? 0 : per;
      for (const sec of sections) {
        for (let k = 0; k <= rows; k++) {
          const [x, y, z] = ring(sec, bandY(sec, band, k));
          pos.push(x, y, z * side);
        }
      }
      for (let i = 0; i < sections.length - 1; i++) {
        for (let k = 0; k < rows; k++) {
          const a = base + i * W + k;
          const b = a + 1;
          const c = a + W;
          const d = c + 1;
          if (side === 1) idx.push(a, b, c, b, d, c);
          else idx.push(a, c, b, b, c, d);
        }
      }
    }
    // 고물 끝 판(폭을 가로지르는 평면)
    const s0 = sections[0]!;
    const baseCap = pos.length / 3;
    for (let k = 0; k <= rows; k++) {
      const [x, y, z] = ring(s0, bandY(s0, band, k));
      pos.push(x, y, z, x, y, -z);
    }
    for (let k = 0; k < rows; k++) {
      const a = baseCap + k * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    bag.push(g, hex);
  };
  buildFixed(0, s.colors.under);
  buildFixed(1, s.colors.top);
  // 갑판(폭을 가로지르는 띠)
  {
    const pos: number[] = [];
    const idx: number[] = [];
    sections.forEach((sec) => {
      const [x, y, z] = ring(sec, sec.yd);
      pos.push(x, y, z, x, y, -z);
    });
    for (let i = 0; i < sections.length - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // 위를 보게
    const n = g.getAttribute('normal');
    if (n.getY(0) < 0) {
      g.setIndex(idx.map((_, i, arr) => (i % 3 === 1 ? arr[i + 1]! : i % 3 === 2 ? arr[i - 1]! : arr[i]!)));
      g.computeVertexNormals();
    }
    bag.push(g, s.colors.deck);
  }
  // 구상 선수
  if (s.bulb > 0) {
    const r = s.B * s.bulb;
    bag.sphere(r, s.L / 2 + s.rake * s.L * 0.02 + r * 0.25, Math.max(r * 0.78, yw * 0.45), 0, s.colors.under, 1.7, 0.85, 0.8, 16);
  }
  return {
    waterY: yw,
    deckY: (t) => s.D * (1 + s.sheer * Math.pow(smooth(s.bowStart - 0.1, 1, t), 2)),
    halfBreadth: (t) => (s.B / 2) * planF(s, t)
  };
}
