// 둘째·셋째 구역(b/·c/) 도우미 — 날개 단면 늘이기, 합치기, 흐름선(흰 선 + 움직이는 공기 점), 부드럽게 따라가기.
// 날개 단면은 wing/sim.ts 의 outline(주코프스키 날개 꼴)을 그대로 쓴다. 흐름선은 sim.traceAll 이 계산한 것을 받아 그린다.

import * as THREE from 'three';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { outline, type Shape, type Streamline } from '../wing/sim';
import { FLOW } from '../common';

/** 한 묶음 안의 메시를 재질마다 하나로 합친다(keep 안의 묶음은 그대로). 움직이는 부품은 따로 합친 뒤 keep 으로 지킨다 */
export function bake(g: THREE.Object3D, keep: THREE.Object3D[] = []): THREE.Object3D {
  mergeStatic(g, keep);
  return g;
}

/** b/·c/ 체험 창 꾸밈(이름은 sk- 로 시작) — 공통 CSS 에 없는 것만 */
const B_CSS = `
.sk-recs{display:grid;gap:5px;margin:4px 0}
.sk-recs.sk-lock{opacity:.5}
.sk-rec{display:grid;grid-template-columns:1fr auto;gap:2px 8px;text-align:left;border-radius:9px;border:1px solid rgba(196,154,90,.55);background:rgba(196,154,90,.1);color:inherit;font-weight:800;font-size:13px;padding:6px 8px;cursor:pointer;line-height:1.3}
.sk-rec:disabled{cursor:default}
.sk-rec-d{font-size:12px;opacity:.8;text-align:right}
.sk-rec-bar{grid-column:1/-1;height:7px;border-radius:4px;background:rgba(255,255,255,.12);overflow:hidden;display:block}
.sk-rec-bar b{display:block;height:100%;background:#4fd08a;border-radius:4px}
.sk-ax{display:flex;gap:5px;flex-wrap:wrap;margin:4px 0}
.sk-ax span{flex:1 1 30%;text-align:center;border-radius:8px;border:1px solid rgba(79,154,216,.45);background:rgba(79,154,216,.08);font-size:12.5px;font-weight:800;padding:5px 3px;opacity:.65}
.sk-ax span.on{opacity:1;background:rgba(255,190,80,.3);border-color:#ffbe50}
.sk-goal{margin:6px 0;padding:8px 10px;border-radius:10px;font-weight:900;font-size:14px;line-height:1.45;background:rgba(79,154,216,.14);border:1px solid rgba(79,154,216,.5)}
.sk-goal small{display:block;font-weight:700;font-size:12.5px;opacity:.85}
.sk-pick button.sel{background:rgba(79,154,216,.45);border-color:#7cc0f0}
.sk-pick button{text-align:left}
`;
let bCss = false;
export function ensureBCss(): void {
  if (bCss || typeof document === 'undefined') return;
  const st = document.createElement('style');
  st.dataset.skyB = '1';
  st.textContent = B_CSS;
  document.head.appendChild(st);
  bCss = true;
}

/** 값 v 를 목표 to 로 부드럽게 */
export const follow = (v: number, to: number, dt: number, k = 6): number => v + (to - v) * (1 - Math.exp(-k * dt));

/**
 * 날개 단면을 늘인 덩어리(앞끝 +x 쪽, 뒤끝 −x 쪽, 길이 방향 z 가운데). chord = 앞뒤 길이(m), span = 폭(m), thick = 두께 배율.
 * 흐름선·날개 그림과 같은 단면이라 보이는 날개와 흐름이 어긋나지 않는다.
 */
export function foilGeo(shape: Shape, chord: number, span: number, thick = 1): THREE.BufferGeometry {
  const pts = outline(shape, 56);
  const k = chord / 4.04;
  const sh = new THREE.Shape(pts.map(([px, py]) => new THREE.Vector2(px * k, py * k * thick)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: span, bevelEnabled: false, steps: 1, curveSegments: 1 });
  g.translate(0, 0, -span / 2);
  g.rotateY(Math.PI); // 앞끝이 +x
  return g;
}

