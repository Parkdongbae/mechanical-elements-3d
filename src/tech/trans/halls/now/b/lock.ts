// now-lock 갑문 물높이 맞추기 — 앞을 잘라 속을 보인 모형. 왼쪽 바다(낮음) · 가운데 갑문 방 · 오른쪽 호수(높음).
// 물은 바닥 아래 물길을 지나 높은 데서 낮은 데로만 흐른다(펌프 없음): 위쪽 밸브 = 호수 → 방, 아래쪽 밸브 = 방 → 바다.
// 문 두 짝은 V 자(꼭짓점이 물이 높은 쪽)로 닫히고, 문 앞뒤 물높이가 같을 때만 열린다. 열면 높은 쪽으로 돌아 벽에 붙는다.
// 배는 물 위에 떠서 물높이만큼 오르내린다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { ease, btn, photoStand, type Part } from '../common';
import { LOCK, X_LOCK as X } from '../data';
import { DEV, Lab, Lamp, Todo, addRow, bar, follow, setText, show, type Bar, type Frame } from '../kit';
import { COL, box, cylX, cylY, join, paint, type V3 } from '../mech';
import { Dots, Path, containerG, hullG, pairG } from '../props';

const FY = 0.18;
const SEA = 0.4;
const LAKE = 0.74;
const TOPW = 0.86;
const GX = 0.62;
const HZ = 0.3;
const PY = 0.09;
const PLACE = { sea: -1.17, room: 0, lake: 1.17 } as const;
type Place = keyof typeof PLACE;
const HOLES = [-0.4, -0.2, 0, 0.2, 0.4];
const EPS = 0.004;

class LockLab extends Lab {
  private water: THREE.Mesh;
  private leaves: THREE.Mesh[][] = [];
  private lamps: Lamp[];
  private stems: THREE.Mesh[];
  private ship = new THREE.Group();
  private dots: Dots;
  private shipTag: THREE.Mesh;
  private inPath = HOLES.map((x) => new Path([[1.35, 0.5, 0.12], [1.35, PY, 0.12], [x, PY, 0.12], [x, FY + 0.05, 0.12]]));
  private outPath = HOLES.map((x) => new Path([[x, FY + 0.05, 0.12], [x, PY, 0.12], [-1.35, PY, 0.12], [-1.35, 0.3, 0.12]]));
  private level = SEA;
  /** 문·밸브 [아래쪽, 위쪽] */
  private gate = [false, false];
  private ga = [0, 0];
  private valve = [false, false];
  private va = [0, 0];
  private at: Place = 'sea';
  private to: Place | '' = '';
  private x: number = PLACE.sea;
  private face = 0;
  private flow = 0;
  private moving = 0;
  private got = [false, false];
  private ui: { gate: HTMLButtonElement[]; valve: HTMLButtonElement[]; move: HTMLButtonElement[]; todo: HTMLElement; items: Todo; bar: Bar } | null = null;

