// 전시대 도우미 — 받침 위 좌표계(frameOf), 이름표 모으기(LBL·TITLES), 단추 묶음(Deck), 막대 계기(bar), 시간표 시범(Script), 체험 창 뼈대(Lab).
// 단추는 창을 열 때 한 번만 짓는다. 그 뒤에는 글·색·잠금만 바꾼다(다시 지으면 시범이 도는 사이에 누르던 클릭이 사라진다).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { noteEl } from '../../../shared/note';
import { type Ctx, type Result, TagBag, Exp, infoInto, mixInto, plinthFor, el, btn, resultLine, clamp01, ZONE_COLOR, ZONE_GLOW } from './common';
import { UI, type StationText } from './data';
import type { Slot } from './zone';

type Pt = [number, number, number];

/** 모형 이름표(작은 글자) — 전시대가 모으고 index.ts 가 한 판으로 */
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
  /** 색칠한 덩어리(꼭짓점 색 재질) */
  solid(geo: THREE.BufferGeometry, x?: number, y?: number, z?: number, parent?: THREE.Object3D): THREE.Mesh;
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
    solid(geo, px = 0, py = 0, pz = 0, parent = g) {
      const m = new THREE.Mesh(geo, c.M.vc);
      m.position.set(px, py, pz);
      parent.add(m);
      return m;
    },
    label(text, lx, y, lz) {
      LBL.add(text, W(lx, y, lz), { yaw: s.yaw, color: ZONE_COLOR[s.zone] });
    }
  };
}

export function addRow(parent: HTMLElement, ...items: HTMLElement[]): HTMLElement {
  const r = el('div', 'ssn-row');
  r.append(...items);
  parent.appendChild(r);
  return r;
}

export interface Bar {
  set(k: number, text: string, color?: string): void;
}
/** 막대 계기: set(0~1, 글, 색). mark = 눈금 하나(0~1) */
export function bar(parent: HTMLElement, label: string, mark?: number): Bar & { mark(k: number): void } {
  const d = el('div', 'ssn-bar');
  const i = el('i');
  const u = el('u');
  const b = el('b');
  d.append(i, u, b);
  parent.appendChild(d);
  const put = (k: number): void => {
    u.style.left = `${clamp01(k) * 100}%`;
  };
  if (mark === undefined) u.style.display = 'none';
  else put(mark);
  return {
    mark: put,
    set(k, text, color = 'rgba(122,170,60,.8)') {
      i.style.width = `${clamp01(k) * 100}%`;
      i.style.background = color;
      const s = text ? `${label} · ${text}` : label;
      if (b.textContent !== s) b.textContent = s;
    }
  };
}

export type BtnState = { text?: string; sub?: string; cls?: '' | 'sel' | 'good'; blink?: boolean; off?: boolean; hide?: boolean };

/** 단추 묶음: 한 번 짓고 set 으로 겉모습만 바꾼다. data-k = `${key}${번호}` */
export class Deck {
  readonly el: HTMLElement;
  private b: { b: HTMLButtonElement; t: HTMLElement; s: HTMLElement }[];
  constructor(parent: HTMLElement, key: string, n: number, onPick: (i: number) => void, cols: '' | 'one' | 'two' = '') {
    this.el = el('div', `ssn-pick ${cols}`);
    this.el.setAttribute('role', 'group');
    this.b = Array.from({ length: n }, (_, i) => {
      const b = btn('', `${key}${i}`, () => onPick(i), '');
      const t = el('span');
      const s = el('small');
      b.append(t, s);
      this.el.appendChild(b);
      return { b, t, s };
    });
    parent.appendChild(this.el);
  }
  set(i: number, o: BtnState): void {
    const q = this.b[i];
    if (!q) return;
    if (o.text !== undefined && q.t.textContent !== o.text) q.t.textContent = o.text;
    if (o.sub !== undefined && q.s.textContent !== o.sub) q.s.textContent = o.sub;
    q.b.classList.toggle('sel', o.cls === 'sel');
    q.b.classList.toggle('good', o.cls === 'good');
    q.b.classList.toggle('ssn-blink', !!o.blink && !o.off);
    q.b.setAttribute('aria-pressed', String(o.cls === 'sel'));
    q.b.disabled = !!o.off;
    q.b.style.display = o.hide ? 'none' : '';
  }
  show(on: boolean): void {
    this.el.style.display = on ? '' : 'none';
  }
  /** 보이는 차례 바꾸기(단추는 그대로) */
  order(list: number[]): void {
    list.forEach((i, k) => {
      this.b[i]!.b.style.order = String(k);
    });
  }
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

/** 시범 줄: 시범 단추·처음부터 단추와 지금 시범이 도는지 알리는 한 줄 */
export class DemoRow {
  readonly script = new Script();
  private tip: HTMLElement | null = null;
  private was = false;
  /** 시범이 끝까지 가서 답이 차 있나 — 다음 조작 때 비운다(한 번만 눌러 「마침」이 되지 않게) */
  ended = false;
  build(parent: HTMLElement, steps: () => [number, () => void][], restart: () => void): void {
    this.tip = el('p', 'ssn-tip');
    parent.appendChild(this.tip);
    addRow(
      parent,
      btn(UI.demo, 'demo', () => {
        restart();
        this.script.start(steps());
        this.was = true;
        this.say(UI.demoOn);
      }),
      btn(UI.reset, 'reset', restart)
    );
  }
  private say(t: string): void {
    if (this.tip && this.tip.textContent !== t) this.tip.textContent = t;
  }
  /** 사람이 끼어들거나 처음으로 돌아갈 때 */
  stop(cut = false): void {
    if (this.script.on) this.say(cut ? UI.demoCut : '');
    else if (this.tip?.textContent) this.say('');
    this.script.stop();
    this.was = this.ended = false;
  }
  /** 사람이 무엇을 누르기 바로 앞: 시범이 도는 중이면 그 자리에서 멈추고, 끝까지 간 뒤면 시범이 채운 답을 비우고 시작한다 */
  touch(restart: () => void): void {
    if (!this.ended) {
      this.stop(true);
      return;
    }
    restart();
    this.say(UI.demoClear);
  }
  update(dt: number): void {
    this.script.update(dt);
    if (this.was && !this.script.on) {
      this.was = false;
      this.ended = true;
      this.say(UI.demoEnd);
    }
  }
  close(): void {
    this.script.stop();
    this.was = this.ended = false;
    this.tip = null;
  }
}

/** 검증용 시간 배속과 상태 읽기(개발 중만 window.__sustain 으로 열린다) */
export const DEV: { fast: number; report: Record<string, () => unknown> } = { fast: 1, report: {} };

/** 체험 하나의 뼈대. 자식은 build(조작 칸)·reset(처음 상태)·demoSteps·tick 을 채운다 */
export abstract class Lab {
  easy = true;
  open = false;
  res: Result | null = null;
  readonly demo = new DemoRow();
  constructor(
    readonly f: Frame,
    readonly st: StationText,
    readonly lv: { how: string; easy: string; normal: string }
  ) {}
  /** 조작 칸 짓기(창을 열 때 한 번) */
  protected abstract build(p: ExpPanel, x: ExperienceCtx): void;
  /** 처음 상태로(열 때·쉬움/보통 바꿀 때·처음부터·시범 앞·닫을 때) */
  protected abstract reset(): void;
  protected abstract demoSteps(): [number, () => void][];
  /** 늘 부른다(창이 닫혀 있어도). dt 는 0.02 초를 넘지 않는다 */
  abstract tick(dt: number, t: number): void;

