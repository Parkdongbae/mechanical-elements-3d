// wood-roof 기와와 지붕 물매 — 서까래 위에 암키와를 놓고 수키와로 틈을 덮은 다음, 물매를 정하고 비를 내린다.
// 빗방울은 기왓골을 따라 처마 끝까지 흘러 떨어진다. 틈이 있으면 서까래에 닿고, 완만하면 골에 고인다(체험용 문턱 PITCH_MIN).

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { btn, ease, type Part } from '../common';
import { ROOF, ROOF_CARDS } from '../data';
import { DEV, Lab, Todo, addRow, blinkOnly, cards, show, slide, type Frame, type Slide, type Step } from '../kit';
import { X_ROOF as X } from '../labs';
import { PITCH_MIN, pitchDeg } from '../force';
import { Beads, COL, box, cylX, cylY, join, many, paint } from '../mech';

const COLS = 6;
const GAP = 0.3;
const ROWS = 5;
const LEN = 1.1;
/** 지붕면이 도는 축(처마 쪽 도리)의 높이와 앞뒤 자리 */
const PY = 0.36;
const PZ = 0.42;
const WATER = new THREE.Color(0x4fc3e8);
const WET = new THREE.Color(0xf08a2c);

/** 굽은 기와 한 장(길이 = z, 가운데 = 원점). up = 볼록한 쪽이 위 */
function tileG(r: number, half: number, len: number, up: boolean, thick = 0.014): THREE.BufferGeometry {
  const n = 10;
  const s = new THREE.Shape();
  const pt = (R: number, i: number): [number, number] => {
    const a = -half + (2 * half * i) / n;
    const y = Math.cos(a) * R;
    return [Math.sin(a) * R, up ? y : -y];
  };
  for (let i = 0; i <= n; i++) i ? s.lineTo(...pt(r, i)) : s.moveTo(...pt(r, 0));
  for (let i = n; i >= 0; i--) s.lineTo(...pt(r - thick, i));
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }).translate(0, 0, -len / 2);
}

type Way = 'none' | 'leak' | 'pool' | 'ok';

class RoofLab extends Lab {
  private am = false;
  private su = false;
  private pitch = 1;
  /** 비를 내린 뒤 흐른 시간(−1 = 맑음) */
  private rain = -1;
  private told = false;
  private deg = pitchDeg(1);
  private inAm = 0;
  private inSu = 0;
  private plane = new THREE.Group();
  private gAm: THREE.InstancedMesh;
  private gSu: THREE.InstancedMesh;
  private ridge: THREE.Mesh;
  private strut: THREE.Mesh;
  private drops: Beads;
  private tags: THREE.Mesh[];
  private ui: { todo: Todo; am: HTMLButtonElement; su: HTMLButtonElement; pitch: Slide; rain: HTMLButtonElement } | null = null;