  constructor(f: Frame) {
    super(f, LOCK, X);
    const { c } = f;
    const stone = 0xb8b2a2;
    const slab: THREE.BufferGeometry[] = [paint(box(3.3, 0.02, 0.86, 0, 0.01, 0), COL.dark), paint(box(3.3, 0.04, 0.64, 0, FY - 0.02, 0), stone), paint(box(3.3, TOPW, 0.08, 0, TOPW / 2, -HZ - 0.05), stone)];
    for (const s of [-1, 1]) {
      slab.push(paint(box(0.05, FY, 0.6, s * 1.62, FY / 2, 0), stone));
      // 문이 걸리는 기둥(뒤쪽 벽과 앞쪽 낮은 기둥)
      slab.push(paint(box(0.12, TOPW + 0.03, 0.06, s * GX - 0.04, (TOPW + 0.03) / 2, -HZ - 0.02), 0xa09a8b), paint(box(0.05, TOPW + 0.03, 0.04, s * GX - 0.02, (TOPW + 0.03) / 2, HZ + 0.02), 0xa09a8b));
    }
    for (const x of HOLES) slab.push(paint(cylY(0.028, 0.006, x, FY + 0.002, 0.12, 16), COL.black));
    for (const x of [-1.35, 1.35]) slab.push(paint(cylY(0.05, 0.006, x, FY + 0.002, 0.12, 20), COL.black));
    f.solid(join(slab));
    const clearM = c.P.get('now:lockPipe', () => new THREE.MeshStandardMaterial({ color: 0x9fd4ea, transparent: true, opacity: 0.42, roughness: 0.3, depthWrite: false }));
    const pipe = new THREE.Mesh(join([...pairG([[-1.35, FY - 0.03, 0.12], [-1.35, PY, 0.12], [1.35, PY, 0.12], [1.35, FY - 0.03, 0.12]], 0, 0.034, 0xffffff, 0xffffff), ...HOLES.map((x) => paint(cylY(0.022, FY - PY - 0.03, x, (FY + PY) / 2, 0.12, 14), 0xffffff))]), clearM);
    f.g.add(pipe);
    const wm = c.P.get('now:water', () => new THREE.MeshStandardMaterial({ color: 0x3f9fd6, transparent: true, opacity: 0.5, roughness: 0.15, metalness: 0.1, depthWrite: false }));
    const still = new THREE.Mesh(join([paint(box(1.02, SEA - FY, 0.6, -1.13, (SEA + FY) / 2, 0), 0xffffff), paint(box(1.02, LAKE - FY, 0.6, 1.13, (LAKE + FY) / 2, 0), 0xffffff)]), wm);
    still.renderOrder = 1;
    f.g.add(still);
    this.water = new THREE.Mesh(new THREE.BoxGeometry(GX * 2, 1, 0.6).translate(0, 0.5, 0), wm);
    this.water.position.y = FY;
    this.water.renderOrder = 1;
    f.g.add(this.water);
    // 문: 경첩이 원점인 판(길이 L, +x 로 뻗음)
    const L = Math.hypot(HZ, 0.11);
    const gm = c.P.get('now:gate', () => new THREE.MeshStandardMaterial({ color: 0x3d5f86, transparent: true, opacity: 0.72, roughness: 0.5, metalness: 0.4 }));
    for (const s of [-1, 1]) {
      const pair = [-1, 1].map((z) => {
        const h = TOPW - FY;
        const m = new THREE.Mesh(join([paint(box(L, h, 0.02, L / 2, FY + h / 2, 0), 0xffffff), ...[0.12, 0.38, 0.64, 0.9].map((k) => paint(box(L, 0.02, 0.034, L / 2, FY + h * k, 0), 0xffffff))]), gm);
        m.position.set(s * GX, 0, z * HZ);
        f.g.add(m);
        return m;
      });
      this.leaves.push(pair);
    }
    // 밸브: 물길을 막는 판(올리면 열림)과 손잡이, 켜짐 불
    this.stems = [-1, 1].map((s) => {
      const m = f.solid(join([paint(cylX(0.036, 0.016, 0, 0, 0, 20), COL.red), paint(cylY(0.007, 0.12, 0, 0.06, 0.05, 8), COL.steel), paint(box(0.012, 0.012, 0.06, 0, 0.0, 0.03), COL.steel), paint(cylY(0.036, 0.012, 0, 0.12, 0.05, 20), COL.gold)]));
      m.position.set(s * 0.72, PY, 0.12);
      return m;
    });
    this.lamps = [-1, 1].map((s) => new Lamp(f.g, 0.018, s * 0.72 + 0.07, PY + 0.035, 0.34));
    f.g.add(this.ship);
    const hull = [...hullG(0.46, 0.15, 0.05, 0.07, COL.navy, COL.red), paint(box(0.07, 0.13, 0.12, -0.19, 0.125, 0), COL.white), paint(box(0.05, 0.03, 0.124, -0.17, 0.165, 0), 0x35506a)];
    [COL.orange, COL.gold, COL.green].forEach((k, i) => hull.push(...containerG(0.1, 0.045, 0.1, k, k).map((g) => g.translate(-0.08 + i * 0.105, 0.07, 0))));
    hull.push(...containerG(0.1, 0.045, 0.1, COL.blue, COL.blue).map((g) => g.translate(-0.08, 0.115, 0)));
    this.ship.add(new THREE.Mesh(join(hull), c.M.vc));
    this.dots = new Dots(f.g, 60, 0.012, 0xffffff);
    const T = X.labels;
    f.tags(f.g, [[T.sea, -1.13, TOPW + 0.26, -0.25], [T.room, 0, TOPW + 0.26, -0.25], [T.lake, 1.13, TOPW + 0.26, -0.25], [T.gl, -0.62, TOPW + 0.14, -0.2], [T.gh, 0.62, TOPW + 0.14, -0.2]], 0.05);
    f.tags(f.g, [[T.vl, -1.03, 0.04, 0.47], [T.vh, 1.03, 0.04, 0.47], [T.pipe, 0, 0.04, 0.47]], 0.042);
    this.shipTag = f.tag(f.g, '배', 0, 0, 0, 0.042);
    DEV.report[LOCK.id] = () => ({ level: (this.level - SEA) / (LAKE - SEA), gate: this.gate, valve: this.valve, at: this.at, to: this.to, x: this.x, got: this.got, 배높이: this.ship.position.y - this.level, next: this.next(), result: this.res?.kind() });
  }

