// 전시대 도우미 — 받침 위 좌표계(frameOf), 움직이는 덩어리(solid), 이름표 모으기(LBL), 체험 창 뼈대(Lab: 쉬움/보통 · 결과 줄 · 시범 · 처음부터),
// 막대 계기(bar), 여럿 가운데 고르기(picks), 시간표 시범(Script), 되먹임 고리 그림(LoopView — 마지막 화살표가 처음으로 돌아온다).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { FONT } from '../../../../musk/kit/text';
import { noteEl } from '../../../shared/note';
import { type Ctx, type Result, TagBag, Exp, addStation, infoInto, plinthFor, slotView, el, btn, resultLine, levelRow, clamp01, ZONE_COLOR, ZONE_GLOW } from './common';
import { UI, type StationText } from './data';
import type { Slot } from './zone';

type Pt = [number, number, number];

/** 모형 이름표(작은 글자) — 전시대가 모으고 index.ts 가 한 판(그리기 호출 1)으로 */
export const LBL = new TagBag(0.05);
/** 전시대 제목 이름표 */
export const TITLES = new TagBag(0.095);

/** 받침 위 좌표계: 로컬 x = 보는 사람의 오른쪽, 로컬 z = 보는 사람 쪽(통로), y = 받침 윗면에서 위로 */
export interface Frame {
  c: Ctx;
  slot: Slot;
  g: THREE.Group;
  top: number;
  W(lx: number, y: number, lz: number): Pt;
  /** 움직이지 않는 메시를 정적 묶음에(로컬 자리) */
  S(geo: THREE.BufferGeometry, mat: THREE.Material, lx?: number, ly?: number, lz?: number): void;
  /** 움직이는 덩어리(꼭짓점 색 재질) */
  solid(geo: THREE.BufferGeometry, x?: number, y?: number, z?: number): THREE.Mesh;
  label(text: string, lx: number, y: number, lz: number): void;
}

export function frameOf(c: Ctx, s: Slot): Frame {
  const top = plinthFor(c, s, c.M[ZONE_GLOW[s.zone]]);
  const [x, z] = s.pos;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  g.name = s.id;
  c.kit.root.add(g);
  const W = (lx: number, y: number, lz: number): Pt => [x + lx * fz + lz * fx, top + y, z - lx * fx + lz * fz];
  return {
    c,
    slot: s,
    g,
    top,
    W,
    S(geo, mat, lx = 0, ly = 0, lz = 0) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(...W(lx, ly, lz));
      m.rotation.y = s.yaw;
      c.statics.add(m);
    },
    solid(geo, px = 0, py = 0, pz = 0) {
      const m = new THREE.Mesh(geo, c.M.vc);
      m.position.set(px, py, pz);
      g.add(m);
      return m;
    },
    label(text, lx, y, lz) {
      LBL.add(text, W(lx, y, lz), { yaw: s.yaw, color: ZONE_COLOR[s.zone] });
    }
  };
}

export function addRow(parent: HTMLElement, ...items: HTMLElement[]): HTMLElement {
  const r = el('div', 'ctl-row');
  r.append(...items);
  parent.appendChild(r);
  return r;
}

export interface Bar {
  set(k: number, text: string, color?: string): void;
}
/** 막대 계기: set(0~1, 글, 색). band = 목표 띠(0~1 두 끝) */
export function bar(parent: HTMLElement, label: string, band?: [number, number]): Bar {
  const d = el('div', 'ctl-bar');
  const i = el('i');
  const b = el('b');
  d.append(i);
  if (band) {
    const u = el('u');
    Object.assign(u.style, { left: `${band[0] * 100}%`, width: `${(band[1] - band[0]) * 100}%` });
    d.append(u);
  }
  d.append(b);
  parent.appendChild(d);
  return {
    set(k, text, color = 'rgba(80,135,225,.75)') {
      i.style.width = `${clamp01(k) * 100}%`;
      i.style.background = color;
      const s = text ? `${label} · ${text}` : label;
      if (b.textContent !== s) b.textContent = s;
    }
  };
}

export interface Picks {
  set(i: number): void;
  buttons: HTMLButtonElement[];
}
/** 여러 단추 가운데 하나 고르기. data-k = `${key}${번호}` */
export function picks(parent: HTMLElement, key: string, items: readonly string[], active: number, onPick: (i: number) => void): Picks {
  const row = el('div', 'ctl-pick');
  row.setAttribute('role', 'group');
  const buttons: HTMLButtonElement[] = [];
  const set = (i: number): void =>
    buttons.forEach((b, k) => {
      b.classList.toggle('sel', k === i);
      b.setAttribute('aria-pressed', String(k === i));
    });
  items.forEach((t, i) => {
    const b = btn(
      t,
      `${key}${i}`,
      () => {
        set(i);
        onPick(i);
      },
      ''
    );
    buttons.push(b);
    row.appendChild(b);
  });
  set(active);
  parent.appendChild(row);
  return { set, buttons };
}

