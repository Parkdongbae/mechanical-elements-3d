// 조선관 「그때」 ③④ 배는 어떻게 만드나: 블록 공법, 마른 도크, 용접 단면, 처음 만든 선박 엔진. (유조선 단면은 section.ts)
import { type Ctx, light } from '../common';
import type { Part } from '../story';
import { buildBlock } from './block';
import { buildDock } from './dock';
import { buildWeld } from './weld';
import { buildEngine } from './engine';

export function buildYard(c: Ctx): Part {
  const parts = [buildBlock(c, [-9.2, -4.4]), buildDock(c, [-9.2, 4.6]), buildWeld(c, [-3.4, 1.8]), buildEngine(c, [3.0, 1.8])];
  // 조명은 두 전시대씩 하나로(빛 수를 아낀다)
  light(c, [-7.4, 12.5, 2.5], [-9.2, 0.8, 0.1], { intensity: 120, angle: 0.52, lens: 'warm', color: 0xfff0dc });
  light(c, [-0.2, 12.5, 6.5], [-0.2, 0.8, 1.8], { intensity: 120, angle: 0.4, lens: 'warm', color: 0xfff0dc });
  return {
    stations: 4,
    update(dt: number, t: number): void {
      for (const p of parts) p.update(dt, t);
    }
  };
}