/** 휘어진 얇은 천 날개(앞뒤 chord, 폭 span, 가운데가 위로 camber 만큼 볼록). 앞끝 +x */
export function clothWing(chord: number, span: number, camber: number, segX = 6, segZ = 1, taper = 0, tipDir = 1): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(chord, span, segX, segZ);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = Math.min(1, Math.max(0, p.getX(i) / chord + 0.5)); // 0 = 뒤끝, 1 = 앞끝
    const t = tipDir > 0 ? (p.getZ(i) + span / 2) / span : (span / 2 - p.getZ(i)) / span; // 0 = 뿌리, 1 = 끝
    p.setY(i, camber * Math.sin(Math.PI * Math.pow(u, 0.8)));
    // 끝으로 갈수록 좁아지고(taper) 뒤로 젖혀진다
    p.setX(i, p.getX(i) * (1 - taper * t) - taper * 0.35 * chord * t);
  }
  g.computeVertexNormals();
  return g;
}

/** 이름표나 막대처럼 한 점에서 한 점으로 가는 얇은 상자(길이 L 은 x 방향) */
export function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

export function cyl(r: number, len: number, mat: THREE.Material, seg = 10): THREE.Mesh {
  return new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
}

export interface FlowSpec {
  lines: Streamline[];
  /** 단위(날개 평면 단위) → m */
  k: number;
  /** x 를 뒤집는다(날개 앞끝이 +x 일 때) */
  mirror: boolean;
  /** 왼쪽·오른쪽(바람이 오는 쪽 / 가는 쪽)을 이을 x(m, 뒤집기 뒤 좌표). [upstream, downstream] */
  extend: [number, number];
  /** 흐름이 흐트러진 정도 0~1(실속): 윗면 흐름선이 흔들린다 */
  stall?: number;
}

const MAXV = 12000;

/**
 * 흐름선 한 판: 선(LineSegments 하나) + 선을 따라 흐르는 공기 점(Points 하나) = 그리기 호출 둘.
 * 선은 날개 둘레 계산값 앞뒤로 곧게 이어져 판 끝까지 간다(공기의 흐름은 끝까지).
 */
