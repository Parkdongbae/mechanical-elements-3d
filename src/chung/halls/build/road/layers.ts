// 전시대 「길을 이루는 네 층」: 길 단면 한 칸(1/12 안팎)을 길게 잘라 놓은 모형.
// 노상 → 보조기층 → 기층 → 표층을 덤프트럭이 깔고 롤러가 다진다. 층을 빼먹고 무거운 차를 지나가게 하면 바퀴 자국대로 꺼진다.
// 층은 x 방향 96칸으로 나뉜 길쭉한 판(정점을 매 프레임 갱신) — 트럭이 지나간 뒤쪽부터 쌓이고, 롤러가 지나간 칸부터 다져진다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { speckle, clamp01, smooth, tag, toggleRow, boxPlinth, light, type Ctx, type Zone } from '../common';
import { sfx } from '../../../../musk/kit/audio';
import { Particles } from '../../../../musk/kit/fx';
import { TEXT } from '../data';
import { dumpTruck, roller, type Vehicle } from './vehicles';

const N = 96;
const L = 3.2;
const DZ = 1.0;
const GROUND_H = 0.12;
/** 층 두께(모형 m): 노상, 보조기층, 기층, 표층 */
const LAYER_H = [0.16, 0.14, 0.1, 0.07];
/** 다지지 않은(느슨한) 층의 두께 배율 */
const LOOSE = 1.28;
/** 층별 지지 비중(합 1) */
const WEIGHT = [0.34, 0.26, 0.22, 0.18];
/** 모형 배율(방에서 크게 보이게 — 층 단면이 눈높이까지 온다) */
const S = 2.1;
const PLINTH_H = 0.36;
/** 받침 반 너비·반 깊이(모형 m — S 를 곱해 쓴다) */
const PLINTH_HW = 2.0;
const PLINTH_HD = 0.88;

const colX = (i: number): number => -L / 2 + (L * i) / N;

