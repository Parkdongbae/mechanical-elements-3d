// 기술과 사회 박물관 — 표준과 적정 기술의 관. 방 52×24×6.5, 가운데 [0,0]. 기술과 사회의 관 문은 서쪽 벽 가운데, 문제 해결의 관 문은 동쪽 벽 가운데
// (그 관이 아직 닫혀 있으면 그 문은 박물관 로비로 간다). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동, 바닥 띠는 연도 없는 주제 띠): 들어가는 곳(x −26~−22) → A 표준이란 무엇일까요 a/(x −22~−13)
//   → B 맞춰서 끼워 봐요 b/(x −13~3) → C 그 마을에 맞는 기술 c/ + ★ 마을 모형 탁자 village/(x 3~19) → D 정하는 곳과 견줌 d/(x 19~26, 퀴즈 포함).
// 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts, 구역 약속은 README.md.
// 구역마다 정적 묶음을 따로 지은 뒤 한 묶음으로 모아 한 번에 합친다. 한 구역이 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isSocHallOpen } from '../../registry';
import type { Zone } from './zone';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN } from './zone';
import { TEXT } from './data';
import { makeCtx, SC_COLOR, SC_2 } from './common';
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

/**
 * 대신 켜 두는 빈 점 조명(본보기 기계와 공장의 관 lampKeeper 와 같은 까닭) — 체험을 열면 키트가 걷는 사람(보조 점 조명 하나를 단다)을 숨겨
 * 장면의 점 조명 수가 바뀌고, 모든 재질의 셰이더를 다시 엮느라 처음 연 체험에서 화면이 몇 초 멈췄다.
 * 매 장면 그리기 전에(관 update) 숨은 점 조명 수만큼 세기 0 인 조명을 켜 두어 수를 그대로 둔다. 퀴즈처럼 키트가 여는 창에도 듣는다.
 */
function lampKeeper(root: THREE.Object3D): () => void {
  const ghost = new THREE.PointLight(0xffffff, 0, 5, 2);
  ghost.name = 'sc:ghostLamp';
  ghost.position.set(0, -50, 0);
  ghost.visible = false;
  root.add(ghost);
  let watched: THREE.Object3D[] = [];
  let tries = 0;
  const shown = (o: THREE.Object3D): boolean => {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  };
  const inRoot = (o: THREE.Object3D): boolean => {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === root) return true;
    return false;
  };
  return () => {
    if (!watched.length && tries++ % 30 === 0) {
      let s: THREE.Object3D = root;
      while (s.parent) s = s.parent;
      if (s !== root) s.traverse((o) => {
        if ((o as THREE.PointLight).isPointLight && !inRoot(o)) watched.push(o);
      });
    }
    let hidden = false;
    for (const o of watched) if (!shown(o)) hidden = true;
    ghost.visible = hidden;
  };
}

const EMPTY: Zone = { stations: 0, update() {}, dispose() {} };

export default function createHall(): Hall {
  const zones: Zone[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'standard',
    name: TEXT.name,
    color: SC_COLOR,
    build(kit: HallKit) {
      const prevOpen = isSocHallOpen('change');
      const nextOpen = isSocHallOpen('solve');
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: SC_COLOR,
        color2: SC_2,
        pillarEvery: 6.5,
        reflect: 0.18,
        tile: 2,
        brightWall: 0xf0f3f8,
        brightFloor: 0xd9dde4,
        doors: [
          prevOpen
            ? { to: 'change', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x2a8a76 }
            : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'w', offset: 0, color: SC_COLOR },
          nextOpen
            ? { to: 'solve', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x8a58c0 }
            : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'e', offset: 0, color: SC_COLOR }
        ]
      });
      const safe = (f: () => Zone, name: string): Zone => {
        try {
          return f();
        } catch (e) {
          console.error('[standard] build failed', name, e);
          return EMPTY;
        }
      };
      // 방 + 구역 넷(재질 모음을 함께 써서 정적 묶음을 끝에 한 묶음으로 합친다)
      const c = makeCtx(kit, 'sc:statics');
      zones.push(safe(() => buildRoom(c), 'room'));
      const parts = [
        ['A', makeCtx(kit, 'sc:a', c.P), buildZoneA],
        ['B', makeCtx(kit, 'sc:b', c.P), buildZoneB],
        ['C', makeCtx(kit, 'sc:c', c.P), buildZoneC],
        ['D', makeCtx(kit, 'sc:d', c.P), buildZoneD]
      ] as const;
      for (const [name, cx, f] of parts) zones.push(safe(() => f(cx), name));
      for (const [, cx] of parts) {
        // 정적 묶음은 모두 kit.root 원점·회전 없음이라 자식을 그대로 옮겨도 자리가 같다
        for (const o of [...cx.statics.children]) c.statics.add(o);
        cx.statics.removeFromParent();
      }
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'sc:panels');
      mergePedestals(kit.root, 'sc:pedestals');
      updaters.push(mergeStationPools(kit.root, 'sc:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장 것 숨기기
      updaters.push(lampKeeper(kit.root)); // 체험을 열 때 점 조명 수가 바뀌어 셰이더를 다시 엮지 않게
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __sckit?: HallKit }).__sckit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __sckit?: HallKit };
      if (import.meta.env.DEV && w.__sckit === myKit) delete w.__sckit;
    }
  };
}
