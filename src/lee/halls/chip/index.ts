// 이병철·이건희 박물관 — 반도체관. 방 56×32×8, 가운데 [0,0], 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 12.5].
// 구역(서 → 동): 창업 세대 early/(x −28~−13) → 「1987」 띠 → 다음 세대 stack/(x −13~4) → ★ 칩 만들기 체험 fab/(x 4~18)
//               → 「2020 → 지금」 띠 → 지금 now/(x 18~28). 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts.
// 주인(이 파일·room.ts·early/·stack/)이 먼저 짓고 합친 뒤, 다른 작업자 구역(fab/·now/)을 짓고 그 정적 묶음을 따로 합친다.
// 한 구역이 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../musk/types';
import type { HallKit } from '../../../musk/kit/hallkit';
import { mergeStatic } from '../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../mergePanels';
import { ceilingHider } from '../ceilingHide';
import type { Zone } from './zone';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN } from './zone';
import { TEXT } from './data';
import { makeCtx, CHIP_COLOR, CHIP_COLOR2 } from './common';
import { buildRoom } from './room';
import { buildEarly } from './early';
import { buildStack } from './stack';
import { buildFab } from './fab';
import { buildNow } from './now';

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
    id: 'chip',
    name: TEXT.name,
    color: CHIP_COLOR,
    build(kit: HallKit) {
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: CHIP_COLOR,
        color2: CHIP_COLOR2,
        pillarEvery: 7,
        reflect: 0.4,
        tile: 2,
        doors: [{ to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorKicker, wall: 's', offset: 0 }]
      });
      const safe = (f: () => Zone, name: string): Zone => {
        try {
          return f();
        } catch (e) {
          console.error(`[chip] ${name} 을(를) 짓지 못했어요`, e);
          return EMPTY;
        }
      };
      // ── 주인 구역 ──
      const c = makeCtx(kit, 'chip:statics');
      zones.push(safe(() => buildRoom(c), 'room'), safe(() => buildEarly(c), 'early'), safe(() => buildStack(c), 'stack'));
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'chip:panels');
      // ── 다른 작업자 구역(각자 정적 묶음 — 짓고 나서 주인이 합친다) ──
      const cf = makeCtx(kit, 'chip:fab');
      zones.push(safe(() => buildFab(cf), 'fab'));
      const cn = makeCtx(kit, 'chip:now');
      zones.push(safe(() => buildNow(cn), 'now'));
      for (const g of [cf.statics, cn.statics]) {
        mergeStatic(g);
        collapseStatics(g);
      }
      mergeKitPanels(kit.root, 'chip:panels2');
      // ── 관 전체: 받침·바닥 빛·판 ──
      mergePedestals(kit.root, 'chip:pedestals');
      updaters.push(mergeStationPools(kit.root, 'chip:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장 것 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __chipkit?: HallKit }).__chipkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __chipkit?: HallKit };
      if (import.meta.env.DEV && w.__chipkit === myKit) delete w.__chipkit;
    }
  };
}