/** 한 층(또는 바닥 흙) — 위·앞·뒤·양 끝 면을 한 정점 묶음에 넣고 매 프레임 y 를 다시 쓴다 */
class Slab {
  readonly mesh: THREE.Mesh;
  private pos: Float32Array;
  private uv: Float32Array;
  private geo: THREE.BufferGeometry;
  // 정점 번호
  private topB = 0;
  private frontB = 0;
  private backB = 0;
  private endB = 0;
  constructor(mat: THREE.Material) {
    const cols = N + 1;
    const nV = cols * 2 * 3 + 8;
    this.pos = new Float32Array(nV * 3);
    this.uv = new Float32Array(nV * 2);
    const nrm = new Float32Array(nV * 3);
    const idx: number[] = [];
    this.topB = 0;
    this.frontB = cols * 2;
    this.backB = cols * 4;
    this.endB = cols * 6;
    for (let i = 0; i < cols; i++) {
      const x = colX(i);
      // 위: (i,0)=뒤(z-), (i,1)=앞(z+)
      this.set(this.topB + i * 2, x, 0, -DZ / 2, nrm, 0, 1, 0);
      this.set(this.topB + i * 2 + 1, x, 0, DZ / 2, nrm, 0, 1, 0);
      this.set(this.frontB + i * 2, x, 0, DZ / 2, nrm, 0, 0, 1);
      this.set(this.frontB + i * 2 + 1, x, 0, DZ / 2, nrm, 0, 0, 1);
      this.set(this.backB + i * 2, x, 0, -DZ / 2, nrm, 0, 0, -1);
      this.set(this.backB + i * 2 + 1, x, 0, -DZ / 2, nrm, 0, 0, -1);
    }
    for (let i = 0; i < N; i++) {
      const a = this.topB + i * 2;
      const b = a + 1;
      const c = a + 3;
      const d = a + 2;
      idx.push(a, b, c, a, c, d);
      const t0 = this.frontB + i * 2;
      idx.push(t0, t0 + 1, t0 + 3, t0, t0 + 3, t0 + 2);
      const k0 = this.backB + i * 2;
      idx.push(k0, k0 + 3, k0 + 1, k0, k0 + 2, k0 + 3);
    }
    // 끝 면: 0 = 왼쪽(z-,위) 1 = (z-,아래) 2 = (z+,위) 3 = (z+,아래), 4~7 = 오른쪽
    for (const [s, base, nx] of [[0, this.endB, -1], [1, this.endB + 4, 1]] as const) {
      const x = s === 0 ? colX(0) : colX(N);
      this.set(base, x, 0, -DZ / 2, nrm, nx, 0, 0);
      this.set(base + 1, x, 0, -DZ / 2, nrm, nx, 0, 0);
      this.set(base + 2, x, 0, DZ / 2, nrm, nx, 0, 0);
      this.set(base + 3, x, 0, DZ / 2, nrm, nx, 0, 0);
      if (s === 0) idx.push(base, base + 1, base + 3, base, base + 3, base + 2);
      else idx.push(base, base + 2, base + 3, base, base + 3, base + 1);
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage));
    this.geo.setIndex(idx);
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
  }
  private set(v: number, x: number, y: number, z: number, nrm: Float32Array, nx: number, ny: number, nz: number): void {
    this.pos[v * 3] = x;
    this.pos[v * 3 + 1] = y;
    this.pos[v * 3 + 2] = z;
    nrm[v * 3] = nx;
    nrm[v * 3 + 1] = ny;
    nrm[v * 3 + 2] = nz;
  }
  /** bot/top: 칸마다 아래·위 높이 */
  update(bot: Float32Array, top: Float32Array): void {
    const p = this.pos;
    const u = this.uv;
    const K = 1.4;
    for (let i = 0; i <= N; i++) {
      const x = colX(i);
      const t = top[i]!;
      const b = bot[i]!;
      const a = this.topB + i * 2;
      p[a * 3 + 1] = t;
      p[(a + 1) * 3 + 1] = t;
      u[a * 2] = x * K;
      u[a * 2 + 1] = -DZ / 2 * K;
      u[(a + 1) * 2] = x * K;
      u[(a + 1) * 2 + 1] = DZ / 2 * K;
      for (const base of [this.frontB, this.backB]) {
        const f = base + i * 2;
        p[f * 3 + 1] = t;
        p[(f + 1) * 3 + 1] = b;
        u[f * 2] = x * K;
        u[f * 2 + 1] = t * K;
        u[(f + 1) * 2] = x * K;
        u[(f + 1) * 2 + 1] = b * K;
      }
    }
    for (const [base, i] of [[this.endB, 0], [this.endB + 4, N]] as const) {
      const t = top[i]!;
      const b = bot[i]!;
      p[base * 3 + 1] = t;
      p[(base + 1) * 3 + 1] = b;
      p[(base + 2) * 3 + 1] = t;
      p[(base + 3) * 3 + 1] = b;
      for (let k = 0; k < 4; k++) {
        const v = base + k;
        u[v * 2] = (k < 2 ? -DZ / 2 : DZ / 2) * K;
        u[v * 2 + 1] = (k % 2 === 0 ? t : b) * K;
      }
    }
    this.geo.attributes.position!.needsUpdate = true;
    this.geo.attributes.uv!.needsUpdate = true;
    // 위 면 법선만 기울기에 맞춰 다시(바퀴 자국이 입체로 보이게)
    const nrm = this.geo.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i <= N; i++) {
      const il = Math.max(0, i - 1);
      const ir = Math.min(N, i + 1);
      const dydx = (top[ir]! - top[il]!) / (colX(ir) - colX(il));
      const inv = 1 / Math.hypot(dydx, 1);
      for (let r = 0; r < 2; r++) nrm.setXYZ(this.topB + i * 2 + r, -dydx * inv, inv, 0);
    }
    nrm.needsUpdate = true;
  }
}

type Job =
  | { kind: 'dump'; layer: number; t: number }
  | { kind: 'fill'; layer: number; t: number }
  | { kind: 'shrink'; layer: number; t: number }
  | { kind: 'roll'; t: number }
  | { kind: 'pass'; t: number; target: number };

export type PassResult = 'ok' | 'loose' | 'sink' | 'empty';

