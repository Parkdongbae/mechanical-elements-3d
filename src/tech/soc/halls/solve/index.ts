// 기술과 사회 박물관 — 문제 해결의 관. 방 52×22×6, 가운데 [0,0]. 서쪽 벽 가운데 문 = 표준과 적정 기술의 관(닫혀 있으면 로비),
// 동쪽 벽 가운데 문 = 박물관 로비(마지막 관). 들어서는 자리 SPAWN(동쪽을 봄) — 로비에서 들어와도 여기(lobbyEntersWest).
// 구역(서 → 동): 들어가는 곳(x −26~−22) → A 문제를 알아내요 a/(x −22~−10) → B 생각을 넓히고 좁혀요 b/(x −10~2)
//   → C 그리고 만들고 돌아봐요 c/ + ★ 종이 다리 시험실 bridge/(x 2~19) → D 생각해 보기와 퀴즈 d/(x 19~26).
// 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts, 구역 약속은 README.md.
// 한 구역이 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import type { Door } from '../../../../musk/kit/room';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isSocHallOpen } from '../../registry';
import type { Zone } from './zone';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN } from './zone';
import { TEXT } from './data';
import { makeCtx, SV_COLOR, SV_2 } from './common';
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
  ghost.name = 'sv:ghostLamp';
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

/**
 * 로비에서 들어온 사람을 첫 구역 쪽(서쪽 문 앞)에 세운다. 공용 Museum 은 관을 지은 바로 뒤에 「온 곳으로 가는 문」의 앞자리(front)에 세우는데,
 * 이 관의 로비 문은 동쪽(마지막 구역)이라 거꾸로 보게 된다. 그래서 세우는 그때만 동쪽 로비 문의 앞자리를 서쪽 문 것으로 두고, 첫 update 에서 되돌린다.
 * 앞 관(표준과 적정 기술의 관)에서 문으로 넘어올 때는 서쪽 문 그대로다. 문 여닫기·말풍선·미니 지도는 지을 때의 자리를 따로 들고 있어 바뀌지 않는다.
 */
function lobbyEntersWest(doors: Door[]): () => void {
  const west = doors[0];
  const east = doors[1];
  if (!west || !east) return () => undefined;
  const own = east.front;
  east.front = { ...west.front };
  return () => {
    east.front = own;
  };
}

const EMPTY: Zone = { stations: 0, update() {}, dispose() {} };

export default function createHall(): Hall {
  const zones: Zone[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'solve',
    name: TEXT.name,
    color: SV_COLOR,
    build(kit: HallKit) {
      const prevOpen = isSocHallOpen('standard');
      const room = kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: SV_COLOR,
        color2: SV_2,
        pillarEvery: 0,
        reflect: 0.1,
        tile: 1.0,
        brightWall: 0xf2ede2,
        brightFloor: 0xd9d6cf,
        doors: [
          prevOpen
            ? { to: 'standard', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x4a6fcc }
            : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'w', offset: 0, color: SV_COLOR },
          { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'e', offset: 0, color: SV_COLOR }
        ]
      });
      const safe = (f: () => Zone, name: string): Zone => {
        try {
          return f();
        } catch (e) {
          console.error('[solve] build failed', name, e);
          return EMPTY;
        }
      };
      // ── 주인: 방 ──
      const c = makeCtx(kit, 'sv:statics');
      zones.push(safe(() => buildRoom(c), 'room'));
      mergeKitPanels(kit.root, 'sv:panels');
      // ── 구역(각자 정적 묶음, 재질 모음은 함께 써서 끝에 한 묶음으로 합친다) ──
      const ca = makeCtx(kit, 'sv:a', c.P);
      zones.push(safe(() => buildZoneA(ca), 'A'));
      const cb = makeCtx(kit, 'sv:b', c.P);
      zones.push(safe(() => buildZoneB(cb), 'B'));
      const cc = makeCtx(kit, 'sv:c', c.P);
      zones.push(safe(() => buildZoneC(cc), 'C'));
      const cd = makeCtx(kit, 'sv:d', c.P);
      zones.push(safe(() => buildZoneD(cd), 'D'));
      for (const g of [ca.statics, cb.statics, cc.statics, cd.statics]) {
        // 정적 묶음은 모두 kit.root 원점·회전 없음이라 자식을 그대로 옮겨도 자리가 같다
        for (const o of [...g.children]) c.statics.add(o);
        g.removeFromParent();
      }
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'sv:panels2');
      // ── 관 전체: 받침·바닥 빛·판 ──
      mergePedestals(kit.root, 'sv:pedestals');
      updaters.push(mergeStationPools(kit.root, 'sv:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장 것 숨기기
      updaters.push(lampKeeper(kit.root)); // 체험을 열 때 점 조명 수가 바뀌어 셰이더를 다시 엮지 않게
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      updaters.push(lobbyEntersWest(room.doors));
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __svkit?: HallKit }).__svkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __svkit?: HallKit };
      if (import.meta.env.DEV && w.__svkit === myKit) delete w.__svkit;
    }
  };
}
