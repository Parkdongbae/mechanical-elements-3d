// 한 레벨의 3D 장면: 모터 → 칸들 → 부하를 작업대 위에 놓고, simulate() 신호의 빠르기·방향대로 움직인다.
// 이웃한 칸은 축(노드)을 함께 쓴다: 노드 i = i번째 칸의 입력축, 노드 n = 부하의 입력축.
import * as THREE from 'three';
import type { Assignment, Level, Signal, SimResult } from './g507';
import { buildBench, buildLoad3D, buildMotor, type Load3D, type LoadMode } from './machines';
import { buildPart3D, type Part3D } from './parts';
import { bearingPost, disposeTree, shaft, turnArrow } from './util';

export interface RigSpec {
  /** 축 사이 거리 */
  D: number;
  /** 작업대에서 축까지 높이 */
  Y: number;
  /** 카메라 방위·올려본 각(도) */
  az: number;
  el: number;
  /** 놓일 수 있는 가장 큰 바퀴 반지름(카메라 맞춤용) */
  wheel?: number;
}

const LINEAR: Partial<Record<string, true>> = { lin: true, recip: true };

export class Rig {
  readonly group = new THREE.Group();
  readonly n: number;
  /** 카메라에 꼭 들어와야 하는 점들(월드) */
  readonly focus: THREE.Vector3[] = [];
  readonly hits: { slot: string; mesh: THREE.Mesh }[] = [];
  private readonly stage = new THREE.Group();
  private readonly parts: (Part3D | null)[];
  private readonly ids: (string | null)[];
  private readonly ghosts: (THREE.Group | null)[] = [];
  private readonly shafts: THREE.Group[] = [];
  private readonly load: Load3D;
  private arrows: THREE.Group[] = [];
  private benchBox: [number, number, number, number];
  private bench: THREE.Group | null = null;
  private benchLen = 0;

  private sim: SimResult | null = null;
  private q = 0;
  private w = 1;
  private qEnd = Infinity;
  private t = 0;
  private pulse = 0;

  constructor(readonly level: Level, readonly spec: RigSpec) {
    const { D, Y } = spec;
    this.n = level.chain.length;
    this.parts = level.chain.map(() => null);
    this.ids = level.chain.map(() => null);
    this.load = buildLoad3D(level.load, Y);
    this.load.group.position.set(this.n * D, 0, this.z(this.n - 1));
    const e = this.load.ext;
    const x0 = -0.95;
    const x1 = this.n * D + e.x1;
    const cx = (x0 + x1) / 2;
    this.stage.position.set(-cx, Y + 1, 0); // 축 높이가 원점
    this.group.add(this.stage);
    this.stage.add(buildMotor(Y), this.load.group);
    const z0 = Math.min(-2.1, e.z0 - 0.3);
    const z1 = Math.max(1.25, e.z1 + 0.25);
    this.benchBox = [x0 - 0.35, x1 + 0.35, z0, z1];
    this.layBench();

    for (let i = 0; i <= this.n; i++) {
      const g = new THREE.Group();
      const spin = new THREE.Group();
      const front = this.z(this.n - 1) + 0.3;
      const isFan = i === this.n && level.load === 'fan';
      const isLathe = i === this.n && level.load === 'lathe';
      spin.add(shaft(i === 0 ? -0.6 : isFan ? -1.2 : -0.5, isFan || (i === 0 && this.n === 1 && level.load === 'fan') ? 0.16 : isLathe ? 0.6 : front));
      g.add(spin);
      if (i > 0 && !isFan && !isLathe) g.add(bearingPost(Y, -0.42));
      g.position.x = i * D;
      g.userData.spin = spin;
      this.shafts.push(g);
      this.stage.add(g);
    }
    level.chain.forEach((c, i) => {
      if (c.part) { this.ghosts.push(null); this.place(i, c.part); return; }
      const gh = this.ghost(D);
      gh.position.set((i + 0.5) * D, -0.05, this.z(i));
      this.ghosts.push(gh);
      this.stage.add(gh);
      this.hits.push({ slot: c.slot!, mesh: gh.userData.box as THREE.Mesh });
    });
    this.refresh();
    this.measure();
  }

