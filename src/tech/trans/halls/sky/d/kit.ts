// 넷째 구역(d/) 전시대 공통 도우미 — 받침 위 틀 잡기, 전시대 등록, 카드 차례 놓기, 개발용 상태 창구, 이 구역 전용 창 꾸밈(sk-card·sk-slot).
// 이 파일은 d/ 안의 새 파일이라 주인 파일(common.ts)은 건드리지 않는다.

import * as THREE from 'three';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Ctx, el, plinthFor, ZONE_GLOW } from '../common';
import { UI } from '../data';
import type { Slot } from '../zone';

/** 받침 위 틀: root(움직이는 것, 자리·방향 따라감) · fixed(움직이지 않는 것, c.statics 에 들어가 구역이 합침) · W(지역 좌표 → 세계 좌표) */
export interface Base {
  top: number;
  root: THREE.Group;
  fixed: THREE.Group;
  fx: number;
  fz: number;
  W(lx: number, ly: number, lz: number): [number, number, number];
}

export function base(c: Ctx, s: Slot): Base {
  const top = plinthFor(c, s, c.M[ZONE_GLOW[s.zone]]);
  const [x, z] = s.pos;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const root = new THREE.Group();
  root.position.set(x, top, z);
  root.rotation.y = s.yaw;
  c.kit.root.add(root);
  const fixed = new THREE.Group();
  fixed.position.set(x, top, z);
  fixed.rotation.y = s.yaw;
  c.statics.add(fixed);
  return { top, root, fixed, fx, fz, W: (lx, ly, lz) => [x + lx * fz + lz * fx, top + ly, z - lx * fx + lz * fz] };
}

/** 전시대 하나를 등록한다(id 는 slot.id) */
export function register(c: Ctx, s: Slot, b: Base, o: { title: string; desc: string[]; exp: import('../../../../../musk/types').Experience; bubble?: number }): void {
  c.kit.station({
    id: s.id,
    title: o.title,
    pos: [s.pos[0] + b.fx * 1.25, s.pos[1] + b.fz * 1.25],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 2.6,
    bubbleY: b.top + (o.bubble ?? 1.9),
    verb: UI.look,
    experience: o.exp,
    desc: o.desc
  });
}

/** 개발 모드에서만: window.__skyXxx = { state } (검증 스크립트의 jeval 이 읽는다) */
export function devState(name: string, state: () => unknown): void {
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>)[name] = { state };
}

/** 만든 메시를 한 재질로 합칠 때 쓰는 작은 도우미: 지오메트리를 옮겨 메시로 */
export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}

