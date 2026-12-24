// 통신기술 박물관 — 전신관. 방 64×28×7, 가운데 [0,0], 신호와 글의 관 문은 서쪽 벽 가운데, 전화관 문은 동쪽 벽 가운데, 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동): 들어가는 곳(x −32~−27) → 「1800」 A 준비된 과학 a/(x −27~−14) → 「1840」 B 모스 전신기 b/ + ★ 전신국 office/(x −14~12)
//               → 「1850」 C 바다를 건너다 c/(x 12~22) → 「1849」 D 퍼져 가는 전신 d/(x 22~32, 퀴즈 포함). 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts.
// 주인(이 파일·room.ts·b/·office/)이 먼저 짓고 합친 뒤, 다른 작업자 구역(a/·c/·d/)을 짓고 그 정적 묶음을 따로 합친다.
// 한 구역이 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../mergePanels';
import { ceilingHider } from '../ceilingHide';
import type { Zone } from './zone';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN } from './zone';
import { TEXT } from './data';
import { makeCtx, TG_COLOR, TG_CREAM } from './common';
import { buildRoom } from './room';
import { buildZoneA } from './a';
import { buildZoneB } from './b';
import { buildEraProps } from './b/props';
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
    id: 'telegraph',
    name: TEXT.name,
    color: TG_COLOR,
    build(kit: HallKit) {
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: TG_COLOR,
        color2: TG_CREAM,
        pillarEvery: 8,
        reflect: 0.3,
        tile: 2,
        doors: [
          { to: 'signal', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x8a6a3a },
          { to: 'phone', label: TEXT.doorPhone, kicker: TEXT.doorPhoneKicker, wall: 'e', offset: 0, color: 0xb8653a }
        ]
      });
      const safe = (f: () => Zone, name: string): Zone => {
        try {
          return f();
        } catch (e) {
          console.error(`[telegraph] ${name} 을(를) 짓지 못했어요`, e);
          return EMPTY;
        }
      };
      // ── 주인 구역: 방 + B 모스 전신기(★ 전신국 포함) ──
      const c = makeCtx(kit, 'telegraph:statics');
      zones.push(safe(() => buildRoom(c), 'room'), safe(() => buildZoneB(c), 'B'));
      try {
        buildEraProps(c); // B 구역 빈자리: 전신주·전신국 책상·종이 띠 두루마리
      } catch (e) {
        console.error('[전신관] 소품을 짓지 못했어요', e);
      }
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'telegraph:panels');
      // ── 다른 작업자 구역(각자 정적 묶음 — 짓고 나서 주인이 합친다) ──
      const ca = makeCtx(kit, 'telegraph:a');
      zones.push(safe(() => buildZoneA(ca), 'A'));
      const cc = makeCtx(kit, 'telegraph:c');
      zones.push(safe(() => buildZoneC(cc), 'C'));
      const cd = makeCtx(kit, 'telegraph:d');
      zones.push(safe(() => buildZoneD(cd), 'D'));
      for (const g of [ca.statics, cc.statics, cd.statics]) {
        mergeStatic(g);
        collapseStatics(g);
      }
      mergeKitPanels(kit.root, 'telegraph:panels2');
      // ── 관 전체: 받침·바닥 빛·판 ──
      mergePedestals(kit.root, 'telegraph:pedestals');
      updaters.push(mergeStationPools(kit.root, 'telegraph:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장 것 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __tgkit?: HallKit }).__tgkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __tgkit?: HallKit };
      if (import.meta.env.DEV && w.__tgkit === myKit) delete w.__tgkit;
    }
  };
}
