// 셋째 구역(c/) 작업자 도우미 — 기하 합치기, 자리 좌표 바꾸기, 작은 이름표 묶음, 체험 창 뼈대(쉬움/보통·결과 줄·생각 고르기·시범·처음부터).
// common.ts 는 주인 몫이라 고치지 않고, 모자란 것은 여기에 둔다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Ctx, el, btn, resultLine, levelRow, TagBag } from '../common';
import { UI } from '../data';
import type { Slot } from '../zone';

export type Pt = [number, number, number];

/** 작은 이름표 묶음(모형 부품 이름·받침 앞 part 줄) — c/index.ts 가 구역 끝에 한 번 flush 한다(그리기 호출 1) */
export const SMALL = { bag: new TagBag(0.055) };

/** 기하 여러 개를 하나로(그리기 호출 1). 색인 여부·덧붙은 속성이 달라도 합친다 */
export function mergeGeos(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') n.deleteAttribute(k);
    if (!n.attributes.uv) n.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n.attributes.position!.count * 2), 2));
    return n;
  });
  const m = mergeGeometries(out, false);
  for (const g of list) g.dispose();
  return m ?? new THREE.BufferGeometry();
}

/** 상자 기하(가운데 x,y,z) */
export function boxG(w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

/** 두 점을 잇는 둥근 막대 기하 */
export function rodG(a: Pt, b: Pt, r: number, seg = 6): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const len = Math.max(1e-4, va.distanceTo(vb));
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  g.applyQuaternion(q);
  const m = va.add(vb).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}

/** 다각형(x–y)을 z 방향으로 depth 만큼 민 기하(가운데 z=0) */
export function polyG(pts: [number, number][], depth: number): THREE.BufferGeometry {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** 자리 좌표(전시물 가운데 기준, x 오른쪽·z 통로 쪽·y 받침 윗면 위)를 방 좌표로 */
export function worldOf(s: Slot, top: number): (lx: number, y: number, lz: number) => Pt {
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  return (lx, y, lz) => [s.pos[0] + lx * fz + lz * fx, top + y, s.pos[1] - lx * fx + lz * fz];
}

/** 자리 좌표로 지은 기하를 합쳐 정적 묶음에(움직이지 않는 것) */
export function addStat(c: Ctx, s: Slot, top: number, geos: THREE.BufferGeometry[], mat: THREE.Material): THREE.Mesh {
  const g = mergeGeos(geos);
  g.rotateY(s.yaw);
  g.translate(s.pos[0], top, s.pos[1]);
  const m = new THREE.Mesh(g, mat);
  c.statics.add(m);
  return m;
}

/** 자리 좌표 묶음(전시물 가운데·받침 윗면에 놓고 slot.yaw 로 돌림) */
export function localGroup(c: Ctx, s: Slot, top: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(s.pos[0], top, s.pos[1]);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  return g;
}

/** 용수철(코일) 기하: x 0 → 1 길이 1, 반지름 r, 감은 수 n — 메시의 scale.x 로 늘이고 줄인다 */
export function coilG(r: number, n: number, tube = 0.004): THREE.BufferGeometry {
  class Helix extends THREE.Curve<THREE.Vector3> {
    constructor() {
      super();
    }
    override getPoint(t: number, out = new THREE.Vector3()): THREE.Vector3 {
      const a = t * n * Math.PI * 2;
      return out.set(t, r * Math.cos(a), r * Math.sin(a));
    }
  }
  return new THREE.TubeGeometry(new Helix(), Math.max(24, n * 12), tube, 5, false);
}

export const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export function addRow(p: ExpPanel, ...items: HTMLElement[]): HTMLElement {
  const r = el('div', 'sl-row');
  r.append(...items);
  p.body.appendChild(r);
  return r;
}

let cCss = false;
/** c/ 체험 창에만 쓰는 꾸밈(생각 고르기의 맞음 표시) */
function ensureCCss(): void {
  if (cCss || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.steelC = '1';
  s.textContent = `.sl-why button.good{border-color:rgba(110,210,140,.85);background:rgba(60,160,90,.28)}
.sl-state{margin:4px 0;font-size:13.5px;font-weight:800;line-height:1.45;opacity:.9}`;
  document.head.appendChild(s);
  cCss = true;
}

/** ExpPanel.choices 단추에 data-k(<앞머리><번호>)를 단다 */
export function segK(seg: { el: HTMLElement }, prefix: string): void {
  seg.el.querySelectorAll<HTMLButtonElement>('button').forEach((b, i) => (b.dataset.k = `${prefix}${i}`));
}

/** 켜고 끄는 단추 꾸밈 */
export function paintOn(b: HTMLButtonElement | null, on: boolean): void {
  b?.classList.toggle('sl-on', on);
}

/**
 * 체험 창 뼈대: 쉬움/보통, 결과 줄, 생각 고르기(오개념 막기), 시범·처음부터 단추.
 *  - top(p, 글, 바뀔 때)  : 쉬움/보통 고르기(data-k lv0·lv1) + 「어떻게 하나요」 글
 *  - idea(p, 물음, 보기, 고를 때) : 생각 고르기 단추(data-k idea0·idea1 …)
 *  - bottom(p, 시범, 처음부터) : 결과 줄 + 시범(demo)·처음부터(reset)
 */
export class Lab {
  easy = true;
  res: ReturnType<typeof resultLine> | null = null;
  private ideaBtns: HTMLButtonElement[] = [];

  top(p: ExpPanel, d: { how: string; easy: string; normal: string }, onLevel: () => void): void {
    ensureCCss();
    this.easy = true;
    levelRow(p, d.easy, d.normal, (e) => {
      this.easy = e;
      onLevel();
    });
    const segs = p.body.querySelectorAll<HTMLElement>('.mk-exp-seg');
    const last = segs[segs.length - 1];
    if (last) segK({ el: last }, 'lv');
    p.text(d.how);
  }

  /** 생각 고르기: opts[i] 를 고르면 onPick(i). 고른 단추에 표시 */
  idea(p: ExpPanel, q: string, opts: string[], onPick: (i: number) => void): void {
    p.body.appendChild(el('div', 'sl-sec', q));
    const box = el('div', 'sl-why');
    this.ideaBtns = opts.map((o, i) => {
      const b = btn(o, `idea${i}`, () => {
        this.ideaBtns.forEach((x) => x.classList.remove('bad', 'good'));
        onPick(i);
      }, '');
      box.appendChild(b);
      return b;
    });
    p.body.appendChild(box);
  }

  markIdea(i: number, good: boolean): void {
    this.ideaBtns[i]?.classList.add(good ? 'good' : 'bad');
  }

  bottom(p: ExpPanel, onDemo: () => void, onReset: () => void): void {
    this.res = resultLine(p.body);
    addRow(p, btn(UI.demo, 'demo', onDemo), btn(UI.reset, 'reset', onReset));
  }

  clearIdea(): void {
    this.ideaBtns.forEach((x) => x.classList.remove('bad', 'good'));
  }

  exit(): void {
    this.res = null;
    this.ideaBtns = [];
  }
}
