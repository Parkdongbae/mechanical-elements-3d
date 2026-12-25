// 전시대 도우미 — 받침 위 좌표계(frameOf), 움직이는 덩어리(solid), 이름표 모으기(LBL), 체험 창 뼈대(Lab: 쉬움/보통 · 결과 줄 · 시범 · 처음부터),
// 막대 계기(bar), 여럿 가운데 고르기(picks), 시간표 시범(Script).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { noteEl } from '../../../shared/note';
import { type Ctx, TagBag, Exp, addStation, infoInto, plinthFor, slotView, el, btn, resultLine, levelRow, ZONE_COLOR, ZONE_GLOW } from './common';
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
  const r = el('div', 'at-row');
  r.append(...items);
  parent.appendChild(r);
  return r;
}

export interface Bar {
  el: HTMLElement;
  set(k: number, text: string, color?: string): void;
}
/** 막대 계기: set(0~1, 글, 색) */
export function bar(parent: HTMLElement, label: string): Bar {
  const d = el('div', 'at-bar');
  const i = el('i');
  const b = el('b');
  d.append(i, b);
  parent.appendChild(d);
  return {
    el: d,
    set(k, text, color = 'rgba(47,165,147,.75)') {
      i.style.width = `${Math.max(0, Math.min(1, k)) * 100}%`;
      i.style.background = color;
      b.textContent = `${label} · ${text}`;
    }
  };
}

/** 여러 단추 가운데 하나 고르기. data-k = `${key}${번호}` */
export function picks(parent: HTMLElement, key: string, items: readonly string[], active: number, onPick: (i: number) => void): { set(i: number): void; buttons: HTMLButtonElement[] } {
  const row = el('div', 'at-pick');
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

/** 검증용 시간 배속과 상태 읽기(개발 중만 window.__auto 으로 열린다) */
export const DEV: { fast: number; report: Record<string, () => unknown> } = { fast: 1, report: {} };

/** 체험 하나의 뼈대. 자식은 build(조작 칸)·reset(처음 상태)·demoSteps·tick 을 채운다 */
export abstract class Lab {
  easy = true;
  open = false;
  res: ReturnType<typeof resultLine> | null = null;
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
  /** 늘 부른다(창이 닫혀 있어도) */
  abstract tick(dt: number, t: number): void;

  /** 사람이 조작하면 시범을 멈춘다 */
  hand(): void {
    this.script.stop();
  }
  update(dt0: number, t: number): void {
    // 멀리 있는 진열은 멈춰 둔다(보는 사람이 다가오면 이어서 움직인다)
    if (!this.open && this.f.c.kit.camera.position.distanceTo(this.f.g.position) > 15) return;
    const dt = Math.min(dt0, 0.05) * DEV.fast;
    // 배속일 때도 한 걸음은 작게(움직임 계산이 튀지 않게)
    const n = Math.max(1, Math.ceil(dt / 0.05));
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
  /** 전시대를 단다 */
  mount(o: { dist?: number; h?: number; notes?: string[]; look?: number; bubbleY?: number; side?: number } = {}): void {
    const { f, st: t } = this;
    const s = f.slot;
    const v = slotView(s, f.top, o.dist ?? 2.6, o.h ?? 0.95);
    v.target[1] = f.top + (o.look ?? 0.5);
    // side: 보는 자리를 오른쪽(+)으로 옮김
    v.pos[0] += (o.side ?? 0) * Math.cos(s.yaw);
    v.pos[2] -= (o.side ?? 0) * Math.sin(s.yaw);
    const color = ZONE_COLOR[s.zone];
    const exp = new Exp({
      title: t.title,
      line: t.line,
      desc: t.desc,
      view: v,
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
    TITLES.add(t.title, [s.pos[0] + fx * (s.half[1] + 0.03), f.top - 0.22, s.pos[1] + fz * (s.half[1] + 0.03)], { yaw: s.yaw, color });
  }
  private titles(on: boolean): void {
    const m = this.f.c.kit.root.getObjectByName('auto:titles');
    if (m) m.visible = on;
  }
  /** 창을 닫을 때 DOM 손잡이를 놓는다 */
  protected closed(): void {}
}

/** 소수 한 자리(끝 0 은 뺌) */
export const n1 = (v: number): string => String(Math.round(v * 10) / 10);
