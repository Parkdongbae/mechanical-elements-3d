// 생명기술 박물관 — 작은 생명과 감염병의 관. 방 52×22×6.6(옛 실험실), 가운데 [0,0]. 서쪽 벽 가운데 문 = 기르고 발효하는 관,
// 동쪽 벽 가운데 문 = 몸속을 보고 돕는 관(아직 닫혀 있으면 박물관 로비). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동): A 작은 생명을 보다 a/ → B 감염병을 막는 길 b/ → C 약과 백신 c/ → D 유전자로 찾기 ★ pcr/ + 퀴즈 d/.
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
import { PHOTO_TAGS, GERM_2, GERM_COLOR, TagBag, makeCtx, type Part, type StationBuilder } from './common';
import { PAINTED, SMALL, flushPaint } from './kit';
import { buildRoom, matteFaces } from './room';
import { build as scope } from './a/scope';
import { build as bacteria } from './a/bacteria';
import { build as clean } from './a/clean';
import { build as why } from './b/why';
import { build as who } from './b/who';
import { build as kr } from './b/kr';
import { build as dong } from './b/dong';
import { build as mold } from './c/mold';
import { build as vaccine } from './c/vaccine';
import { buildPcrYard } from './pcr';
import { build as quiz } from './d/quiz';

const BUILT: [StationId, StationBuilder][] = [
  ['germ-scope', scope],
  ['germ-bacteria', bacteria],
  ['germ-clean', clean],
  ['germ-pox-why', why],
  ['germ-pox-who', who],
  ['germ-pox-kr', kr],
  ['germ-donguibogam', dong],
  ['germ-mold', mold],
  ['germ-vaccine', vaccine],
  ['germ-pcr', buildPcrYard],
  ['germ-quiz', quiz]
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
    id: 'germ',
    name: TEXT.name,
    color: GERM_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, offset: 0, color: GERM_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: GERM_COLOR,
        color2: GERM_2,
        pillarEvery: 0,
        reflect: 0.12,
        tile: 2,
        brightWall: 0xefe5cf,
        brightFloor: 0xdcd8c8,
        doors: [
          isBioHallOpen('grow') ? { to: 'grow', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0xc08a2e } : { ...lobby, wall: 'w' },
          isBioHallOpen('body') ? { to: 'body', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x4a7fcc } : { ...lobby, wall: 'e' }
        ]
      });
      const c = makeCtx(kit);
      const safe = (f: () => Part, name: string): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[germ] build failed', name, e);
        }
      };
      SMALL.bag = new TagBag(0.055);
      PAINTED.list = [];
      const tags = new TagBag(0.09);
      safe(() => buildRoom(c), 'room');
      for (const [id, f] of BUILT) safe(() => f(c, SLOTS[id], tags), id);
      tags.flush(kit.root, 'germ:tags');
      SMALL.bag.flush(kit.root, 'germ:smallTags');
      PHOTO_TAGS.flush(kit.root, 'germ:photoTags');
      flushPaint(c);
      c.statics.traverse((o) => o.updateMatrix());
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'germ:panels');
      matteFaces(kit.root, 'germ:panels');
      mergePedestals(kit.root, 'germ:pedestals');
      updaters.push(mergeStationPools(kit.root, 'germ:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·보 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __germkit?: HallKit }).__germkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const p of parts) p.update?.(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __germkit?: HallKit };
      if (import.meta.env.DEV && w.__germkit === myKit) delete w.__germkit;
    }
  };
}
