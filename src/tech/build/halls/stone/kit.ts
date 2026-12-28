// 전시대 도우미 — 받침 위 좌표계(frameOf), 움직이는 덩어리(solid), 이름표 모으기(LBL), 막대 계기(bar), 여럿 가운데 고르기(picks), 물음(Asker),
// 할 일 목록(Todo), 시간표 시범(Script), 체험 창 뼈대(Lab: 쉬움/보통 · 결과 줄 · 할 일 말풍선 · 물음 · 시범 · 처음부터).
//
// 단추 약속: 단추는 build 때 한 번만 짓고, 그 뒤에는 글과 상태만 바꾼다(누르고 있는 단추가 사라져 클릭이 없어지지 않게).
// 조작 약속: 사람의 조작은 모두 Lab.act 로 감싼다 — 시범 중이거나 시범이 끝난 모습이면 처음 상태로 되돌린 뒤 그 조작을 하고 멈춘 까닭을 남긴다.
//   다 끝낸 뒤면 끝낸 글과 함께 「처음부터」를 알려 준다(after 를 준 조작은 끝낸 뒤에도 된다).
// 쉬움 = 다음에 할 일을 말풍선과 반짝임으로(hint), 할 일을 다 하면 성공. 보통 = 안내 없이 같은 일을 한 뒤 물음에 답하면 성공.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { noteEl } from '../../../shared/note';
import { type Ctx, type Result, type View, TagBag, Exp, fitView, infoInto, plinthFor, el, btn, resultLine, clamp01, tagSheet, forceLegend, ZONE_COLOR, ZONE_GLOW } from './common';
import { UI, type StationText } from './data';
import type { Slot } from './zone';
import type { V3 } from './mech';

/** 모형 이름표(작은 글자) — 전시대가 모으고 index.ts 가 한 판(그리기 호출 1)으로 */
export const LBL = new TagBag(0.046);
/** 전시대 제목 이름표 */
export const TITLES = new TagBag(0.095);

/** 받침 위 좌표계: 로컬 x = 보는 사람의 오른쪽, 로컬 z = 보는 사람 쪽(통로), y = 받침 윗면에서 위로 */
export interface Frame {
  c: Ctx;
  slot: Slot;
  g: THREE.Group;
  top: number;
  W(lx: number, y: number, lz: number): V3;
  /** 색칠한 채 움직이지 않는 덩어리(관 전체가 한 판으로 합쳐진다). 넘긴 기하는 이 함수가 가져간다 */
  still(geo: THREE.BufferGeometry): void;
  /** 움직이거나 숨기는 덩어리(꼭짓점 색 재질) */
  solid(geo: THREE.BufferGeometry, x?: number, y?: number, z?: number): THREE.Mesh;
  /** 서 있는 부품의 이름표 */
  label(text: string, lx: number, y: number, lz: number): void;
  /** 이름표 여럿을 한 판으로(그리기 호출 1, 부모의 자식 — 켜고 끄거나 움직이는 것) */
  tags(parent: THREE.Object3D, list: readonly (readonly [string, number, number, number])[], h?: number): THREE.Mesh;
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
  const W = (lx: number, y: number, lz: number): V3 => [x + lx * fz + lz * fx, top + y, z - lx * fx + lz * fz];
  return {
    c,
    slot: s,
    g,
    top,
    W,
    still(geo) {
      c.painted.push(geo.rotateY(s.yaw).translate(x, top, z));
    },
    solid(geo, px = 0, py = 0, pz = 0) {
      const m = new THREE.Mesh(geo, c.M.vc);
      m.position.set(px, py, pz);
      g.add(m);
      return m;
    },
    label(text, lx, y, lz) {
      LBL.add(text, W(lx, y, lz), { yaw: s.yaw, color: ZONE_COLOR[s.zone] });
    },
    tags(parent, list, h = 0.046) {
      const m = tagSheet(list.map(([text, px, py, pz]) => ({ text, pos: [px, py, pz] as V3, color: ZONE_COLOR[s.zone] })), h);
      parent.add(m);
      return m;
    }
  };
}

