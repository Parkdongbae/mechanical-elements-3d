// 융합 기술 박물관 — 합쳐서 새로워지는 기술의 관. 방 52×24×7.6(띠 공방), 가운데 [0,0]. 서쪽 벽 가운데 문 = 박물관 로비,
// 동쪽 벽 가운데 문 = 똑똑해진 공장·건물·농장의 관(아직 닫혀 있으면 박물관 로비). 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동): A 합치면 달라져요 a/ + ★ 카드 공방 card/ → B 이어지고 빌려 오고 b/ → C 몸과 만나는 기술 c/ → D 길과 생활로 d/(퀴즈 포함).
// 꼴은 zone.ts, 글은 data.ts, 공통 도우미는 common.ts·kit.ts·bands.ts, 약속은 README.md.
// 전시대 하나가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다. 움직이지 않는 것은 모두 한 묶음으로 합친다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../../../comm/halls/mergePanels';
import { ceilingHider } from '../../../comm/halls/ceilingHide';
import { isFusionHallOpen } from '../../registry';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, SLOTS, type StationId } from './zone';
import { STATIONS, TEXT } from './data';
import { PHOTO_TAGS, BLEND_2, BLEND_COLOR, TagBag, makeCtx, type Part, type StationBuilder } from './common';
import { SMALL } from './kit';
import { bandPost } from './bands';
import { buildRoom, matteFaces } from './room';
import { build as phone } from './a/phone';
import { build as trio } from './a/trio';
import { buildCardYard } from './card';
import { build as iot } from './b/iot';
import { build as nature } from './b/nature';
import { build as wear } from './c/wear';
import { build as print } from './c/print';
import { build as drive } from './d/drive';
import { build as fourth } from './d/fourth';
import { build as think } from './d/think';
import { build as quiz } from './d/quiz';

const BUILT: [StationId, StationBuilder][] = [
  ['blend-phone', phone],
  ['blend-card', buildCardYard],
  ['blend-trio', trio],
  ['blend-iot', iot],
  ['blend-nature', nature],
  ['blend-wear', wear],
  ['blend-print', print],
  ['blend-drive', drive],
  ['blend-fourth', fourth],
  ['blend-think', think],
  ['blend-quiz', quiz]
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
    id: 'blend',
    name: TEXT.name,
    color: BLEND_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, offset: 0, color: BLEND_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: BLEND_COLOR,
        color2: BLEND_2,
        pillarEvery: 0,
        reflect: 0.16,
        tile: 2,
        brightWall: 0xf3ece4,
        brightFloor: 0xe6d8c6,
        doors: [{ ...lobby, wall: 'w' }, isFusionHallOpen('smart') ? { to: 'smart', label: TEXT.doorNext, kicker: TEXT.doorNextKicker, wall: 'e', offset: 0, color: 0x2a9aa8 } : { ...lobby, wall: 'e' }]
      });
      const c = makeCtx(kit);
      const safe = (f: () => Part, name: string): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[blend] build failed', name, e);
        }
      };
      SMALL.bag = new TagBag(0.055);
      const tags = new TagBag(0.09);
      safe(() => buildRoom(c), 'room');
      for (const [id, f] of BUILT) safe(() => f(c, SLOTS[id], tags), id);
      // 전시대마다 합쳐진 갈래의 띠 기둥(★ 는 공방 안에 자기 띠가 있다)
      for (const T of Object.values(STATIONS)) if (T.id !== 'blend-card') safe(() => (bandPost(c, SLOTS[T.id], T.mix.bands), {}), `${T.id} band`);
      tags.flush(kit.root, 'blend:tags');
      SMALL.bag.flush(kit.root, 'blend:smallTags');
      PHOTO_TAGS.flush(kit.root, 'blend:photoTags');
      c.statics.traverse((o) => o.updateMatrix());
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'blend:panels');
      matteFaces(kit.root, 'blend:panels');
      mergePedestals(kit.root, 'blend:pedestals');
      updaters.push(mergeStationPools(kit.root, 'blend:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·보 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __blendkit?: HallKit }).__blendkit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const p of parts) p.update?.(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __blendkit?: HallKit };
      if (import.meta.env.DEV && w.__blendkit === myKit) delete w.__blendkit;
    }
  };
}
