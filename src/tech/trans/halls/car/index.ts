// 수송기술 박물관 — 자동차의 관. 방 60×26×7.5, 가운데 [0,0]. 증기와 철도의 관 문은 서쪽 벽 가운데, 하늘의 관 문은 동쪽 벽 가운데
// (그 관이 아직 닫혀 있으면 그 문은 박물관 로비로 간다). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동): 들어가는 곳(x −30~−26) → 「1859」 A 기관에 불이 붙어요 a/ + ★ 엔진 시험실 stroke/(x −26~−9)
//               → 「1885」 B 달리는 차 b/(x −9~6) → 「1893」 C 다루고 멈추고 지켜요 c/(x 6~17) → 「1903」 D 우리나라의 길과 차 d/(x 17~30, 퀴즈 포함).
// 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts, 구역 약속은 README.md.
// 주인(이 파일·room.ts·a/·stroke/)이 먼저 짓고 합친 뒤, 작업자 구역(b/·c/·d/)을 짓고 그 정적 묶음을 따로 합친다.
// 한 구역이 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isTransHallOpen } from '../../registry';
import type { Zone } from './zone';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN } from './zone';
import { TEXT } from './data';
import { makeCtx, CAR_COLOR, CAR_2 } from './common';
import { buildRoom } from './room';
import { buildZoneA } from './a';
import { buildZoneB } from './b';
import { buildZoneC } from './c';
import { buildZoneD } from './d';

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
    id: 'car',
    name: TEXT.name,
    color: CAR_COLOR,
    build(kit: HallKit) {
      const prevOpen = isTransHallOpen('steam');
      const nextOpen = isTransHallOpen('sky');
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: CAR_COLOR,
        color2: CAR_2,
        pillarEvery: 0,
        reflect: 0.22,
        tile: 2,
        brightWall: 0xe6e2dc,
        brightFloor: 0xcfcdc9,
        doors: [
          prevOpen
            ? { to: 'steam', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x2f7d4f }
            : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'w', offset: 0, color: CAR_COLOR },
          nextOpen
            ? { to: 'sky', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x4f9ad8 }
            : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'e', offset: 0, color: CAR_COLOR }
        ]
      });
      const safe = (f: () => Zone, name: string): Zone => {
        try {
          return f();
        } catch (e) {
          console.error('[car] build failed', name, e);
          return EMPTY;
        }
      };
      // ── 주인 구역: 방 + A 기관에 불이 붙어요(★ 엔진 시험실 포함) ──
      const c = makeCtx(kit, 'car:statics');
      zones.push(safe(() => buildRoom(c), 'room'), safe(() => buildZoneA(c), 'A'));
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'car:panels');
      // ── 작업자 구역(각자 정적 묶음 — 짓고 나서 주인이 합친다) ──
      const cb = makeCtx(kit, 'car:b');
      zones.push(safe(() => buildZoneB(cb), 'B'));
      const cc = makeCtx(kit, 'car:c');
      zones.push(safe(() => buildZoneC(cc), 'C'));
      const cd = makeCtx(kit, 'car:d');
      zones.push(safe(() => buildZoneD(cd), 'D'));
      for (const g of [cb.statics, cc.statics, cd.statics]) {
        mergeStatic(g);
        collapseStatics(g);
      }
      mergeKitPanels(kit.root, 'car:panels2');
      // ── 관 전체: 받침·바닥 빛·판 ──
      mergePedestals(kit.root, 'car:pedestals');
      updaters.push(mergeStationPools(kit.root, 'car:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장 것 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __carkit?: HallKit }).__carkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __carkit?: HallKit };
      if (import.meta.env.DEV && w.__carkit === myKit) delete w.__carkit;
    }
  };
}
