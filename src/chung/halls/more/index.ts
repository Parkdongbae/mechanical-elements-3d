// 정주영 박물관 — 전자·의료관. 방 30×24×6, 가운데 [0,0], 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 9.5].
// 그때(x < 10.6): 엘리베이터 탑 · 반도체(웨이퍼·칩·메모리 칸) · 바닷길 탁자 · 몸속 보기 · 재단과 병원 · 퀴즈.
// 지금(x > 10.6): HMM 한 전시대(작은 문턱 표시 + 구역 입구 패널). 글은 data.ts, 그림·모형은 파일마다 하나씩.

import * as THREE from 'three';
import type { Hall } from '../../../musk/types';
import type { HallKit } from '../../../musk/kit/hallkit';
import { mergeStatic } from '../../../musk/kit/merge';
import { type Ctx, makeCtx, roundPlinth, light, addTags, flushTags, addStatic, TEAL, TEAL2, W, D, H, PH } from './common';
import { TEXT } from './data';
import { buildRoomDecor, SPOTS } from './room';
import { buildElevator, ElevExperience } from './elevator';
import { buildChip, ChipExperience } from './chip';
import { buildMemory, MemoryExperience } from './memory';
import { buildSea, SeaExperience, buildHmmShip } from './sea';
import { buildSee, SeeExperience } from './see';
import { buildAsan } from './asan';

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
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  return {
    id: 'more',
    name: TEXT.name,
    color: TEAL,
    build(kit: HallKit) {
      kit.room({
        shape: 'rect',
        width: W,
        depth: D,
        height: H,
        color: TEAL,
        color2: TEAL2,
        pillarEvery: 5,
        reflect: 0.4,
        tile: 1.5,
        doors: [{ to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorKicker, wall: 's', offset: 0 }]
      });
      const c: Ctx = makeCtx(kit);
      const decor = buildRoomDecor(c);
      updaters.push(decor.update);

      // ── 엘리베이터 ──
      {
        const [x, z] = SPOTS.elev;
        const m = buildElevator(c, [x, z]);
        updaters.push(m.update);
        const view = { pos: [x + 3.4, 3.0, z + 9.4] as [number, number, number], target: [x + 0.9, 2.8, z] as [number, number, number] };
        kit.station({ id: TEXT.elev.id, title: TEXT.elev.title, pos: [x + 0.35, z + 0.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 4.2, bubbleY: 3.4, verb: TEXT.elev.verb, experience: new ElevExperience(m, view) });
        light(c, [x + 0.5, H - 0.5, z + 3.4], [x + 0.2, 2.4, z], { intensity: 170, angle: 0.5, lens: 'warm', color: 0xfff0dc });
      }
      // ── 칩 ──
      {
        const [x, z] = SPOTS.chip;
        const m = buildChip(c, [x, z]);
        updaters.push(m.update);
        const view = { pos: [x + 0.6, 2.0, z + 6.0] as [number, number, number], target: [x + 0.2, 1.4, z] as [number, number, number] };
        kit.station({ id: TEXT.chip.id, title: TEXT.chip.title, pos: [x, z], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.9, bubbleY: 3.0, verb: TEXT.chip.verb, experience: new ChipExperience(m, view) });
        light(c, [x - 0.5, H - 0.5, z + 3.0], [x - 0.3, 1.2, z], { intensity: 260, angle: 0.62, lens: 'warm', color: 0xffefe0 });
      }
      // ── 메모리 ──
      {
        const [x, z] = SPOTS.mem;
        const m = buildMemory(c, [x, z]);
        updaters.push(m.update);
        const views = {
          cell: { pos: [x - 2.0, 1.9, z + 4.8] as [number, number, number], target: [x - 2.2, PH.mem + 1.0, z] as [number, number, number] },
          row: { pos: [x + 1.2, 1.8, z + 4.6] as [number, number, number], target: [x + 2.0, PH.mem + 1.0, z] as [number, number, number] }
        };
        kit.station({ id: TEXT.mem.id, title: TEXT.mem.title, pos: [x, z], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 4.2, bubbleY: 3.3, verb: TEXT.mem.verb, experience: new MemoryExperience(m, views) });
        light(c, [x - 1.0, H - 0.5, z + 3.4], [x - 1.6, 1.0, z], { intensity: 300, angle: 0.6, lens: 'warm', color: 0xfff0dc });
        light(c, [x + 3.0, H - 0.5, z + 3.4], [x + 2.0, 1.0, z], { intensity: 240, angle: 0.5, lens: 'warm', color: 0xfff0dc });
      }
      // ── 바닷길 ──
      {
        const [x, z] = SPOTS.sea;
        const m = buildSea(c, [x, z]);
        updaters.push(m.update);
        kit.station({ id: TEXT.sea.id, title: TEXT.sea.title, pos: [x, z], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 4.2, bubbleY: 1.9, verb: TEXT.sea.verb, experience: new SeaExperience(m, [x, z], PH.sea) });
        light(c, [x - 2.4, H - 0.5, z + 3.0], [x - 2.4, PH.sea + 0.3, z - 0.2], { intensity: 200, angle: 0.5, lens: 'warm', color: 0xfff0dc });
        light(c, [x + 2.4, H - 0.5, z + 3.0], [x + 2.4, PH.sea + 0.3, z - 0.2], { intensity: 200, angle: 0.5, lens: 'warm', color: 0xfff0dc });
      }
      // ── 몸속 보기 ──
      {
        const [x, z] = SPOTS.see;
        const m = buildSee(c, [x, z]);
        updaters.push(m.update);
        const views = {
          // 남쪽(z+)에는 재단 전시대의 세운 판이 있어(z ≈ 8.1) 카메라를 남서쪽 빈 바닥에서 비스듬히 둔다 — 폰에서 더 물러나도 판에 박히지 않게
          xray: { pos: [x - 2.4, 2.2, z + 4.2] as [number, number, number], target: [x - 0.8, 1.45, z - 0.3] as [number, number, number] },
          echo: { pos: [x - 2.2, 2.2, z + 3.9] as [number, number, number], target: [x + 1.1, 1.2, z - 0.2] as [number, number, number] }
        };
        kit.station({ id: TEXT.see.id, title: TEXT.see.title, pos: [x, z], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.9, bubbleY: 3.0, verb: TEXT.see.verb, experience: new SeeExperience(m, views) });
        light(c, [x - 0.6, H - 0.5, z + 2.6], [x - 0.9, 1.0, z], { intensity: 240, angle: 0.5, lens: 'warm', color: 0xfff0dc });
        light(c, [x + 1.6, H - 0.5, z + 2.6], [x + 1.1, 0.8, z], { intensity: 200, angle: 0.4, lens: 'warm', color: 0xfff0dc });
      }
      // ── 재단과 병원 ──
      {
        const [x, z] = SPOTS.asan;
        buildAsan(c, [x, z]);
        kit.station({ id: TEXT.asan.id, title: TEXT.asan.title, pos: [x, z], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.2, bubbleY: 2.5, verb: TEXT.asan.verb, desc: TEXT.asan.desc, view: { pos: [x, 1.9, z + 3.4], target: [x, 1.1, z] } });
        light(c, [x, H - 0.5, z + 2.4], [x, 1.2, z - 0.1], { intensity: 200, angle: 0.5, lens: 'warm', color: 0xfff0dc });
      }
      // ── 지금: HMM ──
      {
        const [x, z] = SPOTS.hmm;
        roundPlinth(c, x, z, 1.05, PH.hmm, true);
        const ship = buildHmmShip(c, [x, z]);
        ship.position.y += 0.05;
        ship.scale.setScalar(0.85);
        addStatic(c, new THREE.BoxGeometry(0.1, 0.05, 0.3), c.M.frame, x - 0.2, PH.hmm + 0.025, z - 0.1, 0, -0.45, 0);
        addStatic(c, new THREE.BoxGeometry(0.1, 0.05, 0.3), c.M.frame, x + 0.5, PH.hmm + 0.025, z + 0.2, 0, -0.45, 0);
        addTags(c, kit.root, [{ text: TEXT.hmm.tag, pos: [x, PH.hmm + 1.25, z], color: 0x8fc4ff }], 0.09);
        kit.station({ id: TEXT.hmm.id, title: TEXT.hmm.title, pos: [x, z], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.0, bubbleY: 2.2, verb: TEXT.hmm.verb, desc: TEXT.hmm.desc, view: { pos: [x - 3.2, 1.8, z + 2.6], target: [x, 1.2, z] } });
        light(c, [x - 0.8, H - 0.5, z + 2.0], [x, 1.1, z], { intensity: 200, angle: 0.45, lens: 'cool', color: 0xdcefff });
      }
      flushTags(c);
      mergeStatic(c.statics);
      singlePassFlat(kit.root);
      kit.spawn(0, 9.5, Math.PI);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as { __morekit?: HallKit }).__morekit = kit;
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
    },
    dispose() {
      updaters.length = 0;
      const w = window as unknown as { __morekit?: HallKit };
      if (import.meta.env.DEV && w.__morekit === myKit) delete w.__morekit;
    }
  };
}