export class FlowViz {
  readonly group = new THREE.Group();
  private lineGeo = new THREE.BufferGeometry();
  private pts: THREE.Points;
  private paths: { x: Float32Array; y: Float32Array; len: Float32Array; n: number; total: number; upper: boolean }[] = [];
  private phase: number[] = [];
  private pPos: Float32Array;
  private pCol: Float32Array;
  private perLine = 5;
  private stall = 0;
  private speed = 1;
  constructor(
    private zOff = 0,
    color = FLOW
  ) {
    this.lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXV * 3), 3));
    this.lineGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAXV * 3), 3));
    const lm = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false });
    const lines = new THREE.LineSegments(this.lineGeo, lm);
    lines.frustumCulled = false;
    lines.renderOrder = 4;
    this.pPos = new Float32Array(40 * this.perLine * 3);
    this.pCol = new Float32Array(40 * this.perLine * 3);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    pg.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
    const pm = new THREE.PointsMaterial({ size: 0.035, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, sizeAttenuation: true });
    this.pts = new THREE.Points(pg, pm);
    this.pts.frustumCulled = false;
    this.pts.renderOrder = 5;
    pg.setDrawRange(0, 0);
    this.group.add(lines, this.pts);
    this.baseColor.setHex(color);
    this.lineGeo.setDrawRange(0, 0);
  }
  private baseColor = new THREE.Color();
  private hot = new THREE.Color(0xff8a5a);
  /** 흐름선 새로 놓기 */
  set(f: FlowSpec): void {
    this.stall = f.stall ?? 0;
    this.paths = [];
    const m = f.mirror ? -1 : 1;
    let v = 0;
    const pos = this.lineGeo.attributes.position as THREE.BufferAttribute;
    const col = this.lineGeo.attributes.color as THREE.BufferAttribute;
    for (const L of f.lines) {
      const xs: number[] = [];
      const ys: number[] = [];
      // 위(바람이 오는 쪽): 첫 점의 높이로 곧게 이어 붙인다
      const x0 = L.x[0]! * f.k * m;
      const y0 = L.y[0]! * f.k;
      const xa = f.extend[0];
      if (Math.abs(xa - x0) > 0.02) {
        const n = 5;
        for (let i = 0; i < n; i++) {
          xs.push(xa + ((x0 - xa) * i) / n);
          ys.push(y0);
        }
      }
      for (let i = 0; i < L.n; i++) {
        xs.push(L.x[i]! * f.k * m);
        ys.push(L.y[i]! * f.k);
      }
      // 앞쪽(바람이 가는 쪽): 마지막 기울기를 이어 가다가 원래 높이로 부드럽게 돌아온다
      const xe = f.extend[1];
      const lx = xs[xs.length - 1]!;
      const ly = ys[ys.length - 1]!;
      if (Math.abs(xe - lx) > 0.02) {
        const n = 8;
        for (let i = 1; i <= n; i++) {
          const t = i / n;
          xs.push(lx + (xe - lx) * t);
          ys.push(ly + (y0 - ly) * (t * t * (3 - 2 * t)) * 0.55);
        }
      }
      const n = xs.length;
      const len = new Float32Array(n);
      for (let i = 1; i < n; i++) len[i] = len[i - 1]! + Math.hypot(xs[i]! - xs[i - 1]!, ys[i]! - ys[i - 1]!);
      this.paths.push({ x: Float32Array.from(xs), y: Float32Array.from(ys), len, n, total: len[n - 1]!, upper: L.upper });
      for (let i = 1; i < n && v + 2 <= MAXV; i++) {
        pos.setXYZ(v, xs[i - 1]!, ys[i - 1]!, this.zOff);
        pos.setXYZ(v + 1, xs[i]!, ys[i]!, this.zOff);
        const c = this.baseColor;
        col.setXYZ(v, c.r, c.g, c.b);
        col.setXYZ(v + 1, c.r, c.g, c.b);
        v += 2;
      }
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    this.lineGeo.setDrawRange(0, v);
    this.phase = this.paths.map((_, i) => (i * 0.37) % 1);
  }
  /** 공기 점 흐름 빠르기(0 이면 멈춤) */
  setSpeed(s: number): void {
    this.speed = s;
  }
  private t = 0;
  update(dt: number): void {
    this.t += dt;
    const pg = this.pts.geometry;
    let k = 0;
    const maxP = this.pPos.length / 3;
    const wob = this.stall;
    for (let i = 0; i < this.paths.length; i++) {
      const P = this.paths[i]!;
      this.phase[i] = (this.phase[i]! + dt * 0.22 * this.speed) % 1;
      for (let j = 0; j < this.perLine && k < maxP; j++) {
        const s = (this.phase[i]! + j / this.perLine) % 1;
        const dist = s * P.total;
        // 이분 탐색 없이 선형(점이 적다)
        let q = 1;
        while (q < P.n - 1 && P.len[q]! < dist) q++;
        const a = P.len[q - 1]!;
        const b = P.len[q]!;
        const u = b > a ? (dist - a) / (b - a) : 0;
        const x = P.x[q - 1]! + (P.x[q]! - P.x[q - 1]!) * u;
        let y = P.y[q - 1]! + (P.y[q]! - P.y[q - 1]!) * u;
        if (wob > 0 && P.upper) y += Math.sin(this.t * 17 + i * 2.1 + j) * 0.015 * wob;
        this.pPos[k * 3] = x;
        this.pPos[k * 3 + 1] = y;
        this.pPos[k * 3 + 2] = this.zOff + 0.004;
        const hot = wob > 0 && P.upper ? wob : 0;
        const c = this.baseColor;
        this.pCol[k * 3] = c.r + (this.hot.r - c.r) * hot;
        this.pCol[k * 3 + 1] = c.g + (this.hot.g - c.g) * hot;
        this.pCol[k * 3 + 2] = c.b + (this.hot.b - c.b) * hot;
        k++;
      }
    }
    pg.setDrawRange(0, k);
    (pg.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (pg.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }
  /** 실속일 때 윗면 흐름선 빛깔을 붉게 */
  paintStall(s: number): void {
    this.stall = s;
    const col = this.lineGeo.attributes.color as THREE.BufferAttribute;
    let v = 0;
    for (const P of this.paths) {
      for (let i = 1; i < P.n; i++) {
        const h = s > 0 && P.upper ? s * 0.8 : 0;
        const c = this.baseColor;
        const r = c.r + (this.hot.r - c.r) * h;
        const g = c.g + (this.hot.g - c.g) * h;
        const b = c.b + (this.hot.b - c.b) * h;
        col.setXYZ(v, r, g, b);
        col.setXYZ(v + 1, r, g, b);
        v += 2;
        if (v + 2 > MAXV) break;
      }
    }
    col.needsUpdate = true;
  }
  dispose(): void {
    this.lineGeo.dispose();
    this.pts.geometry.dispose();
    (this.pts.material as THREE.Material).dispose();
    this.group.removeFromParent();
  }
}
