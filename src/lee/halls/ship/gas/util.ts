// 가스 구역(gas/) 공용 도우미 — 이 폴더 안에서만 쓴다(주인 파일은 고치지 않는다).
// 자리(전시대 좌표), 전시대 틀(Disp), 조작 칸 글 순서(head·tail), 「시범 보기」 차례 실행기(Demo), 다시 그리는 캔버스 판(Board),
// 좁은 화면 카메라 맞춤(focusFit), 화살 도형.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { FONT } from '../../../../musk/kit/text';
import { ROOM_D, ROOM_W } from '../zone';
import { GAS, type StationText } from '../data';

/** 동쪽 벽 안쪽 면 x · 북쪽 벽 안쪽 면 z · 남쪽 벽 안쪽 면 z */
export const WALL_E = ROOM_W / 2 - 0.06;
export const WALL_N = -ROOM_D / 2 + 0.06;
export const WALL_S = ROOM_D / 2 - 0.06;

/** 전시대 자리(받침 가운데, 반 너비 hw · 반 깊이 hd, 받침 높이 h) */
export const SPOT = {
  why: { x: 6.7, z: -10.4, hw: 6.4, hd: 1.45, h: 0.45 },
  box: { x: 14.8, z: -10.4, hw: 0.95, hd: 0.95, h: 0.75 },
  tank: { x: 3.0, z: -3.4, hw: 2.4, hd: 1.25, h: 0.2 },
  twofold: { x: 8.7, z: -3.4, hw: 2.0, hd: 1.1, h: 0.45 },
  boil: { x: 13.6, z: -3.4, hw: 2.2, hd: 1.25, h: 0.45 },
  flow: { x: 9.0, z: 5.0, hw: 4.4, hd: 1.9, h: 0.55 },
  prelude: { x: 9.6, z: 12.45, hw: 5.15, hd: 0.85, h: 0.6 },
  now: { x: 22.2, z: -1.2, hw: 2.2, hd: 5.2, h: 0.55 }
} as const;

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
/** dt 에 맞춘 부드러운 따라가기 */
export const ease = (cur: number, to: number, dt: number, k = 6): number => cur + (to - cur) * Math.min(1, dt * k);

/** 설명 앞부분(한줄 + 설명 + 조작 안내). zone: 0 다음 세대, 1 지금 */
export function head(x: ExperienceCtx, T: StationText, zone: 0 | 1): void {
  x.panel.title(T.title, GAS.kicker[zone]!);
  x.panel.text([T.lead], 'mk-exp-lead');
  x.panel.text([T.desc[0]!]);
  x.panel.text([T.how], 'mk-exp-note');
}

/** 설명 뒷부분(원리 + 알아두기) */
export function tail(x: ExperienceCtx, T: StationText): void {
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

type View = { pos: [number, number, number]; target: [number, number, number] };

/** 체험 카메라 맞춤: 좁은(세로) 화면에서는 더 멀리, 방 밖으로 나가면 같은 거리를 지키며 위로 */
export function fitView(v: View): View {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  const k = asp >= 1.3 ? 1 : asp < 0.7 ? 1.7 : 1.3;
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
  py = Math.min(py, 10.5);
  // 좁은 화면은 조작 칸이 아래 절반을 가리므로 바라보는 점을 조금 낮춰 모형이 위쪽에 오게
  const ty2 = asp < 0.7 ? ty - Math.min(1.2, D * 0.12) : ty;
  return { pos: [px, py, pz], target: [tx, ty2, tz] };
}

export function focusFit(x: ExperienceCtx, v: View, dur?: number): void {
  x.focus(fitView(v), dur);
}

/** 화살(꼬리 원점, +y 로 길이 1). 몸통 굵기 r, 머리 길이 비율 hk */
export function arrowGeo(r = 0.06, hk = 0.3, seg = 10): THREE.BufferGeometry {
  const shaft = new THREE.CylinderGeometry(r, r, 1 - hk, seg).toNonIndexed();
  shaft.translate(0, (1 - hk) / 2, 0);
  const head = new THREE.ConeGeometry(r * 2.4, hk, seg).toNonIndexed();
  head.translate(0, 1 - hk / 2, 0);
  const out = mergeGeometries([shaft, head], false)!;
  shaft.dispose();
  head.dispose();
  return out;
}

/** 온도 색: 0 = 아주 차가움(진한 파랑) → 0.5 = 흰빛 → 1 = 따뜻함(주황) */
export function tempColor(k: number, out = new THREE.Color()): THREE.Color {
  const a = new THREE.Color(0x2a6cff);
  const m = new THREE.Color(0xe8f4ff);
  const b = new THREE.Color(0xff8a3a);
  const t = clamp01(k);
  return t < 0.5 ? out.copy(a).lerp(m, t * 2) : out.copy(m).lerp(b, (t - 0.5) * 2);
}
