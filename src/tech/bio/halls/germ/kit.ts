// 전시대를 짓는 도우미 — 기하 합치기, 자리 좌표 바꾸기, 되풀이 물체(알갱이 무리·전등), 움직이는 카드(Plates), 체험 창 뼈대(Lab), 차례 놓기(Order)와 짝 맞추기(Match).
// 본보기 관(grow/kit.ts)의 것을 옮겨 쓰고, Plates·Order·Match 를 더했다. 그리기 호출을 줄이려고 되풀이되는 물체는 InstancedMesh 하나로 그린다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { css, roundRect } from '../../../../musk/kit/text';
import { noteEl, type NoteKey } from '../../../shared/note';
import { type Ctx, type ResultLine, Exp, TagBag, btn, clamp01, ease, el, infoInto, resultLine, txt, ZONE_COLOR } from './common';
import { UI, type StationText } from './data';
import type { Slot } from './zone';

export type Pt = [number, number, number];
type G = THREE.BufferGeometry;

/** 작은 이름표 묶음(모형 부품 이름) — index.ts 가 끝에 한 번 flush 한다(그리기 호출 1) */
export const SMALL = { bag: new TagBag(0.055) };

// ───────── 기하 ─────────

export function boxG(w: number, h: number, d: number, x = 0, y = 0, z = 0): G {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z);
}

/** 원기둥(축 방향 고르기). r0 = 아래(−축) 반지름을 다르게 줄 때 */
export function cylG(r: number, h: number, axis: 'x' | 'y' | 'z', x = 0, y = 0, z = 0, seg = 24, r0 = r): G {
  const g = new THREE.CylinderGeometry(r, r0, h, seg);
  if (axis === 'x') g.rotateZ(-Math.PI / 2);
  else if (axis === 'z') g.rotateX(Math.PI / 2);
  return g.translate(x, y, z);
}

export const sphG = (r: number, x = 0, y = 0, z = 0, seg = 16): G => new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))).translate(x, y, z);

/** 돌림 꼴(축 = y): [반지름, 높이] 점들 */
export const latheG = (pts: [number, number][], x = 0, y = 0, z = 0, seg = 28): G => new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg).translate(x, y, z);

/** 두 점을 잇는 둥근 막대 */
export function rodG(a: Pt, b: Pt, r: number, seg = 6): G {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const len = Math.max(1e-4, va.distanceTo(vb));
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()));
  const m = va.add(vb).multiplyScalar(0.5);
  return g.translate(m.x, m.y, m.z);
}

/** 점들을 부드럽게 잇는 관 */
export const tubeG = (pts: Pt[], r: number, seg = 40): G => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.5), seg, r, 6, false);

const plain = (g: G, keep: string[]): G => {
  const n = g.index ? g.toNonIndexed() : g;
  if (!n.attributes.normal) n.computeVertexNormals();
  for (const k of Object.keys(n.attributes)) if (!keep.includes(k)) n.deleteAttribute(k);
  return n;
};

/** 기하 여러 개를 하나로(색 없이) */
export function mergeGeos(list: G[]): G {
  const out = list.map((g) => plain(g, ['position', 'normal', 'uv']));
  const m = mergeGeometries(out, false);
  for (const g of new Set([...list, ...out])) g.dispose();
  return m ?? new THREE.BufferGeometry();
}

/** 여러 기하를 같은 색으로 칠해 하나로(꼭짓점 색) */
export function paint(hex: number, ...list: G[]): G {
  const g = mergeGeos(list);
  const n = g.attributes.position!.count;
  const k = new THREE.Color(hex);
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) k.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/** 칠한 기하 여러 개를 하나로(위치·법선·색만 남긴다) */
export function paintAll(list: G[]): G {
  const out = list.map((g) => plain(g, ['position', 'normal', 'color']));
  const m = mergeGeometries(out, false);
  for (const g of new Set([...list, ...out])) g.dispose();
  return m ?? new THREE.BufferGeometry();
}

