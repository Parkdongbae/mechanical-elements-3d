// 로보틱스관 「그 밖의 로봇」 구역(x 4~20) — 전시대 5개, 모두 제목 끝 「(지금)」(생명기술 전시대 포함).
//  logistics-robot · xble-shoulder · walking-assist · mobed · charging-parking, 벽 패널(달이 포함)
// 이 구역은 정주영 회장이 세상을 떠난(2001) 뒤의 일이다. 글은 data.ts, 방·구역 입구 패널은 주인(robot/index.ts)이 만든다.

import * as THREE from 'three';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Zone } from '../zone';
import { SPOT, type Display } from './parts';
import { OTHERS } from './data';
import { buildFloor } from './floor';
import { buildLogistics } from './logistics';
import { buildShoulder } from './shoulder';
import { buildWalking } from './walking';
import { buildMobed } from './mobed';
import { buildCharging } from './charging';
import { buildPanels } from './panels';
import { buildProps } from './props';

export type { Zone };

export function buildOthers(kit: HallKit): Zone {
  const updaters: ((dt: number, t: number) => void)[] = [];
  const disposers: (() => void)[] = [];
  let stations = 0;

  kit.root.add(buildFloor(kit));

  const place = (d: Display, id: string, title: string, verb: string, pos: [number, number], reach: number, bubbleY: number, boxes: [number, number, number, number][]): void => {
    const g = d.object;
    kit.station({ id, title, pos, object: g, pedestal: 'none', collide: 0, reach, spot: false, verb, bubbleY, experience: d.experience });
    for (const [dx, dz, hx, hz] of boxes) kit.collider.addBox(pos[0] + dx, pos[1] + dz, hx, hz);
    updaters.push((dt, t) => d.update(dt, t));
    disposers.push(() => d.dispose());
    stations++;
  };
  const spot = (x: number, z: number, y: number, intensity = 200, angle = 0.62): void => {
    kit.spot({ target: [x, y, z], from: [x - 0.8, kit.ceiling - 0.3, z + 1.8], color: SPOT, intensity, angle, cone: false });
  };
  void OTHERS;
  void THREE;

  // ── logistics-robot ──
  {
    const P: [number, number] = [13.8, -9.6];
    const d = buildLogistics(new THREE.Vector3(P[0], 0, P[1]));
    place(d, OTHERS.logistics.id, OTHERS.logistics.title, OTHERS.logistics.verb, P, 6.5, 2.7, [
      [0, 0, 0.75, 0.6],
      [-2.92, 0, 0.6, 0.7],
      [3.6, 0, 1.6, 0.55]
    ]);
    spot(P[0] - 1, P[1], 0.9, 260, 0.75);
  }

  // ── xble-shoulder ──
  {
    const P: [number, number] = [17.8, -4.2];
    const d = buildShoulder(new THREE.Vector3(P[0], 0, P[1]));
    place(d, OTHERS.shoulder.id, OTHERS.shoulder.title, OTHERS.shoulder.verb, P, 4.2, 2.8, [[0, 0, 0.55, 0.55], [0.35, 0, 0.5, 0.55]]);
    spot(P[0] - 0.4, P[1], 1.2, 230, 0.6);
  }

  // ── walking-assist ──
  {
    const P: [number, number] = [17.8, 0.9];
    const d = buildWalking(new THREE.Vector3(P[0], 0, P[1]));
    place(d, OTHERS.walking.id, OTHERS.walking.title, OTHERS.walking.verb, P, 4.2, 2.2, [[0, 0, 1.1, 0.55]]);
    spot(P[0] - 0.4, P[1], 1.0, 230, 0.6);
  }

  // ── mobed ──
  {
    const P: [number, number] = [9.0, -3.2];
    const d = buildMobed(new THREE.Vector3(P[0], 0, P[1]));
    place(d, OTHERS.mobed.id, OTHERS.mobed.title, OTHERS.mobed.verb, P, 4.2, 1.6, [[0, 0, 1.4, 0.7]]);
    spot(P[0], P[1], 0.5, 220, 0.62);
  }

  // ── charging-parking ──
  {
    const P: [number, number] = [10.9, 7.4];
    const d = buildCharging(new THREE.Vector3(P[0], 0, P[1]));
    place(d, OTHERS.charging.id, OTHERS.charging.title, OTHERS.charging.verb, P, 8.5, 2.4, [[6.7, 2.25, 0.45, 0.4], [8.0, 2.45, 0.22, 0.22], [2.6, 0, 4.9, 1.0]]);
    spot(P[0] + 2.6, P[1], 0.8, 300, 0.85);
    spot(P[0] + 6.4, P[1] + 1.4, 0.8, 240, 0.6);
  }

  buildPanels(kit);
  buildProps(kit);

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
