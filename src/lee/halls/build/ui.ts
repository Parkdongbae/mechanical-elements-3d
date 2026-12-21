// 건설관 체험 공통(주인): 조작 칸 글 순서(한줄 → 설명 → 조작 안내 → … → 원리 → 알아두기), 「시범 보기」 차례 실행기, 좁은 화면 카메라 맞춤, 다시 그리는 캔버스 판.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../musk/types';
import { FONT } from '../../../musk/kit/text';
import { MINE, type StationText } from './data';

/** 전시대 하나가 돌려주는 것 — object 는 전시대 자리(pos)가 원점이다 */
export interface Disp {
  object: THREE.Object3D;
  experience: Experience;
  update(dt: number, t: number): void;
  dispose(): void;
}

/** 설명 앞부분(한줄 + 설명 + 조작 안내) */
export function head(x: ExperienceCtx, T: StationText, kicker: string): void {
  x.panel.title(T.title, kicker);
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

/** 「시범 보기」 단추 */
export function demoButton(x: ExperienceCtx, run: () => void): HTMLButtonElement {
  return x.panel.button(MINE.common.demo, run);
}

type V3 = [number, number, number];

/**
 * 체험 카메라: 넓은 화면은 주어진 시점 그대로(오른쪽 설명 창을 피해 모형이 왼쪽에 오게 잡은 값).
 * 세로 화면(폰)은 설명 창이 아래 절반을 덮으므로, 같은 방향에서 더 물러서고 과녁을 모형 가운데(center)보다 아래로 두어 모형이 화면 위쪽 절반 가운데에 오게 한다.
 * 방 벽(48 × 30 m, 높이 14 m) 밖으로는 나가지 않는다.
 */
export function focusFit(x: ExperienceCtx, v: { pos: V3; target: V3 }, center: V3): void {
  const asp = window.innerWidth / Math.max(1, window.innerHeight);
  if (asp >= 0.9) {
    x.focus(v);
    return;
  }
  const k = asp < 0.7 ? 1.6 : 1.3;
  const d: V3 = [v.pos[0] - v.target[0], v.pos[1] - v.target[1], v.pos[2] - v.target[2]];
  const D = Math.hypot(d[0], d[1], d[2]) * k;
  const t: V3 = [center[0], center[1] - D * (asp < 0.7 ? 0.11 : 0.06), center[2]];
  const clamp = (a: number, m: number): number => Math.max(-m, Math.min(m, a));
  const pos: V3 = [clamp(t[0] + d[0] * k, 23.4), Math.min(12.6, t[1] + d[1] * k), clamp(t[2] + d[2] * k, 14.4)];
  x.focus({ pos, target: t });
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
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false, transparent: !!o.transparent, depthWrite: !o.transparent }));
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

/** 세워 둔 판의 뒷면 글판(뒤에서 보면 검은 판만 보이지 않게): 전시 이름과 「앞쪽에서 해 보기」 안내. 뒤쪽(−z)을 본다, 가운데가 원점 */
export function backBoard(w: number, h: number, title: string, hint: string, bright: boolean, kicker: string = MINE.common.kickerNext): Board {
  const pw = 1024;
  const ph = Math.round((pw * h) / w);
  const b = new Board(pw, ph, w, h, (g, W, H) => {
    g.fillStyle = bright ? '#e9edf2' : '#1b222c';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#f0892a';
    g.fillRect(0, 0, W, 14);
    const k = Math.min(1, H / 480);
    txt(g, kicker, W / 2, H * 0.34, 40 * k, bright ? '#5b6878' : '#9aa8b6', 'center', 700);
    txt(g, title, W / 2, H * 0.34 + 86 * k, 70 * k, bright ? '#1a2530' : '#ffffff', 'center', 900);
    txt(g, hint, W / 2, H * 0.34 + 170 * k, 42 * k, bright ? '#3c4856' : '#c9d3e2', 'center', 700);
  });
  b.mesh.rotation.y = Math.PI;
  return b;
}

/** 캔버스 글자 한 줄 */
export function txt(g: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, color: string, align: CanvasTextAlign = 'left', weight = 800): void {
  g.font = `${weight} ${px}px ${FONT}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillText(s, x, y);
}

export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** dt 에 맞춘 부드러운 따라가기 */
export const ease = (cur: number, to: number, dt: number, k = 6): number => cur + (to - cur) * Math.min(1, dt * k);
