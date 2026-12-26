// 생명기술 박물관 — 몸속을 보고 돕는 관. 방 52×22×6.6(밝은 의공학 연구실), 가운데 [0,0]. 서쪽 벽 가운데 문 = 작은 생명과 감염병의 관,
// 동쪽 벽 가운데 문 = 유전자와 생명 윤리의 관(아직 닫혀 있으면 박물관 로비). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동): A 듣고 보는 진단 a/ → B 피와 몸을 돕는 기술 b/ + ★ blood/ → C 몸의 일부를 대신하는 기술 c/ → D 앞날을 생각해 보기 + 퀴즈 d/.
// 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts·kit.ts, 약속은 README.md.
// 전시대 하나가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다. 움직이지 않는 것은 모두 한 묶음으로 합친다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isBioHallOpen } from '../../registry';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, SLOTS, type StationId } from './zone';
import { TEXT } from './data';
import { PHOTO_TAGS, BODY_2, BODY_COLOR, TagBag, makeCtx, type Part, type StationBuilder } from './common';
import { PAINTED, SMALL, flushPaint } from './kit';
import { buildRoom, matteFaces } from './room';
import { build as steth } from './a/steth';
import { build as find } from './a/find';
import { build as how } from './a/how';
import { build as imaging } from './a/imaging';
import { buildBloodYard } from './blood';
import { build as insulin } from './b/insulin';
import { build as kidney } from './b/kidney';
import { build as organ } from './c/organ';
import { build as heart } from './c/heart';
import { build as robot } from './c/robot';
import { build as longevity } from './d/longevity';
import { build as quiz } from './d/quiz';

const BUILT: [StationId, StationBuilder][] = [
  ['body-steth', steth],
  ['body-xray-find', find],
  ['body-xray-how', how],
  ['body-imaging', imaging],
  ['body-blood', buildBloodYard],
  ['body-insulin', insulin],
  ['body-kidney', kidney],
  ['body-organ', organ],
  ['body-heart', heart],
  ['body-robot', robot],
  ['body-longevity', longevity],
  ['body-quiz', quiz]
];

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

export default function createHall(): Hall {
  const parts: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'body',
    name: TEXT.name,
    color: BODY_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, offset: 0, color: BODY_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: BODY_COLOR,
        color2: BODY_2,
        pillarEvery: 0,
        reflect: 0.12,
        tile: 2,
        brightWall: 0xd9e7f5,
        brightFloor: 0xe2eaf2,
        doors: [
          isBioHallOpen('germ') ? { to: 'germ', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x2a9a86 } : { ...lobby, wall: 'w' },
          isBioHallOpen('gene') ? { to: 'gene', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x8a5ac0 } : { ...lobby, wall: 'e' }
        ]
      });
      const c = makeCtx(kit);
      const safe = (f: () => Part, name: string): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[body] build failed', name, e);
        }
      };
      SMALL.bag = new TagBag(0.055);
      PAINTED.list = [];
      const tags = new TagBag(0.09);
      safe(() => buildRoom(c), 'room');
      for (const [id, f] of BUILT) safe(() => f(c, SLOTS[id], tags), id);
      tags.flush(kit.root, 'body:tags');
      SMALL.bag.flush(kit.root, 'body:smallTags');
      PHOTO_TAGS.flush(kit.root, 'body:photoTags');
      flushPaint(c);
      c.statics.traverse((o) => o.updateMatrix());
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'body:panels');
      matteFaces(kit.root, 'body:panels');
      mergePedestals(kit.root, 'body:pedestals');
      updaters.push(mergeStationPools(kit.root, 'body:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·보 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __bodykit?: HallKit }).__bodykit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const p of parts) p.update?.(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __bodykit?: HallKit };
      if (import.meta.env.DEV && w.__bodykit === myKit) delete w.__bodykit;
    }
  };
}