  protected build(p: ExpPanel, _x: ExperienceCtx): void {
    const b = p.body;
    const todo = document.createElement('div');
    b.appendChild(todo);
    const items = new Todo(todo, X.todo);
    const gl = btn(X.gateLow[0]!, 'gl', () => this.act(() => this.setGate(0)));
    const gh = btn(X.gateHigh[0]!, 'gh', () => this.act(() => this.setGate(1)));
    addRow(b, gl, gh);
    const vl = btn(X.valveLow[0]!, 'vl', () => this.act(() => this.setValve(0)));
    const vh = btn(X.valveHigh[0]!, 'vh', () => this.act(() => this.setValve(1)));
    addRow(b, vl, vh);
    const move = (['room', 'lake', 'sea'] as const).map((k, i) => btn(X.move[i]!, `to-${k}`, () => this.act(() => this.sail(k))));
    addRow(b, ...move);
    addRow(b, btn(X.pump, 'pump', () => this.act(() => this.res?.set('info', X.why.pump))));
    this.ui = { gate: [gl, gh], valve: [vl, vh], move, todo, items, bar: bar(b, X.level) };
  }
  /** 쉬움에서 깜박일 다음 단추 */
  private next(): string {
    const { gate: g, valve: v, at, level } = this;
    if (this.to) return '';
    const high = Math.abs(level - LAKE) < EPS;
    const low = Math.abs(level - SEA) < EPS;
    if (at === 'sea') {
      if (g[0]) return 'to-room';
      if (g[1]) return 'gh';
      if (low) return v[0] ? 'vl' : v[1] ? 'vh' : 'gl';
      return v[1] ? 'vh' : v[0] ? '' : 'vl';
    }
    if (at === 'room') {
      if (g[1]) return 'to-lake';
      if (g[0]) return 'gl';
      if (high) return v[1] ? 'vh' : v[0] ? 'vl' : 'gh';
      return v[0] ? 'vl' : v[1] ? '' : 'vh';
    }
    return '';
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    const nx = this.easy && !this.showing && !this.done ? this.next() : '';
    const put = (b: HTMLButtonElement, k: string, t?: string): void => {
      if (t) setText(b, t);
      b.classList.toggle('nwl-blink', nx === k);
    };
    put(u.gate[0]!, 'gl', X.gateLow[this.gate[0] ? 1 : 0]);
    put(u.gate[1]!, 'gh', X.gateHigh[this.gate[1] ? 1 : 0]);
    put(u.valve[0]!, 'vl', X.valveLow[this.valve[0] ? 1 : 0]);
    put(u.valve[1]!, 'vh', X.valveHigh[this.valve[1] ? 1 : 0]);
    (['room', 'lake', 'sea'] as const).forEach((k, i) => {
      put(u.move[i]!, `to-${k}`);
      u.move[i]!.disabled = !this.showing && !this.to && this.at === k;
    });
    show(u.todo, !this.easy);
    this.got.forEach((g, i) => u.items.set(i, g));
  }
  protected reset(): void {
    this.level = SEA;
    this.gate = [false, false];
    this.valve = [false, false];
    this.at = 'sea';
    this.to = '';
    this.x = PLACE.sea;
    this.face = 0;
    this.moving = 0;
    this.got = [false, false];
    this.sync();
  }
  protected closed(): void {
    this.ui = null;
  }
  private no(k: keyof typeof X.why): void {
    this.res?.set('bad', X.why[k]);
  }
  private setGate(i: 0 | 1): void {
    if (this.to) return void this.res?.set('info', X.why.busy);
    if (this.gate[i]) this.gate[i] = false;
    else {
      const side = i ? LAKE : SEA;
      if (Math.abs(this.level - side) > EPS) {
        // 그쪽으로 물이 흐르는 중이면 기다리라고만 한다
        if (this.valve[i]) this.res?.set('info', X.why.flow);
        else this.no('gate');
        return;
      }
      if (this.valve[0] || this.valve[1]) return this.no('valveGate');
      this.gate[i] = true;
    }
    this.res?.set('', '');
    this.sync();
  }
  private setValve(i: 0 | 1): void {
    if (this.to) return void this.res?.set('info', X.why.busy);
    if (!this.valve[i]) {
      if (this.valve[1 - i]) return this.no('both');
      if (i === 1 && this.gate[0]) return this.no('openLow');
      if (i === 0 && this.gate[1]) return this.no('openHigh');
      this.valve[i] = true;
      const side = i ? LAKE : SEA;
      if (Math.abs(this.level - side) > EPS) this.res?.set('info', i ? X.tell.fill : X.tell.drain);
      else this.res?.set('info', this.gate[i] ? X.tell.same : i ? X.tell.evenHigh : X.tell.evenLow);
    } else {
      this.valve[i] = false;
      this.res?.set('', '');
    }
    this.sync();
  }
  private sail(k: Place): void {
    if (this.to) return void this.res?.set('info', X.why.busy);
    if (k === this.at) return;
    const right = PLACE[k] > PLACE[this.at];
    // 지나갈 문: 바다–방 = 아래쪽, 방–호수 = 위쪽
    const door = this.at === 'sea' || (this.at === 'room' && !right) ? 0 : 1;
    if (!this.gate[door]) return this.no('shut');
    this.to = this.at === 'room' ? k : 'room';
    this.moving = 0;
    this.res?.set('', '');
    this.sync();
  }
  private arrive(): void {
    this.at = this.to as Place;
    this.to = '';
    if (this.at === 'lake' && !this.got[0]) {
      this.got[0] = true;
      if (this.easy) this.finish(X.up);
      else this.res?.set('info', X.upNext);
    } else if (this.at === 'sea' && this.got[0]) {
      this.got[1] = true;
      this.finish(X.down);
    } else if (this.at === 'room') this.res?.set('info', X.tell.in);
    this.sync();
  }
  protected demoSteps(): [number, () => void][] {
    const up: [number, () => void][] = [
      [0.5, () => this.setGate(0)],
      [2, () => this.sail('room')],
      [6, () => this.setGate(0)],
      [7.5, () => this.setValve(1)],
      [13.5, () => this.setValve(1)],
      [14.3, () => this.setGate(1)],
      [15.8, () => this.sail('lake')]
    ];
    if (this.easy) return up;
    return [
      ...up,
      [20.5, () => this.sail('room')],
      [25.5, () => this.setGate(1)],
      [27, () => this.setValve(0)],
      [33, () => this.setValve(0)],
      [33.8, () => this.setGate(0)],
      [35.3, () => this.sail('sea')]
    ];
  }
  tick(dt: number): void {
    this.flow += dt;
    // 물: 열린 밸브 쪽 높이로(높은 데서 낮은 데로만)
    const goal = this.valve[1] ? LAKE : this.valve[0] ? SEA : this.level;
    const d = goal - this.level;
    let run = 0;
    if (Math.abs(d) > 1e-6 && Math.max(this.va[0]!, this.va[1]!) > 0.5) {
      const step = 0.29 * Math.sqrt(Math.abs(d)) * dt + 0.0002 * dt;
      if (Math.abs(d) <= Math.max(step, 0.0015)) {
        this.level = goal;
        if (this.open) this.res?.set('info', goal === LAKE ? X.tell.evenHigh : X.tell.evenLow);
        this.sync();
      } else {
        this.level += Math.sign(d) * step;
        run = Math.sign(d);
      }
    }
    if (!this.open) {
      // 진열일 때는 방의 물이 저절로 오르내리게 두지 않고 배만 바다에 떠 있다
      this.flow *= 1;
    }
    for (const i of [0, 1]) {
      this.ga[i] = ease(this.ga[i]!, this.gate[i] ? 1 : 0, dt, 3.2);
      this.va[i] = ease(this.va[i]!, this.valve[i] ? 1 : 0, dt, 6);
      const shut = Math.atan2(HZ, 0.11);
      const a = shut * (1 - this.ga[i]!);
      // 뒤쪽 짝은 +z 로, 앞쪽 짝은 −z 로 돌아 꼭짓점(+x)에서 만난다
      this.leaves[i]![0]!.rotation.y = -a;
      this.leaves[i]![1]!.rotation.y = a;
      this.stems[i]!.position.y = PY + this.va[i]! * 0.068;
      this.lamps[i]!.set(this.valve[i]!);
    }
    this.water.scale.y = this.level - FY;
    if (this.to) {
      const right = PLACE[this.to] > PLACE[this.at];
      const want = right ? 0 : Math.PI;
      if (Math.abs(this.face - want) > 0.01) this.face += Math.sign(want - this.face) * Math.min(Math.abs(want - this.face), dt * 2.4);
      else if (this.ga[this.at === 'sea' || this.to === 'sea' ? 0 : 1]! > 0.97) {
        this.moving = Math.min(1, this.moving + dt / 2.6);
        const k = this.moving * this.moving * (3 - 2 * this.moving);
        this.x = PLACE[this.at] + (PLACE[this.to] - PLACE[this.at]) * k;
        if (this.moving >= 1) this.arrive();
      }
    }
    // 문이 열려 있으면 그 양쪽 물높이가 같으므로 배 높이는 늘 배가 있는 칸의 물높이
    const y = this.x < -GX ? SEA : this.x > GX ? LAKE : this.level;
    this.ship.position.set(this.x, y, 0);
    this.ship.rotation.y = this.face;
    follow(this.shipTag, this.f.g, this.ship, 0, 0.26, 0.1);
    let n = 0;
    if (run) {
      const ps = run > 0 ? this.inPath : this.outPath;
      for (const p of ps)
        for (let i = 0; i < 11; i++) {
          const [x, yy, z] = p.get((i / 11 + (this.flow * 0.7) / p.len) % 1) as V3;
          this.dots.put(n++, x, yy, z);
        }
    }
    this.dots.show(n);
    const u = this.ui;
    if (!u) return;
    const k = (this.level - SEA) / (LAKE - SEA);
    u.bar.set(0.08 + 0.92 * k, X.lv[run > 0 ? 2 : run < 0 ? 3 : k < 0.02 ? 0 : k > 0.98 ? 1 : 4]!, 'rgba(63,150,214,.75)');
  }
}

export function buildLock(f: Frame): Part {
  const l = new LockLab(f);
  l.mount({ dist: 3.2, h: 0.95, look: 0.42, notes: X.notes, wide: 1.12 });
  photoStand(f.c, f.slot, 0, { lx: 2.45, lz: -0.2, y: 1.35, width: 1.15 });
  return { update: (dt, t) => l.update(dt, t) };
}
