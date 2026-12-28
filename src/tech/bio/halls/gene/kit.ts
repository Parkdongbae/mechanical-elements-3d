// 전시대를 짓는 도우미 — 기하 합치기, 자리 좌표 바꾸기, 되풀이 물체(알갱이 무리), 움직이는 카드(Plates), 체험 창 뼈대(Lab), 차례 놓기(Order)·짝 맞추기(Match)·여럿 고르기(Multi).
// 본보기 관(body/kit.ts)의 것을 옮겨 쓰고, 시범을 끝까지 본 뒤의 한 번이 「마침」이 되지 않게 Lab.win·demoLeft 를, 글자 고르기 Letters 를 더했다.
// 약속: 창의 단추는 열 때 한 번만 짓고 그 뒤로는 글과 꼴만 바꾼다(시범이 도는 동안 누르고 있던 단추가 사라지지 않게). disabled 도 쓰지 않는다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { css, roundRect } from '../../../../musk/kit/text';
import { noteEl, type NoteKey } from '../../../shared/note';
import { type Ctx, type ResultLine, Exp, TagBag, btn, clamp01, ease, el, infoInto, plinthFor, resultLine, txt, ZONE_COLOR, ZONE_GLOW } from './common';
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
  m.name = 'gene:painted';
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

export interface Stage {
  top: number;
  g: THREE.Group;
  W(lx: number, y: number, lz: number): Pt;
  /** 부품 이름표 */
  tg(t: string, x: number, y: number, z: number): void;
  /** 움직이지 않는 칠한 물체 */
  put(...geos: G[]): void;
  color: number;
}
/** 네모 받침 + 자리 묶음 + 앞면 제목 이름표 */
export function stage(c: Ctx, s: Slot, tags: TagBag, title: string): Stage {
  const top = plinthFor(c, s, c.M[ZONE_GLOW[s.zone]]);
  const color = ZONE_COLOR[s.zone];
  const W = worldOf(s, top);
  tags.add(title, W(0, -0.24, 0.815), { yaw: s.yaw, color });
  return { top, g: localGroup(c, s, top), W, color, tg: (t, x, y, z) => SMALL.bag.add(t, W(x, y, z), { yaw: s.yaw, color }), put: (...geos) => addPaint(s, top, ...geos) };
}

/** 그림판 뒤의 틀과 다리(칠한 기하). 판 가운데 [x,y,z], 크기 w×h */
export const frameG = (x: number, y: number, z: number, w: number, h: number): G[] => [
  paint(0x3a4652, boxG(w + 0.05, h + 0.05, 0.03, x, y, z - 0.02)),
  paint(0x8a97a3, ...[-1, 1].flatMap((q) => [cylG(0.014, Math.max(0.01, y - h / 2), 'y', x + q * w * 0.36, (y - h / 2) / 2, z - 0.02, 10), boxG(0.07, 0.014, 0.2, x + q * w * 0.36, 0.007, z - 0.02)]))
];

// ───────── 되풀이 물체(그리기 호출 하나씩) ─────────

export const DUMMY = new THREE.Object3D();
const COL = new THREE.Color();

/** 자리를 매 틀 적어 넣는 되풀이 물체(그리기 호출 1). 크기 0 이면 보이지 않는다 */
export class Dots {
  readonly mesh: THREE.InstancedMesh;
  constructor(parent: THREE.Object3D, geo: G, mat: THREE.Material, n: number) {
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
    for (let i = 0; i < n; i++) this.set(i, 0, 0, 0, 0);
    this.flush();
  }
  set(i: number, x: number, y: number, z: number, s = 1, rz = 0, ry = 0, rx = 0): void {
    DUMMY.position.set(x, y, z);
    DUMMY.rotation.set(rx, ry, rz);
    DUMMY.scale.setScalar(Math.max(1e-5, s));
    DUMMY.updateMatrix();
    this.mesh.setMatrixAt(i, DUMMY.matrix);
  }
  color(i: number, hex: number): void {
    this.mesh.setColorAt(i, COL.set(hex));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  flush(): void {
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** 꺾인 길을 따라 k(0~1) 만큼 간 자리(길이에 고르게) */
export function along(pts: Pt[]): (k: number) => Pt {
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1], pts[i]![2] - pts[i - 1]![2]));
  const L = len[len.length - 1]!;
  return (k) => {
    const d = clamp01(k) * L;
    let i = 1;
    while (i < pts.length - 1 && len[i]! < d) i++;
    const q = clamp01((d - len[i - 1]!) / Math.max(1e-6, len[i]! - len[i - 1]!));
    const a = pts[i - 1]!;
    const b = pts[i]!;
    return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q];
  };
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
  const r = el('div', 'gn-row');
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
  if (title) p.body.appendChild(el('div', 'gn-sec', title));
  const seg = p.choices(labels, onPick, active);
  seg.el.querySelectorAll<HTMLButtonElement>('button').forEach((b, i) => (b.dataset.k = `${key}${i}`));
  return seg;
}

