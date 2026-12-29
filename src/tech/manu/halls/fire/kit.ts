// 전시대 도우미 — 받침 위 좌표계(frameOf), 움직이는 덩어리(solid), 이름표 모으기(LBL), 체험 창 뼈대(Lab: 쉬움/보통 · 결과 줄 · 시범 · 처음부터),
// 막대 계기(bar), 여럿 가운데 고르기(picks), 카드 나누기(Sorter), 물음(Asker), 누르고 있는 단추(HoldPad), 시간표 시범(Script). 로봇의 관 kit.ts 를 옮겨 와 고친 것.
//
// 단추 약속: 단추는 build 때 한 번만 짓고, 그 뒤에는 글과 상태만 바꾼다(누르고 있는 단추가 사라져 클릭이 없어지지 않게).
// 조작 약속: 사람의 조작은 모두 Lab.act 로 감싼다 — 시범 중이거나 시범이 끝난 뒤의 첫 조작이면 시범이 채운 것을 비우고 처음 상태에서 그 조작을 하며
//   「시범을 멈추고 처음부터」라고 알린다. 다 끝낸 뒤면 끝낸 글과 함께 「처음부터」를 알려 준다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { noteEl } from '../../../shared/note';
import { type Ctx, type Result, TagBag, Exp, addStation, infoInto, plinthFor, slotView, el, btn, resultLine, levelRow, clamp01, tagSheet, ZONE_COLOR, ZONE_GLOW } from './common';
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
  /** 움직이는 덩어리(꼭짓점 색 재질, metal = 쇠붙이 결) */
  solid(geo: THREE.BufferGeometry, x?: number, y?: number, z?: number, metal?: boolean): THREE.Mesh;
  /** 색칠한 채 움직이지 않는 것(paint 한 기하, 로컬 자리) — 구역마다 한 메시로 모인다. 넘긴 기하는 이 함수가 가져간다 */
  still(geo: THREE.BufferGeometry, x?: number, y?: number, z?: number): void;
  /** 서 있는 부품의 이름표 */
  label(text: string, lx: number, y: number, lz: number): void;
  /** 움직이는 부품을 따라다니는 이름표(부모의 자식으로 붙는다) */
  tag(parent: THREE.Object3D, text: string, x: number, y: number, z: number, h?: number): THREE.Mesh;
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
    solid(geo, px = 0, py = 0, pz = 0, metal = false) {
      const m = new THREE.Mesh(geo, metal ? c.M.metal : c.M.vc);
      m.position.set(px, py, pz);
      m.castShadow = true;
      g.add(m);
      return m;
    },
    still(geo, px = 0, py = 0, pz = 0) {
      c.still.push({ x, geo: geo.translate(px, py, pz).rotateY(s.yaw).translate(x, top, z) });
    },
    label(text, lx, y, lz) {
      LBL.add(text, W(lx, y, lz), { yaw: s.yaw, color: ZONE_COLOR[s.zone] });
    },
    tag(parent, text, px, py, pz, h = 0.05) {
      const m = tagSheet([{ text, pos: [px, py, pz], color: ZONE_COLOR[s.zone] }], h);
      parent.add(m);
      return m;
    }
  };
}

const tmpV = new THREE.Vector3();
/** 이름표(부모 g 의 자식)를 움직이는 물체 obj 곁으로 옮긴다 — 이름표는 돌지 않고 자리만 따라간다 */
export function follow(tag: THREE.Object3D, g: THREE.Object3D, obj: THREE.Object3D, dx = 0, dy = 0, dz = 0): void {
  obj.updateWorldMatrix(true, false);
  obj.getWorldPosition(tmpV);
  g.worldToLocal(tmpV);
  tag.position.set(tmpV.x + dx, tmpV.y + dy, tmpV.z + dz);
}

/** 켜고 끄는 작은 불 하나(빛을 내지는 않고 색만 바뀐다) */
export class Lamp {
  readonly mesh: THREE.Mesh;
  private m: THREE.MeshBasicMaterial;
  private on = false;
  constructor(parent: THREE.Object3D, r: number, x: number, y: number, z: number, private color = 0x5ee08a, private dark = 0x3a4048) {
    this.m = new THREE.MeshBasicMaterial({ color: dark });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), this.m);
    this.mesh.position.set(x, y, z);
    parent.add(this.mesh);
  }
  set(on: boolean, color = this.color): void {
    if (on === this.on && color === this.color) return;
    this.on = on;
    this.color = color;
    this.m.color.setHex(on ? color : this.dark);
  }
}

export function addRow(parent: HTMLElement, ...items: HTMLElement[]): HTMLElement {
  const r = el('div', 'mfr-row');
  r.append(...items);
  parent.appendChild(r);
  return r;
}

