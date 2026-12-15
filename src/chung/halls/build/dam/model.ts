// 댐 단면 모형: 콘크리트 중력댐(선택) + 사력댐(암석 · 필터층 · 심벽). 저수지 물, 스며드는 물(점), 새는 물웅덩이, 물이 미는 힘(화살표).
// 좌표는 모형 m. 원점 = 바닥판 윗면 가운데, 저수지는 왼쪽(−x), 아래쪽(하류)은 오른쪽. 단면은 +z 쪽 앞면이 보인다.
// 사력댐 높이 0.42 m = 실제 높이의 약 1/290 이지만 비탈 비율은 단순하게 줄인 값이다(「단순하게 나타낸 모형」).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { speckle, clamp01, smooth, ArrowSet, labelSheet } from '../common';
import { TEXT } from '../data';

export const DZ = 0.5;
export const HD = 0.42; // 댐 높이
export const XC = 0.62; // 사력댐 마루 가운데
const X_FOOT_U = -0.2; // 사력댐 위쪽(저수지 쪽) 발끝
const X_FOOT_D = 1.36; // 아래쪽 발끝
const GRAV_U = -1.4; // 중력댐 위쪽 면(수직)

type P = [number, number];

function poly(pts: P[], depth = DZ, dx = 0): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x - dx, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, -depth / 2);
  return g;
}

const OUTER_U = (y: number): number => X_FOOT_U + ((XC - 0.07 - X_FOOT_U) * y) / HD;
const OUTER_D = (y: number): number => X_FOOT_D - ((X_FOOT_D - (XC + 0.07)) * y) / HD;

// 사력댐 구역(x 는 마루 가운데 XC 기준으로 계산)
const SHELL_U: P[] = [[X_FOOT_U, 0], [XC - 0.23, 0], [XC - 0.058, HD], [XC - 0.07, HD]];
const SHELL_D: P[] = [[XC + 0.23, 0], [X_FOOT_D, 0], [XC + 0.07, HD], [XC + 0.058, HD]];
const FILT_U: P[] = [[XC - 0.23, 0], [XC - 0.11, 0], [XC - 0.025, HD], [XC - 0.058, HD]];
const FILT_D: P[] = [[XC + 0.11, 0], [XC + 0.23, 0], [XC + 0.058, HD], [XC + 0.025, HD]];
const CORE: P[] = [[XC - 0.11, 0], [XC + 0.11, 0], [XC + 0.025, HD], [XC - 0.025, HD]];
const MID: P[] = [[XC - 0.23, 0], [XC + 0.23, 0], [XC + 0.058, HD], [XC - 0.058, HD]];
const GRAVITY: P[] = [[GRAV_U, 0], [-1.05, 0], [-1.32, HD], [GRAV_U, HD]];

export interface DamOpts {
  /** 'section' = 중력댐 + 사력댐 나란히, 'play' = 사력댐 하나(쌓기 체험) */
  mode: 'section' | 'play';
}

export interface DamParts {
  rock: boolean;
  filter: boolean;
  core: boolean;
}

export type SeepMode = 'blocked' | 'leak' | 'piping' | 'none';

export class DamModel {
  readonly group = new THREE.Group();
  /** 바닥판(받침 위에 직접 닿는 면은 y = 0) */
  readonly ground: THREE.Mesh;
  private content = new THREE.Group();
  private shell!: THREE.Mesh;
  private filter!: THREE.Mesh;
  private core!: THREE.Mesh;
  private fill: THREE.Mesh | null = null;
  private inner = new THREE.Group();
  private ghosts: THREE.Mesh[] = [];
  private gravity: THREE.Mesh | null = null;
  private waterA: THREE.Mesh | null = null;
  private waterB: THREE.Mesh;
  private puddle: THREE.Mesh;
  private seep: THREE.Points;
  private seepCol: Float32Array;
  private arrows: ArrowSet | null = null;
  private level = 0;
  private waterMats: THREE.MeshStandardMaterial[] = [];
  private coreLabels = new THREE.Group();
  private grow = { rock: 0, filter: 0, core: 0 };
  private target = { rock: 1, filter: 1, core: 1 };
  private seepMode: SeepMode = 'none';
  private leak = 0;
  private tilt = 0;
  private phase = 0;
  private res0: number;
  private bright: boolean;
  readonly shiftX: number;
  readonly leakNow = (): number => this.leak;

