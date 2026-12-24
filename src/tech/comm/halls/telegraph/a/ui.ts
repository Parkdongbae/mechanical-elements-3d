// A·D 구역 공용 도우미(체험 창 조각·전류 알갱이·나침반·그림판 글) — 이 폴더 안에서만 쓴다. D 구역도 불러 쓴다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Ctx, CURRENT, focusFit } from '../common';
import { COMM_PHOTOS } from '../../../photos';
import { photoFigure, photosFor } from '../../../../shared/photo';
import { noteEl } from '../../../../shared/note';

type View = { pos: [number, number, number]; target: [number, number, number] };

export interface Exp2Spec {
  title: string;
  line: string;
  desc: string[];
  view: View;
  /** 조작 칸(설명 글 위) */
  build(x: ExperienceCtx, p: ExpPanel): void;
  /** 설명 글 아래(여섯 물음·사진·함께 알아 둘 것) */
  tail?(x: ExperienceCtx, p: ExpPanel): void;
  update?(dt: number, t: number): void;
  exit?(): void;
  orbit?: [number, number];
}

/** 조작 칸 → 설명 → 꼬리(여섯 물음·사진) 순서로 짓는 체험 */
export class Exp2 implements Experience {
  private on = false;
  constructor(private s: Exp2Spec) {}
  enter(x: ExperienceCtx): void {
    this.on = true;
    x.panel.title(this.s.title, this.s.line);
    this.s.build(x, x.panel);
    if (this.s.desc.length) x.panel.text(this.s.desc);
    this.s.tail?.(x, x.panel);
    focusFit(x, this.s.view);
    if (this.s.orbit) x.setOrbitLimits(this.s.orbit[0], this.s.orbit[1]);
  }
  update(dt: number, t: number): void {
    if (this.on) this.s.update?.(dt, t);
  }
  exit(): void {
    this.on = false;
    this.s.exit?.();
  }
}

// ───────── 체험 창 조각 ─────────

export type Tone = '' | 'ok' | 'bad' | 'info';
const TONE: Record<Tone, string> = { '': 'rgba(127,127,127,0.5)', ok: '#3aa86b', bad: '#d9534f', info: '#d08a52' };

/** 결과 말 상자(성공·실패 까닭·안내) */
export function statusBox(p: ExpPanel, first = ''): { el: HTMLElement; set(text: string, tone?: Tone): void } {
  const el = document.createElement('div');
  el.className = 'mk-exp-text';
  el.setAttribute('role', 'status');
  el.style.cssText = 'margin:8px 0;padding:8px 10px;border-radius:8px;border-left:4px solid;background:rgba(127,127,127,0.12);font-weight:700;min-height:2.4em;flex:none;';
  p.body.appendChild(el);
  const set = (text: string, tone: Tone = ''): void => {
    el.textContent = text;
    el.style.borderLeftColor = TONE[tone];
    el.style.background = tone === 'ok' ? 'rgba(58,168,107,0.14)' : tone === 'bad' ? 'rgba(217,83,79,0.12)' : 'rgba(127,127,127,0.12)';
  };
  set(first, 'info');
  return { el, set };
}

/** 한 줄에 놓는 단추들 */
export function btnRow(p: ExpPanel, items: { label: string; onClick: () => void; primary?: boolean }[]): HTMLButtonElement[] {
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:6px 0;';
  p.body.appendChild(row);
  return items.map((it) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = it.primary ? 'mk-btn mk-btn-primary' : 'mk-btn';
    b.textContent = it.label;
    b.style.flex = '1 1 auto';
    b.addEventListener('click', it.onClick);
    row.appendChild(b);
    return b;
  });
}