/** 움직이지 않는 칠한 물체 모으기 — index.ts 가 끝에 한 번 flush 한다(방 전체에서 그리기 호출 1) */
export const PAINTED = { list: [] as G[] };
/** 자리 좌표로 칠한 기하를 정적 모음에 */
export function addPaint(s: Slot, top: number, ...geos: G[]): void {
  PAINTED.list.push(paintAll(geos).rotateY(s.yaw).translate(s.pos[0], top, s.pos[1]));
}
export function flushPaint(c: Ctx): void {
  if (!PAINTED.list.length) return;
  const m = new THREE.Mesh(paintAll(PAINTED.list), c.M.vc);
  PAINTED.list = [];
  m.name = 'germ:painted';
  m.receiveShadow = true;
  c.kit.root.add(m);
}

// ───────── 자리 좌표 ─────────

/** 자리 좌표(전시물 가운데 기준, x 오른쪽·z 통로 쪽·y 받침 윗면 위)를 방 좌표로 */
export function worldOf(s: Slot, top: number): (lx: number, y: number, lz: number) => Pt {
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  return (lx, y, lz) => [s.pos[0] + lx * fz + lz * fx, top + y, s.pos[1] - lx * fx + lz * fz];
}

/** 자리 좌표 묶음(받침 윗면에 놓고 slot.yaw 로 돌림) */
export function localGroup(c: Ctx, s: Slot, top: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(s.pos[0], top, s.pos[1]);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  return g;
}

/** 칠한 기하 하나를 움직일 수 있는 메시로 */
export function mesh(parent: THREE.Object3D, mat: THREE.Material, ...geos: G[]): THREE.Mesh {
  const m = new THREE.Mesh(paintAll(geos), mat);
  parent.add(m);
  return m;
}

// ───────── 되풀이 물체(그리기 호출 하나씩) ─────────

export const DUMMY = new THREE.Object3D();
const COL = new THREE.Color();

