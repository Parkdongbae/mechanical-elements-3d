// 둘째 구역(b/) 전시대 넷이 함께 쓰는 도우미 — 합쳐 그리기(꼭짓점 색), 바퀴, 묶음 만들기, 막대 계기, 탭 창.
// 그리기 호출을 아끼려고: 움직이지 않는 것은 c.statics(재질별 합침), 움직이는 것은 한 부품에 한 메시(꼭짓점 색으로 여러 색을 한 번에).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Ctx, el } from '../common';
import type { Slot } from '../zone';

// ───────── 조각 합치기(꼭짓점 색) ─────────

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
/** 위아래(y) 축 원기둥 */
export const CYL = (r: number, h: number, seg = 16, r2 = r): THREE.BufferGeometry => new THREE.CylinderGeometry(r2, r, h, seg);
export const BALL = (r: number, seg = 10): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2));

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
    o.setAttribute('uv', g.attributes.uv ?? new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    o.setAttribute('color', new THREE.BufferAttribute(col, 3));
    p.geo.dispose();
    return o;
  });
  const m = mergeGeometries(gs, false)!;
  gs.forEach((g) => g.dispose());
  return m;
}

/** 꼭짓점 색 재질(모두 같은 재질을 나눠 쓴다) */
export function bakeMat(c: Ctx, metal = 0.45, rough = 0.5): THREE.MeshStandardMaterial {
  return c.P.get(`b:bake:${metal}:${rough}`, () => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: metal, roughness: rough }));
}

export function bakeMesh(c: Ctx, ps: Piece[], metal = 0.45, rough = 0.5): THREE.Mesh {
  return new THREE.Mesh(bakeGeo(ps), bakeMat(c, metal, rough));
}

/** 같은 모양을 여러 번 그리는 메시(조각들을 합친 모양) */
export function instanced(c: Ctx, ps: Piece[], count: number, metal = 0.45, rough = 0.5): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(bakeGeo(ps), bakeMat(c, metal, rough), count);
  im.frustumCulled = false;
  return im;
}

// ───────── 바퀴 ─────────

/** 한 바퀴(굴대는 z 방향): 몸 + 바큇살 + 바퀴통. 깃 색 spoke */
export function wheelPieces(R: number, t: number, body: number, spoke: number, o: { pin?: number; pinAt?: number; pinLen?: number; flange?: number } = {}): Piece[] {
  const ps: Piece[] = [pc(CYL(R, t, 28), body, 0, 0, 0, Math.PI / 2, 0, 0)];
  if (o.flange) ps.push(pc(CYL(R + o.flange, t * 0.3, 28), body, 0, 0, t * 0.5, Math.PI / 2, 0, 0));
  for (let k = 0; k < 3; k++) ps.push(pc(BOX(R * 1.7, R * 0.16, t * 1.14), spoke, 0, 0, 0, 0, 0, (k * Math.PI) / 3));
  ps.push(pc(CYL(R * 0.2, t * 1.3, 12), spoke, 0, 0, 0, Math.PI / 2, 0, 0));
  if (o.pin) ps.push(pc(CYL(R * 0.1, o.pinLen ?? t * 2.4, 8), o.pin, o.pinAt ?? R * 0.62, 0, 0, Math.PI / 2, 0, 0));
  return ps;
}

// ───────── 묶음·자리 ─────────

export interface Stage {
  /** 움직이지 않는 것(정적 묶음 안 — 구역 끝에서 재질별로 합쳐진다). 지역 좌표: +x 오른쪽, +y 위, +z 보는 사람 쪽 */
  st: THREE.Group;
  /** 움직이는 것 */
  mv: THREE.Group;
}

export function stage(c: Ctx, s: Slot, top: number): Stage {
  const make = (): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(s.pos[0], top, s.pos[1]);
    g.rotation.y = s.yaw;
    return g;
  };
  const st = make();
  c.statics.add(st);
  const mv = make();
  c.kit.root.add(mv);
  return { st, mv };
}

/** 정적 묶음에 메시 하나(지역 좌표) */
export function put(g: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  g.add(m);
  return m;
}

/** 두 점 사이에 놓는 단위 길이 막대(밑이 원점, +y 쪽으로 길이 1) — 맞춤은 setRod */
export function unitRod(ps: { x: number; z: number; r: number; color: number }[]): Piece[] {
  return ps.map((p) => pc(CYL(p.r, 1, 8), p.color, p.x, 0.5, p.z));
}
export function setRod(m: THREE.Object3D, ax: number, ay: number, bx: number, by: number): void {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  m.position.set(ax, ay, 0);
  m.rotation.set(0, 0, Math.atan2(dy, dx) - Math.PI / 2);
  m.scale.set(1, len, 1);
}

// ───────── 창 도우미 ─────────