/** 여러 개를 켜고 끄는 단추 줄(바늘 고르기 등) */
export function toggleRow(p: ExpPanel, labels: string[], onChange: (on: boolean[]) => void, caption = ''): { set(i: number, on: boolean): void; clear(): void; get(): boolean[] } {
  if (caption) p.text(caption, 'mk-exp-note');
  const row = document.createElement('div');
  row.className = 'mk-exp-seg';
  const state = labels.map(() => false);
  const btns = labels.map((l, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = l;
    b.addEventListener('click', () => {
      state[i] = !state[i];
      b.classList.toggle('is-on', state[i]);
      onChange([...state]);
    });
    row.appendChild(b);
    return b;
  });
  p.body.appendChild(row);
  return {
    set(i, on): void {
      state[i] = on;
      btns[i]!.classList.toggle('is-on', on);
      onChange([...state]);
    },
    clear(): void {
      state.fill(false);
      btns.forEach((b) => b.classList.remove('is-on'));
      onChange([...state]);
    },
    get: () => [...state]
  };
}

/** 단추에 「눌러 보세요」 반짝임(쉬움 안내) */
export function hint(b: HTMLElement | undefined, on: boolean): void {
  if (!b) return;
  b.style.outline = on ? '3px solid #ffb341' : '';
  b.style.outlineOffset = on ? '1px' : '';
}

/** 사진 칸(사진 표에 있을 때만) */
export function addPhotos(p: ExpPanel, station: string): void {
  for (const ph of photosFor(COMM_PHOTOS, station)) {
    const fig = photoFigure('comm', ph, ph.title);
    if (fig) p.body.appendChild(fig);
  }
}

/** 꼬리표 한 줄 */
export function addNote(p: ExpPanel, key: string): void {
  const d = document.createElement('div');
  d.style.margin = '4px 0';
  d.appendChild(noteEl(key));
  p.body.appendChild(d);
}

// ───────── 전류 알갱이 ─────────

/** 닫힌 길을 따라 흐르는 전류 빛 알갱이(그리기 1번) */
export class Flow {
  readonly mesh: THREE.InstancedMesh;
  private phase = 0;
  private path: THREE.Curve<THREE.Vector3> | null = null;
  on = false;
  speed = 0.18;
  constructor(private n: number, r: number, mat: THREE.Material) {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 8, 6), mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.name = 'telegraph:flow';
  }
  setPath(path: THREE.Curve<THREE.Vector3>): void {
    this.path = path;
  }
  update(dt: number): void {
    const show = this.on && !!this.path;
    this.mesh.visible = show;
    if (!show) return;
    this.phase = (((this.phase + dt * this.speed) % 1) + 1) % 1; // speed 가 음수면 거꾸로 흐른다
    const m = new THREE.Matrix4();
    for (let i = 0; i < this.n; i++) {
      const u = (this.phase + i / this.n) % 1;
      m.makeTranslation(this.path!.getPointAt(u));
      this.mesh.setMatrixAt(i, m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** 점들을 꺾어 잇는 길 — 길이에 따라 고르게 가는 곡선(getPointAt 이 곧바로 계산돼 가볍다) */
export class PolyCurve extends THREE.Curve<THREE.Vector3> {
  private pts: THREE.Vector3[];
  private cum: number[] = [0];
  readonly total: number;
  constructor(pts: THREE.Vector3[], closed = false) {
    super();
    this.pts = closed ? [...pts, pts[0]!] : pts;
    for (let i = 1; i < this.pts.length; i++) this.cum.push(this.cum[i - 1]! + this.pts[i]!.distanceTo(this.pts[i - 1]!));
    this.total = this.cum[this.cum.length - 1]!;
  }
  getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const d = Math.min(1, Math.max(0, t)) * this.total;
    let lo = 0;
    let hi = this.cum.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.cum[mid]! <= d) lo = mid;
      else hi = mid;
    }
    const seg = this.cum[hi]! - this.cum[lo]! || 1;
    return target.lerpVectors(this.pts[lo]!, this.pts[hi]!, (d - this.cum[lo]!) / seg);
  }
  getPointAt(u: number, target = new THREE.Vector3()): THREE.Vector3 {
    return this.getPoint(u, target);
  }
}

