// new-smart 스마트 공장과 가상 공장 — 왼쪽: 띠로 물건을 나르는 실제 기계(전동기 · 띠 바퀴 · 팔), 오른쪽: 화면 틀 안의 푸르게 비치는 가상 모형.
// 자료를 주고받을 때만 가상 모형이 실제를 따라 바뀐다. 이상이 생기면 가상 모형의 그 자리가 붉게 빛난다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Part, Board, btn, ease, el } from '../common';
import { SMART, X_SMART as X, fill, josa } from '../data';
import { FONT } from '../../../../../musk/kit/text';
import { DEV, Lab, Lamp, Moves, addRow, bar, blinkOnly, picks, setText, type Bar, type Frame, type Picks } from '../kit';
import { COL, cylZ, join, paint, pbox } from '../mech';

const RX = -0.92;
const TX = 0.94;
const RATE = [0, 0.5, 1, 1.9];
/** 띠: 두 바퀴 가운데 거리 반, 바퀴 반지름, 바퀴 높이 */
const HW = 0.34;
const R = 0.075;
const BY = 0.2;
/** 이상이 생기는 자리의 차례(띠 바퀴 0 · 팔 관절 1 · 전동기 2) */
const ORDER = [1, 0, 2];

interface Machine {
  wheels: THREE.Mesh[];
  arm: THREE.Mesh;
  motor: THREE.Mesh;
  item: THREE.Mesh;
}
interface State {
  phase: number;
  speed: number;
  fault: number;
}

const wheelG = (c: number, c2: number): THREE.BufferGeometry => join([paint(cylZ(R, 0.22, 0, 0, 0, 30), c), ...[0, 1, 2].map((k) => pbox(c2, R * 1.7, 0.016, 0.226, 0, 0, 0).rotateZ((k * Math.PI) / 3))]);
/** 팔: 관절(원점)에서 띠 쪽으로 뻗고 끝에 집게 */
const armG = (c: number, c2: number): THREE.BufferGeometry => join([paint(cylZ(0.05, 0.1, 0, 0, 0, 26), c2), pbox(c, 0.24, 0.045, 0.05, 0.12, 0, 0), pbox(c, 0.045, 0.14, 0.045, 0.24, -0.06, 0), pbox(c2, 0.09, 0.02, 0.08, 0.24, -0.13, 0)]);
const motorG = (c: number, c2: number): THREE.BufferGeometry => join([paint(cylZ(0.075, 0.13, 0, 0, 0, 26), c), pbox(c2, 0.17, 0.03, 0.1, 0, -0.07, 0), ...[-0.045, -0.015, 0.015, 0.045].map((z) => paint(cylZ(0.08, 0.008, 0, 0, z, 26), c2))]);
/** 서 있는 부분: 띠(위아래 두 줄과 양 끝 둥근 곳) · 다리 · 팔 기둥 */
function bodyG(belt: number, leg: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (const s of [1, -1]) out.push(pbox(belt, HW * 2, 0.012, 0.2, 0, BY + s * (R + 0.006), 0));
  for (const s of [1, -1]) out.push(paint(new THREE.CylinderGeometry(R + 0.012, R + 0.012, 0.2, 20, 1, true, s > 0 ? 0 : Math.PI, Math.PI).rotateX(Math.PI / 2).translate(s * HW, BY, 0), belt));
  for (const x of [-HW, HW]) for (const z of [-0.13, 0.13]) out.push(pbox(leg, 0.04, BY, 0.02, x, BY / 2, z));
  out.push(pbox(leg, 0.06, 0.56, 0.06, -0.2, 0.28, -0.22), pbox(leg, 0.16, 0.02, 0.14, -0.2, 0.01, -0.22), pbox(leg, 0.06, 0.05, 0.2, -0.2, 0.56, -0.14));
  return out;
}

class SmartLab extends Lab {
  private mv = new Moves();
  private link = false;
  private speed = 0;
  private fault = -1;
  private runs = 0;
  private moved = false;
  private bad = -1;
  private cur = 0;
  private real: Machine;
  private twin: Machine;
  private rs: State = { phase: 0, speed: 0, fault: -1 };
  private ts: State = { phase: 0, speed: 0, fault: -1 };
  private tm: THREE.MeshBasicMaterial[] = [];
  private lamp: Lamp;
  private dots: THREE.Mesh;
  private board: Board;
  private boardKey = '';
  private linkB: HTMLButtonElement | null = null;
  private speedP: Picks | null = null;
  private breakB: HTMLButtonElement | null = null;
  private spotP: Picks | null = null;
  private stateB: Bar | null = null;

