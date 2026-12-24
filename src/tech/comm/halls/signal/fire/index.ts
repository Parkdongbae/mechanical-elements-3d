// 신호와 글의 관 구역 A 「불과 달리기」(주인): 북과 나팔(소품) · 봉수 기둥 묶음 3(봉수대 속 · ★ 봉수 올리기 · 다섯 갈래 길) · 이어 달리기와 비둘기.
// 한 전시가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다. 정적 이름표는 TagBag 하나에 모아 한 판으로.

import { type Ctx, TagBag } from '../common';
import type { Zone } from '../zone';
import { buildBeaconPlay } from './play';
import { buildBeaconModel } from './model';
import { buildBeaconRoute } from './route';
import { buildRelay } from './relay';

export interface Part {
  stations: number;
  update(dt: number, t: number): void;
  dispose?(): void;
}

type Builder = (c: Ctx, t: TagBag) => Part;

const BUILDERS: [Builder, string][] = [
  [buildBeaconModel, 'signal-beacon-model'],
  [buildBeaconPlay, 'signal-beacon-play'],
  [buildBeaconRoute, 'signal-beacon-route'],
  [buildRelay, 'signal-relay']
];

export function buildFire(c: Ctx): Zone {
  const tags = new TagBag(0.075, 'signal:tagsA');
  const parts: Part[] = [];
  for (const [f, name] of BUILDERS) {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error(`[신호와 글의 관] ${name} 전시를 짓지 못했어요`, e);
    }
  }
  tags.flush(c.kit.root);
  return {
    stations: parts.reduce((s, p) => s + p.stations, 0),
    update(dt, t) {
      for (const p of parts) p.update(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
    }
  };
}
