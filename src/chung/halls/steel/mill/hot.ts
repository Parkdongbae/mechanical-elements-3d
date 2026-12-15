// 달궈진 쇠 재질: 꼭짓점마다 온도(aTemp 0~1)를 받아 식을수록 흰 노랑 → 노랑 → 주황 → 검붉음 → 회색으로.
// 빛(emissive)은 조명과 상관없이 빛나므로 밝은 전시장에서도 달궈진 쇠가 빛난다.
// aMark: 판 위의 표시선(재료에 붙은 좌표). 판이 늘어나면 표시선 사이가 벌어져 「얇아지면 길어진다」가 보인다.
// aCrack: 1 이면 가장자리 갈라짐 무늬(실패 때).

import * as THREE from 'three';

/** 온도(0~1) → 빛 색(선형) */
export function heatColor(k: number, out = new THREE.Color()): THREE.Color {
  const stops: [number, number, number, number][] = [
    [0.0, 0, 0, 0],
    [0.18, 0.18, 0.012, 0.0],
    [0.38, 0.62, 0.06, 0.01],
    [0.58, 0.98, 0.28, 0.03],
    [0.78, 1.0, 0.6, 0.1],
    [1.0, 1.0, 0.88, 0.5]
  ];
  const c = Math.min(1, Math.max(0, k));
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1]!;
    const b = stops[i]!;
    if (c <= b[0]) {
      const t = (c - a[0]) / (b[0] - a[0]);
      return out.setRGB(a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t);
    }
  }
  return out.setRGB(1, 0.95, 0.72);
}

/** CSS 색(HUD 눈금용) */
export function heatCss(k: number): string {
  const c = heatColor(k);
  // 식은 쪽은 회색으로 보이게
  const g = 0.42 * (1 - Math.min(1, k / 0.25));
  const r = Math.min(1, c.r + g);
  const gg = Math.min(1, c.g + g);
  const b = Math.min(1, c.b + g);
  return `rgb(${Math.round(r * 255)},${Math.round(gg * 255)},${Math.round(b * 255)})`;
}

const HEAT_GLSL = /* glsl */ `
vec3 heatCol(float k) {
  k = clamp(k, 0.0, 1.0);
  vec3 c0 = vec3(0.0);
  vec3 c1 = vec3(0.18, 0.012, 0.0);
  vec3 c2 = vec3(0.62, 0.06, 0.01);
  vec3 c3 = vec3(0.98, 0.28, 0.03);
  vec3 c4 = vec3(1.0, 0.6, 0.1);
  vec3 c5 = vec3(1.0, 0.88, 0.5);
  if (k < 0.18) return mix(c0, c1, k / 0.18);
  if (k < 0.38) return mix(c1, c2, (k - 0.18) / 0.2);
  if (k < 0.58) return mix(c2, c3, (k - 0.38) / 0.2);
  if (k < 0.78) return mix(c3, c4, (k - 0.58) / 0.2);
  return mix(c4, c5, (k - 0.78) / 0.22);
}
`;

export interface HotOpts {
  /** 빛 세기 배율 */
  glow?: number;
  /** 표시선 간격(aMark 단위) — 0 이면 표시선 없음 */
  markEvery?: number;
  /** 식은 쇠 바탕색 */
  cold?: number;
}

/** 꼭짓점 속성 aTemp(필수), aMark·aCrack(없으면 0)을 쓰는 재질. uniforms.uShift 로 표시선을 흘린다 */
export function hotMaterial(o: HotOpts = {}): HotMaterial {
  const m = new THREE.MeshStandardMaterial({ color: o.cold ?? 0x6b6d70, metalness: 0.55, roughness: 0.55 });
  const uniforms = { uShift: { value: 0 }, uGlow: { value: o.glow ?? 1 }, uMark: { value: o.markEvery ?? 0 } };
  m.userData.uniforms = uniforms;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float aTemp;\nattribute float aMark;\nattribute float aCrack;\nattribute float aEdge;\nvarying float vTemp;\nvarying float vMark;\nvarying float vCrack;\nvarying float vEdge;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvTemp = aTemp; vMark = aMark; vCrack = aCrack; vEdge = aEdge;`);
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uShift; uniform float uGlow; uniform float uMark;\nvarying float vTemp; varying float vMark; varying float vCrack; varying float vEdge;\n${HEAT_GLSL}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float hk = clamp(vTemp, 0.0, 1.0);
        // 표시선(재료에 붙은 줄)
        float mk = 0.0;
        if (uMark > 0.0) {
          float f = fract((vMark - uShift) / uMark);
          mk = 1.0 - smoothstep(0.0, 0.06, min(f, 1.0 - f));
        }
        // 갈라짐: 가장자리에서 안쪽으로 들어온 톱니 금
        float ck = 0.0;
        if (vCrack > 0.5) {
          float z = fract(vMark * 3.1);
          float tooth = abs(z - 0.5) * 2.0;
          float ed = 1.0 - abs(vEdge);
          ck = step(ed, 0.22 * (1.0 - tooth));
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.07, 0.07), clamp(hk * 1.4, 0.0, 0.92));
        diffuseColor.rgb *= 1.0 - mk * 0.5;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02), ck);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 hc = heatCol(hk);
        float hg = (0.3 + 1.5 * hk * hk) * uGlow;
        totalEmissiveRadiance += hc * hg * (1.0 - mk * 0.55) * (1.0 - ck * 0.9);`
      );
  };
  m.customProgramCacheKey = () => 'mill-hot-v1';
  return m as HotMaterial;
}

