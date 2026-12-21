// 지금 구역(bio/) 공용 도우미 — 이 폴더 안에서만 쓴다(주인 파일은 고치지 않는다).
// 재질·상자·원기둥 짧은 길, 다시 그리는 캔버스 판(Board), 시범 보기 차례 실행기(Demo), 조작 칸 글 순서(head·tail),
// 좁은 화면 카메라 맞춤(fitView), 꺾인 길(Path).

import * as THREE from 'three';
import type { ExperienceCtx, Experience } from '../../../../musk/types';
import { FONT } from '../../../../musk/kit/text';
import { ROOM_D, ROOM_W } from '../zone';
import { BIO } from '../data';
import { tagSheet, type Ctx, type TagItem } from '../common';

/** 전시대 하나가 돌려주는 것 */
export interface Disp {
  object: THREE.Object3D;
  experience: Experience;
  update(dt: number, t: number): void;
  dispose(): void;
}

export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export const clamp01 = (v: number): number => clamp(v, 0, 1);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export function smooth(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export const ease = (cur: number, to: number, dt: number, k = 6): number => cur + (to - cur) * Math.min(1, dt * k);

/** 재질(이름으로 하나만 — 합치기용) */
export function mat<T extends THREE.Material>(c: Ctx, name: string, make: () => T): T {
  return c.P.get(`bio:${name}`, make);
}

/** 메시 하나를 정적 묶음에 */
export function addStatic(c: Ctx, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  c.statics.add(mesh);
  return mesh;
}
/** 정적 상자(중심 좌표, 절대) */
export function sbox(c: Ctx, m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0): THREE.Mesh {
  return addStatic(c, new THREE.BoxGeometry(w, h, d), m, x, y, z, 0, ry, 0);
}
/** 정적 원기둥(축 y, 절대). r: 아래 반지름, r2: 위 반지름 */
export function scyl(c: Ctx, m: THREE.Material, r: number, h: number, x: number, y: number, z: number, seg = 24, r2 = r): THREE.Mesh {
  return addStatic(c, new THREE.CylinderGeometry(r2, r, h, seg), m, x, y, z);
}
/** 정적 막대(두 점 사이) */
export function srod(c: Ctx, m: THREE.Material, a: [number, number, number], b: [number, number, number], r: number, seg = 10): THREE.Mesh {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), seg), m);
  mesh.position.copy(va).addScaledVector(d, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  c.statics.add(mesh);
  return mesh;
}

/** 캔버스 글자 한 줄(기준선 지정) */
export function txt(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', weight = 800): void {
  g.textBaseline = 'alphabetic';
  g.textAlign = align;
  g.font = `${weight} ${size}px ${FONT}`;
  g.fillStyle = color;
  g.fillText(s, x, y);
  g.textAlign = 'left';
}

/** 넘치지 않게 띄어쓰기 단위로 줄바꿈 */
export function wrap(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  const words = text.split(/ +/).filter((w) => w.length);
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width <= maxW || !line) line = test;
    else {
      out.push(line);
      line = w;
    }
  }
  if (line) out.push(line);
  return out;
}

/** 둥근 모서리 사각형 길 */
export function rrect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

/** 화살표 선 */
export function arrow(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, w: number): void {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const hl = w * 3;
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1 - Math.cos(a) * hl * 0.5, y1 - Math.sin(a) * hl * 0.5);
  g.stroke();
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - Math.cos(a - 0.45) * hl, y1 - Math.sin(a - 0.45) * hl);
  g.lineTo(x1 - Math.cos(a + 0.45) * hl, y1 - Math.sin(a + 0.45) * hl);
  g.closePath();
  g.fill();
}

