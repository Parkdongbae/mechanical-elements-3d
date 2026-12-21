// 「다음 세대 + 지금」 구역(panel/) 공용 도우미 — 이 폴더 안에서만 쓴다(주인 파일은 고치지 않는다).
// 전시대 틀(Disp), 조작 칸 글 순서(head·tail), 「시범 보기」 차례 실행기(Demo), 다시 그리는 캔버스 판(Board),
// 좁은 화면 카메라 맞춤(focusFit), 색 정점 상자 합치기(colorBoxes).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FONT } from '../../../../musk/kit/text';
import { ROOM_D, ROOM_W } from '../zone';
import { PANEL } from '../data';

/** 전시대 하나가 돌려주는 것 */
export interface Disp {
  object: THREE.Object3D;
  experience: Experience;
  update(dt: number, t: number): void;
  dispose(): void;
}

export interface StText {
  title: string;
  lead: string;
  desc: string[];
  how: string;
}

export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export const clamp01 = (v: number): number => clamp(v, 0, 1);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export function smooth(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
/** dt 에 맞춘 부드러운 따라가기 */
export const ease = (cur: number, to: number, dt: number, k = 6): number => cur + (to - cur) * Math.min(1, dt * k);

/** 설명 앞부분(한줄 + 설명 + 조작 안내). zone: 0 다음 세대, 1 지금 */
export function head(x: ExperienceCtx, T: StText, zone: 0 | 1): void {
  x.panel.title(T.title, PANEL.common.kicker[zone]!);
  x.panel.text([T.lead], 'mk-exp-lead');
  x.panel.text([T.desc[0]!]);
  x.panel.text([T.how], 'mk-exp-note');
}

/** 설명 뒷부분(원리 + 알아두기) */
export function tail(x: ExperienceCtx, T: StText): void {
  if (T.desc[1]) x.panel.text([T.desc[1]]);
  if (T.desc[2]) x.panel.text([T.desc[2]], 'mk-exp-note');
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
    o: { transparent?: boolean; dim?: number } = {}
  ) {
    const cv = document.createElement('canvas');
    cv.width = pw;
    cv.height = ph;
    this.g = cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    const k = o.dim ?? 1;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: this.tex, color: new THREE.Color(k, k, k), toneMapped: false, transparent: !!o.transparent, depthWrite: !o.transparent })
    );
    this.redraw();
  }
  redraw(): void {
    this.g.clearRect(0, 0, this.pw, this.ph);
    this.g.textBaseline = 'alphabetic';
    this.draw(this.g, this.pw, this.ph);
    this.tex.needsUpdate = true;
  }
}

/** 캔버스 글자 한 줄 */
export function txt(g: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, color: string, align: CanvasTextAlign = 'left', weight = 800): void {
  g.font = `${weight} ${px}px ${FONT}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillText(s, x, y);
}

/** 캔버스 글자 여러 줄(너비에 맞춰 끊기). 마지막 줄 아래 y 를 돌려준다 */
export function para(g: CanvasRenderingContext2D, s: string, x: number, y: number, maxW: number, px: number, color: string, lh = 1.35, weight = 700): number {
  g.font = `${weight} ${px}px ${FONT}`;
  g.fillStyle = color;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  const words = s.split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > maxW && line) {
      g.fillText(line, x, yy);
      yy += px * lh;
      line = w;
    } else line = t;
  }
  if (line) {
    g.fillText(line, x, yy);
    yy += px * lh;
  }
  return yy;
}

type View = { pos: [number, number, number]; target: [number, number, number] };

/** 체험 카메라 맞춤: 좁은(세로) 화면에서는 더 멀리, 방 밖으로 나가면 같은 거리를 지키며 위로 */
export function fitView(v: View): View {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.65 : 1.3;
  const [tx, ty, tz] = v.target;
  let px = tx + (v.pos[0] - tx) * k;
  let py = ty + (v.pos[1] - ty) * k;
  let pz = tz + (v.pos[2] - tz) * k;
  const D = Math.hypot(px - tx, py - ty, pz - tz);
  const zMax = ROOM_D / 2 - 0.6;
  const xMax = ROOM_W / 2 - 0.6;
  if (Math.abs(pz) > zMax || Math.abs(px) > xMax) {
    pz = clamp(pz, -zMax, zMax);
    px = clamp(px, -xMax, xMax);
    const horiz = Math.hypot(px - tx, pz - tz);
    const up = Math.sqrt(Math.max(0.25, D * D - horiz * horiz));
    py = ty + Math.max(py - ty, Math.min(up, horiz * Math.tan((40 * Math.PI) / 180)));
  }
  py = Math.min(py, 6.2);
  return { pos: [px, py, pz], target: v.target };
}

export function focusFit(x: ExperienceCtx, v: View, dur?: number): void {
  x.focus(fitView(v), dur);
}

export interface CBox {
  /** 크기 */
  s: [number, number, number];
  /** 가운데 */
  p: [number, number, number];
  color: number;
  /** y 축 회전 */
  ry?: number;
  /** 원기둥(반지름 = s[0]/2, 높이 = s[1]) */
  cyl?: boolean;
  /** x 축 회전 */
  rx?: number;
  /** z 축 회전 */
  rz?: number;
}

/** 색 정점 상자·원기둥 모음을 한 도형으로(움직이는 모형 하나 = 그리기 호출 하나) */
export function colorBoxes(list: CBox[]): THREE.BufferGeometry {
  const geos = list.map((b) => {
    let g: THREE.BufferGeometry = b.cyl ? new THREE.CylinderGeometry(b.s[0] / 2, b.s[0] / 2, b.s[1], 20) : new THREE.BoxGeometry(...b.s);
    g = g.index ? g.toNonIndexed() : g;
    if (b.rx) g.rotateX(b.rx);
    if (b.rz) g.rotateZ(b.rz);
    if (b.ry) g.rotateY(b.ry);
    g.translate(...b.p);
    const c = new THREE.Color(b.color);
    const n = g.attributes.position!.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    return g;
  });
  const out = mergeGeometries(geos, false)!;
  geos.forEach((g) => g.dispose());
  return out;
}

/** 정점 색 + 약한 광택 재질 */
export function vcMat(rough = 0.5, metal = 0.15): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal });
}

/** 양쪽 끝이 뾰족한 화살(길이 len, 굵기 r) — y 축 방향. 빛의 흔들림 방향 표시용 */
export function doubleArrow(len: number, r: number): THREE.BufferGeometry {
  const shaft = new THREE.CylinderGeometry(r, r, len * 0.62, 8).toNonIndexed();
  const a = new THREE.ConeGeometry(r * 2.6, len * 0.19, 10).toNonIndexed();
  a.translate(0, len * 0.405, 0);
  const b = new THREE.ConeGeometry(r * 2.6, len * 0.19, 10).toNonIndexed();
  b.rotateZ(Math.PI);
  b.translate(0, -len * 0.405, 0);
  for (const g of [shaft, a, b]) g.deleteAttribute('uv');
  const out = mergeGeometries([shaft, a, b], false)!;
  [shaft, a, b].forEach((g) => g.dispose());
  return out;
}
