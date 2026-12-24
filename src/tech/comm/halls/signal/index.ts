// 통신기술 박물관 — 신호와 글의 관(signal). 방 56×24×7, 가운데 [0,0]. 로비 문은 서쪽 벽 가운데, 전신관 문은 동쪽 벽 가운데.
// 구역(서 → 동): A 불과 달리기 fire/(x −25~−6) → B 글과 인쇄 print/(x −6~9) → C 눈으로 보는 먼 신호 · D 견줌과 퀴즈 far/(x 9~28).
// 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts. 세 구역의 일은 시간이 겹쳐 바닥 띠는 구역 첫머리마다 따로 놓는다(room.ts).
// 주인(이 파일·room.ts·fire/)이 먼저 짓고 합친 뒤, 다른 작업자 구역(print/·far/)을 짓고 그 정적 묶음을 따로 합친다.
// 한 구역이 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../mergePanels';
import { ceilingHider } from '../ceilingHide';
import type { Zone } from './zone';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, SPAWN_YAW } from './zone';
void ROOM_D;
import { TEXT } from './data';
import { makeCtx, SG_COLOR, SG_COLOR2 } from './common';
import { buildRoom } from './room';
import { buildFire } from './fire';
import { buildPrint } from './print';
import { buildFar } from './far';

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
    id: 'signal',
    name: TEXT.name,
    color: SG_COLOR,
    build(kit: HallKit) {
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: SG_COLOR,
        color2: SG_COLOR2,
        wallColor: 0x2a2018,
        floorColor: 0x1c1610,
        brightWall: 0xeee2cc,
        brightFloor: 0xd8c8aa,
        pillarEvery: 7,
        reflect: 0.25,
        tile: 1.5,
        doors: [
          { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'w', offset: 0 },
          { to: 'telegraph', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0xc9a24a }
        ]
      });
      const safe = (f: () => Zone, name: string): Zone => {
        try {
          return f();
        } catch (e) {
          console.error(`[신호와 글의 관] ${name} 을(를) 짓지 못했어요`, e);
          return EMPTY;
        }
      };
      // ── 주인 구역: 방 + A 불과 달리기 ──
      const c = makeCtx(kit, 'signal:statics');
      zones.push(safe(() => buildRoom(c), 'room'), safe(() => buildFire(c), 'fire'));
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'signal:panels');
      // ── 다른 작업자 구역(각자 정적 묶음 — 짓고 나서 주인이 합친다) ──
      const cp = makeCtx(kit, 'signal:print');
      zones.push(safe(() => buildPrint(cp), 'print'));
      const cf = makeCtx(kit, 'signal:far');
      zones.push(safe(() => buildFar(cf), 'far'));
      for (const g of [cp.statics, cf.statics]) {
        mergeStatic(g);
        collapseStatics(g);
      }
      mergeKitPanels(kit.root, 'signal:panels2');
      // ── 관 전체: 받침·바닥 빛·판 ──
      mergePedestals(kit.root, 'signal:pedestals');
      updaters.push(mergeStationPools(kit.root, 'signal:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장 것 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], SPAWN_YAW);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __sgkit?: HallKit }).__sgkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __sgkit?: HallKit };
      if (import.meta.env.DEV && w.__sgkit === myKit) delete w.__sgkit;
    }
  };
}