/** 다시 그릴 수 있는 캔버스 판(빛을 받지 않는 판 — 두 모드에서 같은 밝기). 앞면 +z, 가운데가 원점 */
export class Board {
  readonly mesh: THREE.Mesh;
  readonly tex: THREE.CanvasTexture;
  private g: CanvasRenderingContext2D;
  constructor(
    readonly pw: number,
    readonly ph: number,
    w: number,
    h: number,
    private draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
    o: { transparent?: boolean; front?: boolean } = {}
  ) {
    const cv = document.createElement('canvas');
    cv.width = pw;
    cv.height = ph;
    this.g = cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false, transparent: !!o.transparent, depthWrite: !o.transparent, side: o.front ? THREE.FrontSide : THREE.DoubleSide })
    );
    this.redraw();
  }
  redraw(): void {
    this.g.clearRect(0, 0, this.pw, this.ph);
    this.g.textBaseline = 'alphabetic';
    this.draw(this.g, this.pw, this.ph);
    this.tex.needsUpdate = true;
  }
  dispose(): void {
    this.tex.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

/** 시간 차례대로 할 일(시범 보기). update(dt) 로 돌린다 */
export class Demo {
  private steps: [number, () => void][] = [];
  private t = 0;
  private i = 0;
  running = false;
  start(steps: [number, () => void][]): void {
    this.steps = steps;
    this.t = 0;
    this.i = 0;
    this.running = true;
  }
  stop(): void {
    this.running = false;
  }
  update(dt: number): void {
    if (!this.running) return;
    this.t += dt;
    while (this.i < this.steps.length && this.t >= this.steps[this.i]![0]) {
      this.steps[this.i]![1]();
      this.i++;
    }
    if (this.i >= this.steps.length) this.running = false;
  }
}

export interface StText {
  title: string;
  lead: string;
  desc: string[];
  how: string;
}

/** 설명 앞부분(한줄 + 설명 + 조작 안내) */
export function head(x: ExperienceCtx, T: StText): void {
  x.panel.title(T.title, BIO.common.kicker);
  x.panel.text([T.lead], 'mk-exp-lead');
  x.panel.text([T.desc[0]!]);
  x.panel.text([T.how], 'mk-exp-note');
}

/** 설명 뒷부분(원리 + 알아두기) */
export function tail(x: ExperienceCtx, T: StText): void {
  if (T.desc[1]) x.panel.text([T.desc[1]]);
  if (T.desc[2]) x.panel.text([T.desc[2]], 'mk-exp-note');
}

/** 조작 칸 안내 말(테두리 색으로 좋음·틀림을 가른다) */
export class Say {
  constructor(private el: HTMLElement) {
    el.style.display = 'none';
  }
  set(kind: 'ok' | 'bad' | 'info', text: string): void {
    const p = this.el.querySelector('p');
    if (p) p.textContent = text;
    this.el.style.borderLeft = `4px solid ${kind === 'bad' ? '#ff5a4d' : kind === 'ok' ? '#35d07f' : '#8fb0d0'}`;
    this.el.style.paddingLeft = '10px';
    this.el.style.display = text ? '' : 'none';
    this.el.dataset.kind = kind;
    // 조작 칸이 길어 안내 말이 화면 밖이면 보이는 곳까지만 굴린다
    if (text && this.el.isConnected) this.el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

type View = { pos: [number, number, number]; target: [number, number, number] };

/** 체험 카메라 맞춤: 좁은(세로) 화면에서는 더 멀리, 방 밖으로 나가지 않게 */
export function fitView(v: View): View {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.7 : 1.3;
  const [tx, ty, tz] = v.target;
  let px = tx + (v.pos[0] - tx) * k;
  let py = ty + (v.pos[1] - ty) * k;
  let pz = tz + (v.pos[2] - tz) * k;
  const zMax = ROOM_D / 2 - 0.8;
  const xMax = ROOM_W / 2 - 0.8;
  pz = Math.max(-zMax, Math.min(zMax, pz));
  px = Math.max(-xMax, Math.min(xMax, px));
  py = Math.min(py, 6.4);
  return { pos: [px, py, pz], target: v.target };
}
export function focusFit(x: { focus(view: View, dur?: number): void }, v: View, dur?: number): void {
  x.focus(fitView(v), dur);
}

/** 꺾인 길(점 목록) 위의 거리 비율 → 점 */
export class Path {
  readonly pts: THREE.Vector3[];
  readonly cum: number[] = [0];
  readonly len: number;
  constructor(pts: THREE.Vector3[]) {
    this.pts = pts;
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1]! + pts[i]!.distanceTo(pts[i - 1]!));
    this.len = this.cum[this.cum.length - 1]!;
  }
  at(s: number, out: THREE.Vector3): THREE.Vector3 {
    const d = clamp01(s) * this.len;
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i]! < d) i++;
    const a = this.pts[i - 1]!;
    const b = this.pts[i]!;
    const seg = this.cum[i]! - this.cum[i - 1]!;
    return out.lerpVectors(a, b, seg > 0 ? (d - this.cum[i - 1]!) / seg : 0);
  }
  /** 점 하나가 길 위 몇 번째 거리 비율인지(가장 가까운 꼭짓점) */
  sOf(i: number): number {
    return this.len > 0 ? this.cum[i]! / this.len : 0;
  }
}

/** 꺾인 길을 곡선으로(FlowDots·TubeGeometry 용) */
export function polyCurve(pts: THREE.Vector3[]): THREE.CurvePath<THREE.Vector3> {
  const cp = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 1; i < pts.length; i++) cp.add(new THREE.LineCurve3(pts[i - 1]!, pts[i]!));
  return cp;
}

/**
 * 이름표 묶음(앞·뒤 두 장): common.ts 의 tagSheet 는 양면이라 뒤에서 보면 글자가 뒤집혀 보인다.
 * 앞 판은 앞면만, 뒤 판은 같은 자리에서 반 바퀴 돌린 판(앞면만)을 겹쳐 어느 쪽에서 봐도 바로 읽히게 한다(그리기 호출 2).
 */
export function tagSheet2(items: TagItem[], h: number): THREE.Group {
  const g = new THREE.Group();
  const front = tagSheet(items, h);
  const back = tagSheet(
    items.map((it) => ({ ...it, yaw: (it.yaw ?? 0) + Math.PI })),
    h
  );
  for (const m of [front, back]) (m.material as THREE.MeshBasicMaterial).side = THREE.FrontSide;
  g.add(front, back);
  return g;
}
