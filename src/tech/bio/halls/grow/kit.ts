// 전시대를 짓는 도우미 — 기하 합치기, 자리 좌표 바꾸기, 자주 쓰는 모형(집·불꽃·김·전등·에너지 점), 체험 창 뼈대(Lab).
// 그리기 호출을 줄이려고 되풀이되는 물체는 모두 InstancedMesh 하나로 그린다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { noteEl, type NoteKey } from '../../../shared/note';
import { type Ctx, Exp, TagBag, btn, clamp01, el, infoInto, levelRow, resultLine, ZONE_COLOR } from './common';
import { UI, type StationText } from './data';
import type { Slot } from './zone';

export type Pt = [number, number, number];
type G = THREE.BufferGeometry;

/** 작은 이름표 묶음(모형 부품 이름) — index.ts 가 끝에 한 번 flush 한다(그리기 호출 1) */
export const SMALL = { bag: new TagBag(0.055) };

// ───────── 기하 ─────────

/** 기하 여러 개를 하나로(색인 여부·덧붙은 속성이 달라도 합친다) */
export function mergeGeos(list: G[]): G {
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

export function boxG(w: number, h: number, d: number, x = 0, y = 0, z = 0): G {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

/** 원기둥(축 방향 고르기). r0 = 아래(−축) 반지름을 다르게 줄 때 */
export function cylG(r: number, h: number, axis: 'x' | 'y' | 'z', x = 0, y = 0, z = 0, seg = 24, r0 = r): G {
  const g = new THREE.CylinderGeometry(r, r0, h, seg);
  if (axis === 'x') g.rotateZ(-Math.PI / 2);
  else if (axis === 'z') g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}

/** 두 점을 잇는 둥근 막대 */
export function rodG(a: Pt, b: Pt, r: number, seg = 6): G {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const len = Math.max(1e-4, va.distanceTo(vb));
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()));
  const m = va.add(vb).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}

/** 점들을 부드럽게 잇는 관(전선) */
export function tubeG(pts: Pt[], r: number, seg = 40, tension = 0.5): G {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', tension), seg, r, 6, false);
}

/** 길을 통째로 옮긴 것 */
export const shift = (pts: Pt[], off: Pt, k = 1): Pt[] => pts.map(([x, y, z]) => [x + off[0] * k, y + off[1] * k, z + off[2] * k]);

/** 색을 칠한다(꼭짓점 색). 색이 다른 조각을 paintAll 로 모으면 재질 하나(M.vc)로 한 번에 그린다 */
export function paintG(g: G, hex: number): G {
  const n = g.attributes.position!.count;
  const k = new THREE.Color(hex);
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) k.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/** 칠한 기하 여러 개를 하나로(위치·법선·색만 남긴다) */
export function paintAll(list: G[]): G {
  const out = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (!n.attributes.normal) n.computeVertexNormals();
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') n.deleteAttribute(k);
    return n;
  });
  const m = mergeGeometries(out, false);
  for (const g of new Set([...list, ...out])) g.dispose();
  return m ?? new THREE.BufferGeometry();
}

/** 여러 기하를 같은 색으로 */
export const paint = (hex: number, ...list: G[]): G => paintG(mergeGeos(list), hex);

/** 움직이지 않는 칠한 물체 모으기 — index.ts 가 끝에 한 번 flush 한다(방 전체에서 그리기 호출 1) */
export const PAINTED = { list: [] as G[] };
/** 자리 좌표로 칠한 기하를 정적 모음에 */
export function addPaint(s: Slot, top: number, ...geos: G[]): void {
  const g = paintAll(geos);
  g.rotateY(s.yaw);
  g.translate(s.pos[0], top, s.pos[1]);
  PAINTED.list.push(g);
}
export function flushPaint(c: Ctx): void {
  if (!PAINTED.list.length) return;
  const m = new THREE.Mesh(paintAll(PAINTED.list), c.M.vc);
  PAINTED.list = [];
  m.name = 'grow:painted';
  m.receiveShadow = true;
  c.kit.root.add(m);
}

export const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────── 자리 좌표 ─────────

/** 자리 좌표(전시물 가운데 기준, x 오른쪽·z 통로 쪽·y 받침 윗면 위)를 방 좌표로 */
export function worldOf(s: Slot, top: number): (lx: number, y: number, lz: number) => Pt {
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  return (lx, y, lz) => [s.pos[0] + lx * fz + lz * fx, top + y, s.pos[1] - lx * fx + lz * fz];
}

