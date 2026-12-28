// 통신기술 박물관 — 이동 통신·위성관(mobile). 방 52×24×8, 가운데 [0,0]. 컴퓨터·인터넷관 문은 서쪽 벽 가운데, 인공지능 관 문은 동쪽 벽 가운데
// (다음 관은 일곱째 인공지능 관 — 나가는 패널은 「전하는 기술에서 헤아리는 기술로」).
// 구역(서 → 동): A 셀과 세대 cell/(x −26~−12) → 「1945」 띠 → B 하늘 위의 중계기 sky/(x −12~10, ★ 정지 궤도)
//               → 「2000」 띠 → C 하늘에서 길 찾기 nav/(x 10~17, ★ 내 자리 찾기) → 「1997」 띠 → D 가까운 무선과 앞으로 near/(x 17~26).
// 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts. 방 꾸밈(천장의 큰 지구 포함)은 room.ts.
// 주인(이 파일·room.ts·sky/·nav/)이 먼저 짓고 합친 뒤, 다른 작업자 구역(cell/·near/)을 짓고 그 정적 묶음을 따로 합친다.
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
import { makeCtx, MOBILE_COLOR, MOBILE_COLOR2 } from './common';
import { buildRoom } from './room';
import { buildSky } from './sky';
import { buildNav } from './nav';
import { buildCell } from './cell';
import { buildNear } from './near';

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
    id: 'mobile',
    name: TEXT.name,
    color: MOBILE_COLOR,
    build(kit: HallKit) {
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: MOBILE_COLOR,
        color2: MOBILE_COLOR2,
        wallColor: 0x18202e,
        floorColor: 0x10151f,
        brightWall: 0xe6edf4,
        brightFloor: 0xd3dbe3,
        pillarEvery: 6,
        reflect: 0.35,
        tile: 1.5,
        doors: [
          { to: 'net', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x3fa877 },
          { to: 'ai', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x5b54c8 }
        ]
      });
      const safe = (f: () => Zone, name: string): Zone => {
        try {
          return f();
        } catch (e) {
          console.error(`[이동 통신·위성관] ${name} 을(를) 짓지 못했어요`, e);
          return EMPTY;
        }
      };
      // ── 주인 구역 ──
      const c = makeCtx(kit, 'mobile:statics');
      zones.push(safe(() => buildRoom(c), 'room'), safe(() => buildSky(c), 'sky'), safe(() => buildNav(c), 'nav'));
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'mobile:panels');
      // ── 다른 작업자 구역(각자 정적 묶음 — 짓고 나서 주인이 합친다) ──
      const ca = makeCtx(kit, 'mobile:cell');
      zones.push(safe(() => buildCell(ca), 'cell'));
      const cd = makeCtx(kit, 'mobile:near');
      zones.push(safe(() => buildNear(cd), 'near'));
      for (const g of [ca.statics, cd.statics]) {
        mergeStatic(g);
        collapseStatics(g);
      }
      mergeKitPanels(kit.root, 'mobile:panels2');
      // ── 관 전체: 받침·바닥 빛·판 ──
      mergePedestals(kit.root, 'mobile:pedestals');
      updaters.push(mergeStationPools(kit.root, 'mobile:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장 것 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], SPAWN_YAW);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __mobilekit?: HallKit }).__mobilekit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __mobilekit?: HallKit };
      if (import.meta.env.DEV && w.__mobilekit === myKit) delete w.__mobilekit;
    }
  };
}