  /** 부하가 비켜선 만큼 작업대도 길게 깐다 */
  private layBench(): void {
    const len = this.loadShift;
    if (this.bench && this.benchLen === len) return;
    if (this.bench) { this.stage.remove(this.bench); disposeTree(this.bench); }
    const [x0, x1, z0, z1] = this.benchBox;
    this.bench = buildBench(x0, x1 + len, z0, z1);
    this.benchLen = len;
    this.bench.position.y = -this.spec.Y;
    this.stage.add(this.bench);
  }

  /** 부하가 옆으로 비켜선 거리 */
  get loadShift(): number {
    return this.load.group.position.x - this.n * this.spec.D;
  }

  /** 기계 전체의 꼭짓점 상자를 모은다. 나중에 놓일 큰 바퀴 자리도 미리 넣어 부품을 놓을 때 화면이 흔들리지 않게 한다 */
  private measure(): void {
    this.group.updateMatrixWorld(true);
    const { D, Y, wheel } = this.spec;
    const at = (x: number, y: number, z: number): void => { this.focus.push(this.stage.localToWorld(new THREE.Vector3(x, y, z))); };
    for (let i = 1; i <= this.n && wheel; i++) for (const s of [-1, 1]) { at(i * D, s * wheel, 0); if (i === 1) at(i * D + s * wheel, 0, 0); }
    at(-0.9, -Y, 0.5);
    this.stage.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (o as THREE.InstancedMesh).isInstancedMesh || !m.visible) return;
      for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === this.bench) return;
      m.geometry.computeBoundingBox();
      const b = m.geometry.boundingBox!;
      for (let k = 0; k < 8; k++) this.focus.push(new THREE.Vector3(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).applyMatrix4(m.matrixWorld));
    });
  }

  /** 칸 i 가 놓이는 깊이. 이웃 칸의 큰 바퀴끼리 부딪히지 않게 번갈아 앞으로 나온다 */
  private z(i: number): number {
    return Math.max(0, i) * 0.56;
  }

  private ghost(D: number): THREE.Group {
    const g = new THREE.Group();
    const geo = new THREE.BoxGeometry(D - 0.35, 1.5, 0.5);
    const box = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.25, depthWrite: false }));
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0xff7a1a }));
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d')!;
    x.font = 'bold 110px sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.lineWidth = 12;
    x.strokeStyle = '#fff';
    x.fillStyle = '#e8660a';
    x.strokeText('?', 64, 70);
    x.fillText('?', 64, 70);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const sm = new THREE.SpriteMaterial({ map, depthTest: false, toneMapped: false });
    sm.userData.ownMap = true;
    const s = new THREE.Sprite(sm);
    s.scale.setScalar(0.9);
    g.add(box, edge, s);
    g.userData.box = box;
    g.userData.deco = [edge, s];
    return g;
  }

  partId(i: number): string | null {
    return this.ids[i] ?? null;
  }

  place(i: number, id: string | null): void {
    if (this.ids[i] === id) return;
    const old = this.parts[i];
    if (old) { this.stage.remove(old.group); disposeTree(old.group); }
    this.ids[i] = id;
    this.parts[i] = null;
    if (id) {
      const p = buildPart3D(id, this.spec.D, this.spec.Y);
      p.group.position.set(i * this.spec.D, 0, this.z(i));
      this.parts[i] = p;
      this.stage.add(p.group);
    }
    this.refresh();
  }

  setAssignment(a: Assignment): void {
    this.level.chain.forEach((c, i) => { if (c.slot) this.place(i, a[c.slot] ?? null); });
  }

  highlight(slot: string | null, all: boolean): void {
    this.level.chain.forEach((c, i) => {
      const g = this.ghosts[i];
      if (g) g.userData.hot = all || c.slot === slot;
    });
  }

  /** 부품을 바꾼 뒤: 자리표시·축·부하 위치를 다시 맞추고 작동 전 자세로 */
  private refresh(): void {
    this.ghosts.forEach((g, i) => {
      if (!g) return;
      const empty = !this.parts[i];
      (g.userData.deco as THREE.Object3D[]).forEach((o) => { o.visible = empty; });
      ((g.userData.box as THREE.Mesh).material as THREE.Material).visible = empty; // 채운 칸도 눌러 뺄 수 있게 상자는 남긴다
    });
    for (let i = 1; i <= this.n; i++) {
      const prev = this.parts[i - 1];
      const next = this.parts[i];
      this.shafts[i]!.visible = this.level.load === 'saw' && i === this.n ? !!prev && !prev.linear : !(prev?.linear && !next);
    }
    const last = this.parts[this.n - 1];
    const good = this.level.load === 'saw' ? !last || this.ids[this.n - 1] === 'crank_slider' : true;
    this.load.group.position.x = this.n * this.spec.D + (good || !last ? 0 : this.load.clear(last.outR, last.linear));
    this.layBench();
    this.stop();
  }

  /** simulate() 결과대로 움직이기 시작 */
  start(sim: SimResult): void {
    this.stop();
    this.sim = sim;
    const reach = this.reach();
    let vmax = 0;
    for (let i = 0; i <= reach; i++) vmax = Math.max(vmax, sim.signals[i]!.speed);
    this.w = 10 / vmax; // 가장 빠른 축이 1초에 1.6바퀴
    this.qEnd = Infinity;
    for (let i = 0; i < reach; i++) {
      const s = sim.signals[i]!;
      const lim = this.parts[i]?.maxIn?.(s.dir);
      if (lim !== undefined) this.qEnd = Math.min(this.qEnd, lim / s.speed);
    }
    if (this.qEnd < Infinity) this.w = Math.min(this.w, this.qEnd / 1.8);
    for (let i = 0; i <= reach; i++) {
      const s = sim.signals[i]!;
      if (s.kind !== 'rot') continue;
      const a = turnArrow(0.3, s.dir < 0);
      a.position.set(i * this.spec.D, 0, this.z(this.n - 1) + (this.level.load === 'lathe' ? 0.48 : 0.42));
      if (i === this.n && this.level.load === 'lathe') a.position.y = 0.72; // 선반은 주축대가 가리므로 위로
      this.arrows.push(a);
      this.stage.add(a);
    }
  }

  stop(): void {
    this.sim = null;
    this.q = 0;
    this.t = 0;
    for (const a of this.arrows) { this.stage.remove(a); disposeTree(a); }
    this.arrows = [];
    this.pose(0, 0);
  }

  get running(): boolean {
    return this.sim !== null;
  }

  /** 힘이 닿는 마지막 노드 번호 */
  private reach(): number {
    return !this.sim ? 0 : this.sim.ok ? this.n : this.sim.failAt;
  }

  private loadMode(): LoadMode {
    const s = this.sim;
    if (!s) return 'idle';
    if (s.ok) return 'ok';
    if (s.failAt < this.n || s.mismatch) return 'idle';
    return s.show === 'reverse' || s.show === 'fast' || s.show === 'slow' || s.show === 'weak' ? s.show : 'run';
  }

  update(dt: number): void {
    this.pulse += dt;
    for (const g of this.ghosts) {
      if (!g) continue;
      const m = (g.userData.box as THREE.Mesh).material as THREE.MeshBasicMaterial;
      m.opacity = (g.userData.hot ? 0.42 : 0.22) + 0.1 * Math.sin(this.pulse * 3.5);
    }
    if (!this.sim) { this.load.update({ dt, t: 0, mode: 'idle', th: 0, x: this.restX() }); return; }
    this.t += dt;
    const ramp = Math.min(1, this.t / 0.6);
    let dq = this.w * dt * ramp;
    if (this.loadMode() === 'weak' && this.t > 1.1) dq = Math.cos(this.t * 38) * dt * 38 * (0.05 / this.sim.signals[this.n]!.speed); // 톱날이 박혀 제자리에서 덜덜
    this.q = Math.min(this.qEnd, this.q + dq);
    this.pose(this.q, dt);
  }

  private restX(): number {
    return this.parts[this.n - 1]?.linear ? (this.parts[this.n - 1]!.group.userData.x as number ?? 0) : 0;
  }

  private angle(s: Signal | undefined, q: number): number {
    return s && !LINEAR[s.kind] ? -s.dir * s.speed * q : 0;
  }

  private pose(q: number, dt: number): void {
    const reach = this.reach();
    const th = (i: number): number => (this.sim && i <= reach ? this.angle(this.sim.signals[i], q) : 0);
    for (let i = 0; i <= this.n; i++) (this.shafts[i]!.userData.spin as THREE.Group).rotation.z = th(i);
    let x = 0;
    this.parts.forEach((p, i) => {
      if (!p) return;
      const moving = i < reach;
      const d = p.update(moving ? th(i) : 0, moving ? th(i + 1) : 0);
      p.group.userData.x = d;
      if (i === this.n - 1) x = d;
    });
    const mode = this.loadMode();
    const last = this.parts[this.n - 1];
    const joined = this.ids[this.n - 1] === 'crank_slider';
    this.load.update({ dt, t: this.t, mode, th: mode === 'idle' ? 0 : th(this.n), x: last?.linear && joined ? x : 0 });
  }

  /** 화면 표시를 붙일 자리(월드). node: 축 위 · slot: 칸 아래 앞쪽 */
  nodeAnchor(i: number, out: THREE.Vector3): THREE.Vector3 {
    const inPart = this.parts[i];
    const outPart = this.parts[i - 1];
    const r = Math.max(0.45, outPart?.outR ?? 0, inPart && this.ids[i] === 'gear_increase' ? (this.spec.D * 4) / 5 : 0, i === 0 && this.ids[0] === 'planetary' ? 1.1 : 0, outPart?.linear ? 0.75 : 0);
    const top = i === this.n && this.level.load === 'fan' ? 1.5 : r;
    out.set(i * this.spec.D, top + 0.14, this.z(this.n - 1));
    return this.stage.localToWorld(out);
  }

  slotAnchor(i: number, out: THREE.Vector3): THREE.Vector3 {
    out.set((i + 0.5) * this.spec.D, this.parts[i] ? -this.spec.Y + 0.12 : this.level.load === 'lathe' ? 0.9 : -0.62, this.z(i) + 0.55);
    return this.stage.localToWorld(out);
  }

  failAnchor(out: THREE.Vector3): THREE.Vector3 {
    const i = this.sim?.failAt ?? 0;
    if (i < this.n) out.set((i + 0.5) * this.spec.D, 0.55, this.z(i) + 0.3);
    else out.set(this.load.group.position.x + (this.load.ext.x0 + this.load.ext.x1) / 2, this.load.ext.y1 * 0.55, this.z(this.n - 1) + (this.load.ext.z0 + this.load.ext.z1) / 2 + 0.2);
    return this.stage.localToWorld(out);
  }

  /** 개발용 점검 값 */
  debug(): Record<string, unknown> {
    return {
      q: this.q, t: this.t, mode: this.loadMode(), signals: this.sim?.signals.map((s) => `${s.kind}${s.dir}x${s.speed}`),
      parts: this.parts.map((p, i) => p && { id: this.ids[i], x: p.group.userData.x, thOut: p.group.userData.thOut, sigOut: p.group.userData.sigOut })
    };
  }

  dispose(): void {
    disposeTree(this.group);
    this.group.removeFromParent();
  }
}
