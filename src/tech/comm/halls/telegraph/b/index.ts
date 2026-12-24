// 전신관 B 구역 「모스 전신기」(1840 ~) — 주인 몫.
// 자리(x −13.3 ~ 11.3): 북쪽(−z) why · relay, 남쪽(+z) build · code · first, 북쪽 벽 앞 ★ 전신국 부스(x 3.6 ~ 9.6).
// 전시대 다섯 + 전신국 체험 하나 = 6 (관 전체 16 가운데).
// 분위기: 1840년대 전신 사무실 — 나무 책상, 황동, 기름등 빛(따뜻한 스폿), 크림색 종이 띠.

import * as THREE from 'three';
import type { Ctx } from '../common';
import { canvasTex, B_COLOR, TG_CREAM } from '../common';
import { B } from '../data';
import type { Zone } from '../zone';
import { ROOM_D } from '../zone';
import { buildMorseWhy } from './why';
import { buildMorseBuild } from './build';
import { buildMorseRelay } from './relay';
import { buildMorseCode } from './code';
import { buildMorseFirst } from './first';
import { buildOfficeBooth } from '../office';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';

export function buildZoneB(c: Ctx): Zone {
  buildMorseWhy(c, [-10.8, -6.5]);
  const bld = buildMorseBuild(c, [-6.4, 6.4]);
  const rel = buildMorseRelay(c, [-2.6, -6.6]);
  const code = buildMorseCode(c, [2.0, 6.6]);
  const first = buildMorseFirst(c, [8.0, 6.6]);
  const office = buildOfficeBooth(c, [6.6, -11.2]);
  wallPanel(c);
  return {
    stations: 6,
    update(dt: number): void {
      bld.update(dt);
      rel.update(dt);
      code.update(dt);
      first.update(dt);
      office.update(dt);
    },
    dispose(): void {
      office.dispose();
    }
  };
}

/** 북쪽 벽 「여섯 물음 → 어느 전시대」 표(벽에 붙임, 남쪽을 봄) */
function wallPanel(c: Ctx): void {
  const Wl = B.wall;
  const tex = canvasTex(1024, 620, (g) => {
    g.fillStyle = '#1e160d';
    roundRect(g, 0, 0, 1024, 620, 30);
    g.fill();
    g.strokeStyle = css(B_COLOR);
    g.lineWidth = 6;
    roundRect(g, 10, 10, 1004, 600, 24);
    g.stroke();
    g.fillStyle = css(B_COLOR);
    g.font = `800 34px ${FONT}`;
    g.textBaseline = 'top';
    g.fillText(Wl.kicker, 50, 40);
    g.fillStyle = css(TG_CREAM);
    g.font = `900 50px ${FONT}`;
    g.fillText(Wl.title, 50, 88);
    Wl.rows.forEach(([q, a], i) => {
      const y = 180 + i * 82;
      g.fillStyle = 'rgba(201,162,74,.18)';
      roundRect(g, 50, y, 924, 68, 14);
      g.fill();
      g.fillStyle = css(B_COLOR);
      g.font = `800 30px ${FONT}`;
      g.fillText(q!, 74, y + 18);
      g.fillStyle = '#fff6e0';
      g.font = `700 28px ${FONT}`;
      g.fillText(a!, 330, y + 20);
    });
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.66), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: c.bright ? 0.55 : 0.8, roughness: 0.5 }));
  m.position.set(-9.5, 2.6, -ROOM_D / 2 + 0.07);
  m.name = 'telegraph:bWall';
  c.kit.root.add(m);
}
