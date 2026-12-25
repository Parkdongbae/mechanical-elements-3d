// 둘째 구역(b/) 전시대 넷이 함께 쓰는 도우미 — 꼭짓점 색으로 합쳐 그리기, 바퀴·기어 모양, 표시 공, 탭 창, 짝 맞추기·차례 잇기 카드, 막대 계기.
// 그리기 호출을 아끼려고: 움직이지 않는 것은 한 메시(꼭짓점 색), 움직이는 부품은 부품마다 한 메시. 정적 묶음(c.statics)에는 넣지 않는다(합쳐지면 못 움직인다).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Ctx, el } from '../common';

// ───────── 조각 합치기 ─────────

export interface Piece {
  geo: THREE.BufferGeometry;
  color: number;
  at: THREE.Matrix4;
}

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

/** 조각 하나: 모양 · 색 · 자리(x,y,z) · 돌림(rx,ry,rz) · 늘림(sx,sy,sz) */
export function pc(geo: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): Piece {
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  return { geo, color, at: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.clone(), new THREE.Vector3(sx, sy, sz)) };
}

export const BOX = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d);
/** 위아래(y) 축 원기둥(밑 r, 위 r2) */
export const CYL = (r: number, h: number, seg = 16, r2 = r): THREE.BufferGeometry => new THREE.CylinderGeometry(r2, r, h, seg);
export const BALL = (r: number, seg = 12): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg, Math.max(6, seg - 3));
const HP = Math.PI / 2;

/** z 축 원기둥(바퀴·기어 판) */
export const cylZ = (r: number, th: number, color: number, x = 0, y = 0, z = 0, seg = 24, r2 = r): Piece => pc(CYL(r, th, seg, r2), color, x, y, z, HP, 0, 0);
/** x 축 원기둥(굴대) */
export const cylX = (r: number, len: number, color: number, x = 0, y = 0, z = 0, seg = 14, r2 = r): Piece => pc(CYL(r, len, seg, r2), color, x, y, z, 0, 0, -HP);
/** 두 점을 잇는 막대 */
export function rodP(a: [number, number, number], b: [number, number, number], r: number, color: number, seg = 8): Piece {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  const mid = va.clone().add(vb).multiplyScalar(0.5);
  return { geo: new THREE.CylinderGeometry(r, r, len, seg), color, at: new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)) };
}

/** 조각들을 한 모양으로(꼭짓점 색) */
export function bakeGeo(ps: Piece[]): THREE.BufferGeometry {
  const gs = ps.map((p) => {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    g.applyMatrix4(p.at);
    const n = g.attributes.position!.count;
    const col = new Float32Array(n * 3);
    const c = new THREE.Color(p.color);
    for (let i = 0; i < n; i++) {
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    const o = new THREE.BufferGeometry();
    o.setAttribute('position', g.attributes.position!);
    o.setAttribute('normal', g.attributes.normal!);
    o.setAttribute('color', new THREE.BufferAttribute(col, 3));
    p.geo.dispose();
    return o;
  });
  const m = mergeGeometries(gs, false)!;
  gs.forEach((g) => g.dispose());
  return m;
}

/** 꼭짓점 색 재질(모두 같은 재질을 나눠 쓴다) */
export function bakeMat(c: Ctx, metal = 0.4, rough = 0.5, tint = 0xb8b8b8): THREE.MeshStandardMaterial {
  return c.P.get(`car:b:bake:${metal}:${rough}:${tint}`, () => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: metal, roughness: rough, color: tint }));
}

export function bakeMesh(c: Ctx, ps: Piece[], metal = 0.4, rough = 0.5, tint = 0xb8b8b8): THREE.Mesh {
  return new THREE.Mesh(bakeGeo(ps), bakeMat(c, metal, rough, tint));
}

/** 받침 위 자리(지역 좌표: +x 오른쪽, +y 위, +z 보는 사람 쪽)를 가진 묶음 */
export function localGroup(c: Ctx, x: number, y: number, z: number, yaw: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  c.kit.root.add(g);
  return g;
}

// ───────── 바퀴·기어 ─────────

