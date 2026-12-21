// 휴대전화관 「지금」 구역(x 15~25, z −15~15) — 전시대 5개: phone-fold-hinge · phone-fold-thin · phone-camera · phone-ap · phone-shipments.
// 이 구역은 두 사람이 세상을 떠난 뒤의 일이다(구역 입구 패널·「2020 → 지금」 띠·방은 주인이 만든다). 글은 모두 ../data.ts 의 NOW 묶음.
// 큰 모형(접히는 전화·화소 판·칩)은 로고 없이 형태만, 「아주 크게 키운 모형」을 밝힌다. 움직이지 않는 것은 c.statics 에 넣어 주인이 합친다.

import type { Ctx } from '../common';
import { COOL, boxPlinth, light } from '../common';
import type { Zone } from '../zone';
import { NOW } from '../data';
import { buildHinge } from './hinge';
import { buildThin } from './thin';
import { buildCamera } from './camera';
import { buildAp } from './ap';
import { buildShips } from './ships';
import { buildPanels } from './panels';
import { PH, SPOTS, type Disp } from './nowCommon';

export type { Zone };

export function buildNow(c: Ctx): Zone {
  const kit = c.kit;
  const disps: Disp[] = [];
  let stations = 0;
  const add = (id: string, title: string, verb: string, sp: { x: number; z: number; hw: number; hd: number }, d0: Disp, top: number): void => {
    boxPlinth(c, sp.x, sp.z, sp.hw, sp.hd, PH);
    kit.station({
      id,
      title,
      pos: [sp.x, sp.z],
      object: d0.object,
      pedestal: 'none',
      collide: 0,
      reach: Math.max(sp.hw, sp.hd) + 1.5,
      spot: false,
      verb,
      bubbleY: PH + top,
      experience: d0.experience
    });
    light(c, [sp.x - 0.8, kit.ceiling - 0.4, sp.z + sp.hd * 0.7], [sp.x, PH + 0.8, sp.z], { color: COOL, intensity: 190, angle: 0.62, lens: 'cool', shadow: id === 'phone-camera' });
    disps.push(d0);
    stations++;
  };

  add('phone-fold-hinge', NOW.foldHinge.title, NOW.foldHinge.verb, SPOTS.hinge, buildHinge(c), 2.3);
  add('phone-fold-thin', NOW.foldThin.title, NOW.foldThin.verb, SPOTS.thin, buildThin(c), 1.9);
  add('phone-camera', NOW.camera.title, NOW.camera.verb, SPOTS.camera, buildCamera(c), 2.3);
  add('phone-ap', NOW.ap.title, NOW.ap.verb, SPOTS.ap, buildAp(c), 1.9);
  add('phone-shipments', NOW.shipments.title, NOW.shipments.verb, SPOTS.ships, buildShips(c), 1.9);

  buildPanels(c);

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