/** 글이 달라졌을 때만 바꾼다(누르는 도중 글 마디가 새로 생기지 않게) */
export function setText(e: HTMLElement | null, t: string): void {
  if (e && e.textContent !== t) e.textContent = t;
}
export function show(e: HTMLElement | null, on: boolean): void {
  if (e) e.style.display = on ? '' : 'none';
}

export interface Bar {
  set(k: number, text: string, color?: string): void;
}
/** 막대 계기: set(0~1, 글, 색). band = 표시 띠(0~1 두 끝) */
export function bar(parent: HTMLElement, label: string, band?: [number, number], bandColor = ''): Bar {
  const d = el('div', 'mfr-bar');
  const i = el('i');
  const b = el('b');
  d.append(i);
  if (band) {
    const u = el('u');
    Object.assign(u.style, { left: `${band[0] * 100}%`, width: `${(band[1] - band[0]) * 100}%` });
    if (bandColor) Object.assign(u.style, { background: bandColor, borderColor: bandColor });
    d.append(u);
  }
  d.append(b);
  parent.appendChild(d);
  return {
    set(k, text, color = 'rgba(224,138,60,.8)') {
      i.style.width = `${clamp01(k) * 100}%`;
      i.style.background = color;
      setText(b, text ? `${label} · ${text}` : label);
    }
  };
}

export interface Picks {
  set(i: number): void;
  buttons: HTMLButtonElement[];
  row: HTMLElement;
}
/** 여러 단추 가운데 하나 고르기. data-k = `${key}${번호}`. 고른 표시는 set 으로만 바꾼다 */
export function picks(parent: HTMLElement, key: string, items: readonly string[], active: number, onPick: (i: number) => void): Picks {
  const row = el('div', 'mfr-pick');
  row.setAttribute('role', 'group');
  const buttons = items.map((t, i) => btn(t, `${key}${i}`, () => onPick(i), ''));
  row.append(...buttons);
  const set = (i: number): void =>
    buttons.forEach((b, k) => {
      b.classList.toggle('sel', k === i);
      b.setAttribute('aria-pressed', String(k === i));
    });
  set(active);
  parent.appendChild(row);
  return { set, buttons, row };
}

// ───────── 카드 나누기 · 물음 · 누르고 있는 단추 ─────────

export interface SortCard {
  name: string;
  /** 쉬움에서 보이는 하는 일 */
  hint: string;
  bin: number;
}
/** 카드를 하나 고르고 칸을 눌러 넣기. 단추는 한 번만 짓고 update 로 상태만 바꾼다. data-k = card번호 · bin번호 */
export class Sorter {
  readonly root = el('div');
  private cards: HTMLButtonElement[];
  private hints: HTMLElement[];
  private bins: HTMLButtonElement[];
  private got: HTMLElement[];
  constructor(
    parent: HTMLElement,
    private list: readonly SortCard[],
    binText: readonly (readonly [string, string])[],
    onPick: (i: number) => void,
    onDrop: (bin: number) => void,
    three = false
  ) {
    const row = el('div', 'mfr-pick');
    this.hints = [];
    this.cards = list.map((q, i) => {
      const b = btn('', `card${i}`, () => onPick(i), '');
      const h = el('small', '', q.hint);
      b.append(el('span', '', q.name), h);
      this.hints.push(h);
      row.appendChild(b);
      return b;
    });
    const box = el('div', `mfr-bins${three ? ' three' : ''}`);
    this.got = [];
    this.bins = binText.map(([t, sub], k) => {
      const b = btn('', `bin${k}`, () => onDrop(k), '');
      const g = el('small');
      b.append(el('span', '', t), el('small', '', sub), g);
      this.got.push(g);
      box.appendChild(b);
      return b;
    });
    this.root.append(row, box);
    parent.appendChild(this.root);
  }
  update(easy: boolean, sel: number, put: readonly boolean[]): void {
    this.list.forEach((_, i) => {
      const b = this.cards[i]!;
      b.style.flex = easy ? '1 1 45%' : '1 1 30%';
      b.disabled = put[i]!;
      b.className = put[i] ? 'done' : i === sel ? 'sel' : '';
      show(this.hints[i]!, easy);
    });
    this.bins.forEach((b, k) => {
      b.classList.toggle('ready', sel >= 0);
      setText(this.got[k]!, this.list.filter((q, i) => put[i] && q.bin === k).map((q) => q.name).join(' · '));
    });
  }
}