/** 철사 바퀴살 바퀴(굴대 z): 테 + 타이어 + 바큇살 + 바퀴통 */
export function spokeWheel(R: number, th: number, rim: number, tire: number, hub: number, spokes = 12): Piece[] {
  const ps: Piece[] = [pc(new THREE.TorusGeometry(R, th * 0.32, 8, 32), tire), pc(new THREE.TorusGeometry(R - th * 0.5, th * 0.12, 6, 28), rim)];
  for (let k = 0; k < spokes; k++) {
    const a = (k / spokes) * Math.PI * 2;
    ps.push(rodP([0, 0, k % 2 ? th * 0.2 : -th * 0.2], [Math.cos(a) * (R - th * 0.5), Math.sin(a) * (R - th * 0.5), 0], th * 0.06, rim, 4));
  }
  ps.push(cylZ(R * 0.16, th * 1.4, hub, 0, 0, 0, 12));
  return ps;
}

/** 통바퀴(자동차 바퀴): 타이어 + 색 있는 바퀴 판 + 바퀴통 */
export function discWheel(R: number, th: number, tire: number, face: number, hub: number): Piece[] {
  return [
    cylZ(R, th, tire, 0, 0, 0, 28),
    cylZ(R * 0.72, th * 1.04, face, 0, 0, 0, 24),
    cylZ(R * 0.2, th * 1.2, hub, 0, 0, 0, 12),
    ...[0, 1, 2, 3, 4].map((k) => pc(BOX(R * 0.12, R * 0.12, th * 1.1), hub, Math.cos((k / 5) * Math.PI * 2) * R * 0.46, Math.sin((k / 5) * Math.PI * 2) * R * 0.46, 0))
  ];
}

/** 기어(굴대 z, 앞면 +z): 이 수 N, 반지름 r(이가 맞물리는 둥근 선), 두께 th. 앞면에 붉은 표시(돌아가는 것이 보이게) */
export function gearPieces(N: number, r: number, th: number, body: number, hub: number, mark = 0xd24a3a): Piece[] {
  const pitch = (2 * Math.PI * r) / N;
  const h = Math.max(0.012, pitch * 0.55);
  const rb = r - h * 0.5;
  const ps: Piece[] = [cylZ(rb, th, body, 0, 0, 0, Math.max(20, N * 2))];
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2;
    ps.push(pc(BOX(h, pitch * 0.46, th), body, Math.cos(a) * (rb + h * 0.5), Math.sin(a) * (rb + h * 0.5), 0, 0, 0, a));
  }
  ps.push(cylZ(Math.min(rb * 0.42, 0.06), th * 1.5, hub, 0, 0, 0, 14));
  // 붉은 표시: 이 하나를 따라 칠한다
  ps.push(pc(BOX(Math.max(0.012, rb * 0.5), pitch * 0.34, th * 1.06), mark, rb * 0.62, 0, 0));
  return ps;
}

// ───────── 표시 공(고른 부품 깜박임) ─────────

export class Marker {
  readonly mesh: THREE.Mesh;
  private t = 0;
  private on = false;
  private size = 0.1;
  constructor(parent: THREE.Object3D, color = 0xffc83a) {
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false, depthTest: false }));
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }
  show(x: number, y: number, z: number, size: number): void {
    this.mesh.position.set(x, y, z);
    this.size = size;
    this.on = true;
    this.mesh.visible = true;
  }
  hide(): void {
    this.on = false;
    this.mesh.visible = false;
  }
  update(dt: number): void {
    if (!this.on) return;
    this.t += dt;
    const k = 1 + Math.sin(this.t * 6) * 0.14;
    this.mesh.scale.setScalar(this.size * k);
    (this.mesh.material as THREE.MeshBasicMaterial).opacity = 0.34 + 0.2 * Math.sin(this.t * 6);
  }
  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.removeFromParent();
  }
}

// ───────── 창 꾸밈·도우미 ─────────