  /** 사람이 누른 일: 시범이 돌고 있으면 그 자리에서 멈추고 이어 한다(끝까지 간 시범이면 비우고 시작) */
  protected act<A extends unknown[]>(fn: (...a: A) => void): (...a: A) => void {
    return (...a) => {
      this.touch();
      fn(...a);
    };
  }
  protected touch(): void {
    this.demo.touch(() => this.restart());
  }
  update(dt0: number, t: number): void {
    // 멀리 있는 진열은 멈춰 둔다(보는 사람이 다가오면 이어서 움직인다)
    if (!this.open && this.f.c.kit.camera.position.distanceTo(this.f.g.position) > 15) return;
    const dt = Math.min(dt0, 0.1) * DEV.fast;
    const n = Math.max(1, Math.ceil(dt / 0.02));
    for (let i = 0; i < n; i++) {
      this.demo.update(dt / n);
      this.tick(dt / n, t);
    }
  }
  private restart(): void {
    this.demo.stop();
    this.res?.set('', '');
    this.reset();
  }
  /** 전시대를 단다. dist·h = 카메라 거리와 높이, look = 바라보는 높이, side = 카메라를 오른쪽(+)으로, lookX = 카메라와 시선을 함께 오른쪽(+)으로 */
  mount(o: { dist?: number; h?: number; look?: number; side?: number; lookX?: number; wide?: number; notes?: string[]; bubbleY?: number } = {}): void {
    const { f, st: t } = this;
    const s = f.slot;
    const lx = o.lookX ?? 0;
    const pos = f.W(lx + (o.side ?? 0), o.h ?? 0.95, o.dist ?? 2.6);
    const target = f.W(lx, o.look ?? 0.45, 0);
    const color = ZONE_COLOR[s.zone];
    const exp = new Exp({
      title: t.title,
      line: t.line,
      desc: t.desc,
      view: { pos, target },
      wide: o.wide,
      orbit: [0.9, 6],
      build: (x, p) => {
        this.open = true;
        this.easy = true;
        // 창에 같은 제목이 있으니, 받침 앞의 큰 제목은 체험하는 동안 숨긴다
        this.titles(false);
        mixInto(p.body, t);
        const help = el('p', 'mk-exp-note', this.lv.easy);
        p.choices(UI.levels, (i) => {
          this.easy = i === 0;
          help.textContent = this.easy ? this.lv.easy : this.lv.normal;
          this.restart();
        });
        p.body.appendChild(help);
        p.text(this.lv.how);
        this.build(p, x);
        this.res = resultLine(p.body);
        this.demo.build(p.body, () => this.demoSteps(), () => this.restart());
        const n = el('p', 'mk-exp-note');
        for (const k of o.notes ?? ['exp', 'simple']) n.append(noteEl(k), ' ');
        p.body.appendChild(n);
        this.reset();
      },
      after: (_x, p) => infoInto(p, t, color),
      exit: () => {
        this.demo.close();
        this.open = false;
        this.titles(true);
        this.res = null;
        this.closed();
        this.reset();
      }
    });
    const [px, , pz] = f.W(0, 0, 0.9);
    f.c.kit.station({ id: t.id, title: t.title, pos: [px, pz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: o.bubbleY ?? 2.45, verb: t.verb, experience: exp });
    this.tick(0, 0); // 멀리 있어 아직 움직이지 않는 동안에도 제자리에 놓여 있게
    TITLES.add(t.title, f.W(0, -0.22, s.half[1] + 0.03), { yaw: s.yaw, color });
  }
  private titles(on: boolean): void {
    const m = this.f.c.kit.root.getObjectByName('sustain:titles');
    if (m) m.visible = on;
  }
  /** 창을 닫을 때 DOM 손잡이를 놓는다 */
  protected abstract closed(): void;
}