export interface Ask {
  q: string;
  a: readonly string[];
  /** 맞는 답 번호(여럿일 수 있다) */
  ok: readonly number[];
  /** 답마다 알려 줄 말(맞는 답·틀린 답 모두) */
  why: readonly string[];
}
/** 앞의 답 n 개만 쓰고 rot 칸 돌려 놓는다(맞는 답이 늘 첫째에 있지 않게) */
export function turnAsk(q: Ask, n: number, rot: number): Ask {
  const ids = Array.from({ length: n }, (_, i) => (i + rot) % n);
  return { q: q.q, a: ids.map((i) => q.a[i]!), ok: ids.flatMap((i, k) => (q.ok.includes(i) ? [k] : [])), why: ids.map((i) => q.why[i]!) };
}
/** 물음 하나와 답 단추(가장 많은 답 수만큼 한 번만 짓는다). data-k = ans번호 */
export class Asker {
  readonly root = el('div');
  private head = el('p', 'mfr-tip');
  private buttons: HTMLButtonElement[];
  private texts: HTMLElement[];
  constructor(parent: HTMLElement, max: number, onPick: (i: number) => void) {
    const row = el('div', 'mfr-pick');
    this.texts = [];
    this.buttons = Array.from({ length: max }, (_, i) => {
      const b = btn('', `ans${i}`, () => onPick(i), '');
      b.style.flex = '1 1 45%';
      const s = el('span');
      b.appendChild(s);
      this.texts.push(s);
      row.appendChild(b);
      return b;
    });
    this.root.append(this.head, row);
    parent.appendChild(this.root);
    this.show(null);
  }
  /** good = 맞힌 답(초록 테), bad = 틀리게 고른 답 */
  show(q: Ask | null, good: readonly number[] = [], bad = -1): void {
    show(this.root, !!q);
    if (!q) return;
    setText(this.head, q.q);
    this.buttons.forEach((b, i) => {
      show(b, i < q.a.length);
      setText(this.texts[i]!, q.a[i] ?? '');
      b.className = good.includes(i) ? 'good' : i === bad ? 'bad' : '';
    });
  }
}

