// 통신기술 박물관 — 컴퓨터·인터넷관(net). 방 52×24×7, 가운데 [0,0]. 전파관 문은 서쪽 벽 가운데, 이동 통신·위성관 문은 동쪽 벽 가운데.
// 구역(서 → 동): 첫째 「0과 1」 bits/(x −26~−10) → 「1946」 띠 → 둘째 「그물을 잇다」 grid/ + ★ 패킷 길 찾기 quest/(x −10~10)
//               → 「1982」 띠 → 셋째 「인터넷이 퍼지다」 web/(x 10~26, 퀴즈 포함). 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts.
// 주인(이 파일·room.ts·grid/·quest/)이 먼저 짓고 합친 뒤, 다른 작업자 구역(bits/·web/)을 짓고 그 정적 묶음을 따로 합친다.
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
import { makeCtx, NET_COLOR, NET_COLOR2 } from './common';
import { buildEraProps } from './props';
import { buildRoom } from './room';
import { buildGrid } from './grid';
import { buildQuest } from './quest';
import { buildBits } from './bits';
import { buildWeb } from './web';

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
    id: 'net',
    name: TEXT.name,
    color: NET_COLOR,
    build(kit: HallKit) {
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: NET_COLOR,
        color2: NET_COLOR2,
        wallColor: 0x18201b,
        floorColor: 0x101512,
        brightWall: 0xe4ebe4,
        brightFloor: 0xcfd6cf,
        pillarEvery: 6,
        reflect: 0.32,
        tile: 1.2,
        doors: [
          { to: 'radio', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x6a5ad0 },
          { to: 'mobile', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x4f9ad8 }
        ]
      });
      const safe = (f: () => Zone, name: string): Zone => {
        try {
          return f();
        } catch (e) {
          console.error(`[컴퓨터·인터넷관] ${name} 을(를) 짓지 못했어요`, e);
          return EMPTY;
        }
      };
      // ── 주인 구역: 방 + 둘째 구역(★ 패킷 길 찾기 포함) ──
      const c = makeCtx(kit, 'net:statics');
      zones.push(safe(() => buildRoom(c), 'room'), safe(() => buildGrid(c), 'grid'), safe(() => buildQuest(c), 'quest'));
      try {
        buildEraProps(c); // 빈자리: 서버 선반·케이블 다발·옛 단말기 책상
      } catch (e) {
        console.error('[인터넷관] 소품을 짓지 못했어요', e);
      }
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'net:panels');
      // ── 다른 작업자 구역(각자 정적 묶음 — 짓고 나서 주인이 합친다) ──
      const cb = makeCtx(kit, 'net:bits');
      zones.push(safe(() => buildBits(cb), 'bits'));
      const cw = makeCtx(kit, 'net:web');
      zones.push(safe(() => buildWeb(cw), 'web'));
      for (const g of [cb.statics, cw.statics]) {
        mergeStatic(g);
        collapseStatics(g);
      }
      mergeKitPanels(kit.root, 'net:panels2');
      // ── 관 전체: 받침·바닥 빛·판 ──
      mergePedestals(kit.root, 'net:pedestals');
      updaters.push(mergeStationPools(kit.root, 'net:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장 것 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], SPAWN_YAW);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __netkit?: HallKit }).__netkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __netkit?: HallKit };
      if (import.meta.env.DEV && w.__netkit === myKit) delete w.__netkit;
    }
  };
}