/** 전등 여럿(그리기 호출 1). set(i, k) 로 밝기 0~1 */
export class LampSet {
  readonly mesh: THREE.InstancedMesh;
  private k: number[];
  constructor(at: Pt[], geo: G, private dark = 0x55524c, private lit = 0xffe38a) {
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ toneMapped: false }), at.length);
    this.mesh.frustumCulled = false;
    this.k = at.map(() => -1);
    at.forEach((p, i) => {
      DUMMY.position.set(...p);
      DUMMY.rotation.set(0, 0, 0);
      DUMMY.scale.setScalar(1);
      DUMMY.updateMatrix();
      this.mesh.setMatrixAt(i, DUMMY.matrix);
      this.set(i, 0);
    });
  }
  set(i: number, k: number): void {
    if (this.k[i] === k) return;
    this.k[i] = k;
    this.mesh.setColorAt(i, COL.set(this.dark).lerp(new THREE.Color(this.lit), clamp01(k)));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** 꼬물거리는 알갱이 무리(그리기 호출 1). update 의 count 까지만 보인다(소수는 자라나는 중) */
export class Swarm {
  readonly mesh: THREE.InstancedMesh;
  private at: Pt[] = [];
  private k = -1;
  constructor(
    private n: number,
    private r: number,
    mat: THREE.Material,
    place: (i: number) => Pt,
    private jig = 0.012,
    /** 길쭉한 만큼(1 = 둥근 알갱이) */
    private long = 1,
    geo: G = new THREE.SphereGeometry(1, 9, 7)
  ) {
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) this.at.push(place(i));
    this.update(0, 0);
  }
  /** shift(i) 를 주면 알갱이마다 자리를 옮긴다 */
  update(t: number, count: number, shift?: (i: number) => Pt): void {
    if (count <= 0 && this.k <= 0) {
      this.mesh.visible = false;
      this.k = 0;
      return;
    }
    this.k = count;
    this.mesh.visible = count > 0;
    this.mesh.count = Math.max(1, Math.min(this.n, Math.ceil(count)));
    for (let i = 0; i < this.mesh.count; i++) {
      const [x, y, z] = this.at[i]!;
      const d = shift?.(i);
      const s = this.r * clamp01(count - i);
      DUMMY.position.set(x + (d?.[0] ?? 0) + Math.sin(t * 1.3 + i * 2.1) * this.jig, y + (d?.[1] ?? 0) + Math.sin(t * 1.7 + i * 1.3) * this.jig, z + (d?.[2] ?? 0) + Math.cos(t * 1.1 + i * 1.7) * this.jig);
      DUMMY.rotation.set(0, i * 1.9 + (this.jig ? t * 0.4 : 0), this.jig ? i * 0.7 : 0);
      DUMMY.scale.set(Math.max(1e-5, s * this.long), Math.max(1e-5, s), Math.max(1e-5, s));
      DUMMY.updateMatrix();
      this.mesh.setMatrixAt(i, DUMMY.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** 둥근 자리(반지름 r) 안에 고르게 흩은 자리 */
export function inDisc(n: number, r: number, y: number, x = 0, z = 0): (i: number) => Pt {
  return (i) => {
    const a = i * 2.39996;
    const q = Math.sqrt((i + 0.5) / n) * r;
    return [x + Math.cos(a) * q, y, z + Math.sin(a) * q];
  };
}

/** 병원체 꼴(판정 11: 단순하고 무섭지 않은 꼴) — 둥근 알 + 짧은 돌기. 반지름 1 */
export function virusG(n = 14): G {
  const out: G[] = [new THREE.SphereGeometry(0.72, 14, 10)];
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2;
    const a = i * 2.39996;
    const q = Math.sqrt(1 - y * y);
    const d: Pt = [Math.cos(a) * q, y, Math.sin(a) * q];
    out.push(rodG([d[0] * 0.66, d[1] * 0.66, d[2] * 0.66], [d[0] * 0.92, d[1] * 0.92, d[2] * 0.92], 0.07, 5), sphG(0.13, d[0] * 0.95, d[1] * 0.95, d[2] * 0.95, 6));
  }
  return mergeGeos(out);
}

// ───────── 움직이는 카드 ─────────

/** 그림 카드 여러 장(그림은 한 장에 모으고, 카드 하나 = 그리기 호출 하나). 목표 자리로 부드럽게 옮겨 간다 */
export class Plates {
  readonly meshes: THREE.Mesh[] = [];
  private goal: Pt[] = [];
  private cv = document.createElement('canvas');
  private tex: THREE.CanvasTexture;
  private pw: number;
  private ph: number;
  constructor(
    parent: THREE.Object3D,
    private n: number,
    w: number,
    h: number,
    private draw: (g: CanvasRenderingContext2D, i: number, w: number, h: number) => void,
    tilt = -0.22,
    px = 640
  ) {
    this.pw = Math.round(w * px);
    this.ph = Math.round(h * px);
    this.cv.width = this.pw * n;
    this.cv.height = this.ph;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    const mat = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false });
    for (let i = 0; i < n; i++) {
      const g = new THREE.BoxGeometry(w, h, 0.02);
      const uv = g.attributes.uv as THREE.BufferAttribute;
      const inFace = (k: number): boolean => k >= 16 && k < 20; // 앞면(+z)만 그림, 나머지는 카드 테 색
      for (let k = 0; k < uv.count; k++) uv.setXY(k, inFace(k) ? (i + uv.getX(k)) / n : (i + 0.004) / n, inFace(k) ? uv.getY(k) : 0.01);
      const m = new THREE.Mesh(g, mat);
      m.rotation.x = tilt;
      parent.add(m);
      this.meshes.push(m);
      this.goal.push([0, 0, 0]);
    }
  }
  /** 처음 그림도 부르는 쪽이 한 번 불러 준다 */
  redraw(): void {
    const g = this.cv.getContext('2d')!;
    g.clearRect(0, 0, this.cv.width, this.ph);
    for (let i = 0; i < this.n; i++) {
      g.save();
      g.translate(i * this.pw, 0);
      g.beginPath();
      g.rect(0, 0, this.pw, this.ph);
      g.clip();
      this.draw(g, i, this.pw, this.ph);
      g.restore();
    }
    this.tex.needsUpdate = true;
  }
  to(i: number, p: Pt): void {
    this.goal[i] = p;
  }
  snap(): void {
    this.meshes.forEach((m, i) => m.position.set(...this.goal[i]!));
  }
  update(dt: number): void {
    this.meshes.forEach((m, i) => {
      const q = this.goal[i]!;
      const far = Math.hypot(m.position.x - q[0], m.position.z - q[2]);
      m.position.set(ease(m.position.x, q[0], dt, 7), ease(m.position.y, q[1] + Math.min(0.12, far * 0.4), dt, 9), ease(m.position.z, q[2], dt, 7));
    });
  }
}

/** 카드 바탕: 크림색 종이 + 색 테 + 가운데 글(「 · 」 앞뒤로 두 줄) */
export function cardFace(g: CanvasRenderingContext2D, w: number, h: number, text: string, color: number): void {
  g.fillStyle = css(color);
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#fbf6ea';
  roundRect(g, 7, 7, w - 14, h - 14, 8);
  g.fill();
  const parts = text.split(' · ');
  if (parts.length > 1) {
    txt(g, parts[0]!, w / 2, h * 0.32, h * 0.27, css(color), 'center', 900, w - 34);
    txt(g, parts[1]!, w / 2, h * 0.68, h * 0.2, '#22292b', 'center', 800, w - 30);
  } else {
    // 긴 글은 가운데 빈칸에서 두 줄로
    const words = text.split(' ');
    if (words.length > 1 && text.length > 7) {
      let cut = 1;
      for (let k = 1; k < words.length; k++) if (Math.abs(words.slice(0, k).join(' ').length - text.length / 2) < Math.abs(words.slice(0, cut).join(' ').length - text.length / 2)) cut = k;
      txt(g, words.slice(0, cut).join(' '), w / 2, h * 0.35, h * 0.21, '#22292b', 'center', 900, w - 30);
      txt(g, words.slice(cut).join(' '), w / 2, h * 0.65, h * 0.21, '#22292b', 'center', 900, w - 30);
    } else txt(g, text, w / 2, h / 2, h * 0.25, '#22292b', 'center', 900, w - 30);
  }
}

// ───────── 체험 창 뼈대 ─────────

/** 단추 여러 개를 한 줄에 */
export function addRow(p: ExpPanel, ...items: HTMLElement[]): HTMLElement {
  const r = el('div', 'gm-row');
  r.append(...items);
  p.body.appendChild(r);
  return r;
}

export interface Seg {
  el: HTMLElement;
  set(i: number): void;
}

/** 이름이 붙은 하나 고르기(ExpPanel.choices) — 단추에 data-k(<앞머리><번호>) */
export function pickSeg(p: ExpPanel, title: string, labels: string[], key: string, onPick: (i: number) => void, active = 0): Seg {
  if (title) p.body.appendChild(el('div', 'gm-sec', title));
  const seg = p.choices(labels, onPick, active);
  seg.el.querySelectorAll<HTMLButtonElement>('button').forEach((b, i) => (b.dataset.k = `${key}${i}`));
  return seg;
}

export interface Bar {
  set(k: number, text?: string): void;
}
/** 이름이 적힌 막대 */
export function bar(parent: HTMLElement, label: string, color: string): Bar {
  const d = el('div', 'gm-bar');
  const i = el('i');
  const b = el('b', '', label);
  i.style.background = color;
  d.append(i, b);
  parent.appendChild(d);
  let key = '';
  return {
    set(k, text = '') {
      const q = `${k.toFixed(3)}|${text}`;
      if (q === key) return;
      key = q;
      i.style.width = `${clamp01(k) * 100}%`;
      b.textContent = text ? `${label} · ${text}` : label;
    }
  };
}

/** 카드를 차례대로 놓기: 누르면 다음 빈자리로, 놓은 것을 누르면 뺀다. slots[자리] = 카드 번호 */
export class Order {
  slots: number[] = [];
  private bs: HTMLButtonElement[] = [];
  constructor(
    private n: number,
    private labels: () => string[],
    private onChange: () => void,
    /** 막힌 카드(누를 수 없음) */
    private locked: (i: number) => boolean = () => false
  ) {}
  ui(parent: HTMLElement, title: string, key: string, order: number[]): void {
    parent.append(el('div', 'gm-sec', title), el('p', 'mk-exp-note', UI.put));
    const box = el('div', 'gm-pick col');
    this.bs = [];
    for (const i of order) {
      const b = btn('', `${key}${i}`, () => this.toggle(i), '');
      this.bs[i] = b;
      box.appendChild(b);
    }
    parent.appendChild(box);
    this.sync();
  }
  toggle(i: number): void {
    if (this.locked(i)) return;
    const at = this.slots.indexOf(i);
    if (at >= 0) this.slots = this.slots.filter((q) => q !== i);
    else this.slots = [...this.slots, i];
    this.onChange();
    this.sync();
  }
  full(): boolean {
    return this.slots.length === this.n;
  }
  /** 차례가 0,1,2… 와 맞는가 */
  right(): boolean {
    return this.full() && this.slots.every((q, i) => q === i);
  }
  clear(): void {
    this.slots = [];
    this.sync();
  }
  sync(): void {
    const L = this.labels();
    this.bs.forEach((b, i) => {
      const at = this.slots.indexOf(i);
      b.textContent = at >= 0 ? `${UI.nth[at]} — ${L[i]}` : L[i]!;
      b.classList.toggle('sel', at >= 0);
      b.disabled = this.locked(i);
    });
  }
}

/** 왼쪽 카드를 고르고 오른쪽을 눌러 짝을 맞춘다. answer[왼쪽] = 오른쪽 번호 */
export class Match {
  sel = -1;
  done: boolean[];
  private a: HTMLButtonElement[] = [];
  private b: HTMLButtonElement[] = [];
  /** touch = 단추를 누르자마자(고르기·잇기 전에), onPick = 카드를 고른 뒤, onTry = 이어 본 뒤(고른 카드가 없으면 a = −1) */
  constructor(private answer: number[], private touch: () => void, private onTry: (a: number, b: number, ok: boolean) => void, private onPick: (a: number) => void = () => {}) {
    this.done = answer.map(() => false);
  }
  ui(parent: HTMLElement, ta: string, la: string[], oa: number[], tb: string, lb: string[], ob: number[]): void {
    const make = (title: string, labels: string[], order: number[], key: string, on: (i: number) => void): HTMLButtonElement[] => {
      parent.appendChild(el('div', 'gm-sec', title));
      const box = el('div', 'gm-pick');
      const out: HTMLButtonElement[] = [];
      for (const i of order) {
        out[i] = btn(labels[i]!, `${key}${i}`, () => on(i), '');
        box.appendChild(out[i]!);
      }
      parent.appendChild(box);
      return out;
    };
    this.a = make(ta, la, oa, 'a', (i) => {
      if (this.done[i]) return;
      this.touch();
      this.pick(i);
    });
    this.b = make(tb, lb, ob, 'b', (i) => {
      if (this.all()) return; // 다 이은 뒤에는 고를 카드가 없다 — 성공 글을 그대로 둔다
      this.touch();
      const a = this.sel;
      if (a < 0 || this.done[a]) return this.onTry(-1, i, false);
      this.try(a, i);
    });
  }
  pick(i: number): void {
    this.sel = i;
    this.sync();
    this.onPick(i);
  }
  /** 맞으면 짝을 잇는다 */
  try(a: number, b: number): void {
    const ok = this.answer[a] === b;
    if (ok) {
      this.done[a] = true;
      this.sel = -1;
    }
    this.sync();
    if (!ok) this.b[b]?.classList.add('bad');
    this.onTry(a, b, ok);
  }
  all(): boolean {
    return this.done.every(Boolean);
  }
  clear(): void {
    this.sel = -1;
    this.done = this.answer.map(() => false);
    this.sync();
  }
  private sync(): void {
    this.a.forEach((q, i) => {
      q.className = this.done[i] ? 'done' : this.sel === i ? 'sel' : '';
      q.disabled = this.done[i]!;
    });
    this.b.forEach((q, i) => {
      const got = this.answer.findIndex((r, k) => r === i && this.done[k]);
      q.className = got >= 0 ? 'good' : '';
    });
  }
}

export interface LabOpts {
  text: StationText;
  exp: { how: string; easy: string; normal: string; demo: string };
  /** 조작 칸 짓기 */
  controls(p: ExpPanel, x: ExperienceCtx): void;
  /** 처음 꼴로(열 때·「처음부터」·쉬움/보통을 바꿀 때·나갈 때) */
  reset(): void;
  /** 시범: lab.after 로 차례를 넣는다 */
  demo(): void;
  /** 결과 줄 아래에 더 붙일 것(생각 고르기 등) */
  below?(p: ExpPanel): void;
  exit?(): void;
  notes?: (NoteKey | string)[];
  view: { pos: Pt; target: Pt };
  bubbleY: number;
}

/**
 * 전시대 하나의 체험: 쉬움/보통(data-k lv0·lv1) → 하는 법 → 조작 칸 → 결과 줄 → 시범(demo)·처음부터(reset) → 생각 고르기 → 설명·꼬리표·여섯 물음·사진.
 * 난이도를 바꾸면 처음 꼴로 돌아가 앞 결과가 남지 않는다. 사용자가 조작하면 user() 를 불러 돌던 시범을 멈추고 앞 결과를 지운다.
 */
export class Lab {
  easy = true;
  /** 창이 열려 있나 */
  on = false;
  demoing = false;
  res: ResultLine | null = null;
  private t = 0;
  private timers: { at: number; fn: () => void }[] = [];
  private ideas: HTMLButtonElement[] = [];
  readonly exp: Exp;

  constructor(c: Ctx, s: Slot, private o: LabOpts) {
    const T = o.text;
    const fx = Math.sin(s.yaw);
    const fz = Math.cos(s.yaw);
    this.exp = new Exp({
      title: T.title,
      line: T.line,
      desc: T.desc,
      view: o.view,
      orbit: [1.3, 7],
      build: (x, p) => {
        this.on = true;
        this.easy = true;
        const help = el('p', 'mk-exp-note', o.exp.easy);
        pickSeg(p, '', UI.levels, 'lv', (i) => {
          this.easy = i === 0;
          help.textContent = this.easy ? o.exp.easy : o.exp.normal;
          this.reset();
        });
        p.body.appendChild(help);
        p.text(o.exp.how);
        o.controls(p, x);
        this.res = resultLine(p.body);
        addRow(
          p,
          btn(UI.demo, 'demo', () => {
            this.reset();
            this.demoing = true;
            this.res?.set('info', o.exp.demo);
            o.demo();
          }),
          btn(UI.reset, 'reset', () => this.reset())
        );
        o.below?.(p);
        this.reset();
      },
      after: (_x, p) => {
        const n = el('p', 'mk-exp-note');
        for (const k of o.notes ?? ['simple']) n.append(noteEl(k), ' ');
        p.body.appendChild(n);
        infoInto(p, T, ZONE_COLOR[s.zone]);
      },
      exit: () => {
        this.on = false;
        this.reset();
        this.res = null;
        this.ideas = [];
        o.exit?.();
      }
    });
    c.kit.station({
      id: s.id,
      title: T.title,
      pos: [s.pos[0] + fx * 1.0, s.pos[1] + fz * 1.0],
      object: new THREE.Group(),
      pedestal: 'none',
      collide: 0,
      spot: false,
      reach: 2.6,
      bubbleY: o.bubbleY,
      verb: T.verb ?? UI.try,
      experience: this.exp,
      desc: T.desc
    });
  }

  after(sec: number, fn: () => void): void {
    this.timers.push({ at: this.t + sec, fn });
  }
  /** 기다리던 일을 모두 버린다 */
  clear(): void {
    this.timers = [];
  }
  /** 사용자가 손댔다 — 시범이면 처음부터 다시, 아니면 앞 결과 글만 지운다 */
  user(): void {
    if (this.demoing) return this.reset();
    this.res?.set('', '');
  }
  reset(): void {
    this.demoing = false;
    this.timers = [];
    this.res?.set('', '');
    for (const b of this.ideas) b.classList.remove('good', 'bad');
    this.o.reset();
  }
  tick(dt: number): void {
    this.t += Math.min(dt, 0.1);
    if (!this.timers.length) return;
    const due = this.timers.filter((q) => q.at <= this.t);
    if (!due.length) return;
    this.timers = this.timers.filter((q) => q.at > this.t);
    for (const q of due.sort((a, b) => a.at - b.at)) q.fn();
  }
  /** 생각 고르기: opts[0] 이 맞는 생각. order 로 보이는 차례를 바꾼다(data-k idea<번호>) */
  idea(p: ExpPanel, opts: string[], ok: string, bad: string, order = [1, 0]): void {
    p.body.appendChild(el('div', 'gm-sec', UI.think));
    const box = el('div', 'gm-why');
    this.ideas = [];
    for (const i of order) {
      const b = btn(
        opts[i]!,
        `idea${i}`,
        () => {
          if (this.demoing) this.reset();
          for (const q of this.ideas) q.classList.remove('good', 'bad');
          b.classList.add(i === 0 ? 'good' : 'bad');
          this.res?.set(i === 0 ? 'ok' : 'bad', i === 0 ? ok : bad);
        },
        ''
      );
      this.ideas.push(b);
      box.appendChild(b);
    }
    p.body.appendChild(box);
  }
  dispose(): void {
    this.exp.exit();
  }
}