/** 누르고 있는 동안 움직이는 단추들. 떼는 신호는 창 전체에서 받는다(단추 밖에서 떼어도 멈춘다). 짧게 눌러도 조금은 움직인다 */
export class HoldPad {
  readonly root = el('div', 'mfr-pad');
  private down = new Map<string, number>();
  private buttons = new Map<string, HTMLButtonElement>();
  private off = (): void => {
    for (const b of this.buttons.values()) b.classList.remove('down');
    // 0 이하 = 떼었음(짧게 눌렀으면 0.12초를 채울 만큼 음수로 남긴다)
    for (const [k, t] of this.down) if (t > 0) this.down.set(k, Math.min(0, t - 0.12));
  };
  constructor(parent: HTMLElement, items: readonly (readonly [string, string] | null)[], onDown: () => void) {
    for (const it of items) {
      if (!it) {
        this.root.appendChild(el('span'));
        continue;
      }
      const [k, t] = it;
      const b = el('button', '', t);
      b.type = 'button';
      b.dataset.k = k;
      const press = (): void => {
        onDown();
        this.down.set(k, 1e-6);
        b.classList.add('down');
      };
      b.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        e.preventDefault();
        press();
      });
      b.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
          e.preventDefault();
          press();
        }
      });
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      this.buttons.set(k, b);
      this.root.appendChild(b);
    }
    parent.appendChild(this.root);
    for (const n of ['pointerup', 'pointercancel', 'blur', 'keyup'] as const) window.addEventListener(n, this.off);
  }
  /** 이번 걸음에 k 가 눌려 있나(누른 시간을 함께 센다) */
  step(dt: number): Set<string> {
    const on = new Set<string>();
    for (const [k, t] of [...this.down]) {
      if (t > 0) {
        on.add(k);
        this.down.set(k, t + dt);
      } else if (t < 0) {
        on.add(k);
        if (t + dt >= 0) this.down.delete(k);
        else this.down.set(k, t + dt);
      } else this.down.delete(k);
    }
    return on;
  }
  clear(): void {
    this.down.clear();
    for (const b of this.buttons.values()) b.classList.remove('down');
  }
  dispose(): void {
    this.clear();
    for (const n of ['pointerup', 'pointercancel', 'blur', 'keyup'] as const) window.removeEventListener(n, this.off);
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

/** 차례로 이어지는 짧은 움직임들. 비우면(clear) 끝맺지 않고 그만둔다 — 그 뒤 자리는 부른 쪽이 정한다 */
export class Moves {
  private list: { dur: number; f: (k: number) => void; then?: () => void }[] = [];
  private t = 0;
  get busy(): boolean {
    return this.list.length > 0;
  }
  /** dur 초 동안 f(0→1, 부드럽게)를 부르고 끝나면 then */
  add(dur: number, f: (k: number) => void, then?: () => void): this {
    this.list.push({ dur, f, then });
    return this;
  }
  clear(): void {
    this.list = [];
    this.t = 0;
  }
  step(dt: number): void {
    const m = this.list[0];
    if (!m) return;
    this.t += dt;
    const k = clamp01(this.t / m.dur);
    m.f(k * k * (3 - 2 * k));
    if (k >= 1) {
      this.list.shift();
      this.t = 0;
      m.then?.();
    }
  }
}

/** 다음에 누를 단추만 반짝이게 */
export function blinkOnly(all: (HTMLElement | null | undefined)[], on: HTMLElement | null | undefined): void {
  for (const b of all) b?.classList.toggle('mfr-blink', b === on);
}

/** 검증용 시간 배속과 상태 읽기(개발 중만 window.__mfire 로 열린다) */
export const DEV: { fast: number; report: Record<string, () => unknown> } = { fast: 1, report: {} };

/** 체험 하나의 뼈대. 자식은 build(조작 칸)·reset(처음 상태)·demoSteps·tick 을 채운다 */
export abstract class Lab {
  easy = true;
  open = false;
  res: Result | null = null;
  /** 다 끝냈나(성공 글이 떠 있다) */
  protected done = false;
  private doneText = '';
  /** 시범이 채운 상태가 남아 있나(시범이 끝난 뒤 사람이 아직 손대지 않았다) */
  private shown = false;
  readonly script = new Script();
  /** easy·normal 이 없으면 쉬움/보통 고르기를 두지 않는다(보기만 하는 전시대) */
  constructor(
    readonly f: Frame,
    readonly st: StationText,
    readonly lv: { how: string; easy?: string; normal?: string }
  ) {}
  /** 조작 칸(단추는 여기서 한 번만 짓는다) */
  protected abstract build(p: ExpPanel, x: ExperienceCtx): void;
  /** 처음 상태로(열 때·쉬움/보통 바꿀 때·처음부터·닫을 때) */
  protected abstract reset(): void;
  protected abstract demoSteps(): [number, () => void][];
  /** 늘 부른다(창이 닫혀 있어도). dt 는 0.02 초를 넘지 않는다 */
  abstract tick(dt: number, t: number): void;

  /** 누르면 설명이 나오는 보기 전시대인가(쉬움/보통이 없는 곳) */
  protected reads(): boolean {
    return !this.lv.easy;
  }
  /** 사람의 조작 하나. after = 다 끝낸 뒤에도 할 수 있는 조작 */
  protected act(f: () => void, after = false): void {
    if (this.script.on || this.shown) {
      // 시범이 채운 것은 비우고 처음 상태에서 이 조작을 한다. 처음 상태라 안 되는 조작이면 까닭 대신 「처음부터」라고만 알린다
      // 차례를 다 부른 뒤에도 마지막 움직임이 남아 있으면 아직 시범 중이다
      const cut = this.script.on || (!this.reads() && !this.done);
      this.restart();
      f();
      // 보기만 하는 전시대는 고른 것의 설명을 남긴다
      const said = this.reads() ? (this.res?.el.textContent ?? '') : '';
      if (!this.done && (cut || !said)) this.res?.set('info', [cut ? UI.cut : UI.clean, said].filter(Boolean).join(' '));
      return;
    }
    if (this.done && !after) {
      this.res?.set('ok', `${this.doneText} ${UI.again}`);
      return;
    }
    f();
  }
  protected finish(text: string): void {
    this.done = true;
    this.doneText = text;
    this.res?.set('ok', text);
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
    this.done = false;
    this.shown = false;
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
        this.done = false;
        // 창에 같은 제목이 있으니, 받침 앞의 큰 제목은 체험하는 동안 숨긴다(화면 아래에서 반쯤 잘려 보이지 않게)
        this.titles(false);
        this.shown = false;
        if (this.lv.easy && this.lv.normal)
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
            this.shown = true;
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
        this.done = false;
        this.shown = false;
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
    TITLES.add(t.title, [s.pos[0] + fx * (s.half[1] + 0.03), f.top - Math.min(0.22, f.top / 2), s.pos[1] + fz * (s.half[1] + 0.03)], { yaw: s.yaw, color });
  }
  private titles(on: boolean): void {
    const m = this.f.c.kit.root.getObjectByName('mfire:titles');
    if (m) m.visible = on;
  }
  /** 창을 닫을 때 DOM 손잡이를 놓는다 */
  protected closed(): void {}
}
