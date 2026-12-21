// 생활 산업관 체험 공통: 조작 칸 글 순서(한줄 → 설명 → 조작 안내 → … → 원리 → 알아두기)와 「시범 보기」 차례 실행기.

import type { ExperienceCtx } from '../../../../musk/types';
import { EARLY } from '../data';

export interface StText {
  lead: string;
  desc: string[];
  how: string;
}

/** 설명 앞부분(한줄 + 설명 + 조작 안내) */
export function head(x: ExperienceCtx, T: StText, kicker = EARLY.common.kicker): void {
  x.panel.title(x.station.title, kicker);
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

/** 「시범 보기」 단추 */
export function demoButton(x: ExperienceCtx, run: () => void): HTMLButtonElement {
  return x.panel.button(EARLY.common.demo, run);
}

type V3 = [number, number, number];

/**
 * 체험 카메라: 넓은 화면은 주어진 시점 그대로(오른쪽 설명 창을 피해 모형이 왼쪽에 오게 잡은 값).
 * 세로 화면(폰)은 설명 창이 아래 절반을 덮으므로, 같은 방향에서 더 물러서고 과녁을 모형 가운데(center)보다 아래로 두어
 * 모형이 화면 위쪽 절반 가운데에 오게 한다. 방 벽(44 × 28 m) 밖으로는 나가지 않는다.
 */
export function focusEarly(x: ExperienceCtx, v: { pos: V3; target: V3 }, center: V3): void {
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
  const pos: V3 = [clamp(t[0] + d[0] * k, 21.4), Math.min(6.2, t[1] + d[1] * k), clamp(t[2] + d[2] * k, 13.4)];
  x.focus({ pos, target: t });
}

/** 짧은 움직임 묶음: add(길이 초, 진행 k 0→1 콜백, 끝 콜백). update(dt) 로 돌린다 */
export class Tweens {
  private list: { t: number; dur: number; fn: (k: number) => void; done?: () => void }[] = [];
  get busy(): boolean {
    return this.list.length > 0;
  }
  add(dur: number, fn: (k: number) => void, done?: () => void): void {
    this.list.push({ t: 0, dur, fn, done });
  }
  clear(): void {
    this.list.length = 0;
  }
  update(dt: number): void {
    for (const a of [...this.list]) {
      a.t += dt;
      const k = Math.min(1, a.t / a.dur);
      a.fn(k);
      if (k >= 1) {
        this.list.splice(this.list.indexOf(a), 1);
        a.done?.();
      }
    }
  }
}

export const ease = (k: number): number => k * k * (3 - 2 * k);