export function addRow(parent: HTMLElement, ...items: HTMLElement[]): HTMLElement {
  const r = el('div', 'stn-row');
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
  root: HTMLElement;
  set(k: number, text: string, color?: string): void;
}
/** 막대 계기: set(0~1, 글, 색). mark = 표시 줄 자리(0~1) */
export function bar(parent: HTMLElement, label: string, mark = -1): Bar {
  const d = el('div', 'stn-bar');
  const i = el('i');
  const b = el('b');
  d.append(i);
  if (mark >= 0) {
    const u = el('u');
    u.style.left = `${mark * 100}%`;
    d.append(u);
  }
  d.append(b);
  parent.appendChild(d);
  return {
    root: d,
    set(k, text, color = 'rgba(224,150,60,.8)') {
      i.style.width = `${clamp01(k) * 100}%`;
      i.style.background = color;
      setText(b, label && text ? `${label} · ${text}` : label || text);
    }
  };
}

export interface Picks {
  set(i: number): void;
  buttons: HTMLButtonElement[];
  root: HTMLElement;
}
/** 여러 단추 가운데 하나 고르기. data-k = `${key}${번호}`. 고른 표시는 set 으로만 바꾼다. head = 묶음 위 작은 제목 */
export function picks(parent: HTMLElement, key: string, items: readonly string[], onPick: (i: number) => void, head = ''): Picks {
  const root = el('div');
  if (head) root.appendChild(el('p', 'stn-sec', head));
  const row = el('div', 'stn-pick');
  row.setAttribute('role', 'group');
  if (head) row.setAttribute('aria-label', head);
  const buttons = items.map((t, i) => btn(t, `${key}${i}`, () => onPick(i), ''));
  row.append(...buttons);
  root.appendChild(row);
  const set = (i: number): void =>
    buttons.forEach((b, k) => {
      b.classList.toggle('sel', k === i);
      b.setAttribute('aria-pressed', String(k === i));
    });
  set(-1);
  parent.appendChild(root);
  return { set, buttons, root };
}

// ───────── 물음 ─────────

export interface Ask {
  q: string;
  a: readonly string[];
  ok: number;
  /** 답마다 알려 줄 말(맞는 답·틀린 답 모두) */
  why: readonly string[];
}
/** 물음 여럿을 차례로 푼다. 답 단추는 가장 많은 답 수만큼 한 번만 짓는다(data-k = ans번호) */
export class Asker {
  i = 0;
  private bad = -1;
  private root: HTMLElement | null = null;
  private head: HTMLElement | null = null;
  private buttons: HTMLButtonElement[] = [];
  constructor(readonly list: readonly Ask[]) {}
  mount(parent: HTMLElement, onPick: (i: number) => void): void {
    this.root = el('div');
    this.head = el('p', 'stn-tip');
    const row = el('div', 'stn-pick');
    this.buttons = Array.from({ length: Math.max(0, ...this.list.map((q) => q.a.length)) }, (_, i) => {
      const b = btn('', `ans${i}`, () => onPick(i), '');
      b.style.flex = '1 1 100%';
      row.appendChild(b);
      return b;
    });
    this.root.append(this.head, row);
    parent.appendChild(this.root);
    this.view(false);
  }
  reset(): void {
    this.i = 0;
    this.bad = -1;
  }
  get over(): boolean {
    return this.i >= this.list.length;
  }
  /** 답을 고른다. 맞으면 다음 물음으로 넘어간다 */
  pick(a: number): { ok: boolean; why: string } {
    const q = this.list[this.i]!;
    const ok = a === q.ok;
    this.bad = ok ? -1 : a;
    if (ok) this.i++;
    return { ok, why: q.why[a]! };
  }
  view(on: boolean): void {
    const q = on ? this.list[this.i] : undefined;
    show(this.root, !!q);
    if (!q) return;
    setText(this.head, q.q);
    this.buttons.forEach((b, i) => {
      show(b, i < q.a.length);
      setText(b, q.a[i] ?? '');
      b.className = i === this.bad ? 'bad' : '';
    });
  }
}

/** 할 일 목록(해낸 것에 표시) */
export class Todo {
  readonly root = el('ul', 'stn-list');
  private items: HTMLElement[];
  constructor(parent: HTMLElement, texts: readonly string[]) {
    this.items = texts.map((t) => {
      const li = el('li', '', t);
      this.root.appendChild(li);
      return li;
    });
    parent.appendChild(this.root);
  }
  set(on: readonly boolean[]): void {
    this.items.forEach((li, i) => li.classList.toggle('on', !!on[i]));
  }
}

