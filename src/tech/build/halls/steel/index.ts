// 건설기술 박물관 — 철과 콘크리트의 관. 방 60×26×8(콘크리트 천장 아래 I자 보 격자), 가운데 [0,0]. 나무 집의 관 문은 서쪽 벽 가운데, 다리와 터널의 관 문은 동쪽 벽 가운데
// (그 관이 아직 닫혀 있으면 그 문은 박물관 로비로 간다). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동): 들어가는 곳(x −30~−26) → A 시멘트로 붙여요 a/(x −26~−11) → 강철 문틀 → B 철근으로 당겨요 b/ + ★ 보 마당 beam/(x −11~3)
//               → C 오르내리고 높이 올려요 c/(x 3~19) → D 우리 땅과 견줌 d/(x 19~30, 퀴즈 포함).
// 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts, 구역 약속은 README.md.
// 주인(이 파일·room.ts·beam/)이 먼저 짓고 합친 뒤, 작업자 구역(a/·b/·c/·d/)을 짓고 그 정적 묶음을 따로 합친다.
// 한 구역이 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isBuildHallOpen } from '../../registry';
import type { Zone } from './zone';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, SLOTS } from './zone';
import { TEXT } from './data';
import { makeCtx, zoneOf, STEEL_COLOR, STEEL_2 } from './common';
import { buildRoom, matteFaces } from './room';
import { buildBeamYard } from './beam';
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
    id: 'steel',
    name: TEXT.name,
    color: STEEL_COLOR,
    build(kit: HallKit) {
      const prevOpen = isBuildHallOpen('wood');
      const nextOpen = isBuildHallOpen('bridge');
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: STEEL_COLOR,
        color2: STEEL_2,
        pillarEvery: 0,
        reflect: 0.18,
        tile: 2,
        brightWall: 0xdadad6,
        brightFloor: 0xc9c8c3,
        doors: [
          prevOpen
            ? { to: 'wood', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x5e8c46 }
            : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'w', offset: 0, color: STEEL_COLOR },
          nextOpen
            ? { to: 'bridge', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x2a9d8f }
            : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'e', offset: 0, color: STEEL_COLOR }
        ]
      });
      const safe = (f: () => Zone, name: string): Zone => {
        try {
          return f();
        } catch (e) {
          console.error('[steel] build failed', name, e);
          return EMPTY;
        }
      };
      // ── 주인 구역: 방 + ★ 보 마당 ──
      const c = makeCtx(kit, 'steel:statics');
      zones.push(safe(() => buildRoom(c), 'room'), safe(() => zoneOf([buildBeamYard(c, SLOTS['steel-beam'])], 1), 'beam'));
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'steel:panels');
      matteFaces(kit.root, 'steel:panels');
      // ── 작업자 구역(각자 정적 묶음 — 짓고 나서 주인이 합친다) ──
      const parts: [string, (cc: ReturnType<typeof makeCtx>) => Zone][] = [
        ['A', buildZoneA],
        ['B', buildZoneB],
        ['C', buildZoneC],
        ['D', buildZoneD]
      ];
      const ctxs = parts.map(([k, f]) => {
        const cc = makeCtx(kit, `steel:${k.toLowerCase()}`);
        zones.push(safe(() => f(cc), k));
        return cc;
      });
      for (const cc of ctxs) {
        mergeStatic(cc.statics);
        collapseStatics(cc.statics);
      }
      mergeKitPanels(kit.root, 'steel:panels2');
      // ── 관 전체: 받침·바닥 빛·판 ──
      mergePedestals(kit.root, 'steel:pedestals');
      updaters.push(mergeStationPools(kit.root, 'steel:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·I자 보 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __steelkit?: HallKit }).__steelkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __steelkit?: HallKit };
      if (import.meta.env.DEV && w.__steelkit === myKit) delete w.__steelkit;
    }
  };
}
