// 전시대를 짓는 도우미 — 기하 합치기, 색칠한 기하(pBox…), 자리 좌표 바꾸기, 되풀이 물체(신호 점·전등·인스턴스 자리), 체험 창 뼈대(Lab), 「재기 → 판단하기 → 움직이기」 줄(chainRow).
// 앞 관(blend/kit.ts)의 것을 옮겨 쓴다. 그리기 호출을 줄이려고 되풀이되는 물체는 모두 InstancedMesh 하나로 그린다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExperienceCtx } from '../../../../musk/types';
import type { ExpPanel } from '../../../../musk/kit/ui';
import { noteEl, type NoteKey } from '../../../shared/note';
import { FONT, roundRect } from '../../../../musk/kit/text';
import { type Ctx, Board, Exp, TagBag, btn, clamp01, el, infoInto, levelRow, paint, plinthFor, resultLine, ZONE_COLOR, ZONE_GLOW } from './common';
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

/** 원기둥(축 방향 고르기). r = +축 쪽 반지름, r0 = −축 쪽 반지름 */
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

/** 점들을 부드럽게 잇는 관 */
export function tubeG(pts: Pt[], r: number, seg = 40, sides = 6): G {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), seg, r, sides, false);
}

// ───────── 색칠한 기하(M.paint·M.metal·M.glowing 과 함께) ─────────

export const pBox = (hex: number, w: number, h: number, d: number, x = 0, y = 0, z = 0): G => paint(boxG(w, h, d, x, y, z), hex);
export const pCyl = (hex: number, r: number, h: number, axis: 'x' | 'y' | 'z', x = 0, y = 0, z = 0, seg = 20, r0 = r): G => paint(cylG(r, h, axis, x, y, z, seg, r0), hex);
export const pRod = (hex: number, a: Pt, b: Pt, r: number, seg = 8): G => paint(rodG(a, b, r, seg), hex);
export const pTube = (hex: number, pts: Pt[], r: number, seg = 40): G => paint(tubeG(pts, r, seg), hex);
export const pBall = (hex: number, r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1): G => {
  const g = new THREE.SphereGeometry(r, 16, 12);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return paint(g, hex);
};
/** 꺾은 길을 따라가는 전선 */
export const pWire = (hex: number, pts: Pt[], r = 0.008): G[] => pts.slice(1).map((p, i) => pRod(hex, pts[i]!, p, r));

export const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────── 자리 좌표 ─────────

/** 자리 좌표(전시물 가운데 기준, x 오른쪽·z 통로 쪽·y 받침 윗면 위)를 방 좌표로 */
export function worldOf(s: Slot, top: number): (lx: number, y: number, lz: number) => Pt {
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  return (lx, y, lz) => [s.pos[0] + lx * fz + lz * fx, top + y, s.pos[1] - lx * fx + lz * fz];
}

export interface Stage {
  top: number;
  /** 자리 좌표 → 방 좌표 */
  W(lx: number, y: number, lz: number): Pt;
  /** 받침 윗면 위 자리 좌표 묶음(움직이는 것) */
  g: THREE.Group;
  /** 움직이지 않는 것(자리 좌표 기하) */
  put(geos: G[], mat: THREE.Material): void;
  /** 작은 이름표(자리 좌표) */
  tg(text: string, x: number, y: number, z: number, color?: number): void;
  /** 움직이는 메시 하나 */
  mesh(geos: G[], mat: THREE.Material, x?: number, y?: number, z?: number, parent?: THREE.Object3D): THREE.Mesh;
}