export class RoadModel {
  readonly group = new THREE.Group();
  private slabs: Slab[] = [];
  private grow: Float32Array[] = [];
  private comp: Float32Array[] = [];
  private sink = new Float32Array(N + 1);
  private bot: Float32Array[] = [];
  private top: Float32Array[] = [];
  private stackTop = new Float32Array(N + 1);
  private job: Job | null = null;
  private truck: Vehicle;
  private roll: Vehicle;
  private mound: THREE.Mesh;
  private dust: Particles;
  private tx = 0;
  private dirty = true;
  onResult: (r: PassResult) => void = () => {};
  onIdle: () => void = () => {};

  constructor(
    private bright: boolean,
    private k = 1
  ) {
    const texGround = speckle('#6b4f33', '#3d2b1a', '#8f6f4a', { n: 1100, blob: [1, 6], rep: [1, 1] });
    const texL = [
      speckle('#8c6a45', '#573d24', '#b08a5c', { n: 1000, blob: [1, 5] }),
      speckle('#8f877a', '#5c564c', '#c4bcae', { n: 1500, blob: [2, 8] }),
      speckle('#4a4744', '#25231f', '#7c7771', { n: 1500, blob: [1.5, 6] }),
      speckle('#2a2c30', '#121316', '#52555b', { n: 1800, blob: [0.8, 3] })
    ];
    // 위 층일수록 살짝 뒤로 밀어(polygonOffset) 두께 0 인 칸의 윗면이 아래 층 윗면과 겹쳐 깜박이지 않게 한다
    const mk = (map: THREE.Texture, color: number, k: number): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({ map, color, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, polygonOffset: k > 0, polygonOffsetFactor: k, polygonOffsetUnits: k });
    this.slabs.push(new Slab(mk(texGround, 0xffffff, 0)));
    for (let j = 0; j < 4; j++) {
      this.slabs.push(new Slab(mk(texL[j]!, 0xffffff, j + 1)));
      this.grow.push(new Float32Array(N + 1));
      this.comp.push(new Float32Array(N + 1));
    }
    for (let j = 0; j < 5; j++) {
      this.bot.push(new Float32Array(N + 1));
      this.top.push(new Float32Array(N + 1));
    }
    for (const s of this.slabs) this.group.add(s.mesh);
    this.truck = dumpTruck();
    this.roll = roller();
    this.truck.group.visible = false;
    this.roll.group.visible = false;
    this.group.add(this.truck.group, this.roll.group);
    // 짐칸에 실린 자갈 더미
    const mg = new THREE.SphereGeometry(0.22, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    this.mound = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ map: texL[1]!, roughness: 1 }));
    this.mound.scale.set(1.25, 0.85, 0.72);
    this.mound.position.set(0.3, 0.02, 0);
    this.truck.bed!.add(this.mound);
    this.mound.visible = false;
    this.dust = new Particles({ kind: 'smoke', count: 36, rate: 0, life: [0.5, 0.9], size: [0.05 * k, 0.14 * k], velocity: [0, 0.08 * k, 0], spread: 0.05 * k, gravity: 0.02 * k, drag: 0.5, radius: 0.03 * k, opacity: 0.5, color: 0xb59c78 });
    this.dust.position.set(0, 0, 0);
    this.group.add(this.dust);
    this.setComplete();
    void this.bright;
    void this.k;
  }

  get busy(): boolean {
    return this.job !== null;
  }
  present(j: number): boolean {
    return this.grow[j]![N]! > 0.5 || (this.job?.kind === 'dump' && this.job.layer === j);
  }
  presentCount(): number {
    return [0, 1, 2, 3].filter((j) => this.grow[j]![N]! > 0.99).length;
  }
  packedCount(): number {
    return [0, 1, 2, 3].filter((j) => this.grow[j]![N]! > 0.99 && this.comp[j]![N]! > 0.99).length;
  }
  /** 받치는 힘(0~1): 깔린 층 비중 × (0.45 + 0.55 × 다짐) */
  support(): number {
    let s = 0;
    for (let j = 0; j < 4; j++) if (this.grow[j]![N]! > 0.99) s += WEIGHT[j]! * (0.45 + 0.55 * this.comp[j]![N]!);
    return s;
  }
  private sinkTarget(): number {
    let miss = 0;
    let loose = 0;
    for (let j = 0; j < 4; j++) {
      if (this.grow[j]![N]! < 0.99) miss += WEIGHT[j]!;
      else loose += WEIGHT[j]! * (1 - this.comp[j]![N]!);
    }
    return Math.min(0.13, 0.13 * (miss * 1.7 + loose * 0.42));
  }

  reset(): void {
    for (let j = 0; j < 4; j++) {
      this.grow[j]!.fill(0);
      this.comp[j]!.fill(0);
    }
    this.sink.fill(0);
    this.job = null;
    this.truck.group.visible = this.roll.group.visible = false;
    this.dirty = true;
    this.recompute();
  }

  /** 전시 기본 모습: 네 층이 모두 깔려 다져진 길 + 한쪽 끝에 세워 둔 트럭과 롤러 */
  setComplete(): void {
    for (let j = 0; j < 4; j++) {
      this.grow[j]!.fill(1);
      this.comp[j]!.fill(1);
    }
    this.sink.fill(0);
    this.job = null;
    this.mound.visible = false;
    // 전시 기본 모습에서는 작은 트럭·롤러를 숨긴다(옆에 실물 크기 장비가 있고, 그리기 호출도 줄인다). 체험에서 일할 때만 나온다
    this.truck.group.visible = this.roll.group.visible = false;
    this.truck.bed!.rotation.z = 0;
    this.recompute();
    this.placeVehicle(this.truck, -1.12, 0);
    this.placeVehicle(this.roll, 1.15, 0);
    this.roll.group.rotation.y = Math.PI;
    this.truck.group.position.z = -0.22;
    this.roll.group.position.z = -0.22;
  }

  toggle(j: number, on: boolean): boolean {
    if (this.job) return false;
    if (on) {
      this.job = { kind: 'dump', layer: j, t: 0 };
      this.truck.group.visible = true;
      this.mound.visible = true;
      this.tx = -1.2;
      sfx('whoosh', 0.5);
    } else {
      this.job = { kind: 'shrink', layer: j, t: 0 };
    }
    return true;
  }
  startRoll(): boolean {
    if (this.job) return false;
    this.job = { kind: 'roll', t: 0 };
    this.roll.group.visible = true;
    return true;
  }
  startPass(): boolean {
    if (this.job) return false;
    this.job = { kind: 'pass', t: 0, target: this.sinkTarget() };
    this.truck.group.visible = true;
    this.mound.visible = true;
    this.tx = -1.2;
    return true;
  }

  private surfY(x: number): number {
    const f = clamp01((x + L / 2) / L) * N;
    const i = Math.min(N - 1, Math.floor(f));
    const k = f - i;
    return this.stackTop[i]! * (1 - k) + this.stackTop[i + 1]! * k - (this.sink[i]! * (1 - k) + this.sink[i + 1]! * k);
  }

  private recompute(): void {
    for (let i = 0; i <= N; i++) {
      let y = 0;
      for (let j = 0; j < 5; j++) {
        const h = j === 0 ? GROUND_H : LAYER_H[j - 1]! * this.grow[j - 1]![i]! * (1 + (LOOSE - 1) * (1 - this.comp[j - 1]![i]!));
        this.bot[j]![i] = y;
        y += h;
        this.top[j]![i] = y;
      }
      this.stackTop[i] = y;
    }
    for (let i = 0; i <= N; i++) {
      const s = this.sink[i]!;
      const ts = this.stackTop[i]!;
      for (let j = 0; j < 5; j++) {
        const kb = ts > 1e-4 ? Math.pow(this.bot[j]![i]! / ts, 1.5) : 0;
        const kt = ts > 1e-4 ? Math.pow(this.top[j]![i]! / ts, 1.5) : 0;
        this.bot[j]![i] = this.bot[j]![i]! - s * kb;
        this.top[j]![i] = this.top[j]![i]! - s * kt;
      }
    }
    for (let j = 0; j < 5; j++) {
      this.slabs[j]!.update(this.bot[j]!, this.top[j]!);
      if (j > 0) {
        let mx = 0;
        for (let i = 0; i <= N; i++) mx = Math.max(mx, this.grow[j - 1]![i]!);
        this.slabs[j]!.mesh.visible = mx > 0.002;
      }
    }
    this.dirty = false;
  }

  private puff = 0;
  private emitDust(dt: number, x: number, y: number): void {
    this.puff -= dt;
    if (this.puff > 0) return;
    this.puff = 0.08;
    this.dust.position.set(x, y + 0.02, 0.02);
    this.dust.burst(1);
  }

  private placeVehicle(v: Vehicle, x: number, advance: number): void {
    const xf = x + v.wheelX[0]!;
    const xr = x + v.wheelX[v.wheelX.length - 1]!;
    const yf = this.surfY(xf);
    const yr = this.surfY(xr);
    const y = (yf + yr) / 2;
    v.group.position.set(x, y, 0.02);
    v.group.rotation.z = Math.atan2(yf - yr, xf - xr);
    for (const a of v.axles) a.rotation.z -= advance / v.wheelR;
    if (Math.abs(advance) > 1e-5) this.emitDust(0.016, x + v.wheelX[v.wheelX.length - 1]!, y);
  }

  update(dt: number): void {
    this.dust.update(dt);
    const jb = this.job;
    if (!jb) {
      if (this.dirty) this.recompute();
      return;
    }
    if (jb.kind === 'dump') {
      jb.t += dt;
      const T = 3.0;
      const k = clamp01(jb.t / T);
      const nx = -1.2 + 2.4 * smooth(0, 1, k);
      const adv = nx - this.tx;
      this.tx = nx;
      const g = this.grow[jb.layer]!;
      for (let i = 0; i <= N; i++) g[i] = Math.max(g[i]!, clamp01((nx - 0.35 - colX(i)) / 0.3));
      this.truck.bed!.rotation.z = 0.55 * Math.sin(Math.PI * Math.min(1, k * 1.05));
      this.recompute();
      this.placeVehicle(this.truck, nx, adv);
      if (jb.t >= T) {
        this.job = { kind: 'fill', layer: jb.layer, t: 0 };
        this.truck.bed!.rotation.z = 0;
      }
    } else if (jb.kind === 'fill') {
      jb.t += dt;
      const f = clamp01(jb.t / 0.5);
      const g = this.grow[jb.layer]!;
      for (let i = 0; i <= N; i++) g[i] = Math.max(g[i]!, f);
      this.truck.group.position.x += dt * 1.0;
      this.recompute();
      this.placeVehicle(this.truck, this.truck.group.position.x, dt);
      if (jb.t >= 0.5) {
        g.fill(1);
        this.comp[jb.layer]!.fill(0);
        this.truck.group.visible = false;
        this.mound.visible = false;
        this.recompute();
        sfx('blip', 0.7);
        this.job = null;
        this.onIdle();
      }
    } else if (jb.kind === 'shrink') {
      jb.t += dt;
      const f = clamp01(jb.t / 0.5);
      const g = this.grow[jb.layer]!;
      for (let i = 0; i <= N; i++) g[i] = Math.min(g[i]!, 1 - f);
      this.recompute();
      if (jb.t >= 0.5) {
        g.fill(0);
        this.comp[jb.layer]!.fill(0);
        this.recompute();
        this.job = null;
        this.onIdle();
      }
    } else if (jb.kind === 'roll') {
      jb.t += dt;
      const T = 2.0;
      const total = T * 2;
      const t = Math.min(jb.t, total);
      const forward = t < T;
      const k = forward ? t / T : 1 - (t - T) / T;
      const rx = -1.2 + 2.4 * smooth(0, 1, k);
      const adv = rx - (this.roll.group.position.x || rx);
      const tgt = forward ? 0.5 : 1;
      for (let j = 0; j < 4; j++) {
        const g = this.grow[j]!;
        const c = this.comp[j]!;
        for (let i = 0; i <= N; i++) {
          if (g[i]! < 0.99) continue;
          const reached = forward ? colX(i) <= rx + 0.2 : colX(i) >= rx - 0.2;
          if (reached && c[i]! < tgt) c[i] = Math.min(tgt, c[i]! + dt * 4);
        }
      }
      this.recompute();
      this.placeVehicle(this.roll, rx, forward ? adv : adv);
      this.roll.group.rotation.y = forward ? 0 : Math.PI;
      if (jb.t >= total) {
        for (let j = 0; j < 4; j++) if (this.grow[j]![N]! > 0.99) this.comp[j]!.fill(1);
        this.roll.group.visible = false;
        this.roll.group.position.x = 0;
        this.recompute();
        sfx('blip', 0.7);
        this.job = null;
        this.onIdle();
      }
    } else if (jb.kind === 'pass') {
      jb.t += dt;
      const T = 3.4;
      const k = clamp01(jb.t / T);
      const nx = -1.2 + 2.4 * k;
      const adv = nx - this.tx;
      this.tx = nx;
      for (const wx of this.truck.wheelX) {
        const cx = nx + wx;
        for (let i = 0; i <= N; i++) {
          const d = (colX(i) - cx) / 0.1;
          if (Math.abs(d) < 3) this.sink[i] = Math.max(this.sink[i]!, jb.target * Math.exp(-d * d) * smooth(-1.3, -0.9, cx));
        }
      }
      this.recompute();
      this.placeVehicle(this.truck, nx, adv);
      if (jb.t >= T) {
        this.truck.group.visible = false;
        this.mound.visible = false;
        const present = this.presentCount();
        const r: PassResult = present === 0 ? 'empty' : jb.target < 0.004 ? 'ok' : present === 4 ? 'loose' : 'sink';
        this.job = null;
        sfx(r === 'ok' ? 'ok' : 'wrong', 0.7);
        this.onResult(r);
        this.onIdle();
      }
    }
  }
}