  constructor(
    o: DamOpts,
    bright: boolean,
    k = 1
  ) {
    this.bright = bright;
    const play = o.mode === 'play';
    this.res0 = play ? -1.35 : -0.78;
    const gx0 = play ? this.res0 - 0.05 : -1.99;
    const gx1 = 1.99;
    this.shiftX = play ? -(gx0 + gx1) / 2 : 0;
    // 바닥판(0.05 두께, 윗면 y = 0.05 → content 를 0.05 올린다)
    const gtex = speckle('#6e675c', '#3f3a32', '#9a9183', { n: 900, blob: [2, 9], rep: [4, 1] });
    this.ground = new THREE.Mesh(new THREE.BoxGeometry(gx1 - gx0, 0.05, DZ + 0.12), new THREE.MeshStandardMaterial({ map: gtex, roughness: 1 }));
    this.ground.position.set((gx0 + gx1) / 2 + this.shiftX, 0.025, 0);
    this.group.add(this.ground);
    this.content.position.set(this.shiftX, 0.05, 0);
    this.group.add(this.content);

    const concrete = new THREE.MeshStandardMaterial({ map: speckle('#c4c7cb', '#9ca0a6', '#e3e5e8', { n: 1400, blob: [0.8, 3] }), roughness: 0.85 });
    const rockM = new THREE.MeshStandardMaterial({ map: speckle('#807869', '#4a443a', '#b8ad98', { n: 1100, blob: [3, 12], rep: [2, 1] }), roughness: 1 });
    const filterM = new THREE.MeshStandardMaterial({ map: speckle('#cdb27c', '#98804d', '#ecd9a8', { n: 2200, blob: [0.8, 2.6], rep: [2, 1] }), roughness: 1 });
    const coreM = new THREE.MeshStandardMaterial({ map: speckle('#5d4129', '#3a2616', '#7d5a3b', { n: 500, blob: [1, 3] }), roughness: 0.95 });

    if (!play) {
      this.gravity = new THREE.Mesh(poly(GRAVITY), concrete);
      this.content.add(this.gravity);
    }
    const shellGeo = mergeGeometries([poly(SHELL_U), poly(SHELL_D)], false)!;
    this.shell = new THREE.Mesh(shellGeo, rockM);
    const filterGeo = mergeGeometries([poly(FILT_U, DZ, XC), poly(FILT_D, DZ, XC)], false)!;
    this.filter = new THREE.Mesh(filterGeo, filterM);
    this.core = new THREE.Mesh(poly(CORE, DZ, XC), coreM);
    this.inner.position.set(XC, 0, 0);
    this.inner.add(this.filter, this.core);
    this.content.add(this.shell, this.inner);
    if (!play) {
      this.fill = new THREE.Mesh(poly(MID), rockM);
      this.fill.visible = false;
      this.content.add(this.fill);
    } else {
      // 아직 쌓지 않은 자리는 옅은 윤곽으로 보인다
      for (const [pts, dx] of [[mergeGeometries([poly(SHELL_U, DZ + 0.01), poly(SHELL_D, DZ + 0.01)], false)!, 0], [mergeGeometries([poly(FILT_U, DZ + 0.01, XC), poly(FILT_D, DZ + 0.01, XC)], false)!, XC], [poly(CORE, DZ + 0.01, XC), XC]] as const) {
        const m = new THREE.Mesh(pts, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false }));
        m.position.x = dx;
        m.renderOrder = 2;
        this.content.add(m);
        this.ghosts.push(m);
      }
    }
    // 물
    const wm = (): THREE.MeshStandardMaterial => {
      const m = new THREE.MeshStandardMaterial({ color: 0x2f8fff, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
      this.waterMats.push(m);
      return m;
    };
    this.waterB = new THREE.Mesh(new THREE.BufferGeometry(), wm());
    this.waterB.renderOrder = 2;
    this.content.add(this.waterB);
    if (!play) {
      this.waterA = new THREE.Mesh(new THREE.BufferGeometry(), wm());
      this.waterA.renderOrder = 2;
      this.content.add(this.waterA);
      // 두 저수지를 가르는 투명 칸막이
      const part = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.5, DZ + 0.02), new THREE.MeshStandardMaterial({ color: 0xcfe6f5, transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false }));
      part.position.set(-0.82, 0.25, 0);
      part.renderOrder = 2;
      this.content.add(part);
      this.arrows = new ArrowSet(7);
      this.content.add(this.arrows);
    }
    // 새는 물웅덩이(하류 바닥)
    this.puddle = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x2f8fff, roughness: 0.1, transparent: true, opacity: 0.6, depthWrite: false }));
    this.puddle.rotation.x = -Math.PI / 2;
    this.puddle.position.set(X_FOOT_D + 0.02, 0.004, 0.02);
    this.puddle.scale.set(0.001, 0.3, 1);
    this.puddle.renderOrder = 2;
    this.content.add(this.puddle);
    // 스며드는 물(점)
    const N = 5 * 9;
    const pos = new Float32Array(N * 3);
    this.seepCol = new Float32Array(N * 4);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.seepCol, 4).setUsage(THREE.DynamicDrawUsage));
    const dot = document.createElement('canvas');
    dot.width = dot.height = 64;
    const dg = dot.getContext('2d')!;
    const gr = dg.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, '#fff');
    gr.addColorStop(0.55, '#fff');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    dg.fillStyle = gr;
    dg.fillRect(0, 0, 64, 64);
    const dtex = new THREE.CanvasTexture(dot);
    this.seep = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.05 * k, map: dtex, vertexColors: true, transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: true }));
    this.seep.position.z = DZ / 2 + 0.02;
    this.seep.frustumCulled = false;
    this.seep.renderOrder = 5;
    this.content.add(this.seep);
    this.seep.visible = false;
    this.refreshWater();
    this.applyParts();
    // 이름표(+ 가는 지시선). 필터층·심벽 이름표는 심벽이 있는 단면에서만 보인다
    const z0 = DZ / 2 + 0.03;
    const mkLines = (L: number[]): THREE.LineSegments => {
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
      const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x1b2230, transparent: true, opacity: 0.8, depthTest: false }));
      lines.renderOrder = 4;
      return lines;
    };
    const base: { text: string; pos: [number, number, number]; color?: number }[] = [{ text: TEXT.dam.labelShell, pos: [0.0, 0.6, z0] }];
    const baseL: number[] = [0.0, 0.57, z0, 0.12, 0.16, z0];
    if (!play) {
      base.push({ text: TEXT.dam.labelGravity, pos: [-1.5, 0.62, z0] });
      base.push({ text: TEXT.dam.labelPressure, pos: [-1.86, 0.1, z0], color: 0x6fc3ff });
      baseL.push(-1.5, 0.59, z0, -1.3, 0.3, z0);
    }
    this.content.add(labelSheet(base, 0.07), mkLines(baseL));
    this.coreLabels.add(
      labelSheet(
        [
          { text: TEXT.dam.labelFilter, pos: [XC - 0.44, 0.69, z0] },
          { text: TEXT.dam.labelCore, pos: [XC + 0.12, 0.69, z0] }
        ],
        0.07
      ),
      mkLines([XC - 0.44, 0.66, z0, XC - 0.17, 0.26, z0, XC + 0.12, 0.66, z0, XC + 0.01, 0.32, z0])
    );
    this.content.add(this.coreLabels);
  }

  /** 사력댐 어느 부분이 지어졌나(쌓기 체험) */
  setParts(p: DamParts, instant = false): void {
    this.target = { rock: p.rock ? 1 : 0, filter: p.filter ? 1 : 0, core: p.core ? 1 : 0 };
    if (instant) {
      this.grow = { ...this.target };
      this.applyParts();
    }
  }
  /** 단면 비교(심벽 있음/없음) — 없으면 가운데를 암석으로 채운 단면 */
  setCoreOn(on: boolean): void {
    this.target = { rock: 1, filter: on ? 1 : 0, core: on ? 1 : 0 };
    this.grow = { ...this.target };
    if (this.fill) this.fill.visible = !on;
    this.coreLabels.visible = on;
    this.applyParts();
  }
  setLevel(v: number): void {
    this.level = clamp01(v);
    this.refreshWater();
  }
  get lv(): number {
    return this.level * 0.4;
  }
  /** 지금 물이 새는 정도(0~1) */
  setSeep(mode: SeepMode, leak: number): void {
    this.seepMode = mode;
    this.leak = leak;
  }
  setTilt(t: number): void {
    this.tilt = t;
  }

  private applyParts(): void {
    const g = this.grow;
    const e = (v: number): number => Math.max(0.0008, smooth(0, 1, v));
    this.shell.scale.y = e(g.rock);
    this.filter.scale.y = e(g.filter);
    this.core.scale.y = e(g.core);
    this.shell.visible = g.rock > 0.002;
    this.filter.visible = g.filter > 0.002;
    this.core.visible = g.core > 0.002;
    if (this.ghosts.length) {
      this.ghosts[0]!.visible = g.rock < 0.999;
      this.ghosts[1]!.visible = g.filter < 0.999;
      this.ghosts[2]!.visible = g.core < 0.999;
    }
  }

  private refreshWater(): void {
    const lv = this.lv;
    const wB = this.waterB;
    wB.geometry.dispose();
    if (lv < 0.004) {
      wB.visible = false;
    } else {
      wB.visible = true;
      wB.geometry = poly([[this.res0, 0], [X_FOOT_U, 0], [OUTER_U(lv), lv], [this.res0, lv]], DZ - 0.02);
    }
    if (this.waterA) {
      this.waterA.geometry.dispose();
      if (lv < 0.004) this.waterA.visible = false;
      else {
        this.waterA.visible = true;
        this.waterA.geometry = poly([[-1.95, 0], [GRAV_U, 0], [GRAV_U, lv], [-1.95, lv]], DZ - 0.02);
      }
    }
    // 물이 미는 힘(중력댐): 깊을수록 길다
    if (this.arrows) {
      const n = 7;
      for (let i = 0; i < n; i++) {
        const y = lv * ((i + 0.5) / n);
        const len = (lv - y) * 1.15;
        if (lv < 0.03 || len < 0.04) this.arrows.hide(i);
        else this.arrows.set(i, new THREE.Vector3(GRAV_U - len, y, DZ / 2 - 0.05), new THREE.Vector3(1, 0, 0), len, 0xff6a3a, 0.009);
      }
    }
  }

  update(dt: number): void {
    // 쌓기 애니메이션
    let moved = false;
    for (const k of ['rock', 'filter', 'core'] as const) {
      const d = this.target[k] - this.grow[k];
      if (Math.abs(d) > 1e-4) {
        this.grow[k] = Math.abs(d) < dt * 1.1 ? this.target[k] : this.grow[k] + Math.sign(d) * dt * 1.1;
        moved = true;
      }
    }
    if (moved) this.applyParts();
    // 기울어지는 사력댐 가운데 부분(암석이 없을 때)
    this.inner.rotation.z += (-this.tilt - this.inner.rotation.z) * Math.min(1, dt * 3);
    // 하류 웅덩이
    const pw = Math.max(0.001, this.leak * 0.5);
    this.puddle.scale.x += (pw - this.puddle.scale.x) * Math.min(1, dt * 2);
    this.puddle.position.x = X_FOOT_D + 0.02 + this.puddle.scale.x / 2;
    this.puddle.visible = this.puddle.scale.x > 0.01;
    // 스며드는 물 점
    this.phase += dt * 0.2;
    const show = this.level > 0.02 && this.seepMode !== 'none';
    this.seep.visible = show;
    if (!show) return;
    const lv = this.lv;
    const pos = this.seep.geometry.attributes.position as THREE.BufferAttribute;
    const col = this.seepCol;
    const dark = !this.bright;
    const base = new THREE.Color(this.seepMode === 'piping' ? 0xa4602a : dark ? 0x7ad6ff : 0x1b66ff);
    const per = 9;
    for (let li = 0; li < 5; li++) {
      const ye = lv * (0.12 + 0.17 * li);
      const path: P[] = [
        [OUTER_U(ye) + 0.012, ye],
        [XC - 0.23, ye * 0.96],
        [XC - 0.11, ye * 0.92],
        [XC + 0.11, ye * 0.6],
        [XC + 0.23, ye * 0.4],
        [OUTER_D(ye * 0.22) - 0.01, ye * 0.22]
      ];
      // 막히는 때는 심벽 앞(셋째 점)까지만
      const endIdx = this.seepMode === 'blocked' ? 2 : 5;
      const seg: number[] = [0];
      for (let s = 1; s <= endIdx; s++) seg.push(seg[s - 1]! + Math.hypot(path[s]![0] - path[s - 1]![0], path[s]![1] - path[s - 1]![1]));
      const total = seg[endIdx]!;
      for (let k = 0; k < per; k++) {
        const u = (k / per + this.phase * (this.seepMode === 'piping' ? 0.6 : 1) + li * 0.13) % 1;
        const d = u * total;
        let s = 1;
        while (s < endIdx && d > seg[s]!) s++;
        const t = (d - seg[s - 1]!) / Math.max(1e-6, seg[s]! - seg[s - 1]!);
        const a = path[s - 1]!;
        const b = path[s]!;
        const idx = li * per + k;
        pos.setXYZ(idx, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0);
        // 끝에서 옅어진다(막히는 때: 심벽 앞에서 사라짐)
        const fade = this.seepMode === 'blocked' ? 1 - smooth(0.78, 1, u) : this.seepMode === 'piping' ? (u > 0.45 ? 1 : 0.25) : 1 - smooth(0.92, 1, u);
        col[idx * 4] = base.r;
        col[idx * 4 + 1] = base.g;
        col[idx * 4 + 2] = base.b;
        col[idx * 4 + 3] = fade * (this.seepMode === 'piping' ? 0.8 : 1);
      }
    }
    pos.needsUpdate = true;
    (this.seep.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }
}