/** 받침·제목 이름표를 놓고 자리 도우미를 돌려준다 */
export function stage(c: Ctx, s: Slot, tags: TagBag, title: string): Stage {
  const top = plinthFor(c, s, c.M[ZONE_GLOW[s.zone]]);
  const W = worldOf(s, top);
  const g = new THREE.Group();
  g.position.set(s.pos[0], top, s.pos[1]);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  tags.add(title, W(0, -0.24, 0.815), { yaw: s.yaw, color: ZONE_COLOR[s.zone] });
  return {
    top,
    W,
    g,
    put: (geos, mat) => {
      const q = mergeGeos(geos);
      q.rotateY(s.yaw);
      q.translate(s.pos[0], top, s.pos[1]);
      const m = new THREE.Mesh(q, mat);
      m.receiveShadow = true;
      c.statics.add(m);
    },
    tg: (text, x, y, z, color) => SMALL.bag.add(text, W(x, y, z), { yaw: s.yaw, color: color ?? ZONE_COLOR[s.zone] }),
    mesh: (geos, mat, x = 0, y = 0, z = 0, parent = g) => {
      const m = new THREE.Mesh(mergeGeos(geos), mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    }
  };
}

/** 전시대 뒤에 세운 그림판(쇠 테 + 다리 둘) */
export function backBoard(c: Ctx, st: Stage, o: { pw: number; ph: number; w: number; y: number; z?: number; x?: number }, draw: (q: CanvasRenderingContext2D, w: number, h: number) => void): Board {
  const z = o.z ?? -0.68;
  const x = o.x ?? 0;
  const h = (o.w * o.ph) / o.pw;
  const b = new Board(o.pw, o.ph, o.w, h, draw);
  b.mesh.position.set(x, o.y, z);
  st.g.add(b.mesh);
  const col = 0x8b99a1;
  const lx = o.w * 0.42;
  st.put([pBox(col, o.w + 0.06, h + 0.06, 0.03, x, o.y, z - 0.02), pBox(col, 0.035, o.y, 0.03, x - lx, o.y / 2, z - 0.045), pBox(col, 0.035, o.y, 0.03, x + lx, o.y / 2, z - 0.045)], c.M.paint);
  return b;
}

/** 그림판 바탕 */
export function boardBg(q: CanvasRenderingContext2D, w: number, h: number, color = '#15303a'): void {
  q.fillStyle = color;
  q.fillRect(0, 0, w, h);
}
/** 그림판 글 한 줄(넘치면 줄인다). 세로 가운데 맞춤 */
export function boardText(q: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color = '#ffffff', align: CanvasTextAlign = 'left', max = 1e9): void {
  let fs = size;
  q.textAlign = align;
  q.textBaseline = 'middle';
  q.fillStyle = color;
  q.font = `800 ${fs}px ${FONT}`;
  while (fs > 12 && q.measureText(text).width > max) q.font = `800 ${--fs}px ${FONT}`;
  q.fillText(text, x, y);
}
/** 그림판 둥근 네모 */
export function boardBox(q: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fillC: string, line = '', lw = 4): void {
  roundRect(q, x, y, w, h, r);
  if (fillC) {
    q.fillStyle = fillC;
    q.fill();
  }
  if (line) {
    q.strokeStyle = line;
    q.lineWidth = lw;
    q.stroke();
  }
}
/** 그림판 동그라미 */
export function boardDot(q: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  q.fillStyle = color;
  q.beginPath();
  q.arc(x, y, r, 0, Math.PI * 2);
  q.fill();
}

// ───────── 되풀이 물체(그리기 호출 하나씩) ─────────

const DUMMY = new THREE.Object3D();
const COL = new THREE.Color();

/** 인스턴스 하나의 자리(k 0 이면 숨는다) */
export function setAt(m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, k = 1, ry = 0, rx = 0, rz = 0): void {
  DUMMY.position.set(x, y, z);
  DUMMY.rotation.set(rx, ry, rz);
  DUMMY.scale.setScalar(k > 1e-4 ? k : 1e-5);
  DUMMY.updateMatrix();
  m.setMatrixAt(i, DUMMY.matrix);
  m.instanceMatrix.needsUpdate = true;
}
/** 되풀이 물체 하나 만들기 */
export function inst(geos: G[], mat: THREE.Material, n: number, parent: THREE.Object3D): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(mergeGeos(geos), mat, n);
  m.frustumCulled = false;
  for (let i = 0; i < n; i++) setAt(m, i, 0, 0, 0, 0);
  parent.add(m);
  return m;
}