/** 정해진 차례(시범 보기)를 시간에 맞춰 한 번씩 부른다 */
export class Script {
  private t = -1;
  private i = 0;
  private steps: Step[] = [];
  start(steps: Step[]): void {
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
  /** 아직 하지 않은 걸음이 남아 있나(걸음을 하는 도중에 물어도 맞다) */
  get left(): boolean {
    return this.t >= 0 && this.i < this.steps.length;
  }
  update(dt: number): void {
    if (this.t < 0) return;
    this.t += dt;
    while (this.t >= 0 && this.i < this.steps.length && this.t >= this.steps[this.i]![0]) this.steps[this.i++]![1]();
    if (this.t >= 0 && this.i >= this.steps.length) this.t = -1;
  }
}
/** [시각(초), 할 일] */
export type Step = [number, () => void];

/** 검증용 시간 배속과 상태 읽기(개발 중만 window.__stone 으로 열린다) */
export const DEV: { fast: number; report: Record<string, () => unknown> } = { fast: 1, report: {} };

export interface MountOpts {
  /** 보는 거리 · 받침 윗면에서 눈높이 · 보는 높이 */
  dist?: number;
  h?: number;
  look?: number;
  /** 보는 자리를 오른쪽(+)으로 옮김(모형의 가운데를 맞추는 데만 — 오른쪽 창을 비키는 일은 박물관 틀이 한다) */
  lookX?: number;
  /** 눈만 옆으로 */
  side?: number;
  bubbleY?: number;
  /** 좁은 화면에서 더 멀리(곱) */
  wide?: number;
  notes?: readonly string[];
  /** 힘의 색 풀이 */
  legend?: readonly ('push' | 'pull' | 'load')[];
  /** 전용 장면(★) */
  scene?: { group: THREE.Object3D; view: () => View; orbit: [number, number] };
}

/** 체험마다의 안내 글과 물음(labs.ts) */
export interface LabText {
  how: string;
  easy: string;
  normal: string;
  asks?: readonly Ask[];
  /** 물음까지 다 맞혔을 때 */
  okAsk?: string;
}
/** 쉬움의 다음 할 일: 글과 반짝일 단추 */
export type Hint = [string, ...(HTMLElement | undefined)[]];

/** 체험 하나의 뼈대. 자식은 build(조작 칸)·reset(처음 상태)·sync·hint·demoSteps·tick 을 채운다 */
export abstract class Lab {
  easy = true;
  open = false;
  res: Result | null = null;
  /** 다 끝냈나(성공 글이 떠 있다) */
  protected done = false;
  private doneText = '';
  private demoed = false;
  /** 시범이 다 끝난 뒤에 붙일 「끝났어요」 가 남아 있나 */
  private owed = false;
  /** 보통: 할 일을 다 해서 물음을 풀 때 */
  private asking = false;
  private asker: Asker;
  private tip: HTMLElement | null = null;
  private help: HTMLElement | null = null;
  private lit: HTMLElement[] = [];
  protected x: ExperienceCtx | null = null;
  readonly script = new Script();
  constructor(
    readonly f: Frame,
    readonly st: StationText,
    readonly lv: LabText
  ) {
    this.asker = new Asker(lv.asks ?? []);
  }
  /** 조작 칸(단추는 여기서 한 번만 짓는다) */
  protected abstract build(b: HTMLElement, p: ExpPanel): void;
  /** 처음 상태로(열 때·쉬움/보통 바꿀 때·처음부터·닫을 때) */
  protected abstract reset(): void;
  /** 조작 칸의 글·상태를 지금 값에 맞춘다. 창이 닫혀 있으면 부르지 않는다 */
  protected abstract sync(): void;
  /** 쉬움에서 다음에 할 일(없으면 null) */
  protected abstract hint(): Hint | null;
  protected abstract demoSteps(): Step[];
  /** 늘 부른다(창이 닫혀 있어도). dt 는 0.02 초를 넘지 않는다 */
  abstract tick(dt: number, t: number): void;

