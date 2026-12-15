// 조선관 「지금의 조선소」 구역(x 21~33, z 전체) — 전시대 6개, 모두 제목 끝 「(지금)」.
//  yard-now · lng-carrier · membrane · gas-slider · fuels · autonomy
// 이 구역은 정주영 회장이 세상을 떠난(2001) 뒤의 일이다. 글은 data.ts, 구역 입구 패널은 주인(조선관 index)이 만든다.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Zone } from '../zone';
import { NOW } from './data';
import { buildYard, YARD_PH } from './yard';
import { buildLng, LNG_PH, LNG_W, LNG_D } from './lng';
import { buildMembrane, MEM_SIZE, MEM_H } from './membrane';
import { buildGas, GAS_SIZE, GAS_H } from './gas';
import { buildFuels, FUEL_SIZE, FUEL_H } from './fuels';
import { buildAutonomy, AUTO_SIZE, AUTO_H } from './autonomy';
import { buildNowPanels } from './panels';
import { SPOT } from './common';

export type { Zone };

const CX = 27.2;

export function buildNow(kit: HallKit): Zone {
  const updaters: ((dt: number, t: number) => void)[] = [];
  const disposers: (() => void)[] = [];
  let stations = 0;
  void THREE;

  // ── yard-now ──
  {
    const y = buildYard(kit);
    const pos: [number, number] = [CX, -11.3];
    kit.station({ id: NOW.yard.id, title: NOW.yard.title, pos, object: y.object, pedestal: 'none', collide: 0, reach: 5.2, spot: false, verb: NOW.yard.verb, bubbleY: YARD_PH + 1.9, experience: y.experience });
    kit.collider.addBox(pos[0], pos[1], 3.7, 2.1);
    kit.spot({ target: [pos[0], YARD_PH + 0.3, pos[1]], from: [pos[0] - 1, 7.5, pos[1] + 2.5], color: SPOT, intensity: 230, angle: 0.55, cone: false });
    stations++;
  }

  // ── lng-carrier ──
  {
    const l = buildLng(kit);
    const pos: [number, number] = [CX, -4.6];
    kit.station({ id: NOW.lng.id, title: NOW.lng.title, pos, object: l.object, pedestal: 'none', collide: 0, reach: 5, spot: false, verb: NOW.lng.verb, bubbleY: LNG_PH + 2.0, experience: l.experience });
    kit.collider.addBox(pos[0], pos[1], LNG_W / 2, LNG_D / 2);
    kit.spot({ target: [pos[0], LNG_PH + 0.6, pos[1]], from: [pos[0] - 1, 7.5, pos[1] + 2.5], color: SPOT, intensity: 230, angle: 0.55, cone: false });
    stations++;
  }

  // ── membrane ──
  {
    const m = buildMembrane(kit);
    const pos: [number, number] = [30.4, 0.9];
    kit.station({ id: NOW.membrane.id, title: NOW.membrane.title, pos, object: m.object, size: MEM_SIZE, height: MEM_H, spot: false, verb: NOW.membrane.verb, reach: 3.2, bubbleY: MEM_H + 0.9, experience: m.experience });
    kit.spot({ target: [pos[0], MEM_H + 0.2, pos[1]], from: [pos[0] - 0.6, 6.5, pos[1] + 1.4], color: SPOT, intensity: 150, angle: 0.4, cone: false });
    stations++;
  }

  // ── gas-slider ──
  {
    const gs = buildGas(kit);
    const pos: [number, number] = [24.4, 2.6];
    kit.station({ id: NOW.gas.id, title: NOW.gas.title, pos, object: gs.object, size: GAS_SIZE, height: GAS_H, spot: false, verb: NOW.gas.verb, reach: 3.2, bubbleY: GAS_H + 1.2, experience: gs.experience });
    kit.spot({ target: [pos[0], GAS_H + 0.4, pos[1]], from: [pos[0] - 0.6, 6.5, pos[1] + 1.4], color: SPOT, intensity: 150, angle: 0.4, cone: false });
    updaters.push((dt) => gs.model.step(dt));
    stations++;
  }

  // ── fuels ──
  {
    const f = buildFuels(kit);
    const pos: [number, number] = [29.9, 7.8];
    kit.station({ id: NOW.fuels.id, title: NOW.fuels.title, pos, object: f.object, size: FUEL_SIZE, height: FUEL_H, spot: false, verb: NOW.fuels.verb, reach: 3.4, bubbleY: FUEL_H + 1.6, experience: f.experience });
    kit.spot({ target: [pos[0], FUEL_H + 0.3, pos[1]], from: [pos[0] - 0.8, 6.5, pos[1] + 1.6], color: SPOT, intensity: 170, angle: 0.42, cone: false });
    updaters.push((dt, t) => f.update(dt, t));
    stations++;
  }

  // ── autonomy ──
  {
    const a = buildAutonomy(kit);
    const pos: [number, number] = [25.6, 11.8];
    kit.station({ id: NOW.auto.id, title: NOW.auto.title, pos, object: a.object, size: AUTO_SIZE, height: AUTO_H, spot: false, verb: NOW.auto.verb, reach: 3.6, bubbleY: AUTO_H + 1.0, experience: a.experience });
    kit.spot({ target: [pos[0], AUTO_H + 0.3, pos[1]], from: [pos[0] - 0.8, 6.5, pos[1] + 1.6], color: SPOT, intensity: 170, angle: 0.42, cone: false });
    updaters.push((dt) => a.update(dt));
    stations++;
  }

  buildNowPanels(kit);

  return {
    stations,
    update(dt, t) {
      for (const f of updaters) f(dt, t);
    },
    dispose() {
      disposers.forEach((f) => f());
      updaters.length = 0;
      disposers.length = 0;
    }
  };
}