/**
 * 되먹임 고리 그림: 칸들을 둥글게 놓고 화살표로 잇는다. 마지막 칸에서 첫 칸으로 돌아오는 화살표까지 그려 고리가 닫혀 보인다.
 * set(지금 칸, 끊긴 화살표 번호) — 끊긴 화살표는 점선 + ✕.
 */
export class LoopView {
  readonly cv: HTMLCanvasElement;
  private key = '';
  constructor(
    parent: HTMLElement,
    private names: readonly string[],
    label: string
  ) {
    this.cv = el('canvas', 'ctl-cv');
    this.cv.width = 640;
    this.cv.height = 300;
    this.cv.setAttribute('role', 'img');
    this.cv.setAttribute('aria-label', label);
    parent.appendChild(this.cv);
    this.set(-1);
  }
  set(on: number, cut = -1): void {
    const key = `${on},${cut}`;
    if (key === this.key) return;
    this.key = key;
    drawLoop(this.cv.getContext('2d')!, 0, 0, 640, 300, this.names, on, cut);
  }
}

/** 고리 그림 하나(창·벽 판이 함께 쓴다) */
export function drawLoop(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, names: readonly string[], on: number, cut = -1): void {
  g.save();
  g.translate(x, y);
  g.fillStyle = '#131b2a';
  g.fillRect(0, 0, w, h);
  const n = names.length;
  // 네 칸은 왼쪽 위 → 오른쪽 위 → 오른쪽 아래 → 왼쪽 아래
  const bw = w * 0.37;
  const bh = h * 0.27;
  const at: [number, number][] =
    n === 3
      ? [
          [w * 0.22, h * 0.22],
          [w * 0.78, h * 0.22],
          [w * 0.5, h * 0.8]
        ]
      : [
          [w * 0.24, h * 0.24],
          [w * 0.76, h * 0.24],
          [w * 0.76, h * 0.76],
          [w * 0.24, h * 0.76]
        ];
  for (let i = 0; i < n; i++) {
    const a = at[i]!;
    const b = at[(i + 1) % n]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dx = (b[0] - a[0]) / len;
    const dy = (b[1] - a[1]) / len;
    // 칸 테두리를 벗어나는 자리에서 화살표를 시작하고 끝낸다
    const out = Math.min(bw / 2 / Math.max(1e-6, Math.abs(dx)), bh / 2 / Math.max(1e-6, Math.abs(dy))) + 5;
    const p: [number, number] = [a[0] + dx * out, a[1] + dy * out];
    const q: [number, number] = [b[0] - dx * out, b[1] - dy * out];
    const c = cut === i ? '#ff6a50' : on === i ? '#ffd23c' : '#8fb0ec';
    g.strokeStyle = g.fillStyle = c;
    g.lineWidth = h * 0.028;
    g.setLineDash(cut === i ? [h * 0.03, h * 0.03] : []);
    const hd = h * 0.075;
    g.beginPath();
    g.moveTo(...p);
    g.lineTo(q[0] - dx * hd, q[1] - dy * hd);
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.moveTo(...q);
    g.lineTo(q[0] - dx * hd * 1.2 - dy * hd * 0.7, q[1] - dy * hd * 1.2 + dx * hd * 0.7);
    g.lineTo(q[0] - dx * hd * 1.2 + dy * hd * 0.7, q[1] - dy * hd * 1.2 - dx * hd * 0.7);
    g.closePath();
    g.fill();
    if (cut === i) {
      const m: [number, number] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const r = h * 0.05;
      g.lineWidth = h * 0.03;
      g.beginPath();
      g.moveTo(m[0] - r, m[1] - r);
      g.lineTo(m[0] + r, m[1] + r);
      g.moveTo(m[0] + r, m[1] - r);
      g.lineTo(m[0] - r, m[1] + r);
      g.stroke();
    }
  }
  names.forEach((t, i) => {
    const [cx, cy] = at[i]!;
    g.fillStyle = on === i ? '#ffd23c' : '#24406f';
    g.beginPath();
    g.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, h * 0.05);
    g.fill();
    g.fillStyle = on === i ? '#1c1606' : '#eef3fb';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const lines = t.split('\n');
    let fs = h * 0.095;
    g.font = `800 ${fs}px ${FONT}`;
    while (fs > 9 && lines.some((l) => g.measureText(l).width > bw - 14)) g.font = `800 ${--fs}px ${FONT}`;
    lines.forEach((l, k) => g.fillText(l, cx, cy + (k - (lines.length - 1) / 2) * fs * 1.2));
  });
  g.restore();
}

/** 정해진 차례(시범 보기)를 시간에 맞춰 한 번씩 부른다 */
export class Script {
  private t = -1;
  private i = 0;
  private steps: [number, () => void][] = [];
  start(steps: [number, () => void][]): void {
    this.steps = steps;
    this.i = 0;
    this.t = 0;
  }
  stop(): void {
    this.t = -1;
  }
  get on(): boolean {
    return this.t >= 0;
  }
  update(dt: number): void {
    if (this.t < 0) return;
    this.t += dt;
    while (this.t >= 0 && this.i < this.steps.length && this.t >= this.steps[this.i]![0]) this.steps[this.i++]![1]();
    if (this.i >= this.steps.length) this.t = -1;
  }
}

