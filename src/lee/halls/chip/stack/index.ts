// 반도체관 다음 세대 구역(주인, x −13 ~ 4): 쌓을까 팔까 · 디램 세대 계단(「1987」 띠를 가로지름) · 전원을 꺼도 남는 낸드 ·
// 아파트처럼 쌓는 V낸드 · 메모리가 늘어나는 속도 그래프. 한 전시가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import { type Ctx, TagBag } from '../common';
import type { Zone } from '../zone';
import { buildTrench } from './trench';
import { buildLadder } from './ladder';
import { buildNand } from './nand';
import { buildVnand } from './vnand';
import { buildDensity } from './density';

export interface Part {
  stations: number;
  update(dt: number, t: number): void;
}

export function buildStack(c: Ctx): Zone {
  const tags = new TagBag(0.1);
  const parts: Part[] = [];
  const safe = (f: (c: Ctx, t: TagBag) => Part, name: string): void => {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error(`[chip] stack/${name} 전시를 짓지 못했어요`, e);
    }
  };
  safe(buildTrench, 'trench');
  safe(buildLadder, 'ladder');
  safe(buildNand, 'nand');
  safe(buildVnand, 'vnand');
  safe(buildDensity, 'density');
  tags.flush(c.kit.root);
  return {
    stations: parts.reduce((s, p) => s + p.stations, 0),
    update(dt, t) {
      for (const p of parts) p.update(dt, t);
    },
    dispose() {
      parts.length = 0;
    }
  };
}