export interface Bar {
  set(k: number, text?: string): void;
}
/** 이름이 적힌 막대 */
export function bar(parent: HTMLElement, label: string, color: string): Bar {
  const d = el('div', 'gn-bar');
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
    /** 누르자마자(놓기 전에) — 시범이면 여기서 처음 꼴로 돌아간 뒤에 이 카드를 놓는다 */
    private touch: () => void,
    private onChange: () => void
  ) {}
  ui(parent: HTMLElement, title: string, key: string, order: number[]): void {
    parent.append(el('div', 'gn-sec', title), el('p', 'mk-exp-note', UI.put));
    const box = el('div', 'gn-pick col');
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
    this.touch();
    const at = this.slots.indexOf(i);
    if (at >= 0) this.slots = this.slots.filter((q) => q !== i);
    else this.slots = [...this.slots, i];
    this.sync();
    this.onChange();
  }
  /** 시범에서 놓기 */
  put(i: number): void {
    this.slots = [...this.slots.filter((q) => q !== i), i];
    this.sync();
    this.onChange();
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
    });
  }
}

/** 여럿 고르기: 누를 때마다 켜지고 꺼진다. on[번호] */
export class Multi {
  on: boolean[];
  private bs: HTMLButtonElement[] = [];
  constructor(
    private labels: string[],
    private touch: () => void,
    private onChange: () => void,
    /** 하나만 고르기(다른 것을 누르면 앞의 것이 꺼진다) */
    private single = false
  ) {
    this.on = labels.map(() => false);
  }
  /** 고른 번호들 */
  get list(): number[] {
    return this.on.flatMap((v, i) => (v ? [i] : []));
  }
  /** 고른 첫 번호(없으면 −1) */
  get one(): number {
    return this.on.indexOf(true);
  }
  ui(parent: HTMLElement, title: string, key: string, order = this.labels.map((_, i) => i)): void {
    if (title) parent.appendChild(el('div', 'gn-sec', title));
    const box = el('div', 'gn-pick');
    this.bs = [];
    for (const i of order) {
      const b = btn(this.labels[i]!, `${key}${i}`, () => {
        this.touch();
        this.set(i, !this.on[i]);
        this.onChange();
      }, '');
      this.bs[i] = b;
      box.appendChild(b);
    }
    parent.appendChild(box);
    this.sync();
  }
  set(i: number, v: boolean): void {
    if (this.single) this.on.fill(false);
    this.on[i] = v;
    this.sync();
  }
  /** 맞고 틀린 것을 색으로(다시 누르면 지워진다) */
  mark(i: number, cls: 'good' | 'bad'): void {
    this.bs[i]?.classList.add(cls);
  }
  clear(): void {
    this.on = this.labels.map(() => false);
    this.sync();
  }
  private sync(): void {
    this.bs.forEach((b, i) => {
      // 쉬움에서 감춘 단추(gn-hide)가 다시 나오지 않게 다른 이름은 건드리지 않는다
      b.classList.remove('good', 'bad');
      b.classList.toggle('sel', !!this.on[i]);
      b.setAttribute('aria-pressed', String(!!this.on[i]));
    });
  }
}