export function polyPath(pts: [number, number, number][], closed = false): PolyCurve {
  return new PolyCurve(pts.map((p) => new THREE.Vector3(...p)), closed);
}

/** 꺾은 길을 따라 구리선 관(모서리 둥글게 하지 않는 곧은 마디) */
export function polyWire(pts: [number, number, number][], r: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const v = pts.map((p) => new THREE.Vector3(...p));
  for (let i = 0; i + 1 < v.length; i++) {
    const a = v[i]!;
    const b = v[i + 1]!;
    const len = a.distanceTo(b);
    if (len < 1e-4) continue;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.add(m);
    if (i > 0) {
      const j = new THREE.Mesh(new THREE.SphereGeometry(r * 1.02, 6, 5), mat);
      j.position.copy(a);
      g.add(j);
    }
  }
  return g;
}

/** 두 마디 이상의 곧은 전선을 한 메시로(움직이지 않는 전선용 — 합쳐서 그리기 호출을 줄인다) */
export function staticWire(c: Ctx, pts: [number, number, number][], r: number, mat: THREE.Material): void {
  const g = polyWire(pts, r, mat);
  g.updateMatrixWorld(true);
  for (const ch of [...g.children]) c.statics.add(ch);
}

// ───────── 나침반 ─────────

export interface Compass {
  /** 바늘 회전 쪽(방 y 축 둘레 라디안, 0 = 남북 방향) */
  needle: THREE.Group;
  /** 받침·눈금판(움직이지 않음) — c.statics 에 이미 넣음 */
  set(angle: number): void;
  angle: number;
}

/** 나침반: 둥근 판 + 바늘(붉은 쪽·흰 쪽). 가운데 [x,y,z], 판 반지름 r. 바늘은 root 에 달려 돈다 */
export function makeCompass(c: Ctx, root: THREE.Object3D, x: number, y: number, z: number, r: number): Compass {
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.02, 32), c.M.white);
  disc.position.set(x, y + 0.01, z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 36), c.M.brass);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, y + 0.02, z);
  c.statics.add(disc, ring);
  // 눈금 네 개(동서남북 표시 막대)
  for (let i = 0; i < 4; i++) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.004, r * 0.2), c.M.ink);
    const a = (i * Math.PI) / 2;
    tick.position.set(x + Math.sin(a) * r * 0.82, y + 0.022, z + Math.cos(a) * r * 0.82);
    tick.rotation.y = a;
    c.statics.add(tick);
  }
  const g = new THREE.Group();
  const red = new THREE.Mesh(new THREE.ConeGeometry(r * 0.13, r * 0.85, 4), c.P.get('tg:needleRed', () => new THREE.MeshStandardMaterial({ color: 0xc23a2e, metalness: 0.4, roughness: 0.4 })));
  red.rotation.x = -Math.PI / 2;
  red.position.z = -r * 0.42;
  red.scale.y = 1;
  const wht = new THREE.Mesh(new THREE.ConeGeometry(r * 0.13, r * 0.85, 4), c.M.white);
  wht.rotation.x = Math.PI / 2;
  wht.position.z = r * 0.42;
  g.add(red, wht);
  g.position.set(x, y + 0.04, z);
  root.add(g);
  const cp: Compass = {
    needle: g,
    angle: 0,
    set(a: number): void {
      cp.angle = a;
      g.rotation.y = a;
    }
  };
  return cp;
}

/** 글자 그림판용: 줄바꿈하며 글을 쓴다(이미 줄바꿈된 줄 배열) */
export function wrapLines(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const ch of Array.from(text)) {
    if (g.measureText(line + ch).width > maxW && line) {
      out.push(line);
      line = ch === ' ' ? '' : ch;
    } else line += ch;
  }
  if (line) out.push(line);
  return out;
}

export const CUR = CURRENT;