/** 길을 따라 흐르는 점(소식·물·바람이 가는 쪽). 길 여럿을 한 번에 그린다(그리기 호출 1). 길마다 on 과 끝나는 자리(upTo)를 따로 정한다 */
export class FlowDots {
  readonly mesh: THREE.InstancedMesh;
  private paths: THREE.CurvePath<THREE.Vector3>[];
  private lens: number[];
  private off = 0;
  on: boolean[];
  constructor(
    legs: Pt[][],
    private n: number,
    private r: number,
    mat: THREE.Material,
    parent: THREE.Object3D,
    private speed = 0.4
  ) {
    this.mesh = inst([new THREE.SphereGeometry(1, 8, 6)], mat, n * legs.length, parent);
    this.paths = [];
    this.lens = [];
    this.on = legs.map(() => false);
    legs.forEach((p, i) => this.setPath(i, p));
  }
  setPath(i: number, pts: Pt[]): void {
    const c = new THREE.CurvePath<THREE.Vector3>();
    for (let k = 1; k < pts.length; k++) c.add(new THREE.LineCurve3(v3(...pts[k - 1]!), v3(...pts[k]!)));
    this.paths[i] = c;
    this.lens[i] = Math.max(1e-3, c.getLength());
  }
  update(dt: number): void {
    this.mesh.visible = this.on.some(Boolean);
    if (!this.mesh.visible) return;
    this.off += dt * this.speed;
    this.paths.forEach((c, i) => {
      for (let k = 0; k < this.n; k++) {
        if (!this.on[i]) {
          setAt(this.mesh, i * this.n + k, 0, 0, 0, 0);
          continue;
        }
        const u = (k / this.n + this.off / this.lens[i]!) % 1;
        const p = c.getPoint(u);
        setAt(this.mesh, i * this.n + k, p.x, p.y, p.z, this.r);
      }
    });
  }
}