/** 검증용 시간 배속과 상태 읽기(개발 중만 window.__ctrl 으로 열린다) */
export const DEV: { fast: number; report: Record<string, () => unknown> } = { fast: 1, report: {} };

/** 체험 하나의 뼈대. 자식은 build(조작 칸)·reset(처음 상태)·demoSteps·tick 을 채운다 */
export abstract class Lab {
  easy = true;
  open = false;
  res: Result | null = null;
  readonly script = new Script();
  constructor(
    readonly f: Frame,
    readonly st: StationText,
    readonly lv: { how: string; easy: string; normal: string }
  ) {}
  /** 조작 칸 */
  protected abstract build(p: ExpPanel, x: ExperienceCtx): void;
  /** 처음 상태로(열 때·쉬움/보통 바꿀 때·처음부터·닫을 때) */
  protected abstract reset(): void;
  protected abstract demoSteps(): [number, () => void][];
  /** 늘 부른다(창이 닫혀 있어도). dt 는 0.05 초를 넘지 않는다 */
  abstract tick(dt: number, t: number): void;

  /** 사람이 조작하면 시범을 멈춘다 */
  hand(): void {
    this.script.stop();
  }
  update(dt0: number, t: number): void {
    // 멀리 있는 진열은 멈춰 둔다(보는 사람이 다가오면 이어서 움직인다)
    if (!this.open && this.f.c.kit.camera.position.distanceTo(this.f.g.position) > 15) return;
    const dt = Math.min(dt0, 0.1) * DEV.fast;
    // 배속일 때도 한 걸음은 작게(움직임 계산이 튀지 않게)
    const n = Math.max(1, Math.ceil(dt / 0.02));
    for (let i = 0; i < n; i++) {
      this.script.update(dt / n);
      this.tick(dt / n, t);
    }
  }
  private restart(): void {
    this.script.stop();
    this.res?.set('', '');
    this.reset();
  }
  /** 전시대를 단다. side: 보는 자리를 오른쪽(+)으로 옮김 */
  mount(o: { dist?: number; h?: number; notes?: string[]; look?: number; bubbleY?: number; side?: number; lookX?: number; wide?: number } = {}): void {
    const { f, st: t } = this;
    const s = f.slot;
    const v = slotView(s, f.top, o.dist ?? 2.6, o.h ?? 0.95);
    v.target[1] = f.top + (o.look ?? 0.5);
    const lx = o.lookX ?? 0;
    v.target[0] += lx * Math.cos(s.yaw);
    v.pos[0] += ((o.side ?? 0) + lx) * Math.cos(s.yaw);
    v.pos[2] -= (o.side ?? 0) * Math.sin(s.yaw);
    const color = ZONE_COLOR[s.zone];
    const exp = new Exp({
      title: t.title,
      line: t.line,
      desc: t.desc,
      view: v,
      wide: o.wide,
      orbit: [0.9, 6],
      build: (x, p) => {
        this.open = true;
        this.easy = true;
        // 창에 같은 제목이 있으니, 받침 앞의 큰 제목은 체험하는 동안 숨긴다(화면 아래에서 반쯤 잘려 보이지 않게)
        this.titles(false);
        levelRow(p, this.lv.easy, this.lv.normal, (e) => {
          this.easy = e;
          this.restart();
        });
        p.text(this.lv.how);
        this.build(p, x);
        this.res = resultLine(p.body);
        addRow(
          p.body,
          btn(UI.demo, 'demo', () => {
            this.restart();
            this.script.start(this.demoSteps());
          }),
          btn(UI.reset, 'reset', () => this.restart())
        );
        const n = el('p', 'mk-exp-note');
        for (const k of o.notes ?? ['exp', 'simple']) n.append(noteEl(k), ' ');
        p.body.appendChild(n);
        this.reset();
      },
      after: (_x, p) => infoInto(p, t, color),
      exit: () => {
        this.script.stop();
        this.open = false;
        this.titles(true);
        this.res = null;
        this.closed();
        this.reset();
      }
    });
    const fx = Math.sin(s.yaw);
    const fz = Math.cos(s.yaw);
    addStation(f.c, { id: t.id, title: t.title, pos: [s.pos[0] + fx * 0.9, s.pos[1] + fz * 0.9], exp, reach: 2.6, bubbleY: o.bubbleY ?? 2.45, verb: t.verb });
    this.tick(0, 0); // 멀리 있어 아직 움직이지 않는 동안에도 제자리에 놓여 있게
    TITLES.add(t.title, [s.pos[0] + fx * (s.half[1] + 0.03), f.top - 0.22, s.pos[1] + fz * (s.half[1] + 0.03)], { yaw: s.yaw, color });
  }
  private titles(on: boolean): void {
    const m = this.f.c.kit.root.getObjectByName('ctrl:titles');
    if (m) m.visible = on;
  }
  /** 창을 닫을 때 DOM 손잡이를 놓는다 */
  protected closed(): void {}
}