  /** 시범을 보는 중이거나 시범이 만든 모습이 남아 있나 */
  protected get showing(): boolean {
    return this.demoed;
  }
  protected info(t: string): void {
    this.res?.set('info', t);
  }
  protected bad(t: string): void {
    this.res?.set('bad', t);
  }
  /** 조작 칸·말풍선·반짝임을 지금 상태로 */
  protected refresh(): void {
    if (!this.open) return;
    this.sync();
    this.asker.view(this.asking && !this.done && !this.demoed);
    const h = this.easy && !this.done && !this.demoed ? this.hint() : null;
    setText(this.tip, h ? h[0] : '');
    const on = h ? (h.slice(1).filter(Boolean) as HTMLElement[]) : [];
    for (const e of this.lit) if (!on.includes(e)) e.classList.remove('stn-blink');
    for (const e of on) e.classList.add('stn-blink');
    this.lit = on;
    show(this.help, !this.done);
  }
  /**
   * 사람의 조작 하나. after = 다 끝낸 뒤에도 할 수 있는 조작.
   * undo = 시범에 끼어들었을 때는 처음으로 되돌리기만 한다 — 단추에 적힌 뜻이 시범의 모습에서만 맞는 것(「짐 내리기」, 뒤 물음의 답, 뒤 단계의 고르기).
   */
  protected act(f: () => void, after = false, undo = false): void {
    if (this.demoed) {
      const on = this.playing;
      this.restart();
      if (!undo) f();
      // 시범을 멈춘 까닭을 남긴다: 그 조작이 글을 남기지 않았으면 새로 쓰고, 제 글을 썼으면 그 앞에 붙인다
      const k = this.res?.kind();
      if (k === '') this.info(on ? UI.demoCut : UI.demoGone);
      else if (k === 'info' || k === 'bad') this.res!.set(k, `${on ? UI.demoCutShort : UI.demoGoneShort} ${this.res!.el.textContent}`);
    } else if (this.done && !after) this.res?.set('ok', `${this.doneText} ${UI.again}`);
    else f();
    this.refresh();
  }
  private answer(i: number): void {
    // 시범의 모습에서는 물음이 보이지 않는다
    if (this.demoed || this.done || !this.asking) return;
    const r = this.asker.pick(i);
    if (this.asker.over) this.finish(`${r.why} ${this.lv.okAsk ?? ''}`.trim());
    else this.res?.set(r.ok ? 'info' : 'bad', r.why);
    this.refresh();
  }
  /** 할 일을 다 했다: 쉬움과 시범은 여기서 끝, 보통은 물음으로 이어진다 */
  protected complete(text: string): void {
    if (this.easy || this.demoed || !this.asker.list.length) return this.finish(text);
    if (this.asking) return this.info(text);
    this.asking = true;
    this.info(`${text} ${UI.askNow}`);
  }
  private finish(text: string): void {
    if (this.demoed) {
      // 시범이 할 걸음이 남아 있으면 아직 「끝났어요」 라고 하지 않는다
      this.owed = this.script.left;
      this.info(this.owed ? text : `${text} ${UI.demoEnd}`);
      return;
    }
    this.done = true;
    this.doneText = text;
    this.res?.set('ok', text);
  }
  update(dt0: number, t: number): void {
    // 멀리 있는 진열은 멈춰 둔다(보는 사람이 다가오면 이어서 움직인다)
    if (!this.open && this.f.c.kit.camera.position.distanceTo(this.f.g.position) > 14) return;
    const dt = Math.min(dt0, 0.1) * DEV.fast;
    // 배속일 때도 한 걸음은 작게(움직임 계산이 튀지 않게)
    const n = Math.max(1, Math.ceil(dt / 0.02));
    for (let i = 0; i < n; i++) {
      if (this.script.on) {
        this.script.update(dt / n);
        this.refresh();
      }
      // 끝낸 글이 먼저 나온 시범은 남은 걸음까지 마친 뒤에 「끝났어요」 를 붙인다
      if (this.owed && !this.script.on) {
        this.owed = false;
        this.info(`${this.res?.el.textContent ?? ''} ${UI.demoEnd}`.trim());
      }
      this.tick(dt / n, t);
    }
  }
  /** 시범이 아직 끝나지 않았나(걸음이 남았거나 「끝났어요」 를 아직 말하지 않았다) */
  private get playing(): boolean {
    return this.demoed && !(this.res?.el.textContent ?? '').endsWith(UI.demoEnd);
  }
  /** 「처음부터」와 쉬움/보통 바꾸기: 시범 도중이었으면 멈춘 까닭을 남긴다 */
  private again(): void {
    const on = this.playing;
    this.restart();
    if (on) this.info(UI.demoCut);
  }
  /** 처음 상태로 */
  protected restart(): void {
    this.script.stop();
    this.demoed = this.owed = this.done = this.asking = false;
    this.asker.reset();
    this.res?.set('', '');
    this.reset();
    this.refresh();
  }
  /** 전시대를 단다 */
  mount(o: MountOpts = {}): void {
    const { f, st: t } = this;
    const s = f.slot;
    const fx = Math.sin(s.yaw);
    const fz = Math.cos(s.yaw);
    const roomView = (): View => {
      // 좁은 화면에서는 창이 아래에 있으므로 옆으로 옮기지 않는다
      const lx = window.innerWidth / Math.max(1, window.innerHeight) < 0.9 ? 0 : (o.lookX ?? 0);
      const sx = lx + (o.side ?? 0);
      const D = o.dist ?? 2.8;
      return fitView(
        {
          pos: [s.pos[0] + fx * D + sx * fz, f.top + (o.h ?? 0.95), s.pos[1] + fz * D - sx * fx],
          target: [s.pos[0] + lx * fz, f.top + (o.look ?? 0.4), s.pos[1] - lx * fx]
        },
        o.wide
      );
    };
    const color = ZONE_COLOR[s.zone];
    const exp = new Exp({
      title: t.title,
      line: t.line,
      desc: t.desc,
      view: o.scene?.view ?? roomView,
      orbit: o.scene?.orbit ?? [0.9, 6],
      scene: o.scene?.group,
      build: (x, p) => {
        this.open = true;
        this.easy = true;
        this.x = x;
        // 창에 같은 제목이 있으니 받침 앞의 큰 제목은 체험하는 동안 숨긴다(화면 아래에서 반쯤 잘려 보이지 않게)
        this.titles(false);
        const b = p.body;
        this.help = el('p', 'mk-exp-note', this.lv.easy);
        p.choices([...UI.levels], (i) => {
          this.easy = i === 0;
          setText(this.help, this.easy ? this.lv.easy : this.lv.normal);
          this.again();
        });
        this.tip = el('p', 'stn-tip');
        b.append(el('p', '', this.lv.how), this.help, this.tip);
        this.build(b, p);
        this.asker.mount(b, (i) => this.answer(i));
        this.res = resultLine(b);
        addRow(
          b,
          btn(UI.demo, 'demo', () => {
            this.restart();
            this.demoed = true;
            this.script.start(this.demoSteps());
            this.info(UI.demoOn);
            this.refresh();
          }),
          btn(UI.reset, 'reset', () => this.again())
        );
        if (o.legend) forceLegend(b, o.legend);
        const n = el('p', 'mk-exp-note');
        for (const k of o.notes ?? ['simple', 'size']) n.append(noteEl(k), ' ');
        b.appendChild(n);
        this.restart();
      },
      after: (_x, p) => {
        this.extra(p.body);
        infoInto(p, t, color);
      },
      exit: () => {
        this.open = false;
        this.easy = true;
        this.titles(true);
        this.res = this.tip = this.help = null;
        this.x = null;
        this.lit = [];
        this.restart();
        this.closed();
      }
    });
    f.c.kit.station({
      id: t.id,
      title: t.title,
      pos: [s.pos[0] + fx * (s.half[1] + 0.25), s.pos[1] + fz * (s.half[1] + 0.25)],
      object: new THREE.Group(),
      pedestal: 'none',
      collide: 0,
      spot: false,
      reach: 2.6,
      bubbleY: o.bubbleY ?? 2.4,
      verb: t.verb,
      experience: exp
    });
    this.reset(); // 닫혀 있을 때의 진열 모습을 처음부터 맞춘다
    this.tick(0, 0); // 멀리 있어 아직 움직이지 않는 동안에도 제자리에 놓여 있게
    // 전용 장면은 관 안 마당에 제목을 따로 단다
    if (!o.scene) TITLES.add(t.title, [s.pos[0] + fx * (s.half[1] + 0.03), f.top - Math.min(0.22, f.top / 2), s.pos[1] + fz * (s.half[1] + 0.03)], { yaw: s.yaw, color });
  }
  private titles(on: boolean): void {
    const m = this.f.c.kit.root.getObjectByName('st:titles');
    if (m) m.visible = on;
  }
  /** 설명 글과 여섯 물음 사이에 더 붙일 것(카드) */
  protected extra(_b: HTMLElement): void {}
  /** 창을 닫을 때 DOM 손잡이를 놓는다 */
  protected closed(): void {}
}

/** 짧은 카드 글 묶음 */
export function cards(parent: HTMLElement, list: readonly (readonly [string, string])[]): void {
  for (const [t, text] of list) {
    const d = el('p', 'tm-six-also');
    d.append(el('b', '', `${t} `), el('span', '', text));
    parent.appendChild(d);
  }
}
