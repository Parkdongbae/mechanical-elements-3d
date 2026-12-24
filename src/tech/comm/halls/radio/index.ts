// 통신기술 박물관 — 전파관(radio). 방 60×26×7, 가운데 [0,0]. 전화관 문은 서쪽 벽 가운데, 컴퓨터·인터넷관 문은 동쪽 벽 가운데.
// 구역(서 → 동): 「1864」 보이지 않는 물결 a/(x −30~−13) → 「1896」 선 없이 보내는 글 b/(x −13~3)
//               → 「소리를 싣다」 c/(x 3~18) → 「그림을 싣다」 d/(x 18~30, 퀴즈 포함). 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts.
// 주인(이 파일·room.ts·a/·b/)이 먼저 짓고 합친 뒤, 다른 작업자 구역(c/·d/)을 짓고 그 정적 묶음을 따로 합친다.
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
import { makeCtx, RADIO_COLOR, RADIO_COLOR2 } from './common';
import { buildRoom } from './room';
import { buildA } from './a';
import { buildB } from './b';
import { buildC } from './c';
import { buildD } from './d';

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
    id: 'radio',
    name: TEXT.name,
    color: RADIO_COLOR,
    build(kit: HallKit) {
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: RADIO_COLOR,
        color2: RADIO_COLOR2,
        wallColor: 0x241c22,
        floorColor: 0x17131a,
        brightWall: 0xece4d8,
        brightFloor: 0xd6cbbb,
        pillarEvery: 6,
        reflect: 0.3,
        tile: 1.5,
        doors: [
          { to: 'phone', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0xb8653a },
          { to: 'net', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x3fa877 }
        ]
      });
      const safe = (f: () => Zone, name: string): Zone => {
        try {
          return f();
        } catch (e) {
          console.error(`[전파관] ${name} 을(를) 짓지 못했어요`, e);
          return EMPTY;
        }
      };
      // ── 주인 구역: 방 + 보이지 않는 물결 + 선 없이 보내는 글 ──
      const c = makeCtx(kit, 'radio:statics');
      zones.push(safe(() => buildRoom(c), 'room'), safe(() => buildA(c), 'a'), safe(() => buildB(c), 'b'));
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'radio:panels');
      const mine = new Set(kit.root.children); // 그리기 횟수 나눠 세기용(개발 때만 씀)
      // ── 다른 작업자 구역(각자 정적 묶음 — 짓고 나서 주인이 합친다) ──
      const cc = makeCtx(kit, 'radio:c');
      zones.push(safe(() => buildC(cc), 'c'));
      const cd = makeCtx(kit, 'radio:d');
      zones.push(safe(() => buildD(cd), 'd'));
      for (const g of [cc.statics, cd.statics]) {
        mergeStatic(g);
        collapseStatics(g);
      }
      mergeKitPanels(kit.root, 'radio:panels2');
      // ── 관 전체: 받침·바닥 빛·판 ──
      mergePedestals(kit.root, 'radio:pedestals');
      updaters.push(mergeStationPools(kit.root, 'radio:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장 것 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], SPAWN_YAW);
      myKit = kit;
      if (import.meta.env.DEV) Object.assign(window, { __radiokit: kit, __radioMine: mine });
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __radiokit?: HallKit };
      if (import.meta.env.DEV && w.__radiokit === myKit) delete w.__radiokit;
    }
  };
}