export type HotMaterial = THREE.MeshStandardMaterial & { userData: { uniforms: { uShift: { value: number }; uGlow: { value: number }; uMark: { value: number } } } };

/** 정해진 지오메트리에 온도·표시선 속성을 붙인다(움직이지 않는 뜨거운 물체용). temp 는 꼭짓점 위치로 정한다 */
export function addHeat(geo: THREE.BufferGeometry, temp: (p: THREE.Vector3) => number, mark?: (p: THREE.Vector3) => number): THREE.BufferGeometry {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const n = pos.count;
  const t = new Float32Array(n);
  const m = new Float32Array(n);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(pos, i);
    t[i] = temp(v);
    m[i] = mark ? mark(v) : 0;
  }
  geo.setAttribute('aTemp', new THREE.BufferAttribute(t, 1));
  geo.setAttribute('aMark', new THREE.BufferAttribute(m, 1));
  geo.setAttribute('aCrack', new THREE.BufferAttribute(new Float32Array(n), 1));
  geo.setAttribute('aEdge', new THREE.BufferAttribute(new Float32Array(n), 1));
  return geo;
}

/** 모든 꼭짓점의 온도를 한 값으로 바꾼다(식어 가는 코일 등) */
export function setHeat(geo: THREE.BufferGeometry, k: number): void {
  const a = geo.getAttribute('aTemp') as THREE.BufferAttribute;
  (a.array as Float32Array).fill(k);
  a.needsUpdate = true;
}

/**
 * 판(띠) 지오메트리 — 진행 방향으로 이어진 네모 단면 띠. 매 프레임 단면을 다시 채운다.
 * 단면 = 가운데 (x, y), 두께 h, 폭 w(z 방향), 온도 k, 표시선 좌표 m, 갈라짐 c, 진행 방향 (dx, dy).
 * 쓰지 않은 단면은 마지막 단면에 겹쳐(넓이 0) 그리기 범위를 바꾸지 않는다.
 */