  constructor(f: Frame) {
    super(f, ROOF, X);
    const W = COLS * GAP;
    const g: THREE.BufferGeometry[] = [paint(box(2.8, 0.03, 1.4, 0, 0.015, 0), COL.stoneLight)];
    // 처마 쪽 도리와 받침 기둥 둘
    g.push(paint(cylX(0.035, W + 0.2, 0, PY - 0.06, PZ - 0.14, 14), COL.woodDark));
    for (const x of [-W / 2 + 0.05, W / 2 - 0.05]) g.push(paint(cylY(0.03, PY - 0.125, x, 0.03 + (PY - 0.125) / 2, PZ - 0.14, 12), COL.wood));
    // 처마 밑 땅의 물받이 자갈
    g.push(paint(box(W + 0.2, 0.012, 0.16, 0, 0.036, PZ + 0.18), COL.stoneDark));
    f.still(join(g));
    // 지붕면: 원점 = 처마 끝, −z 로 올라간다
    this.plane.position.set(0, PY, PZ);
    f.g.add(this.plane);
    const r: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= COLS; i++) r.push(paint(new THREE.CylinderGeometry(0.022, 0.022, LEN, 10).rotateX(Math.PI / 2).translate(-W / 2 + i * GAP, 0, -LEN / 2), COL.wood));
    this.plane.add(new THREE.Mesh(join(r), f.c.M.vc));
    const tile = f.c.P.get('wd:tile', () => new THREE.MeshStandardMaterial({ color: f.c.bright ? 0x5d6469 : 0x454b50, roughness: 0.6, metalness: 0.05 }));
    const tile2 = f.c.P.get('wd:tile2', () => new THREE.MeshStandardMaterial({ color: f.c.bright ? 0x7c858b : 0x5a6166, roughness: 0.6, metalness: 0.05 }));
    const tl = LEN / ROWS + 0.05;
    // 암키와: 서까래와 서까래 사이에 오목하게(두 끝이 서까래에 걸친다). 위 장이 아래 장을 조금 덮는다
    const place = (n: number, x0: number, y: number): THREE.Matrix4[] => {
      const out: THREE.Matrix4[] = [];
      for (let i = 0; i < n; i++)
        for (let j = 0; j < ROWS; j++) out.push(new THREE.Matrix4().makeRotationX(-0.055).setPosition(x0 + i * GAP, y, -((j + 0.5) * LEN) / ROWS + 0.012));
      return out;
    };
    // 두 옆 끝이 서까래 등에 얹히고, 수키와의 두 끝은 암키와 위에 닿는다
    const R = 0.21;
    const half = 0.72;
    this.gAm = many(tileG(R, half, tl, false), tile, place(COLS, -W / 2 + GAP / 2, 0.02 + Math.cos(half) * R));
    this.gSu = many(tileG(0.062, 1.35, tl, true), tile2, place(COLS + 1, -W / 2, -0.006));
    this.plane.add(this.gAm, this.gSu);
    this.ridge = f.solid(paint(cylX(0.035, W + 0.2, 0, 0, 0, 14), COL.woodDark));
    this.strut = f.solid(join([-W / 2 + 0.05, W / 2 - 0.05].map((x) => paint(cylY(0.03, 1, x, 0.5, 0, 12), COL.wood))), 0, 0.03, 0);
    this.drops = new Beads(260, f.c.M.rod, [0, 0.7, 0], 2, 0.014);
    f.g.add(this.drops.mesh);
    const L = X.labels;
    this.tags = [f.tags(f.g, [[L.rafter, -0.98, 0, 0]]), f.tags(f.g, [[L.am, 0, 0, 0]]), f.tags(f.g, [[L.su, 0, 0, 0]])];
    f.label(L.eave, 1.03, PY - 0.08, PZ + 0.06);
    DEV.report[ROOF.id] = () => ({ am: this.am, su: this.su, pitch: this.pitch, rain: this.rain, way: this.way, done: this.done, res: this.res?.kind() });
  }
  protected build(b: HTMLElement, p: ExpPanel): void {
    const todo = new Todo(b, X.todo);
    const am = btn(X.am, 'am', () => this.act(() => this.lay(0)));
    const su = btn(X.su, 'su', () => this.act(() => this.lay(1)));
    addRow(b, am, su);
    const pitch = slide(p, 'pitch', { label: X.pitch, min: 1, max: 5, value: 1, format: (v) => X.pitchText[v - 1]!, ends: X.pitchEnds, onInput: (v) => this.act(() => this.tilt(v)) });
    const rain = btn(X.rain, 'rain', () => this.act(() => this.pour()), 'mk-btn mk-btn-primary');
    b.appendChild(rain);
    this.ui = { todo, am, su, pitch, rain };
  }
  protected reset(): void {
    const shut = !this.open;
    this.am = this.su = shut;
    this.pitch = shut ? 4 : 1;
    this.rain = shut ? 60 : -1;
    this.told = shut;
    this.inAm = this.inSu = shut ? 1 : 0;
  }
  protected closed(): void {
    this.ui = null;
  }
  private get way(): Way {
    return !this.am ? 'none' : !this.su ? 'leak' : this.pitch < PITCH_MIN ? 'pool' : 'ok';
  }
  private dry(): void {
    this.rain = -1;
    this.told = false;
  }
  private lay(k: number): void {
    if (k ? this.su : this.am) return void this.res?.set('info', X.have);
    if (k && !this.am) return void this.res?.set('bad', X.suFirst);
    this.dry();
    if (k) this.su = true;
    else this.am = true;
    this.res?.set('info', k ? X.suOk : X.amOk);
  }
  private tilt(v: number): void {
    this.pitch = v;
    this.dry();
    this.res?.set('info', X.tilt);
  }
  private pour(): void {
    this.rain = 0;
    this.told = false;
    this.res?.set('info', X.raining);
  }
  protected sync(): void {
    const u = this.ui;
    if (!u) return;
    show(u.todo.root, this.easy);
    const did = [this.am, this.su, this.pitch >= PITCH_MIN, this.rain >= 0 && this.told && this.way === 'ok'];
    u.todo.set(did);
    u.pitch.set(this.pitch);
    for (const [q, on] of [[u.am, this.am], [u.su, this.su]] as const) {
      q.setAttribute('aria-pressed', String(on));
      q.style.background = on ? 'rgba(60,160,90,.3)' : '';
    }
    const all = [u.am, u.su, u.pitch.el, u.rain];
    const i = did.indexOf(false);
    blinkOnly(all, this.easy && !this.showing && !this.done && i >= 0 && !(i === 3 && this.rain >= 0) ? all[i] : null);
  }
  protected demoSteps(): Step[] {
    return [
      [0.6, () => this.pour()],
      [4.6, () => this.lay(0)],
      [6.6, () => this.lay(1)],
      [8.4, () => this.pour()],
      [12.6, () => this.tilt(4)],
      [14.4, () => this.pour()],
      [19.6, () => undefined]
    ];
  }
  tick(dt: number, t: number): void {
    this.deg = ease(this.deg, pitchDeg(this.pitch), dt, 5);
    const a = (this.deg * Math.PI) / 180;
    this.plane.rotation.x = a;
    this.inAm = ease(this.inAm, this.am ? 1 : 0, dt, 5);
    this.inSu = ease(this.inSu, this.su ? 1 : 0, dt, 5);
    this.gAm.visible = this.am;
    this.gSu.visible = this.su;
    this.gAm.position.y = (1 - this.inAm) * 0.4;
    this.gSu.position.y = (1 - this.inSu) * 0.4;
    // 위쪽 도리와 받침 기둥은 기울기에 맞춰 높아진다
    const ry = PY + Math.sin(a) * LEN * 0.92 - Math.cos(a) * 0.057;
    const rz = PZ - Math.cos(a) * LEN * 0.92 - Math.sin(a) * 0.057;
    this.ridge.position.set(0, ry, rz);
    this.strut.scale.y = ry - 0.035 - 0.03;
    this.strut.position.z = rz;
    /** 지붕면 위의 자리: u = 처마 끝에서 올라간 거리, h = 면에서 떠 있는 높이 */
    const on = (x: number, u: number, h: number): [number, number, number] => [x, PY + Math.sin(a) * u + Math.cos(a) * h, PZ - Math.cos(a) * u + Math.sin(a) * h];
    this.tags[0]!.visible = !this.am;
    this.tags[0]!.position.set(...on(0, 0.3, 0.02));
    this.tags[1]!.visible = this.am;
    this.tags[1]!.position.set(...on(-0.45, 0.62, 0.16));
    this.tags[2]!.visible = this.su;
    this.tags[2]!.position.set(...on(0.6, 0.86, 0.2));
    const d = this.drops;
    d.begin();
    const way = this.way;
    if (this.rain >= 0) {
      this.rain += dt;
      const T = this.rain;
      const groove = 0.004; // 기왓골 바닥에 닿은 물방울의 높이
      for (let i = 0; i < 60; i++) {
        // 떨어지는 비
        const x = -0.92 + ((i * 0.618) % 1) * 1.84;
        const u = 0.06 + ((i * 0.379) % 1) * (LEN - 0.12);
        const p = (T * 0.9 + i * 0.173) % 1;
        const [, y, z] = on(x, u, 0.07);
        if (T > 0.1) d.put([x, y + (1 - p) * 0.75, z], WATER, 0.55);
      }
      if (way === 'ok' || way === 'pool' || way === 'leak') {
        // 기왓골을 따라 흐른다(모든 줄). 완만하면 느리고 골에 고인다
        const v = way === 'pool' ? 0.05 : 0.34 + this.pitch * 0.05;
        const full = Math.min(LEN, T * (way === 'pool' ? 0.3 : 0.6));
        for (let c = 0; c < COLS; c++) {
          const x = -((COLS - 1) * GAP) / 2 + c * GAP;
          const n = way === 'pool' ? 17 : 12;
          for (let k = 0; k < n; k++) {
            const s = ((T * v + (k + c * 0.31) / n) % 1) * LEN;
            if (s > full && full < LEN) continue;
            d.put(on(x, LEN - s, groove + (way === 'pool' ? 0.012 : 0)), WATER, way === 'pool' ? 1.5 : 1);
          }
          // 처마 끝에서 떨어진다
          if (way !== 'pool' && T > 1.6)
            for (let k = 0; k < 3; k++) {
              const q = (T * 1.6 + k / 3 + c * 0.2) % 1;
              const [, y, z] = on(x, 0, groove);
              d.put([x, y - (y - 0.05) * q * q, z + 0.05 + 0.08 * q], WATER, 0.9);
            }
        }
      }
      if (way === 'none' || way === 'leak') {
        // 서까래에 닿은 물(주황 = 젖는 곳)
        for (let i = 0; i <= COLS; i++)
          for (let k = 0; k < 5; k++) if (T > 0.6 + k * 0.12) d.put(on(-((COLS * GAP) / 2) + i * GAP, 0.12 + k * 0.21, 0.026), WET, 1.25 + 0.2 * Math.sin(t * 5 + i + k));
      }
      if (!this.told && T > (way === 'ok' ? 3.6 : 2.4)) {
        this.told = true;
        if (way === 'ok') this.finish(X.ok);
        else this.res?.set('bad', way === 'none' ? X.noTile : way === 'leak' ? X.noSu : X.flat);
        this.sync();
      }
    }
    d.end();
  }
  protected extra(b: HTMLElement): void {
    cards(b, ROOF_CARDS);
  }
}

export function buildRoof(f: Frame): Part {
  const lab = new RoofLab(f);
  lab.mount({ dist: 2.5, h: 1.25, look: 0.45, notes: ['exp', 'simple', '주황색 점은 빗물이 나무에 닿은 곳이에요'] });
  return { update: (dt, t) => lab.update(dt, t) };
}
