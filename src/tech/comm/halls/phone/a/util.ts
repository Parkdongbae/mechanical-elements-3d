// 구역 A 전시 공용 조각: 소리 물결 고리(공기의 떨림), 휘는 줄(실·선), 흐름 점(전류), 흐르는 그래프 그림판, 검증 훅.

import * as THREE from 'three';
import { type Ctx, Board, creamBack, inkCss, CURRENT, SOUND } from '../common';
import { FONT, css } from '../../../../../musk/kit/text';

/** 검증 훅(개발 때만): window.__phoneA[전시대 id] = { 단계 이름: 함수 } — scripts/tech-phone-check.mjs 가 차례로 부른다 */
export function testHook(id: string, steps: Record<string, () => void>): void {
  if (!import.meta.env.DEV) return;
  const w = window as unknown as { __phoneA?: Record<string, Record<string, () => void>> };
  (w.__phoneA ??= {})[id] = steps;
}

/**
 * 소리 물결 고리: 입·컵 앞에서 퍼져 나가는 고리 몇 개(공기의 떨림을 단순하게 그림). 한 메시(고리 n 개를 인스턴스로).
 * dir = 퍼지는 방향(부모 좌표), set(세기 0~1) 로 켜고 끈다.
 */
export class SoundRings {
  readonly mesh: THREE.InstancedMesh;
  private k = 0;
  private phase = 0;
  private q = new THREE.Quaternion();
  constructor(
    mat: THREE.Material,
    private origin: THREE.Vector3,
    private dir: THREE.Vector3,
    private reach = 0.35,
    private r0 = 0.04,
    private n = 4
  ) {
    this.mesh = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.06, 6, 28), mat, n);
    this.q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
    this.mesh.frustumCulled = false;
    this.update(0, 0);
  }
  set(k: number): void {
    this.k = k;
  }
  update(dt: number, speed = 1): void {
    this.phase = (this.phase + dt * 0.9 * speed) % 1;
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    let vis = 0;
    for (let i = 0; i < this.n; i++) {
      const u = (this.phase + i / this.n) % 1;
      const on = this.k > 0.02;
      const r = (this.r0 + u * this.reach * 0.6) * (on ? 1 : 0.0001);
      p.copy(this.origin).addScaledVector(this.dir, u * this.reach);
      const fade = on ? (1 - u) * Math.min(1, this.k * 1.6) : 0;
      s.set(r, r, r * 0.6 * Math.max(0.15, fade));
      m.compose(p, this.q, s);
      this.mesh.setMatrixAt(i, m);
      if (fade > 0.01) vis++;
    }
    this.mesh.visible = vis > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** x 축으로 뻗은 휘는 줄(관). 길이 1(−0.5 ~ 0.5)로 만들고 scale.x 로 늘인다. setY(fn) 으로 모양을 바꾼다(fn: u 0~1 → y 변위 m) */
export class Bendy {
  readonly mesh: THREE.Mesh;
  private base: Float32Array;
  constructor(mat: THREE.Material, radius = 0.006, seg = 90) {
    const geo = new THREE.CylinderGeometry(radius, radius, 1, 6, seg, true);
    geo.rotateZ(Math.PI / 2);
    this.base = (geo.attributes.position!.array as Float32Array).slice();
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
  }
  setY(fn: (u: number) => number): void {
    const pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const a = pos.array as Float32Array;
    for (let i = 0; i < pos.count; i++) {
      const x = this.base[i * 3]!;
      a[i * 3 + 1] = this.base[i * 3 + 1]! + fn(x + 0.5);
    }
    pos.needsUpdate = true;
  }
}

/**
 * 흐르는 그래프(그림판): 줄마다 최근 값들을 오른쪽에서 왼쪽으로 흘려 그린다. push 로 한 칸씩 넣고 draw 로 다시 그린다.
 * rows: [이름, 색]. target(선택) — 점선으로 함께 그리는 목표 모양.
 */
/** 밝은 방에서 판이 조명에 하얗게 바래지 않게: 빛을 받지 않는 재질로 바꿔 그린 색 그대로 보이게 */
export function unlit(b: Board): void {
  (b.mesh.material as THREE.Material).dispose();
  b.mesh.material = new THREE.MeshBasicMaterial({ map: b.tex, toneMapped: false });
}

/** 색을 40 % 어둡게(밝은 종이 위 선) */
function deepen(col: number): string {
  const r = Math.round(((col >> 16) & 255) * 0.6);
  const g = Math.round(((col >> 8) & 255) * 0.6);
  const b = Math.round((col & 255) * 0.6);
  return `rgb(${r},${g},${b})`;
}

export class ScopeBoard {
  readonly board: Board;
  private data: number[][];
  target: ((u: number) => number) | null = null;
  targetRow = 0;
  constructor(
    private bright: boolean,
    private rows: [string, number][],
    w: number,
    h: number,
    len = 160,
    private title = ''
  ) {
    this.data = rows.map(() => new Array(len).fill(0));
    const ph = 128 + rows.length * 150;
    this.board = new Board(640, ph, w, h, (g, W, H) => this.paint(g, W, H), bright ? 0.4 : 0.7);
    if (bright) unlit(this.board);
  }
  push(vals: number[]): void {
    vals.forEach((v, i) => {
      const d = this.data[i]!;
      d.shift();
      d.push(v);
    });
  }
  clear(): void {
    for (const d of this.data) d.fill(0);
  }
  values(i: number): number[] {
    return this.data[i]!;
  }
  draw(): void {
    this.board.redraw();
  }
  private paint(g: CanvasRenderingContext2D, W: number, H: number): void {
    creamBack(g, W, H, this.bright);
    const ink = inkCss(this.bright);
    g.fillStyle = ink;
    g.font = `900 34px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    if (this.title) g.fillText(this.title, 26, 22);
    const top = this.title ? 80 : 30;
    const rh = (H - top - 20) / this.rows.length;
    this.rows.forEach(([name, col], i) => {
      const y0 = top + i * rh;
      const mid = y0 + rh / 2 + 10;
      g.fillStyle = ink;
      g.font = `800 26px ${FONT}`;
      g.fillText(name, 26, y0 + 2);
      g.strokeStyle = this.bright ? 'rgba(60,40,20,0.25)' : 'rgba(255,240,210,0.25)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(26, mid);
      g.lineTo(W - 26, mid);
      g.stroke();
      const amp = rh * 0.34;
      if (this.target && i === this.targetRow) {
        g.setLineDash([10, 8]);
        g.strokeStyle = ink;
        g.lineWidth = 3;
        g.beginPath();
        for (let x = 0; x <= 100; x++) {
          const u = x / 100;
          const px = 26 + u * (W - 52);
          const py = mid - this.target(u) * amp;
          if (x === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.stroke();
        g.setLineDash([]);
      }
      const d = this.data[i]!;
      // 밝은 방의 크림색 종이 위에서는 물결 색을 진하게(옅은 소리 색이 바래 보이지 않게)
      g.strokeStyle = this.bright ? deepen(col) : css(col);
      g.lineWidth = this.bright ? 7 : 5;
      g.beginPath();
      d.forEach((v, k) => {
        const px = 26 + (k / (d.length - 1)) * (W - 52);
        const py = mid - Math.max(-1.2, Math.min(1.2, v)) * amp;
        if (k === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      });
      g.stroke();
    });
  }
}

/** 고리 길을 따라 흐르는 점들(전류). path 는 닫힌 길(점 목록), set(빠르기, 크기 함수) */
export class FlowLoop {
  readonly mesh: THREE.InstancedMesh;
  private curve: THREE.CatmullRomCurve3;
  private t = 0;
  size: (u: number) => number = () => 1;
  speed = 0.12;
  on = true;
  constructor(
    c: Ctx,
    pts: THREE.Vector3[],
    private n = 40,
    r = 0.014
  ) {
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.05);
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 8, 6), c.M.current, n);
    this.mesh.frustumCulled = false;
    this.update(0);
  }
  update(dt: number): void {
    if (this.on) this.t = (this.t + dt * this.speed) % 1;
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    for (let i = 0; i < this.n; i++) {
      const u = (this.t + i / this.n) % 1;
      this.curve.getPointAt(u, p);
      const s = this.on ? Math.max(0.0001, this.size(u)) : 0.0001;
      m.makeScale(s, s, s).setPosition(p);
      this.mesh.setMatrixAt(i, m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export const SOUND_COLOR = SOUND;
export const CURRENT_COLOR = CURRENT;
