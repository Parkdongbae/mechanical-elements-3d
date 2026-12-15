// 건설관 — 댐 구역(x −20~−6): 두 가지 댐 단면, 댐 쌓기 체험, 다목적댐(수문·수차 발전기).
import type { Ctx, Zone } from '../common';
import { buildDamSection } from './section';
import { buildDamPlay } from './play';
import { buildDamPurpose } from './purpose';

export function buildDam(c: Ctx): Zone {
  const zs: Zone[] = [buildDamSection(c, [-13, -7.4]), buildDamPlay(c, [-13, -0.6]), buildDamPurpose(c, [-13, 6.0])];
  return {
    stations: zs.reduce((n, z) => n + z.stations, 0),
    update(dt, t) {
      for (const z of zs) z.update(dt, t);
    },
    dispose() {
      for (const z of zs) z.dispose();
    }
  };
}