export const B_CSS = `
.cb-bar{margin:6px 0}
.cb-bar>span{display:flex;justify-content:space-between;gap:8px;font-size:13px;font-weight:800;margin-bottom:3px}
.cb-bar>span output{font-weight:700;opacity:.9;text-align:right}
.cb-bar i{display:block;position:relative;height:13px;border-radius:7px;background:rgba(127,140,150,.3);overflow:hidden;font-style:normal}
.cb-bar i b{display:block;height:100%;width:0;border-radius:7px;background:var(--mk-c,#4f8fd8);transition:width .1s}
.cb-bar i u{position:absolute;top:0;bottom:0;background:rgba(80,200,120,.38);text-decoration:none;border-left:2px solid #4ac27a;border-right:2px solid #4ac27a}
.cb-bar i s{position:absolute;top:-1px;bottom:-1px;width:3px;background:#ffbe50;text-decoration:none;box-shadow:0 0 0 1px rgba(0,0,0,.35)}
.cb-bar.hot i b{background:#d9654b}
.cb-bar.warn i b{background:#d9a03b}
.cb-pair{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0}
.cb-pair .col{display:flex;flex-direction:column;gap:5px}
.cb-pair button{text-align:left;border-radius:9px;border:1px solid rgba(79,143,216,.55);background:rgba(79,143,216,.12);color:inherit;font-size:13px;font-weight:800;padding:7px 8px;cursor:pointer;line-height:1.3;min-height:38px}
.cb-pair button.sel{border-color:#4f8fd8;background:rgba(79,143,216,.42)}
.cb-pair button.done{opacity:.5;border-color:rgba(110,210,140,.8);background:rgba(60,160,90,.22);cursor:default}
.cb-pair button.no{border-color:#ff6a50;background:rgba(220,70,50,.3)}
.cb-slots{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin:6px 0}
.cb-slots div{min-height:54px;border-radius:9px;border:1px dashed rgba(127,140,150,.7);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;font-size:12px;font-weight:800;line-height:1.2;padding:2px;word-break:keep-all}
.cb-slots div small{opacity:.65;font-size:10.5px}
.cb-slots div.fill{border-style:solid;border-color:rgba(110,210,140,.85);background:rgba(60,160,90,.25)}
.cb-slots div.no{border-style:solid;border-color:#ff6a50;background:rgba(220,70,50,.3)}
.cb-cards{display:flex;gap:5px;flex-wrap:wrap;margin:6px 0}
.cb-cards button{flex:1 1 28%;min-height:40px;border-radius:9px;border:1px solid rgba(79,143,216,.55);background:rgba(79,143,216,.12);color:inherit;font-weight:800;font-size:13px;cursor:pointer;padding:5px}
.cb-cards button:disabled{opacity:.35;cursor:default}
.cb-steps{display:flex;gap:4px;margin:6px 0}
.cb-steps span{flex:1;text-align:center;border-radius:8px;border:1px solid rgba(127,140,150,.6);font-size:12px;font-weight:800;padding:5px 2px;line-height:1.25}
.cb-steps span.done{background:rgba(60,160,90,.3);border-color:rgba(110,210,140,.8)}
.cb-steps span.on{outline:2px solid #ffbe50}
.cb-hint{margin:6px 0;padding:7px 9px;border-radius:9px;font-size:13px;font-weight:800;background:rgba(255,190,80,.16);border:1px solid rgba(255,190,80,.55)}
.cb-hint:empty{display:none}
.mk-btn.cb-on{background:#4f8fd8;color:#fff;border-color:transparent}
.mk-btn.cb-hintbtn{outline:2px solid #ffbe50}
.cb-cv{width:100%;display:block;margin:6px 0;border-radius:8px;background:rgba(20,22,26,.55)}
@media (max-width:760px){.cb-pair button{font-size:12px;min-height:34px}.cb-slots div{font-size:11px;min-height:48px}.cb-cards button{font-size:12px;min-height:36px}}
`;
let cssOn = false;
export function ensureBCss(): void {
  if (cssOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.carB = '1';
  s.textContent = B_CSS;
  document.head.appendChild(s);
  cssOn = true;
}

/** 막대 계기(0~1). band 가 있으면 알맞은 범위 띠, goal 이 있으면 눈금 */
export function bar(parent: HTMLElement, label: string): { el: HTMLElement; set(k: number, text?: string, o?: { band?: [number, number]; goal?: number; cls?: '' | 'hot' | 'warn' }): void } {
  const d = el('div', 'cb-bar');
  d.innerHTML = '<span><span></span><output></output></span><i><u hidden></u><b></b><s hidden></s></i>';
  parent.appendChild(d);
  (d.querySelector('span span') as HTMLElement).textContent = label;
  const out = d.querySelector('output')!;
  const b = d.querySelector('b') as HTMLElement;
  const u = d.querySelector('u') as HTMLElement;
  const s = d.querySelector('s') as HTMLElement;
  return {
    el: d,
    set(k, text = '', o = {}): void {
      b.style.width = `${Math.max(0, Math.min(1, k)) * 100}%`;
      out.textContent = text;
      d.classList.toggle('hot', o.cls === 'hot');
      d.classList.toggle('warn', o.cls === 'warn');
      if (o.band) {
        u.hidden = false;
        u.style.left = `${o.band[0] * 100}%`;
        u.style.width = `${(o.band[1] - o.band[0]) * 100}%`;
      } else u.hidden = true;
      if (o.goal === undefined) s.hidden = true;
      else {
        s.hidden = false;
        s.style.left = `${Math.max(0, Math.min(1, o.goal)) * 100}%`;
      }
    }
  };
}

/** ExpPanel 의 도우미(slider·choices·button)를 host 안에 짓게 body 를 잠시 바꿔 끼운다 */
export function inHost(p: ExpPanel, host: HTMLElement, f: () => void): void {
  const keep = p.body;
  (p as unknown as { body: HTMLElement }).body = host;
  try {
    f();
  } finally {
    (p as unknown as { body: HTMLElement }).body = keep;
  }
}

/** 탭: labels 단추 → 고르면 host 를 비우고 render(i, host) */
export function tabs(p: ExpPanel, labels: string[], render: (i: number, host: HTMLElement) => void, first = 0): { host: HTMLElement; go(i: number): void; cur(): number } {
  const host = el('div');
  let cur = first;
  const go = (i: number): void => {
    cur = i;
    host.innerHTML = '';
    inHost(p, host, () => render(i, host));
  };
  p.choices(labels, go, first);
  p.body.appendChild(host);
  go(first);
  return { host, go, cur: () => cur };
}

/** 쉬움/보통 고르기(host 안) + 설명 한 줄 */
export function levels(p: ExpPanel, host: HTMLElement, labels: string[], helps: [string, string], easy: boolean, on: (easy: boolean) => void): HTMLElement {
  const help = el('p', 'mk-exp-note', easy ? helps[0] : helps[1]);
  inHost(p, host, () => {
    p.choices(
      labels,
      (i) => {
        help.textContent = i === 0 ? helps[0] : helps[1];
        on(i === 0);
      },
      easy ? 0 : 1
    );
  });
  host.appendChild(help);
  return help;
}

export function btn(parent: HTMLElement, text: string, onClick: () => void, primary = false): HTMLButtonElement {
  const b = el('button', primary ? 'mk-btn mk-btn-primary' : 'mk-btn', text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  parent.appendChild(b);
  return b;
}

// ───────── 짝 맞추기 ─────────

export interface PairSpec {
  parts: string[];
  /** 보여 줄 순서대로 늘어놓은 「하는 일」 번호(parts 와 jobs 의 짝은 answer 로) */
  jobs: string[];
  /** answer[부품 번호] = 맞는 하는 일 번호 */
  answer: number[];
  /** 틀렸을 때 까닭(부품, 하는 일) → 글 */
  why(part: number, job: number): string;
  onSelect?(part: number | null): void;
  onResult(kind: 'ok' | 'bad' | 'info', text: string): void;
  allDone(): void;
  /** 하는 일 카드를 보이는 순서(jobs 번호의 순열) */
  order: number[];
}

/** 왼쪽 부품 카드를 고르고 오른쪽 하는 일 카드를 눌러 짝을 맞춘다. 짝 맞춘 카드는 옅어진다 */
export function pairGame(parent: HTMLElement, spec: PairSpec): { reset(): void; done(): number; sel(): number | null } {
  const root = el('div', 'cb-pair');
  const colA = el('div', 'col');
  const colB = el('div', 'col');
  root.append(colA, colB);
  parent.appendChild(root);
  let sel: number | null = null;
  const doneP = new Set<number>();
  const pb: HTMLButtonElement[] = [];
  const jb: HTMLButtonElement[] = [];
  const paint = (): void => {
    pb.forEach((b, i) => {
      b.classList.toggle('sel', sel === i);
      b.classList.toggle('done', doneP.has(i));
    });
    jb.forEach((b, j) => b.classList.toggle('done', [...doneP].some((i) => spec.answer[i] === j)));
  };
  spec.parts.forEach((t, i) => {
    const b = el('button', '', t);
    b.type = 'button';
    b.addEventListener('click', () => {
      if (doneP.has(i)) return;
      sel = sel === i ? null : i;
      jb.forEach((x) => x.classList.remove('no'));
      paint();
      spec.onSelect?.(sel);
    });
    pb.push(b);
    colA.appendChild(b);
  });
  spec.order.forEach((j) => {
    const b = el('button', '', spec.jobs[j]!);
    b.type = 'button';
    b.addEventListener('click', () => {
      if (sel === null || [...doneP].some((i) => spec.answer[i] === j)) return;
      if (spec.answer[sel] === j) {
        doneP.add(sel);
        sel = null;
        paint();
        spec.onSelect?.(null);
        if (doneP.size === spec.parts.length) spec.allDone();
        else spec.onResult('info', `${doneP.size} / ${spec.parts.length}`);
      } else {
        b.classList.add('no');
        setTimeout(() => b.classList.remove('no'), 900);
        spec.onResult('bad', spec.why(sel, j));
      }
    });
    jb[j] = b;
    colB.appendChild(b);
  });
  return {
    reset(): void {
      doneP.clear();
      sel = null;
      paint();
      spec.onSelect?.(null);
    },
    done: () => doneP.size,
    sel: () => sel
  };
}

// ───────── 차례 잇기 ─────────

export interface OrderSpec {
  /** 놓아야 할 순서대로의 이름 */
  order: string[];
  /** 카드를 보이는 순서(order 번호의 순열) */
  cards: number[];
  /** 쉬움: 칸마다 첫 글자 */
  hint: () => boolean;
  /** 맞게 놓았을 때(칸 번호) */
  onPlace(i: number): void;
  /** 잘못 놓았을 때 */
  onWrong(card: number, slot: number): void;
}

/** 카드를 누르면 다음 빈 칸에 놓인다. 칸의 차례와 다르면 놓이지 않고 칸이 붉게 깜박인다 */
export function orderGame(parent: HTMLElement, spec: OrderSpec): { reset(): void; placed(): number; refresh(): void } {
  const slots = el('div', 'cb-slots');
  const cards = el('div', 'cb-cards');
  parent.append(slots, cards);
  let n = 0;
  const sl: HTMLElement[] = spec.order.map((_, i) => {
    const d = el('div');
    d.innerHTML = `<small>${i + 1}</small>`;
    slots.appendChild(d);
    return d;
  });
  const used = new Set<number>();
  const paint = (): void => {
    sl.forEach((d, i) => {
      d.classList.toggle('fill', i < n);
      d.innerHTML = i < n ? `<small>${i + 1}</small>${spec.order[i]}` : `<small>${i + 1}</small>${spec.hint() ? spec.order[i]!.slice(0, 1) + '…' : ''}`;
    });
    cb.forEach((b, i) => (b.disabled = used.has(spec.cards[i]!)));
  };
  const cb: HTMLButtonElement[] = spec.cards.map((k) => {
    const b = el('button', '', spec.order[k]!);
    b.type = 'button';
    b.addEventListener('click', () => {
      if (n >= spec.order.length) return;
      if (k === n) {
        used.add(k);
        n++;
        paint();
        spec.onPlace(n - 1);
      } else {
        const d = sl[n]!;
        d.classList.add('no');
        setTimeout(() => d.classList.remove('no'), 900);
        spec.onWrong(k, n);
      }
    });
    cards.appendChild(b);
    return b;
  });
  paint();
  return {
    reset(): void {
      n = 0;
      used.clear();
      paint();
    },
    placed: () => n,
    refresh: paint
  };
}

/** 글 속 {키}를 값으로 */
export function sub(s: string, v: Record<string, string | number>): string {
  return s.replace(/\{([^{}\s]+)\}/g, (_, k: string) => String(v[k] ?? ''));
}
