// 제철관 전시 구역(주인): 고로·전기로·두 길 비교·핫스탬핑·강판 세기·형강과 철근·순환·탄소 줄이기·그때 전시대.
// 한 전시가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import type { Ctx } from '../common';
import { buildBlast } from './blast';
import { buildEaf } from './eaf';
import { buildTwoWays } from './twoways';
import { buildStamping } from './stamping';
import { buildStrength } from './strength';
import { buildFrame } from './frame';
import { buildRecycle } from './recycle';
import { buildCarbon } from './carbon';
import { buildPast } from './past';
import { buildProps } from './props';

export interface Part {
  stations: number;
  update(dt: number, t: number): void;
  /** 전시가 따로 바꿔 둔 것이 있으면 되돌린다(렌더러 상태 등) */
  dispose?(): void;
}

export interface Works {
  stations: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

export function buildWorks(c: Ctx): Works {
  const parts: Part[] = [];
  const safe = (f: (c: Ctx) => Part, name: string): void => {
    try {
      parts.push(f(c));
    } catch (e) {
      console.error(`[steel] ${name} 전시를 짓지 못했어요`, e);
    }
  };
  safe(buildBlast, 'blast');
  safe(buildEaf, 'eaf');
  safe(buildTwoWays, 'twoways');
  safe(buildStamping, 'stamping');
  safe(buildStrength, 'strength');
  safe(buildFrame, 'frame');
  safe(buildRecycle, 'recycle');
  safe(buildCarbon, 'carbon');
  safe(buildPast, 'past');
  safe(buildProps, 'props');
  return {
    stations: parts.reduce((s, p) => s + p.stations, 0),
    update(dt, t): void {
      for (const p of parts) p.update(dt, t);
    },
    dispose(): void {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
    }
  };
}