/** 번호 순서를 섞는다(같은 순서가 매번 나오게 시드 고정) */
export function shuffled(n: number, seed: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  let s = seed >>> 0 || 1;
  for (let i = n - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const DCSS = `
.sk-pool,.sk-slots{display:flex;flex-direction:column;gap:5px;margin:6px 0}
.sk-card,.sk-slot{min-height:40px;padding:6px 10px;border-radius:10px;border:1px solid rgba(154,138,216,.7);background:rgba(154,138,216,.14);color:inherit;font-weight:800;font-size:13px;line-height:1.4;cursor:pointer;text-align:left;font-family:inherit}
.sk-card[disabled]{opacity:.32;cursor:default}
.sk-card.sk-on{background:rgba(110,200,140,.4);border-color:rgba(110,200,140,.95)}
.sk-card.sk-on::before{content:"✓ "}
.sk-slot{border-style:dashed;min-height:38px}
.sk-slot.on{border-style:solid;background:rgba(154,138,216,.38)}
.sk-slot.bad{border-color:#ff6a50;background:rgba(220,70,50,.28)}
.sk-slot.good{border-color:rgba(110,210,140,.9);background:rgba(60,160,90,.3)}
.sk-sec2{margin:8px 0 2px;font-size:12.5px;font-weight:800;opacity:.85}
.sk-pair{display:grid;grid-template-columns:1fr;gap:3px;align-items:center;margin:6px 0;font-weight:800;font-size:13px}
.sk-pair>div{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}
.sk-pair select{min-height:36px;border-radius:9px;border:1px solid rgba(154,138,216,.7);background:rgba(154,138,216,.12);color:inherit;font:inherit;font-size:12.5px;padding:2px 6px;width:100%}
.sk-pair select option{color:#111}
.sk-pair.bad select{border-color:#ff6a50}
.sk-compass{position:relative;width:96px;height:96px;margin:6px auto;border-radius:50%;border:2px solid rgba(154,138,216,.8);background:rgba(154,138,216,.1)}
.sk-compass i{position:absolute;left:50%;top:50%;width:6px;height:40px;margin-left:-3px;margin-top:-40px;background:linear-gradient(#ffc040 55%,#b48cff 55%);border-radius:3px;transform-origin:50% 100%}
.sk-compass b{position:absolute;left:50%;top:2px;transform:translateX(-50%);font-size:11px;opacity:.75}
.sk-twin{display:flex;gap:10px;align-items:center;justify-content:center}
.sk-twin .sk-live{margin:0}
`;
let dOn = false;
export function ensureDCss(): void {
  if (dOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.skyd = '1';
  s.textContent = DCSS;
  document.head.appendChild(s);
  dOn = true;
}

export interface CardRow {
  /** 놓은 카드의 번호(칸 차례대로, 빈 칸은 -1) */
  placed(): number[];
  /** 칸마다 쓰는 글(쉬움 힌트)을 바꾼다 */
  hints(f: ((slot: number) => string) | null): void;
  /** 칸의 맞고 틀림을 칠한다(null 은 지움) */
  mark(marks: (boolean | null)[]): void;
  /** 직접 채우기(시범용) */
  put(slot: number, card: number): void;
  reset(): void;
}

/** 카드 차례 놓기: 카드를 누르면 비어 있는 첫 칸에 들어가고, 칸을 누르면 카드가 돌아와요 */
export function cardRow(p: ExpPanel, o: { cards: string[]; order: number[]; poolLabel: string; slotLabel: string; onChange: () => void }): CardRow {
  const n = o.cards.length;
  p.body.appendChild(el('div', 'sk-sec2', o.poolLabel));
  const pool = el('div', 'sk-pool');
  p.body.appendChild(pool);
  p.body.appendChild(el('div', 'sk-sec2', o.slotLabel));
  const slotsEl = el('div', 'sk-slots');
  p.body.appendChild(slotsEl);
  const slots: number[] = Array(n).fill(-1);
  let hintF: ((slot: number) => string) | null = null;
  const cardBtns: HTMLButtonElement[] = [];
  const slotBtns: HTMLButtonElement[] = [];
  const paint = (): void => {
    cardBtns.forEach((b, ci) => (b.disabled = slots.includes(ci)));
    slotBtns.forEach((b, si) => {
      const ci = slots[si]!;
      b.classList.toggle('on', ci >= 0);
      const hint = hintF ? hintF(si) : '';
      b.textContent = ci >= 0 ? `${si + 1}. ${o.cards[ci]}` : `${si + 1}. ${hint}`;
    });
  };
  for (const ci of o.order) {
    const b = el('button', 'sk-card', o.cards[ci]);
    b.type = 'button';
    b.addEventListener('click', () => {
      const k = slots.indexOf(-1);
      if (k < 0) return;
      slots[k] = ci;
      row.mark([]);
      paint();
      o.onChange();
    });
    cardBtns[ci] = b;
    pool.appendChild(b);
  }
  for (let si = 0; si < n; si++) {
    const b = el('button', 'sk-slot');
    b.type = 'button';
    b.addEventListener('click', () => {
      if (slots[si]! < 0) return;
      slots[si] = -1;
      row.mark([]);
      paint();
      o.onChange();
    });
    slotBtns.push(b);
    slotsEl.appendChild(b);
  }
  const row: CardRow = {
    placed: () => slots.slice(),
    hints(f) {
      hintF = f;
      paint();
    },
    mark(marks) {
      slotBtns.forEach((b, i) => {
        b.classList.toggle('good', marks[i] === true);
        b.classList.toggle('bad', marks[i] === false);
      });
    },
    put(slot, card) {
      slots[slot] = card;
      paint();
    },
    reset() {
      slots.fill(-1);
      row.mark([]);
      paint();
    }
  };
  paint();
  return row;
}

/** 안에 든 단추 둘을 한 줄로 묶는다(떼어 보기·시범 보기·처음부터 줄) */
export function btnRow(p: ExpPanel, items: [string, () => void][]): HTMLButtonElement[] {
  const row = el('div', 'sk-row');
  const out: HTMLButtonElement[] = [];
  for (const [label, fn] of items) {
    const b = el('button', 'mk-btn', label);
    b.type = 'button';
    b.addEventListener('click', fn);
    row.appendChild(b);
    out.push(b);
  }
  p.body.appendChild(row);
  return out;
}
