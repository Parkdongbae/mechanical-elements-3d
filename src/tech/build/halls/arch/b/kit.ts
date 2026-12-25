// 둘째·셋째 구역 작업자 도우미(b/ 와 c/ 가 함께 쓴다) — 기하 합치기, 단추, 체험 창 뼈대(쉬움/보통·결과 줄·까닭 고르기·시범·처음부터).
// common.ts 는 주인 몫이라 고치지 않고, 모자란 것은 여기에 둔다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { el, resultLine, levelRow, askWhy } from '../common';
import { UI } from '../data';

type Pt = [number, number, number];

/** 기하 여러 개를 하나로(그리기 호출 1). 색인 여부·덧붙은 속성이 달라도 합친다 */
export function mergeGeos(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') n.deleteAttribute(k);
    return n;
  });
  const m = mergeGeometries(out, false);
  return m ?? new THREE.BufferGeometry();
}

/** 상자 기하(가운데 x,y,z) */
export function boxG(w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

/** 두 점 사이를 잇는 납작한 판(폭 w 는 z 방향 깊이 d, 두께 th) — x–y 평면의 비스듬한 막대 */
export function slabG(a: [number, number], b: [number, number], th: number, d: number): THREE.BufferGeometry {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const g = new THREE.BoxGeometry(len, th, d);
  g.rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0]));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0);
  return g;
}

/** 다각형(x–y)을 z 방향으로 depth 만큼 민 기하(가운데 z=0) */
export function polyG(pts: [number, number][], depth: number, holes: [number, number][][] = []): THREE.BufferGeometry {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) sh.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** 모형 앞에서 눌러 쓰는 단추(조작 칸 안, data-k 를 단다) */
export function btn(label: string, k: string, onClick: () => void, primary = false): HTMLButtonElement {
  const b = el('button', primary ? 'mk-btn mk-btn-primary' : 'mk-btn', label);
  b.type = 'button';
  b.dataset.k = k;
  b.addEventListener('click', onClick);
  return b;
}

/** 켜고 끄는 단추 글·켜짐 표시를 한꺼번에 */
export function paintToggle(b: HTMLButtonElement | null, on: boolean, textOn: string, textOff: string): void {
  if (!b) return;
  b.textContent = on ? textOn : textOff;
  b.classList.toggle('ar-on', on);
}

export function addRow(p: ExpPanel, ...items: HTMLElement[]): HTMLElement {
  const r = el('div', 'ar-row');
  r.append(...items);
  p.body.appendChild(r);
  return r;
}

/** 새 Vector3 짧게 */
export const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
export const pt3 = (p: Pt): THREE.Vector3 => new THREE.Vector3(p[0], p[1], p[2]);

/**
 * 체험 창 뼈대: 쉬움/보통, 결과 줄, 까닭 고르기 카드(보통), 시범·처음부터 단추.
 *  - top(p, 글, 바뀔 때)  : 쉬움/보통 고르기 + 「어떻게 하나요」 글
 *  - bottom(p, 시범, 처음부터) : 까닭 카드 칸 + 결과 줄 + 시범·처음부터 단추
 */
export class Lab {
  easy = true;
  res: ReturnType<typeof resultLine> | null = null;
  private askBox: HTMLElement | null = null;
  private ask: (() => void) | null = null;
  asked = new Set<string>();

  top(p: ExpPanel, d: { how: string; easy: string; normal: string }, onLevel: () => void): void {
    this.easy = true;
    this.asked.clear();
    levelRow(p, d.easy, d.normal, (e) => {
      this.easy = e;
      this.asked.clear();
      this.clearAsk();
      onLevel();
    });
    p.text(d.how);
  }

  bottom(p: ExpPanel, onDemo: () => void, onReset: () => void): void {
    this.askBox = el('div');
    p.body.appendChild(this.askBox);
    this.res = resultLine(p.body);
    const dm = btn(UI.demo, 'demo', onDemo);
    const rs = btn(UI.reset, 'reset', () => {
      this.clearAsk();
      this.asked.clear();
      onReset();
    });
    addRow(p, dm, rs);
  }

  /** 보통 단계에서 처음 실패할 때 까닭 고르기 카드(같은 키로는 한 번만). 맞히면 까닭 글(full)을 결과 줄에 보인다 */
  askOnce(key: string, choices: string[], full: string): void {
    if (this.easy || this.asked.has(key) || !this.askBox) return;
    this.asked.add(key);
    this.clearAsk();
    this.ask = askWhy(this.askBox, choices, () => {
      this.ask = null;
      this.res?.set('info', full);
    });
  }

  clearAsk(): void {
    this.ask?.();
    this.ask = null;
  }

  exit(): void {
    this.clearAsk();
    this.res = null;
    this.askBox = null;
    this.asked.clear();
  }
}