/** 자리 좌표로 지은 기하를 합쳐 정적 묶음에(움직이지 않는 것) */
export function addStat(c: Ctx, s: Slot, top: number, geos: G[], mat: THREE.Material): void {
  const g = mergeGeos(geos);
  g.rotateY(s.yaw);
  g.translate(s.pos[0], top, s.pos[1]);
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  c.statics.add(m);
}

/** 자리 좌표 묶음(받침 윗면에 놓고 slot.yaw 로 돌림) */
export function localGroup(c: Ctx, s: Slot, top: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(s.pos[0], top, s.pos[1]);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  return g;
}

// ───────── 되풀이 물체(그리기 호출 하나씩) ─────────

const DUMMY = new THREE.Object3D();
const COL = new THREE.Color();

/** 길을 따라 흐르는 점(에너지·물·증기가 가는 쪽). 길은 꺾은선, 빠르기는 update 의 dv(길이/틀) */
export class FlowDots {
  readonly mesh: THREE.InstancedMesh;
  private path = new THREE.CurvePath<THREE.Vector3>();
  private len = 1;
  private off = 0;
  /** 흐르는 구간의 끝(0~1) — 중간에서 끊겼을 때 */
  upTo = 1;
  constructor(
    pts: Pt[],
    private n: number,
    private r: number,
    mat: THREE.Material
  ) {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), mat, n);
    this.mesh.frustumCulled = false;
    this.setPath(pts);
  }
  setPath(pts: Pt[]): void {
    this.path = new THREE.CurvePath();
    for (let i = 1; i < pts.length; i++) this.path.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i - 1]!), new THREE.Vector3(...pts[i]!)));
    this.path.updateArcLengths();
    this.len = Math.max(1e-3, this.path.getLength());
    this.place(1);
  }
  private place(k: number): void {
    for (let i = 0; i < this.n; i++) {
      const u = (i / this.n + this.off) % 1;
      const p = this.path.getPoint(u);
      DUMMY.position.copy(p ?? v3(0, 0, 0));
      DUMMY.rotation.set(0, 0, 0);
      DUMMY.scale.setScalar(u <= this.upTo ? this.r * k : 1e-5);
      DUMMY.updateMatrix();
      this.mesh.setMatrixAt(i, DUMMY.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  /** v = 1초에 가는 길이(m). 0 이면 숨는다 */
  update(dt: number, v: number, k = 1): void {
    const on = v > 1e-3;
    this.mesh.visible = on;
    if (!on) return;
    this.off = (this.off + (v * dt) / this.len) % 1;
    this.place(k);
  }
}

/** 불꽃: 물방울 꼴 여럿이 흔들린다. k 0~1 크기 */
export class Flame {
  readonly mesh: THREE.InstancedMesh;
  private seeds: [number, number, number][] = [];
  constructor(
    n: number,
    private spread: number,
    private h: number
  ) {
    const prof = new THREE.SplineCurve(
      [
        [0, 0],
        [0.3, 0.1],
        [0.4, 0.28],
        [0.27, 0.58],
        [0.1, 0.84],
        [0, 1]
      ].map(([a, b]) => new THREE.Vector2(a!, b!))
    )
      .getPoints(16)
      .map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
    this.mesh = new THREE.InstancedMesh(new THREE.LatheGeometry(prof, 18), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.88, toneMapped: false, depthWrite: false }), n);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4;
      const q = Math.sqrt(i / n);
      this.seeds.push([Math.cos(a) * q, Math.sin(a) * q, i * 1.7]);
      this.mesh.setColorAt(i, COL.set(i % 3 === 0 ? 0xffd860 : i % 3 === 1 ? 0xff9a2e : 0xf2602a));
    }
    this.update(0, 0);
  }
  update(t: number, k: number): void {
    this.mesh.visible = k > 0.02;
    if (!this.mesh.visible) return;
    this.seeds.forEach(([x, z, p], i) => {
      const flick = 0.8 + 0.2 * Math.sin(t * 9 + p * 3) + 0.12 * Math.sin(t * 15 + p);
      const near = 1 - 0.55 * Math.hypot(x, z);
      DUMMY.position.set(x * this.spread, 0, z * this.spread);
      DUMMY.rotation.set(Math.sin(t * 3 + p) * 0.12, 0, Math.cos(t * 2.6 + p) * 0.12);
      DUMMY.scale.set(this.h * 0.5 * near * k, this.h * near * flick * k, this.h * 0.5 * near * k);
      DUMMY.updateMatrix();
      this.mesh.setMatrixAt(i, DUMMY.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** 김(하얀 뭉치): at(i, u, t) 이 자리와 크기를 정한다 */
export class Puffs {
  readonly mesh: THREE.InstancedMesh;
  constructor(
    private n: number,
    mat: THREE.Material
  ) {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }
  update(on: boolean, at: (i: number) => [number, number, number, number]): void {
    this.mesh.visible = on;
    if (!on) return;
    for (let i = 0; i < this.n; i++) {
      const [x, y, z, r] = at(i);
      DUMMY.position.set(x, y, z);
      DUMMY.rotation.set(0, 0, 0);
      DUMMY.scale.setScalar(Math.max(1e-5, r));
      DUMMY.updateMatrix();
      this.mesh.setMatrixAt(i, DUMMY.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** 전등 여럿(그리기 호출 1). set(i, k) 로 밝기 0~1 */
export class LampSet {
  readonly mesh: THREE.InstancedMesh;
  private k: number[];
  constructor(at: Pt[], geo: G, private dark = 0x55524c, private lit = 0xffe38a) {
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ toneMapped: false }), at.length);
    this.mesh.frustumCulled = false;
    this.k = at.map(() => -1);
    at.forEach((p, i) => {
      this.move(i, p);
      this.set(i, 0);
    });
  }
  move(i: number, p: Pt): void {
    DUMMY.position.set(...p);
    DUMMY.rotation.set(0, 0, 0);
    DUMMY.scale.setScalar(1);
    DUMMY.updateMatrix();
    this.mesh.setMatrixAt(i, DUMMY.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  set(i: number, k: number): void {
    if (this.k[i] === k) return;
    this.k[i] = k;
    this.mesh.setColorAt(i, COL.set(this.dark).lerp(new THREE.Color(this.lit), clamp01(k)));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

export const steamMat = (c: Ctx): THREE.Material =>
  c.P.get('gw:steam', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: c.bright ? 0.15 : 0.25, transparent: true, opacity: 0.55, roughness: 1, depthWrite: false }));

// ───────── 체험 창 뼈대 ─────────

/** 단추 여러 개를 한 줄에 */
export function addRow(p: ExpPanel, ...items: HTMLElement[]): HTMLElement {
  const r = el('div', 'gw-row');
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
  if (title) p.body.appendChild(el('div', 'gw-sec', title));
  const seg = p.choices(labels, onPick, active);
  seg.el.querySelectorAll<HTMLButtonElement>('button').forEach((b, i) => (b.dataset.k = `${key}${i}`));
  return seg;
}

export interface Bar {
  set(k: number, text?: string, color?: string): void;
}
/** 이름이 적힌 막대 */
export function bar(parent: HTMLElement, label: string, color: string): Bar {
  const d = el('div', 'gw-bar');
  const i = el('i');
  const b = el('b', '', label);
  i.style.background = color;
  d.append(i, b);
  parent.appendChild(d);
  let key = '';
  return {
    set(k, text = '', col = color) {
      const q = `${k.toFixed(3)}|${text}|${col}`;
      if (q === key) return;
      key = q;
      i.style.width = `${clamp01(k) * 100}%`;
      i.style.background = col;
      b.textContent = text ? `${label} · ${text}` : label;
    }
  };
}

export interface LabOpts {
  text: StationText;
  exp: { how: string; easy: string; normal: string; demo: string };
  /** 조작 칸 짓기 */
  controls(p: ExpPanel, x: ExperienceCtx): void;
  /** 처음 꼴로(열 때·「처음부터」·나갈 때) */
  reset(): void;
  /** 시범: lab.after 로 차례를 넣는다 */
  demo(): void;
  /** 쉬움/보통이 바뀔 때 */
  level?(): void;
  /** 결과 줄 아래에 더 붙일 것(생각 고르기 등) */
  below?(p: ExpPanel): void;
  enter?(x: ExperienceCtx): void;
  exit?(): void;
  notes?: (NoteKey | string)[];
  view: { pos: Pt; target: Pt };
  bubbleY: number;
}

/**
 * 전시대 하나의 체험: 쉬움/보통(data-k lv0·lv1) → 하는 법 → 조작 칸 → 결과 줄 → 시범(demo)·처음부터(reset) → 생각 고르기 → 설명·꼬리표·여섯 물음·사진.
 * 사용자가 조작하면 user() 를 불러 돌던 시범을 멈춘다. 시간이 걸리는 일은 after(초, 할 일).
 */
export class Lab {
  easy = true;
  /** 창이 열려 있나 */
  on = false;
  demoing = false;
  /** 생각 고르기의 답글을 읽을 동안(초) 저절로 바뀌는 결과 줄을 멈춘다 */
  hold = 0;
  res: ReturnType<typeof resultLine> | null = null;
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
        levelRow(p, o.exp.easy, o.exp.normal, (e) => {
          this.easy = e;
          // 앞 난이도에서 나온 글과 돌던 시범을 남기지 않는다
          this.user();
          this.res?.set('', '');
          for (const b of this.ideas) b.classList.remove('good', 'bad');
          o.level?.();
        });
        p.body.querySelectorAll<HTMLButtonElement>('.mk-exp-seg button').forEach((b, i) => (b.dataset.k = `lv${i}`));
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
        o.enter?.(x);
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
  clear(): void {
    this.timers = [];
  }
  /** 사용자가 손댔다 — 시범이면 멈춘다 */
  user(): void {
    this.hold = 0;
    if (!this.demoing) return;
    this.demoing = false;
    this.timers = [];
    this.res?.set('', '');
  }
  reset(): void {
    this.demoing = false;
    this.hold = 0;
    this.timers = [];
    this.res?.set('', '');
    for (const b of this.ideas) b.classList.remove('good', 'bad');
    this.o.reset();
  }
  tick(dt: number): void {
    this.t += Math.min(dt, 0.1);
    this.hold = Math.max(0, this.hold - dt);
    if (!this.timers.length) return;
    const due = this.timers.filter((q) => q.at <= this.t);
    if (!due.length) return;
    this.timers = this.timers.filter((q) => q.at > this.t);
    for (const q of due.sort((a, b) => a.at - b.at)) q.fn();
  }
  /** 생각 고르기: opts[0] 이 맞는 생각. order 로 보이는 차례를 바꾼다(data-k idea<번호>) */
  idea(p: ExpPanel, opts: string[], ok: string, bad: string, order = [1, 0]): void {
    p.body.appendChild(el('div', 'gw-sec', UI.think));
    const box = el('div', 'gw-why');
    this.ideas = [];
    for (const i of order) {
      const b = btn(
        opts[i]!,
        `idea${i}`,
        () => {
          for (const q of this.ideas) q.classList.remove('good', 'bad');
          b.classList.add(i === 0 ? 'good' : 'bad');
          this.hold = 7;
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

// ───────── 미생물 알갱이 ─────────

/** 그릇 속에서 꼬물거리는 알갱이(그리기 호출 1). update 의 count 까지만 보인다(소수는 자라나는 중) */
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
    private long = 1
  ) {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 7), mat, n);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) this.at.push(place(i));
    this.update(0, 0);
  }
  /** 자리를 다시 정한다(담긴 그릇이 바뀔 때) */
  move(place: (i: number) => Pt): void {
    this.at = this.at.map((_, i) => place(i));
  }
  update(t: number, count: number): void {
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
      const s = this.r * clamp01(count - i);
      DUMMY.position.set(x + Math.sin(t * 1.3 + i * 2.1) * this.jig, y + Math.sin(t * 1.7 + i * 1.3) * this.jig, z + Math.cos(t * 1.1 + i * 1.7) * this.jig);
      DUMMY.rotation.set(0, i * 1.9 + t * 0.4, i * 0.7);
      DUMMY.scale.set(Math.max(1e-5, s * this.long), Math.max(1e-5, s), Math.max(1e-5, s));
      DUMMY.updateMatrix();
      this.mesh.setMatrixAt(i, DUMMY.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** 둥근 통(반지름 r, 높이 y0~y1) 안에 고르게 흩은 자리 */
export function inCan(r: number, y0: number, y1: number, x = 0, z = 0): (i: number) => Pt {
  return (i) => {
    const a = i * 2.39996;
    const q = Math.sqrt(((i * 0.7549) % 1) * 0.96 + 0.02) * r;
    return [x + Math.cos(a) * q, y0 + ((i * 0.5698 + 0.31) % 1) * (y1 - y0), z + Math.sin(a) * q];
  };
}
