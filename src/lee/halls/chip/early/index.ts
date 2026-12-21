// 반도체관 창업 세대 구역(주인, x −28 ~ −13): 모래에서 웨이퍼까지 · 1983년 반도체로 · 64K 디램 · 기흥 1공장.
// 한 전시가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다. 정적 이름표는 TagBag 하나에 모아 한 판으로.

import { type Ctx, TagBag } from '../common';
import type { Zone } from '../zone';
import { buildSand } from './sand';
import { buildRoad } from './road';
import { buildK64 } from './k64';
import { buildGiheung } from './giheung';
import { buildFill } from './fill';

export interface Part {
  stations: number;
  update(dt: number, t: number): void;
}

export function buildEarly(c: Ctx): Zone {
  const tags = new TagBag(0.11);
  const parts: Part[] = [];
  const safe = (f: (c: Ctx, t: TagBag) => Part, name: string): void => {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error(`[chip] early/${name} 전시를 짓지 못했어요`, e);
    }
  };
  safe(buildSand, 'sand');
  safe(buildRoad, 'road');
  safe(buildK64, 'k64');
  safe(buildGiheung, 'giheung');
  safe(buildFill, 'fill');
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
