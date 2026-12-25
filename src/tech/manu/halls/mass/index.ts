// 제조기술 박물관 — 대량 생산의 관. 방 60×26×7.5, 가운데 [0,0]. 기계와 공장의 관 문은 서쪽 벽 가운데, 반도체와 자동화의 관 문은 동쪽 벽 가운데
// (그 관이 아직 닫혀 있으면 그 문은 박물관 로비로 간다). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동, 바닥 띠는 연도 없는 주제 띠): 들어가는 곳(x −30~−26) → A 선철에서 강철로 a/(x −26~−9)
//   → B 쇠와 플라스틱을 모양 지어요 b/(x −9~2) → C 흐름으로 많이 만들어요 c/ + ★ 조립 작업장 line/(x 2~19) → D 우리 땅의 제철소와 견줌 d/(x 19~30, 퀴즈 포함).
// 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts, 구역 약속은 README.md(기계와 공장의 관 짜임을 그대로 본뜸).
// 주인(이 파일·room.ts·a/·line/·d/quiz.ts)이 먼저 짓고 합친 뒤, 작업자 구역(b/·c/·d/)을 짓고 그 정적 묶음을 한 묶음으로 모아 합친다.
// 한 구역이 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isManuHallOpen } from '../../registry';
import type { Zone } from './zone';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN } from './zone';
import { TEXT } from './data';
import { makeCtx, MS_COLOR, MS_2 } from './common';
import { buildRoom } from './room';
import { buildZoneA } from './a';
import { buildZoneB } from './b';
import { flushStill } from './b/base';
import { buildZoneC } from './c';
import { buildZoneD } from './d';

/** 글 판을 무광으로(키트 판은 매끈해 둥근 빛 번짐이 생긴다) */
function mattePanels(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (m && !Array.isArray(m) && m.isMeshStandardMaterial && m.map && m.roughness < 0.3) m.roughness = 0.95;
  });
}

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
  ghost.name = 'ms:ghostLamp';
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
    id: 'mass',
    name: TEXT.name,
    color: MS_COLOR,
    build(kit: HallKit) {
      const prevOpen = isManuHallOpen('machine');
      const nextOpen = isManuHallOpen('chip');
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: MS_COLOR,
        color2: MS_2,
        pillarEvery: 0,
        reflect: 0.1,
        tile: 2,
        brightWall: 0xe4e8ec,
        brightFloor: 0xbdbcb6,
        doors: [
          prevOpen
            ? { to: 'machine', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0xb8892e }
            : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'w', offset: 0, color: MS_COLOR },
          nextOpen
            ? { to: 'chip', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x3c7fd6 }
            : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'e', offset: 0, color: MS_COLOR }
        ]
      });
      const safe = (f: () => Zone, name: string): Zone => {
        try {
          return f();
        } catch (e) {
          console.error('[mass] build failed', name, e);
          return EMPTY;
        }
      };
      // ── 주인 구역: 방 + A 선철에서 강철로 ──
      const c = makeCtx(kit, 'ms:statics');
      zones.push(safe(() => buildRoom(c), 'room'), safe(() => buildZoneA(c), 'A'));
      mergeKitPanels(kit.root, 'ms:panels');
      // ── 작업자 구역(각자 정적 묶음). C 는 ★ 조립 작업장(주인)을 함께 짓는다 ──
      // 재질 모음을 함께 써서(같은 이름 = 같은 재질) 네 정적 묶음을 끝에 한 묶음으로 모아 한 번에 합친다
      const cb = makeCtx(kit, 'ms:b', c.P);
      zones.push(safe(() => buildZoneB(cb), 'B'));
      const cc = makeCtx(kit, 'ms:c', c.P);
      zones.push(safe(() => buildZoneC(cc), 'C'));
      const cd = makeCtx(kit, 'ms:d', c.P);
      zones.push(safe(() => buildZoneD(cd), 'D'));
      flushStill(c); // 꼭짓점 색을 칠한 서 있는 부품(b/base.ts still) 한 메시로
      for (const g of [cb.statics, cc.statics, cd.statics]) {
        // 정적 묶음은 모두 kit.root 원점·회전 없음이라 자식을 그대로 옮겨도 자리가 같다
        for (const o of [...g.children]) c.statics.add(o);
        g.removeFromParent();
      }
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'ms:panels2');
      mattePanels(kit.root); // 어두운 화면에서 천장 등이 판에 비쳐 글을 가리지 않게
      // ── 관 전체: 받침·바닥 빛·판 ──
      mergePedestals(kit.root, 'ms:pedestals');
      updaters.push(mergeStationPools(kit.root, 'ms:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장 것 숨기기
      updaters.push(lampKeeper(kit.root)); // 체험을 열 때 점 조명 수가 바뀌어 셰이더를 다시 엮지 않게
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __mskit?: HallKit }).__mskit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __mskit?: HallKit };
      if (import.meta.env.DEV && w.__mskit === myKit) delete w.__mskit;
    }
  };
}