  constructor(f: Frame) {
    super(f, SMART, X);
    f.still(join([...bodyG(COL.dark, COL.steelDark), pbox(0x7b838c, 1.0, 0.012, 0.6, 0, 0.006, 0)]), RX, 0, 0);
    const at = (m: THREE.Mesh, x: number, y: number, z: number): THREE.Mesh => {
      m.position.set(x, y, z);
      f.g.add(m);
      return m;
    };
    const solid = (g: THREE.BufferGeometry): THREE.Mesh => {
      const m = new THREE.Mesh(g, f.c.M.vc);
      m.castShadow = true;
      return m;
    };
    this.real = this.place(at, RX, 0, [
      solid(wheelG(COL.steel, COL.steelDark)),
      solid(wheelG(COL.steel, COL.steelDark)),
      solid(armG(0xe08a2a, COL.dark)),
      solid(motorG(COL.blue, COL.steelDark)),
      solid(pbox(0xc89a62, 0.09, 0.08, 0.1, 0, 0.04, 0))
    ]);
    // 가상 모형: 스스로 빛나는 푸른 비침 재질(부분마다 하나씩 — 이상이 생긴 곳만 붉게)
    const mk = (): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: 0x58b4ff, vertexColors: true, transparent: true, opacity: 0.82, toneMapped: false });
    this.tm = [mk(), mk(), mk(), mk()];
    const g = (geo: THREE.BufferGeometry, i: number): THREE.Mesh => new THREE.Mesh(geo, this.tm[i]!);
    this.twin = this.place(at, TX, 0.09, [
      g(wheelG(0xffffff, 0x9fb4c8), 0),
      g(wheelG(0xffffff, 0x9fb4c8), 0),
      g(armG(0xffffff, 0x9fb4c8), 1),
      g(motorG(0xffffff, 0x9fb4c8), 2),
      g(pbox(0xffffff, 0.09, 0.08, 0.1, 0, 0.04, 0), 3)
    ]);
    at(g(join(bodyG(0x8fa8c0, 0x6f8aa4)), 3), TX, 0.09, 0);
    // 화면 틀: 뒤판(글이 뜨는 화면)과 테
    this.board = new Board(640, 480, 1.12, 0.84, (c2, w, h) => this.paint(c2, w, h));
    this.board.mesh.position.set(TX, 0.5, -0.36);
    f.g.add(this.board.mesh);
    f.still(join([pbox(COL.dark, 1.2, 0.92, 0.03, 0, 0.5, -0.38), pbox(COL.dark, 1.2, 0.06, 0.72, 0, 0.03, 0), pbox(0x26455f, 1.12, 0.006, 0.64, 0, 0.063, 0)]), TX, 0, 0);
    // 센서와 자료 길
    f.still(join([pbox(COL.dark, 0.05, 0.05, 0.05, RX + 0.46, 0.4, 0.0), pbox(COL.steelDark, 0.02, 0.4, 0.02, RX + 0.46, 0.2, -0.0), pbox(COL.steelDark, 0.72, 0.016, 0.03, 0.02, 0.012, 0.1), pbox(COL.steelDark, 0.72, 0.016, 0.03, 0.02, 0.012, 0.2)]));
    this.lamp = new Lamp(f.g, 0.016, RX + 0.46, 0.44, 0.02);
    this.dots = f.solid(join([...[0, 1, 2, 3].map((i) => pbox(0x3fd0ff, 0.05, 0.02, 0.034, -0.27 + i * 0.18, 0.02, 0.1)), ...[0, 1, 2, 3].map((i) => pbox(0xffc24a, 0.05, 0.02, 0.034, -0.27 + i * 0.18, 0.02, 0.2))]), 0.02, 0, 0);
    const L = X.labels;
    f.label(L.real, RX, 0.04, 0.42);
    f.label(L.twin, TX, 0.03, 0.42);
    f.label(L.sensor, RX + 0.46, 0.52, 0.02);
    f.label(L.data, 0.02, 0.07, 0.3);
    DEV.report[SMART.id] = () => ({ 이음: this.link, 빠르기: this.speed, 이상: this.fault, 가상: { 빠르기: +this.ts.speed.toFixed(2), 이상: this.ts.fault }, 할일: this.cur, busy: this.mv.busy, 시범: this.script.on, res: this.res?.kind() });
  }
  private place(at: (m: THREE.Mesh, x: number, y: number, z: number) => THREE.Mesh, x: number, y: number, m: THREE.Mesh[]): Machine {
    return { wheels: [at(m[0]!, x - HW, y + BY, 0), at(m[1]!, x + HW, y + BY, 0)], arm: at(m[2]!, x - 0.2, y + 0.56, -0.02), motor: at(m[3]!, x + HW, y + BY, -0.2), item: at(m[4]!, x, y + BY + R + 0.012, 0) };
  }

  protected build(p: ExpPanel): void {
    this.linkB = btn(X.link[0]!, 'link', () => this.act(() => this.toggle()));
    addRow(p.body, this.linkB);
    p.body.appendChild(el('p', 'mnw-sec', X.speed));
    this.speedP = picks(p.body, 'speed', X.speeds, 1, (i) => this.act(() => this.setSpeed(i)));
    for (const b of this.speedP.buttons) b.style.flex = '1 1 20%';
    this.breakB = btn(X.break, 'break', () => this.act(() => this.crash()));
    addRow(p.body, this.breakB);
    p.body.appendChild(el('p', 'mnw-sec', X.where));
    this.spotP = picks(p.body, 'spot', X.spots, -1, (i) => this.act(() => this.spot(i)));
    this.stateB = bar(p.body, X.state);
  }
  protected closed(): void {
    this.linkB = this.breakB = null;
    this.speedP = this.spotP = null;
    this.stateB = null;
  }
  protected reset(): void {
    this.mv.clear();
    this.link = !this.open;
    this.speed = this.open ? 1 : 2;
    this.fault = this.bad = -1;
    this.moved = false;
    this.cur = 0;
    // 자료를 아직 잇지 않았을 때 가상 모형은 멈춰 있다
    this.ts.fault = -1;
    if (this.open) this.ts.speed = 0;
    this.draw();
  }
  private same(): boolean {
    return this.link;
  }
  private toggle(): void {
    this.link = !this.link;
    this.bad = -1;
    this.res?.set(this.link ? 'ok' : 'info', this.link ? (this.fault >= 0 ? X.broken : X.linked) : X.unlinked);
    this.draw();
  }
  private setSpeed(i: number): void {
    const same = i === this.speed;
    const name = X.speeds[i]!;
    const say = { 이름: name, 이에요: josa(name, '이에요', '예요') };
    this.speed = i;
    if (!this.link) this.res?.set('bad', X.badOff);
    else if (same) this.res?.set('info', fill(X.sameSpeed, say));
    else {
      if (i > 0) this.moved = true;
      this.res?.set('ok', i ? fill(X.follow, say) : X.stopped);
    }
    this.draw();
  }
  private crash(): void {
    if (this.fault >= 0) return this.res?.set('info', this.link ? X.alreadyBroken : X.brokenOff);
    this.fault = ORDER[this.runs++ % 3]!;
    this.bad = -1;
    if (this.speed === 0) this.speed = 1;
    this.res?.set(this.link ? 'info' : 'bad', this.link ? X.broken : X.brokenOff);
    this.draw();
  }
  private spot(i: number): void {
    if (this.fault < 0) return this.res?.set('info', X.notBroken);
    if (!this.link) return this.res?.set('bad', X.brokenOff);
    if (i !== this.fault) {
      this.bad = i;
      this.res?.set('bad', fill(X.badSpot, { 이름: X.spots[i]! }));
      return this.draw();
    }
    this.fault = this.bad = -1;
    this.finish(X.done);
    this.draw();
  }
  private draw(): void {
    if (!this.open) return;
    setText(this.linkB, X.link[this.link ? 1 : 0]!);
    this.linkB?.setAttribute('aria-pressed', String(this.link));
    this.speedP?.set(this.speed);
    this.spotP?.buttons.forEach((b, i) => b.classList.toggle('bad', i === this.bad));
    this.cur = !this.link ? 0 : this.fault >= 0 ? 3 : !this.moved ? 1 : 2;
    this.todo(this.easy ? X.goals[this.cur]! : X.free);
    blinkOnly([this.linkB, this.breakB], this.easy && !this.done ? [this.linkB, null, this.breakB, null][this.cur] : null);
  }
  protected demoSteps(): [number, () => void][] {
    return [[0.5, () => this.setSpeed(3)], [3, () => this.toggle()], [5.6, () => this.setSpeed(2)], [8, () => this.crash()], [11, () => this.spot(this.fault)]];
  }
  private pose(m: Machine, s: State, x: number, y: number, t: number): void {
    const shake = s.fault === 2 ? Math.sin(t * 60) * 0.006 : 0;
    // 띠가 물건을 오른쪽으로 나르므로 두 바퀴는 시계 방향(앞에서 볼 때)으로 돈다
    m.wheels.forEach((w, i) => {
      w.rotation.z = (-s.phase * 0.9) / R;
      w.position.y = y + BY + (s.fault === 0 && i === 0 ? Math.sin(t * 22) * 0.012 : 0);
      w.rotation.y = s.fault === 0 && i === 0 ? 0.16 : 0;
    });
    const u = (((s.phase * 0.9) / 0.56) % 1 + 1) % 1;
    m.item.position.x = x - 0.28 + u * 0.56;
    // 팔은 물건이 지나갈 때 내려왔다 올라간다. 관절에 이상이 있으면 비스듬히 처져 떤다
    m.arm.rotation.z = s.fault === 1 ? -0.42 + Math.sin(t * 14) * 0.03 : 0.12 - 0.3 * Math.max(0, Math.sin((u - 0.1) * Math.PI));
    m.motor.position.set(x + HW + shake, y + BY + shake * 0.7, -0.2);
  }
  private paint(g: CanvasRenderingContext2D, w: number, h: number): void {
    const live = this.same();
    const bad = live && this.ts.fault >= 0;
    g.fillStyle = '#0d1b2a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(90,170,230,.22)';
    g.lineWidth = 1;
    for (let x = 0; x < w; x += 40) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    for (let y = 0; y < h; y += 40) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.font = `800 32px ${FONT}`;
    g.fillStyle = live ? '#7fe0a0' : '#ffb36a';
    g.fillText(live ? X.screen.on : X.screen.off, 24, 34);
    g.textAlign = 'right';
    g.fillStyle = bad ? '#ff8a78' : '#cfe4f6';
    if (live) g.fillText(bad ? X.screen.bad : X.screen.ok, w - 24, 34);
  }
  tick(dt: number, t: number): void {
    this.mv.step(dt);
    const r = this.rs;
    r.fault = this.fault;
    r.speed = ease(r.speed, RATE[this.speed]!, dt, 3) * 1;
    r.phase += r.speed * dt * 0.22;
    const v = this.ts;
    if (this.link) {
      v.fault = r.fault;
      v.speed = r.speed;
      // 다시 이으면 실제와 같은 자리로 맞춘다
      v.phase = r.phase;
    }
    this.pose(this.real, r, RX, 0, t);
    this.pose(this.twin, v, TX, 0.09, this.link ? t : 0);
    this.tm.forEach((m, i) => m.color.setHex(i === v.fault ? (Math.sin(t * 8) > 0 ? 0xff3a2a : 0xc02418) : this.link ? 0x58b4ff : 0x6c7f90));
    this.lamp.set(this.link ? 0x4fe08a : null);
    this.dots.visible = this.link;
    if (this.link) this.dots.position.x = 0.02 + (((t * 0.25) % 0.18) - 0.09) * 0.9;
    const key = `${this.link}|${v.fault}`;
    if (key !== this.boardKey) {
      this.boardKey = key;
      this.board.redraw();
    }
    if (this.open) this.stateB?.set(this.link ? 1 : 0.25, X.states[this.link ? 0 : 1]!, this.link ? 'rgba(80,170,110,.75)' : 'rgba(210,150,60,.8)');
  }
}

export function buildSmart(f: Frame): Part {
  const l = new SmartLab(f);
  l.mount({ dist: 3.2, h: 0.9, look: 0.36, lookX: 0.06, notes: ['exp', 'simple'], bubbleY: 2.15 });
  return { update: (dt, t) => l.update(dt, t) };
}
