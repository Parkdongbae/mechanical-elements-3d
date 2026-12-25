// 전기·전자 박물관 — 부품 도감의 관. 방 48×24×6.6(민트 벽의 부품 창고), 가운데 [0,0]. 서쪽 문 둘 = 박물관 로비 · 앞 관(전자의 시대 관이 열려 있으면 그 관,
// 아니면 전기를 다루기까지의 관), 동쪽 문 = 회로 작업대의 관(그 관이 아직 닫혀 있으면 그 문도 박물관 로비로 간다). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동): 들어가는 곳 → A 회로의 바탕 a/ → B 흐름을 맞추는 부품 b/ · dim/(★) → C 모으고 여닫는 부품 c/ → D 느끼고 움직이는 부품 d/(퀴즈 포함).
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
import { type Ctx, type Part, makeCtx, PARTS_COLOR, PARTS_2 } from './common';
import { buildRoom, matteFaces } from './room';
import { buildCircuit } from './a/circuit';
import { buildPower } from './a/power';
import { buildSwitch } from './a/switch';
import { buildResistor } from './b/resistor';
import { buildDim } from './dim';
import { buildCap } from './c/cap';
import { buildActive } from './c/active';
import { buildSensor } from './d/sensor';
import { buildMachine } from './d/machine';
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

const PARTS: [string, (c: Ctx) => Part][] = [
  ['room', buildRoom],
  ['circuit', buildCircuit],
  ['power', buildPower],
  ['switch', buildSwitch],
  ['resistor', buildResistor],
  ['dim', buildDim],
  ['cap', buildCap],
  ['active', buildActive],
  ['sensor', buildSensor],
  ['machine', buildMachine],
  ['quiz', buildQuiz]
];

export default function createHall(): Hall {
  const parts: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'parts',
    name: TEXT.name,
    color: PARTS_COLOR,
    build(kit: HallKit) {
      const next = isElecHallOpen('bench');
      const semi = isElecHallOpen('semi');
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: PARTS_COLOR,
        color2: PARTS_2,
        pillarEvery: 0,
        reflect: 0.18,
        tile: 2,
        brightWall: 0xe2efe4,
        brightFloor: 0xdfe9df,
        doors: [
          { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'w', offset: DOOR_LOBBY_Z, color: PARTS_COLOR },
          semi
            ? { to: 'semi', label: TEXT.doorSemi, kicker: TEXT.doorPrevKicker, wall: 'w', offset: DOOR_PREV_Z, color: 0x2a8fa8 }
            : { to: 'spark', label: TEXT.doorSpark, kicker: TEXT.doorPrevKicker, wall: 'w', offset: DOOR_PREV_Z, color: 0xd88a2a },
          next
            ? { to: 'bench', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x8a58c0 }
            : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'e', offset: 0, color: PARTS_COLOR }
        ]
      });
      const c = makeCtx(kit);
      for (const [name, f] of PARTS) {
        try {
          parts.push(f(c));
        } catch (e) {
          console.error('[parts] build failed', name, e);
        }
      }
      c.titles.flush(kit.root, 'parts:titles');
      c.labels.flush(kit.root, 'parts:labels');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'parts:panels');
      matteFaces(kit.root, 'parts:panels');
      updaters.push(mergeStationPools(kit.root, 'parts:pools'));
      updaters.push(ceilingHider(kit, ROOM_H));
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __partskit?: HallKit }).__partskit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const p of parts) p.update?.(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __partskit?: HallKit };
      if (import.meta.env.DEV && w.__partskit === myKit) delete w.__partskit;
    }
  };
}
