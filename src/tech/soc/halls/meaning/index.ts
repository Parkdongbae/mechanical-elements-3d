// 기술과 사회 박물관 — 기술이란 관. 방 40×22×6.5, 가운데 [0,0]. 서쪽 벽 가운데 문 = 박물관 로비(첫째 관), 동쪽 벽 가운데 문 = 기술과 사회의 관
// (그 관이 아직 닫혀 있으면 로비). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동, 바닥 띠는 연도 없는 주제 띠): 들어가는 곳(x −20~−16) → A 기술이란 무엇일까요 a/(x −16~−4)
//   → B 과학과 기술 b/ + ★ 가려내기 sort/(x −4~6) → C 좋은 영향과 나쁜 영향 c/(x 6~20, 퀴즈 포함).
// 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts, 구역 약속은 README.md.
// 주인(이 파일·room.ts·sort/·c/quiz.ts)이 먼저 짓고, 작업자 구역(a/·b/·c/)의 정적 묶음을 한 묶음으로 모아 한 번에 합친다.
// 한 구역이 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isSocHallOpen } from '../../registry';
import type { Zone } from './zone';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, SLOTS } from './zone';
import { TEXT } from './data';
import { makeCtx, MN_COLOR, MN_2 } from './common';
import { buildRoom } from './room';
import { buildSort } from './sort';
import { buildZoneA } from './a';
import { buildZoneB } from './b';
import { buildZoneC } from './c';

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

/** 판 글이 전시 조명 반사로 옅어지지 않게: 캔버스 그림을 입힌 판(패널·표지)은 거칠게, 쇠 느낌 없이 */
function matteBoards(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      const s = mat as THREE.MeshStandardMaterial;
      if (s.isMeshStandardMaterial && s.map && (s.map as THREE.CanvasTexture).isCanvasTexture) {
        s.roughness = Math.max(s.roughness, 0.92);
        s.metalness = 0;
      }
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
  ghost.name = 'mn:ghostLamp';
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
    id: 'meaning',
    name: TEXT.name,
    color: MN_COLOR,
    build(kit: HallKit) {
      const nextOpen = isSocHallOpen('change');
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: MN_COLOR,
        color2: MN_2,
        pillarEvery: 0,
        reflect: 0.1,
        tile: 2,
        brightWall: 0xf3ece0,
        brightFloor: 0xcea07a,
        doors: [
          { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'w', offset: 0, color: 0xc98a3c },
          nextOpen
            ? { to: 'change', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x2a8a76 }
            : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'e', offset: 0, color: MN_COLOR }
        ]
      });
      const safe = (f: () => Zone, name: string): Zone => {
        try {
          return f();
        } catch (e) {
          console.error('[meaning] build failed', name, e);
          return EMPTY;
        }
      };
      // ── 주인: 방 + ★ 가려내기 탁자 ──
      const c = makeCtx(kit, 'mn:statics');
      zones.push(safe(() => buildRoom(c), 'room'), safe(() => buildSort(c, SLOTS['meaning-sort']), 'sort'));
      mergeKitPanels(kit.root, 'mn:panels');
      // ── 작업자 구역(각자 정적 묶음, 재질 모음은 함께) ──
      const ca = makeCtx(kit, 'mn:a', c.P);
      zones.push(safe(() => buildZoneA(ca), 'A'));
      const cb = makeCtx(kit, 'mn:b', c.P);
      zones.push(safe(() => buildZoneB(cb), 'B'));
      const cc = makeCtx(kit, 'mn:c', c.P);
      zones.push(safe(() => buildZoneC(cc), 'C'));
      for (const g of [ca.statics, cb.statics, cc.statics]) {
        // 정적 묶음은 모두 kit.root 원점·회전 없음이라 자식을 그대로 옮겨도 자리가 같다
        for (const o of [...g.children]) c.statics.add(o);
        g.removeFromParent();
      }
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'mn:panels2');
      // ── 관 전체: 받침·바닥 빛·판 ──
      mergePedestals(kit.root, 'mn:pedestals');
      updaters.push(mergeStationPools(kit.root, 'mn:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장 것 숨기기
      updaters.push(lampKeeper(kit.root)); // 체험을 열 때 점 조명 수가 바뀌어 셰이더를 다시 엮지 않게
      singlePassFlat(kit.root);
      matteBoards(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __mnkit?: HallKit }).__mnkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __mnkit?: HallKit };
      if (import.meta.env.DEV && w.__mnkit === myKit) delete w.__mnkit;
    }
  };
}
