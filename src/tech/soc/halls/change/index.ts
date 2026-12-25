// 기술과 사회 박물관 — 기술과 사회의 관. 방 64×22×7, 가운데 [0,0]. 서쪽 벽 가운데 = 기술이란 관 문, 동쪽 벽 가운데 = 표준과 적정 기술의 관 문
// (그 관이 아직 닫혀 있으면 그 문은 박물관 로비로 간다). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동): 들어가는 곳(x −32~−28) → A 돌과 불과 농사 a/(x −28~−14) → B 인쇄와 기계의 시대 b/(x −14~6) → C 전기와 먼 곳 c/(x 6~18)
//   → D 정보와 지능, 그리고 사슬 d/ + ★ 사슬 선반 chain/(x 18~32, 퀴즈 포함).
// 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts, 구역 약속은 README.md.
// 한 구역이 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다. 구역마다 정적 묶음을 따로 짓고 끝에 한 묶음으로 모아 한 번에 합친다.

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
import { makeCtx, CG_COLOR, CG_2, TagBag } from './common';
import { buildRoom } from './room';
import { buildZoneA } from './a';
import { buildZoneB } from './b';
import { buildZoneC } from './c';
import { buildZoneD } from './d';
import { buildChainShelf } from './chain';

/** 그리기 호출 줄이기: 판(평평한 것)은 양면 반투명이라도 한 번에 그리게 한다 */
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
 * 매 장면 그리기 전에 숨은 점 조명 수만큼 세기 0 인 조명을 켜 두어 수를 그대로 둔다. 퀴즈처럼 키트가 여는 창에도 듣는다.
 */
function lampKeeper(root: THREE.Object3D): () => void {
  const ghost = new THREE.PointLight(0xffffff, 0, 5, 2);
  ghost.name = 'cg:ghostLamp';
  ghost.position.set(0, -50, 0);
  ghost.visible = false;
  root.add(ghost);
  const watched: THREE.Object3D[] = [];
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
      if (s !== root)
        s.traverse((o) => {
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
    id: 'change',
    name: TEXT.name,
    color: CG_COLOR,
    build(kit: HallKit) {
      const prevOpen = isSocHallOpen('meaning');
      const nextOpen = isSocHallOpen('standard');
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: CG_COLOR,
        color2: CG_2,
        pillarEvery: 0,
        reflect: 0.1,
        tile: 2,
        brightWall: 0xece6da,
        brightFloor: 0xcfc6b4,
        doors: [
          prevOpen
            ? { to: 'meaning', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0xc8733a }
            : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'w', offset: 0, color: CG_COLOR },
          nextOpen
            ? { to: 'standard', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x4a6fcc }
            : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'e', offset: 0, color: CG_COLOR }
        ]
      });
      const safe = (f: () => Zone, name: string): Zone => {
        try {
          return f();
        } catch (e) {
          console.error('[change] build failed', name, e);
          return EMPTY;
        }
      };
      // 사진 출처 글은 관 전체가 한 판(작은 글씨)
      const credits = new TagBag(0.042);
      // ── 주인: 방 + ★ 사슬 선반 + 퀴즈(d/) ──
      const c = makeCtx(kit, 'cg:statics', undefined, credits);
      zones.push(safe(() => buildRoom(c), 'room'), safe(() => buildChainShelf(c, SLOTS['change-chain']), 'chain'));
      mergeKitPanels(kit.root, 'cg:panels');
      // ── 구역 작업자(각자 정적 묶음, 재질 모음은 함께) ──
      const ca = makeCtx(kit, 'cg:a', c.P, credits);
      zones.push(safe(() => buildZoneA(ca), 'A'));
      const cb = makeCtx(kit, 'cg:b', c.P, credits);
      zones.push(safe(() => buildZoneB(cb), 'B'));
      const cc = makeCtx(kit, 'cg:c', c.P, credits);
      zones.push(safe(() => buildZoneC(cc), 'C'));
      const cd = makeCtx(kit, 'cg:d', c.P, credits);
      zones.push(safe(() => buildZoneD(cd), 'D'));
      for (const g of [ca.statics, cb.statics, cc.statics, cd.statics]) {
        // 정적 묶음은 모두 kit.root 원점·회전 없음이라 자식을 그대로 옮겨도 자리가 같다
        for (const o of [...g.children]) c.statics.add(o);
        g.removeFromParent();
      }
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      credits.flush(kit.root, 'cg:credits');
      mergeKitPanels(kit.root, 'cg:panels2');
      mergePedestals(kit.root, 'cg:pedestals');
      updaters.push(mergeStationPools(kit.root, 'cg:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장 것 숨기기
      updaters.push(lampKeeper(kit.root)); // 체험을 열 때 점 조명 수가 바뀌어 셰이더를 다시 엮지 않게
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __cgkit?: HallKit }).__cgkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const z of zones) z.update(dt, t);
    },
    dispose() {
      for (const z of zones) z.dispose();
      zones.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __cgkit?: HallKit };
      if (import.meta.env.DEV && w.__cgkit === myKit) delete w.__cgkit;
    }
  };
}