export const B_CSS = `
.sb-bar{margin:6px 0}
.sb-bar>span{display:flex;justify-content:space-between;gap:8px;font-size:13px;font-weight:800;margin-bottom:3px}
.sb-bar>span output{font-weight:700;opacity:.85;text-align:right}
.sb-bar i{display:block;position:relative;height:12px;border-radius:7px;background:rgba(127,140,130,.28);overflow:hidden;font-style:normal}
.sb-bar i b{display:block;height:100%;width:0;border-radius:7px;background:var(--mk-c,#3f9a62);transition:width .12s}
.sb-bar i u{position:absolute;top:-1px;bottom:-1px;width:3px;background:#ffbe50;box-shadow:0 0 0 1px rgba(0,0,0,.35);text-decoration:none}
.sb-bar.over i b{background:#d9654b}
.sb-tbl{width:100%;border-collapse:collapse;margin:6px 0;font-size:12.5px;line-height:1.35}
.sb-tbl th,.sb-tbl td{border:1px solid rgba(127,140,130,.45);padding:4px 3px;text-align:center}
.sb-tbl th{font-weight:900;background:rgba(63,154,98,.14)}
.sb-tbl td.on{background:rgba(255,190,80,.25)}
.sb-legend{margin:6px 0;font-size:12.5px;line-height:1.55;opacity:.85}
.sb-legend span{display:inline-block;margin:0 8px 0 0;white-space:nowrap}
.sb-legend span:before{content:'';display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--mk-c,#3f9a62);margin-right:4px}
.st-cards button.hint{outline:2px solid #ffbe50}
.sb-btn-on{background:var(--mk-c,#3f9a62)!important;color:#fff!important}
`;
let cssOn = false;
export function ensureBCss(): void {
  if (cssOn || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.dataset.steamB = '1';
  s.textContent = B_CSS;
  document.head.appendChild(s);
  cssOn = true;
}

/** 막대 계기(0~1, 목표 눈금 선택) — ExpPanel.meter 와 달리 목표 표시가 있고 넘치면 붉게 */
export function bar(parent: HTMLElement, label: string): { el: HTMLElement; set(k: number, text?: string, goal?: number): void } {
  const d = el('div', 'sb-bar');
  d.innerHTML = '<span><span></span><output></output></span><i><b></b><u hidden></u></i>';
  parent.appendChild(d);
  (d.querySelector('span span') as HTMLElement).textContent = label;
  const out = d.querySelector('output')!;
  const b = d.querySelector('b') as HTMLElement;
  const u = d.querySelector('u') as HTMLElement;
  return {
    el: d,
    set(k, text = '', goal): void {
      b.style.width = `${Math.max(0, Math.min(1, k)) * 100}%`;
      out.textContent = text;
      if (goal === undefined) u.hidden = true;
      else {
        u.hidden = false;
        u.style.left = `${Math.max(0, Math.min(1, goal)) * 100}%`;
      }
    }
  };
}

/** 부품 이름 줄(작은 글) */
export function legend(parent: HTMLElement, names: string[]): HTMLElement {
  const d = el('div', 'sb-legend');
  for (const n of names) d.appendChild(el('span', '', n));
  parent.appendChild(d);
  return d;
}

/** ExpPanel 의 도우미(slider·choices·button·meter)를 host 안에 짓게 body 를 잠시 바꿔 끼운다 */
export function inHost(p: ExpPanel, host: HTMLElement, f: () => void): void {
  const keep = p.body;
  (p as unknown as { body: HTMLElement }).body = host;
  try {
    f();
  } finally {
    (p as unknown as { body: HTMLElement }).body = keep;
  }
}

/** 탭 두 개짜리 창: labels 단추 → 고르면 host 를 비우고 render(i) */
export function tabs(p: ExpPanel, labels: string[], render: (i: number, host: HTMLElement) => void, first = 0): { host: HTMLElement; go(i: number): void } {
  const host = el('div');
  const go = (i: number): void => {
    host.innerHTML = '';
    inHost(p, host, () => render(i, host));
  };
  p.choices(labels, go, first);
  p.body.appendChild(host);
  go(first);
  return { host, go };
}

/** 쉬움/보통 고르기(조작 칸 안) */
export function levelsIn(p: ExpPanel, host: HTMLElement, labels: string[], helps: [string, string], easy: boolean, on: (easy: boolean) => void): void {
  const help = el('p', 'mk-exp-note', easy ? helps[0] : helps[1]);
  inHost(p, host, () => {
    p.choices(labels, (i) => {
      help.textContent = i === 0 ? helps[0] : helps[1];
      on(i === 0);
    }, easy ? 0 : 1);
  });
  host.appendChild(help);
}

/** 단추 하나(공용 꼴) */
export function btn(parent: HTMLElement, text: string, onClick: () => void, primary = false): HTMLButtonElement {
  const b = el('button', primary ? 'mk-btn mk-btn-primary' : 'mk-btn', text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  parent.appendChild(b);
  return b;
}
