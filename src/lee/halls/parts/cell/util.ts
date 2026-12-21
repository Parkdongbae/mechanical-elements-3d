// 전지 구역(cell/) 공용 도우미 — 이 폴더 안에서만 쓴다(주인 파일은 고치지 않는다).
// 재질·상자·원기둥 짧은 길, 다시 그리는 캔버스 판(Board), 시범 보기 차례 실행기(Demo), 조작 칸 글 순서(head·tail),
// 이온·전자 점 묶음(DotSet, 인스턴스), 좁은 화면 카메라 맞춤(fitView).

import * as THREE from 'three';
import type { ExperienceCtx, Experience } from '../../../../musk/types';
import { FONT } from '../../../../musk/kit/text';
import { ROOM_D, ROOM_W } from '../zone';
import { CELL } from '../data';
import type { Ctx } from '../common';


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

/** 메시 하나를 정적 묶음에 */
export function addStaticMesh(c: Ctx, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  c.statics.add(mesh);
  return mesh;
}

/** 재질(이름으로 하나만 — 합치기용) */
export function mat<T extends THREE.Material>(c: Ctx, name: string, make: () => T): T {
  return c.P.get(`cl:${name}`, make);
}

/** 정적 상자(중심 좌표, 절대) */
export function sbox(c: Ctx, m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0): THREE.Mesh {
  return addStaticMesh(c, new THREE.BoxGeometry(w, h, d), m, x, y, z, 0, ry, 0);
}
/** 정적 원기둥(축 y, 절대) */
export function scyl(c: Ctx, m: THREE.Material, r: number, h: number, x: number, y: number, z: number, seg = 24, r2 = r): THREE.Mesh {
  return addStaticMesh(c, new THREE.CylinderGeometry(r2, r, h, seg), m, x, y, z, 0, 0, 0);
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
    o: { transparent?: boolean } = {}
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
      new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false, transparent: !!o.transparent, depthWrite: !o.transparent, side: THREE.DoubleSide })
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

/** 설명 앞부분(한줄 + 설명 + 조작 안내). zone: 0 다음 세대, 1 지금 */
export function head(x: ExperienceCtx, T: StText, zone: 0 | 1): void {
  x.panel.title(T.title, zone === 0 ? CELL.common.kickerNext : CELL.common.kickerNow);
  x.panel.text([T.lead], 'mk-exp-lead');
  x.panel.text([T.desc[0]!]);
  x.panel.text([T.how], 'mk-exp-note');
}

/** 설명 뒷부분(원리 + 알아두기) */
export function tail(x: ExperienceCtx, T: StText): void {
  if (T.desc[1]) x.panel.text([T.desc[1]]);
  if (T.desc[2]) x.panel.text([T.desc[2]], 'mk-exp-note');
}

type View = { pos: [number, number, number]; target: [number, number, number] };

/** 체험 카메라 맞춤: 좁은(세로) 화면에서는 더 멀리, 방 밖으로 나가지 않게 */
export function fitView(v: View): View {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.75 : 1.35;
  const [tx, ty, tz] = v.target;
  let px = tx + (v.pos[0] - tx) * k;
  let py = ty + (v.pos[1] - ty) * k;
  let pz = tz + (v.pos[2] - tz) * k;
  const zMax = ROOM_D / 2 - 0.8;
  const xMax = ROOM_W / 2 - 0.8;
  pz = Math.min(zMax, pz);
  px = Math.max(-xMax, Math.min(xMax, px));
  py = Math.min(py, 6.4);
  return { pos: [px, py, pz], target: v.target };
}
export function focusFit(x: { focus(view: View, dur?: number): void }, v: View, dur?: number): void {
  x.focus(fitView(v), dur);
}

/** 이온·전자 점 묶음(인스턴스 하나) */
export class DotSet {
  readonly mesh: THREE.InstancedMesh;
  private d = new THREE.Object3D();
  constructor(readonly n: number, geo: THREE.BufferGeometry, material: THREE.Material) {
    this.mesh = new THREE.InstancedMesh(geo, material, n);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) this.set(i, 0, 0, 0, 0);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  /** i 번째 점을 (x,y,z) 에 크기 s 로(s=0 이면 숨김) */
  set(i: number, x: number, y: number, z: number, s: number): void {
    this.d.position.set(x, y, z);
    this.d.scale.setScalar(Math.max(0.0001, s));
    this.d.updateMatrix();
    this.mesh.setMatrixAt(i, this.d.matrix);
  }
  commit(): void {
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
