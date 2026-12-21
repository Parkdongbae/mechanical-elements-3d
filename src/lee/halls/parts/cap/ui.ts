// 전기·부품관 부품 구역 체험 공통: 조작 칸 글 순서(한줄 → 설명 → 조작 안내 … → 원리 → 알아두기)와 「시범 보기」 차례 실행기.

import type { ExperienceCtx } from '../../../../musk/types';
import { CAP } from '../data';

export interface StText {
  lead: string;
  desc: string[];
  how: string;
}

/** 설명 앞부분(한줄 + 설명 + 조작 안내) */
export function head(x: ExperienceCtx, T: StText, kicker: string = CAP.common.kickerEarly): void {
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
  return x.panel.button(CAP.common.demo, run);
}