class LayersExp implements Experience {
  private meter: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private stateLine: HTMLElement | null = null;
  private toggles: ReturnType<typeof toggleRow> | null = null;
  private buttons: HTMLButtonElement[] = [];
  constructor(
    private model: RoadModel,
    private pos: [number, number]
  ) {}

  private refresh(): void {
    const m = this.model;
    this.meter?.set(m.support(), `${Math.round(m.support() * 100)}%`);
    if (this.stateLine) this.stateLine.textContent = TEXT.layers.state(m.presentCount(), m.packedCount());
    for (let j = 0; j < 4; j++) this.toggles?.set(j, m.present(j));
    for (const b of this.buttons) b.disabled = m.busy;
    this.toggles?.el.querySelectorAll('button').forEach((b) => ((b as HTMLButtonElement).disabled = m.busy));
  }

  enter(x: ExperienceCtx): void {
    const T = TEXT.layers;
    x.panel.title(TEXT.names.layers, T.kicker);
    x.panel.text(T.intro);
    this.toggles = toggleRow(x.panel, T.layerNames, (j, on) => {
      if (!this.model.toggle(j, on)) this.toggles?.set(j, !on);
      this.refresh();
    }, T.layerHints);
    const r1 = document.createElement('div');
    r1.className = 'mk-exp-row';
    x.panel.body.appendChild(r1);
    this.buttons.push(
      x.panel.button(T.roller, () => {
        this.model.startRoll();
        this.refresh();
      }),
      x.panel.button(T.truck, () => {
        this.card?.set(...(T.resultIdle as [string, string, string]));
        this.model.startPass();
        this.refresh();
      }, true),
      x.panel.button(T.reset, () => {
        this.model.reset();
        this.card?.set(...(T.resultIdle as [string, string, string]));
        this.refresh();
      })
    );
    r1.append(...this.buttons);
    this.stateLine = x.panel.text('', 'mk-exp-note');
    this.meter = x.panel.meter(T.support);
    this.card = x.panel.card();
    this.card.set(...(T.resultIdle as [string, string, string]));
    x.panel.text(T.how);
    x.panel.text(T.principle);
    x.panel.text(T.know, 'mk-exp-note');
    x.panel.text(T.scaleNote, 'mk-exp-note');
    this.model.reset();
    this.model.onIdle = () => this.refresh();
    this.model.onResult = (r) => {
      const map = { ok: T.resultOk, loose: T.resultLoose, sink: T.resultSink, empty: T.resultEmpty } as const;
      this.card?.set(...(map[r] as unknown as [string, string, string]));
    };
    const [sx, sz] = this.pos;
    x.focus({ pos: [sx + 0.5 * S, PLINTH_H + 1.1 * S, sz + 3.5 * S], target: [sx - 0.05 * S, PLINTH_H + 0.28 * S, sz] });
    x.setOrbitLimits(1.4 * S, 5.5 * S);
    this.refresh();
  }
  update(): void {
    // 작업이 끝나면 onIdle 이 칸을 다시 맞춰 주므로 여기는 비워 둔다
  }
  exit(): void {
    this.model.onIdle = () => {};
    this.model.onResult = () => {};
    this.model.setComplete();
    this.buttons = [];
  }
}

