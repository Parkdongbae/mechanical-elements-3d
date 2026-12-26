// 전기·전자 박물관 — 전자의 시대 관. 방 46×24×6.6(하늘빛 벽과 칩 무늬), 가운데 [0,0]. 서쪽 문 둘 = 박물관 로비 · 전기를 다루기까지의 관,
// 동쪽 문 = 부품 도감의 관(그 관이 닫혀 있으면 로비). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동): 들어가는 곳 → A 뜨거운 전극의 시대 a/ → B 반도체로 만든 스위치 b/ → C 한쪽으로만 흐르는 길 diode/(★) → D 모이고, 빛나고 d/(퀴즈 포함).
// 자리는 zone.ts, 글은 data.ts, 공통 도우미는 common.ts, 부품 모형은 gear.ts, 회로 기호는 sym.ts, 구역 약속은 README.md.
// 전시대 하나가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다. 정적인 것은 관을 다 지은 뒤 한 번에 합친다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isElecHallOpen } from '../../registry';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, DOOR_LOBBY_Z, DOOR_PREV_Z } from './zone';
import { TEXT } from './data';
import { type Ctx, type Part, makeCtx, SEMI_COLOR, SEMI_2 } from './common';
import { buildRoom, matteFaces } from './room';
import { buildTube } from './a/tube';
import { buildTransistor } from './b/transistor';
import { buildPn } from './b/pn';
import { buildDiode } from './diode';
import { buildIc } from './d/ic';
import { buildLed } from './d/led';
import { buildKorea } from './d/korea';
import { buildQuiz } from './d/quiz';

/** 그리기 호출 줄이기: 판(글자·그림처럼 평평한 것)은 양면 반투명이라도 한 번에 그리게 한다(겉모습은 같다) */
function singlePassFlat(root: THREE.Object3D): void {
  const flat = new Set(['PlaneGeometry', 'ShapeGeometry', 'BufferGeometry', 'CircleGeometry', 'RingGeometry']);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !flat.has(m.geometry.type)) return;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) if (mat.transparent && mat.side === THREE.DoubleSide) mat.forceSinglePass = true;
  });
}

const BUILD: [string, (c: Ctx) => Part][] = [
  ['room', buildRoom],
  ['tube', buildTube],
  ['transistor', buildTransistor],
  ['pn', buildPn],
  ['diode', buildDiode],
  ['ic', buildIc],
  ['led', buildLed],
  ['korea', buildKorea],
  ['quiz', buildQuiz]
];

export default function createHall(): Hall {
  const built: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'semi',
    name: TEXT.name,
    color: SEMI_COLOR,
    build(kit: HallKit) {
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: SEMI_COLOR,
        color2: SEMI_2,
        pillarEvery: 0,
        reflect: 0.18,
        tile: 2,
        brightWall: 0xdce9f0,
        brightFloor: 0xdbe6ec,
        doors: [
          { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'w', offset: DOOR_LOBBY_Z, color: SEMI_COLOR },
          { to: 'spark', label: TEXT.doorSpark, kicker: TEXT.doorPrevKicker, wall: 'w', offset: DOOR_PREV_Z, color: 0xd88a2a },
          isElecHallOpen('parts')
            ? { to: 'parts', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x3f9a52 }
            : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'e', offset: 0, color: SEMI_COLOR }
        ]
      });
      const c = makeCtx(kit);
      for (const [name, f] of BUILD) {
        try {
          built.push(f(c));
        } catch (e) {
          console.error('[semi] build failed', name, e);
        }
      }
      c.titles.flush(kit.root, 'semi:titles');
      c.labels.flush(kit.root, 'semi:labels');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'semi:panels');
      matteFaces(kit.root, 'semi:panels');
      updaters.push(mergeStationPools(kit.root, 'semi:pools'));
      updaters.push(ceilingHider(kit, ROOM_H));
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __semikit?: HallKit }).__semikit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const p of built) p.update?.(dt, t);
    },
    dispose() {
      for (const p of built) p.dispose?.();
      built.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __semikit?: HallKit };
      if (import.meta.env.DEV && w.__semikit === myKit) delete w.__semikit;
    }
  };
}
