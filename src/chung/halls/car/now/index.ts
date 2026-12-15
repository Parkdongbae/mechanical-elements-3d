// 자동차관 「지금의 현대자동차」 구역(x 19~31, z 전체) — 전시대 5개, 모두 제목 끝 「(지금)」.
//  pony-to-ev · e-gmp-platform · hydrogen-fuel-cell · driver-assist · cell-factory(울산 EV 전용공장 포함)
// 이 구역은 정주영 회장이 세상을 떠난(2001) 뒤의 일이다. 글은 data.ts, 구역 입구 패널·방·「2001 → 지금」 띠는 주인(자동차관 index)이 만든다.
// 차는 실물 크기(전기 SUV 약 4.6 m, 수소 SUV 약 4.7 m)로 직접 만들었고 엠블럼이 없다.

import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Zone } from '../zone';
import { NOW } from './data';
import { buildEv, EV_W, EV_D } from './ev';
import { buildGmp, GMP_W, GMP_D } from './gmp';
import { buildFc, FC_W, FC_D } from './fc';
import { buildAssist, AS_W, AS_D } from './assist';
import { buildFactory, FA_W, FA_D } from './factory';
import { buildNowPanels } from './panels';
import { CX, PH, SPOT, buildPlinths } from './common';

export type { Zone };

const Z = { ev: -11.4, gmp: -4.9, fc: 0.5, assist: 5.9, factory: 11.4 };

interface Disp {
  object: import('three').Object3D;
  experience: import('../../../../musk/types').Experience;
  update(dt: number, t: number): void;
  dispose(): void;
}

export function buildNow(kit: HallKit): Zone {
  const disps: Disp[] = [];
  let stations = 0;
  const add = (id: string, title: string, verb: string, z: number, w: number, d: number, d0: Disp, top: number): void => {
    const pos: [number, number] = [CX, z];
    kit.station({ id, title, pos, object: d0.object, pedestal: 'none', collide: 0, reach: Math.max(w, d) / 2 + 1.6, spot: false, verb, bubbleY: PH + top, experience: d0.experience });
    kit.collider.addBox(pos[0], pos[1], w / 2, d / 2);
    kit.spot({ target: [pos[0], PH + 0.8, pos[1]], from: [pos[0] - 1.2, kit.ceiling - 0.4, pos[1] + 2.2], color: SPOT, intensity: 260, angle: 0.62, cone: false });
    disps.push(d0);
    stations++;
  };

  buildPlinths(kit, [
    { x: CX, z: Z.ev, w: EV_W, d: EV_D },
    { x: CX, z: Z.gmp, w: GMP_W, d: GMP_D },
    { x: CX, z: Z.fc, w: FC_W, d: FC_D },
    { x: CX, z: Z.assist, w: AS_W, d: AS_D },
    { x: CX, z: Z.factory, w: FA_W, d: FA_D }
  ]);

  add(NOW.ev.id, NOW.ev.title, NOW.ev.verb, Z.ev, EV_W, EV_D, buildEv(kit), 2.0);
  add(NOW.gmp.id, NOW.gmp.title, NOW.gmp.verb, Z.gmp, GMP_W, GMP_D, buildGmp(kit), 1.9);
  add(NOW.fc.id, NOW.fc.title, NOW.fc.verb, Z.fc, FC_W, FC_D, buildFc(kit), 2.0);
  add(NOW.assist.id, NOW.assist.title, NOW.assist.verb, Z.assist, AS_W, AS_D, buildAssist(kit), 1.9);
  add(NOW.factory.id, NOW.factory.title, NOW.factory.verb, Z.factory, FA_W, FA_D, buildFactory(kit), 1.8);

  buildNowPanels(kit, { gmp: Z.gmp, fc: Z.fc, factory: Z.factory });

  return {
    stations,
    update(dt, t) {
      for (const d of disps) d.update(dt, t);
    },
    dispose() {
      disps.forEach((d) => d.dispose());
      disps.length = 0;
    }
  };
}
