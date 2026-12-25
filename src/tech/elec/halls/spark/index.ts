// 전기·전자 박물관 — 전기를 다루기까지의 관. 방 52×24×7(나무 판 두른 실험실), 가운데 [0,0]. 서쪽 문 = 박물관 로비, 동쪽 문 = 전자의 시대 관
// (그 관이 아직 닫혀 있으면 부품 도감의 관, 그 관도 닫혀 있으면 박물관 로비로 간다). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동): 들어가는 곳 → A 모으고, 흘리고 a/ → B 전류의 힘 b/ → C 같은 짜임을 거꾸로 crank/(★) · c/ → D 켜고, 보내고 d/(퀴즈 포함).
// 자리는 zone.ts, 글은 data.ts, 공통 도우미는 common.ts, 구역 약속은 README.md.
// 전시대 하나가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다. 정적인 것은 관을 다 지은 뒤 한 번에 합친다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isElecHallOpen } from '../../registry';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN } from './zone';
import { TEXT } from './data';
import { type Ctx, type Part, makeCtx, SPARK_COLOR, SPARK_2 } from './common';
import { buildRoom, matteFaces } from './room';
import { buildStatic } from './a/static';
import { buildVolta } from './a/volta';
import { buildMagnet } from './b/magnet';
import { buildOhm } from './b/ohm';
import { buildFaraday } from './b/faraday';
import { buildCrank } from './crank';
import { buildMotor } from './c/motor';
import { buildLamp } from './d/lamp';
import { buildAc } from './d/ac';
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

const PARTS: [string, (c: Ctx) => Part][] = [
  ['room', buildRoom],
  ['static', buildStatic],
  ['volta', buildVolta],
  ['magnet', buildMagnet],
  ['ohm', buildOhm],
  ['faraday', buildFaraday],
  ['crank', buildCrank],
  ['motor', buildMotor],
  ['lamp', buildLamp],
  ['ac', buildAc],
  ['korea', buildKorea],
  ['quiz', buildQuiz]
];

export default function createHall(): Hall {
  const parts: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'spark',
    name: TEXT.name,
    color: SPARK_COLOR,
    build(kit: HallKit) {
      const next = isElecHallOpen('semi');
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: SPARK_COLOR,
        color2: SPARK_2,
        pillarEvery: 0,
        reflect: 0.18,
        tile: 2,
        brightWall: 0xf3ead8,
        brightFloor: 0xd9c4a0,
        doors: [
          { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'w', offset: 0, color: SPARK_COLOR },
          next
            ? { to: 'semi', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x2a8fa8 }
            : isElecHallOpen('parts')
              ? { to: 'parts', label: TEXT.doorParts, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x3f9a52 }
              : { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'e', offset: 0, color: SPARK_COLOR }
        ]
      });
      const c = makeCtx(kit);
      for (const [name, f] of PARTS) {
        try {
          parts.push(f(c));
        } catch (e) {
          console.error('[spark] build failed', name, e);
        }
      }
      c.titles.flush(kit.root, 'spark:titles');
      c.labels.flush(kit.root, 'spark:labels');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'spark:panels');
      matteFaces(kit.root, 'spark:panels');
      updaters.push(mergeStationPools(kit.root, 'spark:pools'));
      updaters.push(ceilingHider(kit, ROOM_H));
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __sparkkit?: HallKit }).__sparkkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const p of parts) p.update?.(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __sparkkit?: HallKit };
      if (import.meta.env.DEV && w.__sparkkit === myKit) delete w.__sparkkit;
    }
  };
}