export interface RoadLayersDisplay extends Zone {
  model: RoadModel;
}

export function buildLayers(c: Ctx, pos: [number, number]): RoadLayersDisplay {
  boxPlinth(c, pos[0], pos[1], PLINTH_HW * S, PLINTH_HD * S, PLINTH_H, true);
  const obj = new THREE.Group();
  const inner = new THREE.Group();
  inner.scale.setScalar(S);
  obj.add(inner);
  const model = new RoadModel(c.kit.bright, S);
  inner.add(model.group);
  // 층 이름표(받침 윗면 앞쪽에 비스듬히 세운 안내판)
  const names = TEXT.layers.layerNames;
  const swatch = ['#6b4f33', '#8f877a', '#4a4744', '#2a2c30'];
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 190;
  const g = cv.getContext('2d')!;
  g.fillStyle = 'rgba(12,16,24,0.92)';
  g.fillRect(0, 0, cv.width, cv.height);
  g.textBaseline = 'middle';
  for (let k = 0; k < 4; k++) {
    // 위에 놓이는 층부터 적는다(표층 → 노상)
    const j = 3 - k;
    const cx = (k % 2) * 512 + 28;
    const cy = k < 2 ? 52 : 140;
    g.fillStyle = swatch[j]!;
    g.fillRect(cx, cy - 26, 52, 52);
    g.strokeStyle = 'rgba(255,255,255,0.6)';
    g.lineWidth = 3;
    g.strokeRect(cx, cy - 26, 52, 52);
    g.fillStyle = '#fff';
    g.font = `800 38px 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif`;
    g.fillText(`${4 - k}. ${names[j]}`.replace(/^\d\. /, ''), cx + 72, cy - 8);
    g.fillStyle = '#c9d3e2';
    g.font = `500 26px 'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif`;
    g.fillText(TEXT.layers.layerHints[j]!, cx + 72, cy + 24);
  }
  const lt = new THREE.CanvasTexture(cv);
  lt.colorSpace = THREE.SRGBColorSpace;
  lt.anisotropy = 4;
  const legend = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3 * (190 / 1024)), new THREE.MeshBasicMaterial({ map: lt }));
  const alpha = 1.2;
  legend.position.set(0, 0.03 + 0.1 * Math.sin(alpha), PLINTH_HD - 0.16);
  legend.rotation.x = -alpha;
  inner.add(legend);
  void tag;
  c.kit.station({ id: 'road-layers', title: TEXT.names.layers, pos, object: obj, pedestal: 'none', collide: 0, reach: 3.4 + PLINTH_HD * S, spot: false, experience: new LayersExp(model, pos), verb: TEXT.verbs.layers });
  obj.position.y = PLINTH_H;
  light(c, [pos[0] - 2.2, 8.2, pos[1] + 3.2], [pos[0] - 1.6, PLINTH_H + 0.5, pos[1]], { angle: 0.42, intensity: 190 });
  light(c, [pos[0] + 2.2, 8.2, pos[1] + 3.2], [pos[0] + 1.6, PLINTH_H + 0.5, pos[1]], { angle: 0.42, intensity: 170 });
  return {
    model,
    stations: 1,
    update(dt) {
      model.update(dt);
    },
    dispose() {}
  };
}
