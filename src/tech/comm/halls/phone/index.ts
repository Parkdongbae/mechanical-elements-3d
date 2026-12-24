// 통신기술 박물관 — 전화관(phone). 방 48×24×7, 가운데 [0,0]. 전신관 문은 서쪽 벽 가운데, 전파관 문은 동쪽 벽 가운데.
// 구역(서 → 동): A 목소리가 전기가 되다 a/(x −24~−6) → 「1878」 띠 → B 선을 이어 주다(★ 교환대 switchboard/ + 나머지 b2/, x −6~14)
//               → 「1963」 띠 → C 다이얼에서 단추로 c/(x 14~24). 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts.
// 주인(이 파일·room.ts·a/·switchboard/)이 먼저 짓고 합친 뒤, 다른 작업자 구역(b2/·c/)을 짓고 그 정적 묶음을 따로 합친다.
// 한 구역이 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../mergePanels';
import { ceilingHider } from '../ceilingHide';
import type { Zone } from './zone';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, SPAWN_YAW } from './zone';
import { TEXT } from './data';
import { makeCtx, PHONE_COLOR, PHONE_COLOR2 } from './common';
import { buildEraProps } from './props';
import { buildRoom } from './room';
import { buildA } from './a';
import { buildSwitchboard } from './switchboard';
import { buildB2 } from './b2';
import { buildC } from './c';

/** 그리기 호출 줄이기: 판(글자·그림처럼 평평한 것)은 양면 반투명이라도 한 번에 그리게 한다(겉모습은 같다) */
function singlePassFlat(root: THREE.Object3D): void {
  const flat = new Set(['PlaneGeometry', 'ShapeGeometry', 'BufferGeometry', 'CircleGeometry', 'RingGeometry']);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !flat.has(m.geometry.type)) return;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      if (mat.transparent && mat.side === THREE.DoubleSide) mat.forceSinglePass = true;
    }
  });
}

const EMPTY: Zone = { stations: 0, update() {}, dispose() {} };

export default function createHall(): Hall {
  const zones: Zone[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'phone',
    name: TEXT.name,
    color: PHONE_COLOR,
    build(kit: HallKit) {
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: PHONE_COLOR,
        color2: PHONE_COLOR2,
        wallColor: 0x2a1f18,
        floorColor: 0x1a140f,
        brightWall: 0xeee2cc,
        brightFloor: 0xd9cab0,
        pillarEvery: 6,
        reflect: 0.3,
        tile: 1.5,
        doors: [
          { to: 'telegraph', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0xc9a24a },
          { to: 'radio', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0 }
        ]
      });
      const safe = (f: () => Zone, name: string): Zone => {
        try {
          return f();
        } catch (e) {
          console.error(`[전화관] ${name} 을(를) 짓지 못했어요`, e);
          return EMPTY;
        }
      };
      // ── 주인 구역 ──
      const c = makeCtx(kit, 'phone:statics');
      zones.push(safe(() => buildRoom(c), 'room'), safe(() => buildA(c), 'a'), safe(() => buildSwitchboard(c), 'switchboard'));
      try {
        buildEraProps(c); // 빈자리: 전화 부스·전화번호부 책장·교환원 헤드셋 걸이
      } catch (e) {
        console.error('[전화관] 소품을 짓지 못했어요', e);
      }
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'phone:panels');
      // ── 다른 작업자 구역(각자 정적 묶음 — 짓고 나서 주인이 합친다) ──
      const cb = makeCtx(kit, 'phone:b2');
      zones.push(safe(() => buildB2(cb), 'b2'));
      const cc = makeCtx(kit, 'phone:c');
      zones.push(safe(() => buildC(cc), 'c'));
      for (const g of [cb.statics, cc.statics]) {
        mergeStatic(g);
        collapseStatics(g);
      }
      mergeKitPanels(kit.root, 'phone:panels2');
      // ── 관 전체: 받침·바닥 빛·판 ──
      mergePedestals(kit.root, 'phone:pedestals');
      updaters.push(mergeStationPools(kit.root, 'phone:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장 것 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], SPAWN_YAW);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __phonekit?: HallKit }).__phonekit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __phonekit?: HallKit };
      if (import.meta.env.DEV && w.__phonekit === myKit) delete w.__phonekit;
    }
  };
}