/** 전등 여럿(그리기 호출 1). set(i, k) 로 밝기 0~1. color 를 주면 그 색으로 켠다 */
export class LampSet {
  readonly mesh: THREE.InstancedMesh;
  private k: string[];
  constructor(at: Pt[], geo: G, parent: THREE.Object3D, private dark = 0x4c5a60, private lit = 0x6df0a0) {
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ toneMapped: false }), at.length);
    this.mesh.frustumCulled = false;
    this.k = at.map(() => '');
    at.forEach((p, i) => {
      setAt(this.mesh, i, ...p);
      this.set(i, 0);
    });
    parent.add(this.mesh);
  }
  set(i: number, k: number, color = this.lit): void {
    const key = `${k.toFixed(2)}|${color}`;
    if (this.k[i] === key) return;
    this.k[i] = key;
    this.mesh.setColorAt(i, COL.set(this.dark).lerp(new THREE.Color(color), clamp01(k)));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// ───────── 체험 창 뼈대 ─────────

/** 단추 여러 개를 한 줄에 */
export function addRow(parent: HTMLElement, ...items: HTMLElement[]): HTMLElement {
  const r = el('div', 'fs-row');
  r.append(...items);
  parent.appendChild(r);
  return r;
}

export interface Seg {
  el: HTMLElement;
  set(i: number): void;
}

/** 이름이 붙은 하나 고르기(ExpPanel.choices) — 단추에 data-k(<앞머리><번호>). 돌려주는 box 로 통째로 숨길 수 있다 */
export function pickSeg(p: ExpPanel, title: string, labels: string[], key: string, onPick: (i: number) => void, active = 0): Seg & { box: HTMLElement } {
  const n0 = p.body.childElementCount;
  if (title) p.body.appendChild(el('div', 'fs-sec', title));
  const seg = p.choices(labels, onPick, active);
  seg.el.querySelectorAll<HTMLButtonElement>('button').forEach((b, i) => (b.dataset.k = `${key}${i}`));
  const box = el('div');
  box.append(...[...p.body.children].slice(n0));
  p.body.appendChild(box);
  return { el: seg.el, set: (i) => seg.set(i), box };
}

export interface Tgl {
  el: HTMLElement;
  btns: HTMLButtonElement[];
  paint(on: boolean[]): void;
}
/** 켜고 끄는 단추 여러 개(켜진 것은 fs-on). data-k = <앞머리><번호> */
export function toggles(parent: HTMLElement, labels: string[], key: string, onToggle: (i: number) => void): Tgl {
  const row = el('div', 'fs-row');
  const btns = labels.map((t, i) => btn(t, `${key}${i}`, () => onToggle(i)));
  row.append(...btns);
  parent.appendChild(row);
  return {
    el: row,
    btns,
    paint(on) {
      btns.forEach((b, i) => {
        b.classList.toggle('fs-on', !!on[i]);
        b.setAttribute('aria-pressed', String(!!on[i]));
      });
    }
  };
}

/** 「재기 → 판단하기 → 움직이기」 줄: set(n, stop) = 앞에서부터 n 칸이 켜지고, stop 이면 그다음 칸에서 멈춘 것을 붉게 */
export function chainRow(parent: HTMLElement): { set(n: number, stop?: boolean): void } {
  const d = el('div', 'fs-chain');
  const s = UI.chain.map((t) => el('span', '', t));
  s.forEach((e, i) => {
    if (i) d.appendChild(el('i', '', '→'));
    d.appendChild(e);
  });
  parent.appendChild(d);
  return {
    set(n, stop = false) {
      s.forEach((e, i) => (e.className = i < n ? 'on' : stop && i === n ? 'stop' : ''));
    }
  };
}

export interface Bar {
  set(k: number, text?: string, color?: string): void;
}
/** 이름이 적힌 막대 */
export function bar(parent: HTMLElement, label: string, color: string): Bar {
  const d = el('div', 'fs-bar');
  const i = el('i');
  const b = el('b', '', label);
  i.style.background = color;
  d.append(i, b);
  parent.appendChild(d);
  return {
    set(k, text = '', col = color) {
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
  /** 처음 꼴로(열 때·「처음부터」·쉬움/보통이 바뀔 때·나갈 때) */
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
 * 사용자가 조작하면 user() 를 불러 돌던 시범을 멈춘다. 시간이 걸리는 일은 after(초, 할 일).
 */
export class Lab {
  easy = true;
  /** 창이 열려 있나 */
  on = false;
  demoing = false;
  res: ReturnType<typeof resultLine> | null = null;
  private t = 0;
  private timers: { at: number; fn: () => void }[] = [];
  private ideas: HTMLButtonElement[] = [];
  /** 생각 고르기의 답글 줄 */
  private ideaSay: ReturnType<typeof resultLine> | null = null;
  readonly exp: Exp;

  constructor(c: Ctx, s: Slot, private o: LabOpts) {
    const T = o.text;
    this.exp = new Exp({
      title: T.title,
      line: T.line,
      mix: T.mix,
      desc: T.desc,
      view: o.view,
      orbit: [1.3, 7],
      build: (x, p) => {
        this.on = true;
        this.easy = true;
        levelRow(p, o.exp.easy, o.exp.normal, (e) => {
          // 앞 난이도에서 나온 글과 돌던 시범·고른 것을 남기지 않는다
          this.easy = e;
          this.reset();
        });
        p.body.querySelectorAll<HTMLButtonElement>('.mk-exp-seg button').forEach((b, i) => (b.dataset.k = `lv${i}`));
        p.text(o.exp.how);
        o.controls(p, x);
        this.res = resultLine(p.body);
        addRow(
          p.body,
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
        for (const k of [...(o.notes ?? ['simple']), UI.bandNote]) n.append(noteEl(k), ' ');
        p.body.appendChild(n);
        infoInto(p, T, ZONE_COLOR[s.zone]);
      },
      exit: () => {
        this.on = false;
        this.reset();
        this.res = null;
        this.ideas = [];
        this.ideaSay = null;
        o.exit?.();
      }
    });
    c.kit.station({
      id: s.id,
      title: T.title,
      pos: [s.pos[0] + Math.sin(s.yaw), s.pos[1] + Math.cos(s.yaw)],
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
  /** 사용자가 손댔다 — 돌던 시범을 멈추고 처음 꼴에서 이어 한다(시범이 반쯤 바꾼 것이 남지 않게) */
  user(): void {
    if (this.demoing) this.reset();
  }
  reset(): void {
    this.demoing = false;
    this.timers = [];
    this.res?.set('', '');
    for (const b of this.ideas) b.classList.remove('good', 'bad');
    this.ideaSay?.set('', '');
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
    p.body.appendChild(el('div', 'fs-sec', UI.think));
    const box = el('div', 'fs-why');
    this.ideas = [];
    const say = resultLine(box);
    for (const i of order) {
      const b = btn(
        opts[i]!,
        `idea${i}`,
        () => {
          for (const q of this.ideas) q.classList.remove('good', 'bad');
          b.classList.add(i === 0 ? 'good' : 'bad');
          say.set(i === 0 ? 'ok' : 'bad', i === 0 ? ok : bad);
        },
        ''
      );
      this.ideas.push(b);
      box.insertBefore(b, say.el);
    }
    this.ideaSay = say;
    p.body.appendChild(box);
  }
  dispose(): void {
    this.exp.exit();
  }
}
