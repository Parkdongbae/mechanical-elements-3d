// 발명 박물관 — 발명 이야기의 관. 방 56×24×6.5, 가운데 [0,0]. 발명 기법의 관 문은 서쪽 벽 가운데, 지식재산의 관 문은 동쪽 벽 가운데
// (그 관이 아직 닫혀 있으면 그 문은 박물관 로비로 간다). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동): 들어가는 곳(x −28~−24) → A 우리 땅의 오래된 발명 a/(x −24~−14) → B 옷과 책상과 부엌과 방의 발명 b/(x −14~3)
//   → C 쓸모가 늦게 열린 발명 c/ + ★ 이야기 길 note/(x 3~19) → D 우리 생활 속 발명 d/(x 19~28, 퀴즈 포함).
// 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts, 구역 약속은 README.md.
// 주인(이 파일·room.ts·a/·note/·d/quiz.ts)이 먼저 짓고, 작업자 구역(b/·c/·d/)을 지은 뒤 정적 묶음을 한 번에 합친다.
// 한 구역이 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isInvHallOpen } from '../../registry';
import type { Zone } from './zone';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN } from './zone';
import { TEXT } from './data';
import { makeCtx, SR_COLOR, SR_2 } from './common';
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
 * 대신 켜 두는 빈 점 조명(기계와 공장의 관 lampKeeper 와 같은 까닭) — 체험을 열면 키트가 걷는 사람(보조 점 조명 하나를 단다)을 숨겨
 * 장면의 점 조명 수가 바뀌고, 모든 재질의 셰이더를 다시 엮느라 처음 연 체험에서 화면이 몇 초 멈췄다.
 * 매 장면 그리기 전에(관 update) 숨은 점 조명 수만큼 세기 0 인 조명을 켜 두어 수를 그대로 둔다. 퀴즈처럼 키트가 여는 창에도 듣는다.
 */
function lampKeeper(root: THREE.Object3D): () => void {
  const ghost = new THREE.PointLight(0xffffff, 0, 5, 2);
  ghost.name = 'sr:ghostLamp';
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
    id: 'story',
    name: TEXT.name,
    color: SR_COLOR,
    build(kit: HallKit) {
      const prevOpen = isInvHallOpen('idea');
      const nextOpen = isInvHallOpen('right');
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: SR_COLOR,
        color2: SR_2,
        pillarEvery: 0,
        reflect: 0.1,
        tile: 2,
        brightWall: 0xf3ead6,
        brightFloor: 0xd6b88e,
        doors: [
          prevOpen
            ? { to: 'idea', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0xe07b39 }
            : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'w', offset: 0, color: SR_COLOR },
          nextOpen
            ? { to: 'right', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x5b6fd6 }
            : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'e', offset: 0, color: SR_COLOR }
        ]
      });
      const safe = (f: () => Zone, name: string): Zone => {
        try {
          return f();
        } catch (e) {
          console.error('[story] build failed', name, e);
          return EMPTY;
        }
      };
      // ── 주인 구역: 방 + A 우리 땅의 오래된 발명 ──
      const c = makeCtx(kit, 'sr:statics');
      zones.push(safe(() => buildRoom(c), 'room'), safe(() => buildZoneA(c), 'A'));
      mergeKitPanels(kit.root, 'sr:panels');
      // ── 작업자 구역(각자 정적 묶음). C 는 ★ 이야기 길(주인), D 는 퀴즈(주인)를 함께 짓는다 ──
      // 재질 모음을 함께 써서(같은 이름 = 같은 재질) 네 정적 묶음을 끝에 한 묶음으로 모아 한 번에 합친다
      const cb = makeCtx(kit, 'sr:b', c.P);
      zones.push(safe(() => buildZoneB(cb), 'B'));
      const cc = makeCtx(kit, 'sr:c', c.P);
      zones.push(safe(() => buildZoneC(cc), 'C'));
      const cd = makeCtx(kit, 'sr:d', c.P);
      zones.push(safe(() => buildZoneD(cd), 'D'));
      for (const g of [cb.statics, cc.statics, cd.statics]) {
        // 정적 묶음은 모두 kit.root 원점·회전 없음이라 자식을 그대로 옮겨도 자리가 같다
        for (const o of [...g.children]) c.statics.add(o);
        g.removeFromParent();
      }
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'sr:panels2');
      // ── 관 전체: 받침·바닥 빛·판 ──
      mergePedestals(kit.root, 'sr:pedestals');
      updaters.push(mergeStationPools(kit.root, 'sr:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장 것 숨기기
      updaters.push(lampKeeper(kit.root)); // 체험을 열 때 점 조명 수가 바뀌어 셰이더를 다시 엮지 않게
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __srkit?: HallKit }).__srkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __srkit?: HallKit };
      if (import.meta.env.DEV && w.__srkit === myKit) delete w.__srkit;
    }
  };
}
