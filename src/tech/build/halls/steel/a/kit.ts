// 첫째 구역 작업자 도우미(a/ 네 전시대가 함께 쓴다) — 받침 위 좌표 바꾸기, 정적 메시 넣기, 기하 합치기, 모형 이름표 모으기,
// 체험 창 뼈대(쉬움/보통 · 결과 줄 · 시범 · 처음부터), 막대 계기. common.ts 는 주인 몫이라 고치지 않고, 모자란 것은 여기에 둔다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Ctx, TagBag, el, btn, resultLine, levelRow, A_COLOR } from '../common';
import { UI } from '../data';
import type { Slot } from '../zone';

type Pt = [number, number, number];

/** 모형 이름표(작은 글자) — 네 전시대가 모았다가 a/index.ts 가 한 판(그리기 호출 1)으로 */
export const LBL = new TagBag(0.052);

/** 받침 위 좌표계: 로컬 x = 보는 사람의 오른쪽, 로컬 z = 보는 사람 쪽(통로), y = 받침 윗면에서 위로 */
export interface Frame {
  g: THREE.Group;
  top: number;
  W(lx: number, y: number, lz: number): Pt;
  /** 움직이지 않는 메시를 정적 묶음에(로컬 자리·로컬 y축 돌림) */
  S(geo: THREE.BufferGeometry, mat: THREE.Material, lx: number, ly: number, lz: number, ry?: number): void;
  /** 모형 이름표(보는 쪽을 봄) */
  label(text: string, lx: number, y: number, lz: number, color?: number): void;
}

export function frameOf(c: Ctx, s: Slot, top: number): Frame {
  const [x, z] = s.pos;
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const W = (lx: number, y: number, lz: number): Pt => [x + lx * fz + lz * fx, top + y, z - lx * fx + lz * fz];
  return {
    g,
    top,
    W,
    S(geo, mat, lx, ly, lz, ry = 0) {
      const m = new THREE.Mesh(geo, mat);
      const w = W(lx, ly, lz);
      m.position.set(w[0], w[1], w[2]);
      m.rotation.y = s.yaw + ry;
      c.statics.add(m);
    },
    label(text, lx, y, lz, color = A_COLOR) {
      LBL.add(text, W(lx, y, lz), { yaw: s.yaw, color });
    }
  };
}

/** 기하 여러 개를 하나로(그리기 호출 1). 색인 여부·덧붙은 속성이 달라도 합친다 */
export function mergeGeos(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') n.deleteAttribute(k);
    return n;
  });
  return mergeGeometries(out, false) ?? new THREE.BufferGeometry();
}

/** 상자 기하(가운데 x,y,z) */
export function boxG(w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

/** 바닥에 앉은 원뿔 더미(밑면이 y=0) */
export function pileG(r: number, h: number, x = 0, z = 0, seg = 16): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(r, h, seg);
  g.translate(x, h / 2, z);
  return g;
}

/** 원기둥(밑면이 y=0) */
export function cylG(rt: number, rb: number, h: number, x = 0, y = 0, z = 0, seg = 20, open = false): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
  g.translate(x, y + h / 2, z);
  return g;
}

/** 서 있는 판의 뒷면 덮개(받침 재질 — 뒤에서 보아도 검은 구멍이 없게) */
export function backCover(c: Ctx, f: Frame, w: number, h: number, lx: number, y: number, lz: number): void {
  f.S(new THREE.BoxGeometry(w + 0.04, h + 0.04, 0.02), c.M.frame, lx, y, lz - 0.015);
}

/** 켜고 끄는 단추 글·켜짐 표시 */
export function paintToggle(b: HTMLButtonElement | null, on: boolean, textOn: string, textOff: string): void {
  if (!b) return;
  b.textContent = on ? textOn : textOff;
  b.classList.toggle('sl-on', on);
}

export function addRow(parent: HTMLElement, ...items: HTMLElement[]): HTMLElement {
  const r = el('div', 'sl-row');
  r.append(...items);
  parent.appendChild(r);
  return r;
}

/** 막대 계기(.sl-bar): set(0~1, 글, 색) */
export function bar(parent: HTMLElement, label: string): { el: HTMLElement; set(k: number, text: string, color?: string): void } {
  const d = el('div', 'sl-bar');
  const i = el('i');
  const b = el('b');
  d.append(i, b);
  parent.appendChild(d);
  return {
    el: d,
    set(k, text, color = 'rgba(201,162,78,.75)') {
      i.style.width = `${Math.max(0, Math.min(1, k)) * 100}%`;
      i.style.background = color;
      b.textContent = text ? `${label} · ${text}` : label;
    }
  };
}

/**
 * 체험 창 뼈대: 쉬움/보통 + 「어떻게 하나요」 글(top), 결과 줄 + 시범 · 처음부터 단추(bottom).
 */
export class Lab {
  easy = true;
  res: ReturnType<typeof resultLine> | null = null;
  top(p: ExpPanel, d: { how: string; easy: string; normal: string }, onLevel: () => void): void {
    this.easy = true;
    levelRow(p, d.easy, d.normal, (e) => {
      this.easy = e;
      onLevel();
    });
    p.text(d.how);
  }
  bottom(parent: HTMLElement, onDemo: () => void, onReset: () => void): void {
    this.res = resultLine(parent);
    addRow(parent, btn(UI.demo, 'demo', onDemo), btn(UI.reset, 'reset', onReset));
  }
  exit(): void {
    this.res = null;
  }
}

/** 글자 자리 채우기({일} 꼴) */
export function fillIn(s: string, v: Record<string, string | number>): string {
  return s.replace(/\{([^{}\s]+)\}/g, (_, k: string) => String(v[k] ?? ''));
}

/** 정해진 차례(시범 보기)를 시간에 맞춰 한 번씩 부른다 */
export class Script {
  t = -1;
  private done = new Set<number>();
  constructor(private steps: [number, () => void][], private end: number, private onEnd?: () => void) {}
  start(): void {
    this.t = 0;
    this.done.clear();
  }
  stop(): void {
    this.t = -1;
    this.done.clear();
  }
  get on(): boolean {
    return this.t >= 0;
  }
  update(dt: number): void {
    if (this.t < 0) return;
    this.t += dt;
    this.steps.forEach(([at, f], i) => {
      if (this.t >= at && !this.done.has(i)) {
        this.done.add(i);
        f();
      }
    });
    if (this.t >= this.end) {
      this.stop();
      this.onEnd?.();
    }
  }
}
