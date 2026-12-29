// 생명기술 박물관 — 유전자와 생명 윤리의 관(이 박물관의 마지막 관). 방 52×22×6.6(유전 정보의 서고), 가운데 [0,0].
// 서쪽 벽 가운데 문 = 몸속을 보고 돕는 관, 동쪽 벽 가운데 문 = 박물관 로비. 들어서는 자리 SPAWN(동쪽을 봄).
// 구역(서 → 동): A 유전자의 모양 a/ → B 이어 붙이기 b/ + ★ recomb/ → C 몸 밖의 세포 c/ → D 읽고 고치기 d/ → E 함께 생각해 보기 + 퀴즈 e/.
// 꼴은 zone.ts, 글은 data.ts, 디엔에이 짝 셈은 dna.ts, 공통 도우미는 common.ts·kit.ts, 약속은 README.md.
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
import { PHOTO_TAGS, GENE_2, GENE_COLOR, TagBag, makeCtx, type Part, type StationBuilder } from './common';
import { PAINTED, SMALL, flushPaint } from './kit';
import { buildRoom, matteFaces } from './room';
import { build as dna } from './a/dna';
import { buildRecombYard } from './recomb';
import { build as medicine } from './b/medicine';
import { build as cell } from './c/cell';
import { build as dolly } from './c/dolly';
import { build as genome } from './d/genome';
import { build as scissors } from './d/scissors';
import { build as therapy } from './d/therapy';
import { build as ethics } from './e/ethics';
import { build as quiz } from './e/quiz';

const BUILT: [StationId, StationBuilder][] = [
  ['gene-dna', dna],
  ['gene-recomb', buildRecombYard],
  ['gene-medicine', medicine],
  ['gene-cell', cell],
  ['gene-dolly', dolly],
  ['gene-genome', genome],
  ['gene-scissors', scissors],
  ['gene-therapy', therapy],
  ['gene-ethics', ethics],
  ['gene-quiz', quiz]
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
    id: 'gene',
    name: TEXT.name,
    color: GENE_COLOR,
    build(kit: HallKit) {
      const lobby = { to: 'lobby' as const, label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, offset: 0, color: GENE_COLOR };
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: GENE_COLOR,
        color2: GENE_2,
        pillarEvery: 0,
        reflect: 0.12,
        tile: 2,
        brightWall: 0xe9e2f2,
        brightFloor: 0xe8dcc9,
        doors: [isBioHallOpen('body') ? { to: 'body', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0x4a7fcc } : { ...lobby, wall: 'w' }, { ...lobby, wall: 'e' }]
      });
      const c = makeCtx(kit);
      const safe = (f: () => Part, name: string): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[gene] build failed', name, e);
        }
      };
      SMALL.bag = new TagBag(0.055);
      PAINTED.list = [];
      const tags = new TagBag(0.09);
      safe(() => buildRoom(c), 'room');
      for (const [id, f] of BUILT) safe(() => f(c, SLOTS[id], tags), id);
      tags.flush(kit.root, 'gene:tags');
      SMALL.bag.flush(kit.root, 'gene:smallTags');
      PHOTO_TAGS.flush(kit.root, 'gene:photoTags');
      flushPaint(c);
      c.statics.traverse((o) => o.updateMatrix());
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'gene:panels');
      matteFaces(kit.root, 'gene:panels');
      mergePedestals(kit.root, 'gene:pedestals');
      updaters.push(mergeStationPools(kit.root, 'gene:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·보 숨기기
      singlePassFlat(kit.root);
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __genekit?: HallKit }).__genekit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const p of parts) p.update?.(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
      updaters.length = 0;
      const w = window as unknown as { __genekit?: HallKit };
      if (import.meta.env.DEV && w.__genekit === myKit) delete w.__genekit;
    }
  };
}