export class Strip {
  readonly geo = new THREE.BufferGeometry();
  readonly n: number;
  private pos: Float32Array;
  private nor: Float32Array;
  private temp: Float32Array;
  private mark: Float32Array;
  private crack: Float32Array;
  private edge: Float32Array;
  count = 0;
  constructor(n: number) {
    this.n = n;
    const nv = n * 8 + 8;
    this.pos = new Float32Array(nv * 3);
    this.nor = new Float32Array(nv * 3);
    this.temp = new Float32Array(nv);
    this.mark = new Float32Array(nv);
    this.crack = new Float32Array(nv);
    this.edge = new Float32Array(nv);
    const g = this.geo;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aTemp', new THREE.BufferAttribute(this.temp, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aMark', new THREE.BufferAttribute(this.mark, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aCrack', new THREE.BufferAttribute(this.crack, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aEdge', new THREE.BufferAttribute(this.edge, 1));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(nv * 2), 2));
    const idx: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 8;
      const b = (i + 1) * 8;
      quad(idx, a + 0, a + 1, b + 1, b + 0); // 윗면
      quad(idx, a + 3, a + 2, b + 2, b + 3); // 아랫면
      quad(idx, a + 4, a + 5, b + 5, b + 4); // +z 옆면
      quad(idx, a + 7, a + 6, b + 6, b + 7); // -z 옆면
    }
    const e = n * 8;
    quad(idx, e + 0, e + 1, e + 2, e + 3);
    quad(idx, e + 4, e + 5, e + 6, e + 7);
    g.setIndex(idx);
    // 폭 방향 자리(-1 ~ 1): 갈라짐 무늬가 가장자리에 생기게
    const E = this.edge;
    for (let i = 0; i < n; i++) {
      const o = i * 8;
      E[o] = -1;
      E[o + 1] = 1;
      E[o + 2] = -1;
      E[o + 3] = 1;
      E[o + 4] = 1;
      E[o + 5] = 1;
      E[o + 6] = -1;
      E[o + 7] = -1;
    }
  }

  begin(): void {
    this.count = 0;
  }

  push(x: number, y: number, h: number, w: number, k: number, m: number, c = 0, dx = 1, dy = 0): void {
    if (this.count >= this.n) return;
    const o = this.count++ * 8;
    const nx = -dy;
    const ny = dx;
    const hh = h / 2;
    const hw = w / 2;
    const tx = x + nx * hh;
    const ty = y + ny * hh;
    const bx = x - nx * hh;
    const by = y - ny * hh;
    this.put(o + 0, tx, ty, -hw, nx, ny, 0, k, m, c);
    this.put(o + 1, tx, ty, hw, nx, ny, 0, k, m, c);
    this.put(o + 2, bx, by, -hw, -nx, -ny, 0, k, m, c);
    this.put(o + 3, bx, by, hw, -nx, -ny, 0, k, m, c);
    this.put(o + 4, tx, ty, hw, 0, 0, 1, k, m, c);
    this.put(o + 5, bx, by, hw, 0, 0, 1, k, m, c);
    this.put(o + 6, tx, ty, -hw, 0, 0, -1, k, m, c);
    this.put(o + 7, bx, by, -hw, 0, 0, -1, k, m, c);
  }

  private put(v: number, px: number, py: number, pz: number, qx: number, qy: number, qz: number, k: number, m: number, c: number): void {
    const P = this.pos;
    const N = this.nor;
    P[v * 3] = px;
    P[v * 3 + 1] = py;
    P[v * 3 + 2] = pz;
    N[v * 3] = qx;
    N[v * 3 + 1] = qy;
    N[v * 3 + 2] = qz;
    this.temp[v] = k;
    this.mark[v] = m;
    this.crack[v] = c;
  }

  private copyVert(dst: number, src: number, nx: number, ny: number): void {
    for (let j = 0; j < 3; j++) this.pos[dst * 3 + j] = this.pos[src * 3 + j]!;
    this.nor[dst * 3] = nx;
    this.nor[dst * 3 + 1] = ny;
    this.nor[dst * 3 + 2] = 0;
    this.temp[dst] = this.temp[src]!;
    this.mark[dst] = this.mark[src]!;
    this.crack[dst] = 0;
    this.edge[dst] = 0;
  }

  /** 단면 채우기를 끝낸다(남은 단면은 마지막 단면에 겹치고 앞뒤 끝면을 붙인다) */
  end(): void {
    const c = this.count;
    const g = this.geo;
    if (c < 2) {
      g.setDrawRange(0, 0);
      return;
    }
    g.setDrawRange(0, Infinity);
    const last = (c - 1) * 8;
    for (let i = c; i < this.n; i++) {
      const o = i * 8;
      for (let j = 0; j < 8; j++) {
        for (let q = 0; q < 3; q++) {
          this.pos[(o + j) * 3 + q] = this.pos[(last + j) * 3 + q]!;
          this.nor[(o + j) * 3 + q] = this.nor[(last + j) * 3 + q]!;
        }
        this.temp[o + j] = this.temp[last + j]!;
        this.mark[o + j] = this.mark[last + j]!;
        this.crack[o + j] = 0;
      }
    }
    const e = this.n * 8;
    const dx0 = this.pos[8 * 3]! - this.pos[0]!;
    const dy0 = this.pos[8 * 3 + 1]! - this.pos[1]!;
    const l0 = Math.hypot(dx0, dy0) || 1;
    const dx1 = this.pos[last * 3]! - this.pos[(last - 8) * 3]!;
    const dy1 = this.pos[last * 3 + 1]! - this.pos[(last - 8) * 3 + 1]!;
    const l1 = Math.hypot(dx1, dy1) || 1;
    const ax = -dx0 / l0;
    const ay = -dy0 / l0;
    this.copyVert(e + 0, 0, ax, ay);
    this.copyVert(e + 1, 2, ax, ay);
    this.copyVert(e + 2, 3, ax, ay);
    this.copyVert(e + 3, 1, ax, ay);
    const bx = dx1 / l1;
    const by = dy1 / l1;
    this.copyVert(e + 4, last + 1, bx, by);
    this.copyVert(e + 5, last + 3, bx, by);
    this.copyVert(e + 6, last + 2, bx, by);
    this.copyVert(e + 7, last + 0, bx, by);
    for (const k of ['position', 'normal', 'aTemp', 'aMark', 'aCrack', 'aEdge']) (g.getAttribute(k) as THREE.BufferAttribute).needsUpdate = true;
    g.computeBoundingSphere();
  }
}

function quad(idx: number[], a: number, b: number, c: number, d: number): void {
  idx.push(a, b, c, a, c, d);
}

