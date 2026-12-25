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

/** 전선 두 가닥(나가는 줄과 되돌아오는 줄 — 닫힌 길). off = 가운데 길에서 한 가닥까지의 반 간격 */
export function pairG(pts: Pt[], r: number, off: Pt): G[] {
  return [-1, 1].flatMap((k) => {
    const q = shift(pts, off, k);
    return q.slice(1).map((p, i) => rodG(q[i]!, p, r));
  });
}

/** 살이 있는 바퀴(축 z, 가운데 원점): 테 + 살 + 가운데 통 */
export function spokeWheelG(R: number, tube: number, spokes: number, spokeR: number, hub: number, w: number): G {
  const list: G[] = [new THREE.TorusGeometry(R, tube, 8, 40), cylG(hub, w, 'z')];
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    list.push(rodG([0, 0, 0], [Math.cos(a) * R, Math.sin(a) * R, 0], spokeR));
  }
  return mergeGeos(list);
}

/** 평톱니바퀴(축 z): 이 n 개, 피치 반지름 R, 폭 w. 이 하나의 가운데가 +x 에 온다 */
export function gearG(n: number, R: number, w: number, th = (R * 2.2) / n): G {
  const sh = new THREE.Shape();
  const ri = R - th;
  const ro = R + th * 0.85;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const p = (Math.PI * 2) / n;
    for (const [da, rr] of [
      [-0.28, ri],
      [-0.15, ro],
      [0.15, ro],
      [0.28, ri]
    ] as const) {
      const q = a + da * p;
      if (i === 0 && da === -0.28) sh.moveTo(Math.cos(q) * rr, Math.sin(q) * rr);
      else sh.lineTo(Math.cos(q) * rr, Math.sin(q) * rr);
    }
  }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false });
  g.translate(0, 0, -w / 2);
  return g;
}

/** 작은 집: 벽 기하와 지붕 기하(바닥 가운데가 원점, 앞면 +z) */
export function houseG(w: number, h: number, d: number, x = 0, y = 0, z = 0): { wall: G; roof: G } {
  const roof = new THREE.Shape();
  roof.moveTo(-w * 0.6, 0);
  roof.lineTo(w * 0.6, 0);
  roof.lineTo(0, h * 0.55);
  roof.closePath();
  const r = new THREE.ExtrudeGeometry(roof, { depth: d * 1.15, bevelEnabled: false });
  r.translate(x, y + h, z - (d * 1.15) / 2);
  return { wall: boxG(w, h, d, x, y + h / 2, z), roof: r };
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
  constructor(at: Pt[], geo: G, private dark = 0x55524c, private litCol = 0xffe38a) {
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
  /** 지금 켜져 있나(「끊긴 길에 불빛」 검사용) */
  lit(i: number): boolean {
    return this.mesh.visible && this.k[i]! > 0.01;
  }
  set(i: number, k: number): void {
    if (this.k[i] === k) return;
    this.k[i] = k;
    this.mesh.setColorAt(i, COL.set(this.dark).lerp(new THREE.Color(this.litCol), clamp01(k)));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/**
 * 「끊긴 길에 불빛·알갱이가 남지 않는다」 검사(개발 중만) — 전시대가 길마다 하나씩 넣고, index.ts 가 매 틀 update 뒤에 본다.
 * live = 지금 이 길이 이어져 에너지가 흐르나(조작 상태로만 셈한다). 흐르지 않는데 점이 보이거나 등이 켜져 있으면 새는 것.
 */
export interface Probe {
  name: string;
  live(): boolean;
  dots?: FlowDots[];
  lamps?: () => boolean;
}
export const PROBES: { list: Probe[]; checks: number; dead: number; leaks: Record<string, number> } = { list: [], checks: 0, dead: 0, leaks: {} };
export function checkProbes(): void {
  for (const p of PROBES.list) {
    PROBES.checks++;
    if (p.live()) continue;
    PROBES.dead++;
    if (p.dots?.some((d) => d.mesh.visible) || p.lamps?.()) PROBES.leaks[p.name] = (PROBES.leaks[p.name] ?? 0) + 1;
  }
}

export const steamMat =(c: Ctx): THREE.Material =>
  c.P.get('nw:steam', () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: c.bright ? 0.15 : 0.25, transparent: true, opacity: 0.55, roughness: 1, depthWrite: false }));

// ───────── 체험 창 뼈대 ─────────

/** 단추 여러 개를 한 줄에 */
export function addRow(p: ExpPanel, ...items: HTMLElement[]): HTMLElement {
  const r = el('div', 'nw-row');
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
  if (title) p.body.appendChild(el('div', 'nw-sec', title));
  const seg = p.choices(labels, onPick, active);
  seg.el.querySelectorAll<HTMLButtonElement>('button').forEach((b, i) => (b.dataset.k = `${key}${i}`));
  return seg;
}

export interface Bar {
  set(k: number, text?: string, color?: string): void;
}
/** 이름이 적힌 막대 */
export function bar(parent: HTMLElement, label: string, color: string): Bar {
  const d = el('div', 'nw-bar');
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
      b.textContent = [label, text].filter(Boolean).join(' · ');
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
    p.body.appendChild(el('div', 'nw-sec', UI.think));
    const box = el('div', 'nw-why');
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