/** 글자 고르기: 줄마다 네 글자 가운데 하나. pick[줄] = 고른 글자 번호(−1 = 아직). data-k 는 <앞머리><줄>_<글자> */
export class Letters {
  pick: number[];
  readonly rows: HTMLElement[] = [];
  private bs: HTMLButtonElement[][] = [];
  constructor(private n: number, private abc: readonly string[], private touch: () => void, private onChange: () => void) {
    this.pick = Array.from({ length: n }, () => -1);
  }
  ui(parent: HTMLElement, key: string): void {
    this.rows.length = 0;
    this.bs = [];
    for (let i = 0; i < this.n; i++) {
      const row = el('div', 'gn-ltr');
      row.appendChild(el('span'));
      this.bs.push(
        this.abc.map((t, k) => {
          const b = btn(t, `${key}${i}_${k}`, () => {
            this.touch();
            this.set(i, k);
            this.onChange();
          }, '');
          row.appendChild(b);
          return b;
        })
      );
      this.rows.push(row);
      parent.appendChild(row);
    }
    this.sync();
  }
  /** 줄 앞의 이름 */
  name(i: number, t: string): void {
    const s = this.rows[i]?.firstElementChild;
    if (s) s.textContent = t;
  }
  set(i: number, k: number): void {
    this.pick[i] = k;
    this.sync();
  }
  mark(i: number, cls: 'good' | 'bad'): void {
    this.bs[i]?.[this.pick[i]!]?.classList.add(cls);
  }
  clear(): void {
    this.pick.fill(-1);
    this.sync();
  }
  private sync(): void {
    this.bs.forEach((r, i) =>
      r.forEach((b, k) => {
        b.className = this.pick[i] === k ? 'sel' : '';
        b.setAttribute('aria-pressed', String(this.pick[i] === k));
      })
    );
  }
}

/** 왼쪽 카드를 고르고 오른쪽을 눌러 짝을 맞춘다. answer[왼쪽] = 오른쪽 번호 */
export class Match {
  sel = -1;
  done: boolean[];
  private a: HTMLButtonElement[] = [];
  private b: HTMLButtonElement[] = [];
  /** touch = 단추를 누르자마자(고르기·잇기 전에), onPick = 카드를 고른 뒤, onTry = 이어 본 뒤(고른 카드가 없으면 a = −1) */
  constructor(private answer: number[], private touch: () => void, private onTry: (a: number, b: number, ok: boolean) => void, private onPick: (a: number) => void = () => {}, private demoing: () => boolean = () => false) {
    this.done = answer.map(() => false);
  }
  ui(parent: HTMLElement, ta: string, la: string[], oa: number[], tb: string, lb: string[], ob: number[]): void {
    const make = (title: string, labels: string[], order: number[], key: string, on: (i: number) => void): HTMLButtonElement[] => {
      parent.appendChild(el('div', 'gn-sec', title));
      const box = el('div', 'gn-pick');
      const out: HTMLButtonElement[] = [];
      for (const i of order) {
        out[i] = btn(labels[i]!, `${key}${i}`, () => on(i), '');
        box.appendChild(out[i]!);
      }
      parent.appendChild(box);
      return out;
    };
    this.a = make(ta, la, oa, 'a', (i) => {
      if (this.done[i] && !this.demoing()) return;
      this.touch(); // 시범이면 처음부터 다시 — 이어진 짝도 비워진다
      this.pick(i);
    });
    this.b = make(tb, lb, ob, 'b', (i) => {
      if (this.all() && !this.demoing()) return; // 다 이은 뒤에는 고를 카드가 없다 — 성공 글을 그대로 둔다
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
      // disabled 로 잠그지 않는다 — 시범이 짝을 잇는 순간 누르고 있던 단추의 클릭이 사라지지 않게
      q.className = this.done[i] ? 'done' : this.sel === i ? 'sel' : '';
      q.setAttribute('aria-disabled', String(!!this.done[i]));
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
  /** 시범이 끝까지 가서 답이 차 있나 — 다음 조작 때 처음 꼴로 비운다 */
  demoLeft = false;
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
  /** 시범이 도는 중이거나 시범이 채워 둔 답이 남아 있나 */
  get shown(): boolean {
    return this.demoing || this.demoLeft;
  }
  /** 다 맞혔다(성공 글). 시범이면 시범을 끝내고, 채워 둔 답은 다음 조작 때 비운다 */
  win(text: string): void {
    this.demoLeft = this.demoing;
    this.demoing = false;
    this.timers = [];
    this.res?.set('ok', text);
  }
  /** 사용자가 손댔다 — 시범이면(끝난 시범도) 처음부터 다시, 아니면 앞 결과 글만 지운다 */
  user(): void {
    if (this.shown) return this.reset();
    this.res?.set('', '');
  }
  reset(): void {
    this.demoing = this.demoLeft = false;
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
    p.body.appendChild(el('div', 'gn-sec', UI.think));
    const box = el('div', 'gn-why');
    this.ideas = [];
    for (const i of order) {
      const b = btn(
        opts[i]!,
        `idea${i}`,
        () => {
          if (this.shown) this.reset();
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
