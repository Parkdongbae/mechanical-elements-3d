// 정보통신·인공지능 박물관 — 인공지능 관(일곱째, 마지막 관). 방 52×24×8, 가운데 [0,0]. 서쪽 벽 가운데 = 이동 통신·위성관 문, 동쪽 벽 가운데 = 박물관 로비 문.
// 들어서는 자리 SPAWN(동쪽을 봄). 구역·자리는 zone.ts, 글은 data.ts, 셈은 logic.ts, 공통 도우미는 common.ts·kit.ts·mech.ts·props.ts, 약속은 README.md.
// 한 전시대가 짓다가 멈춰도 관은 열리게 하나씩 try/catch 로 감싼다.

import * as THREE from 'three';
import type { Hall } from '../../../../musk/types';
import type { HallKit } from '../../../../musk/kit/hallkit';
import { mergeStatic } from '../../../../musk/kit/merge';
import { collapseStatics, mergeKitPanels, mergePedestals, mergeStationPools } from '../mergePanels';
import { ceilingHider } from '../ceilingHide';
import { ROOM_W, ROOM_D, ROOM_H, SPAWN, SLOTS } from './zone';
import { TEXT } from './data';
import { type Ctx, type Part, makeCtx, ensureCss, dropCss, expOpen, AI_COLOR, AI_2 } from './common';
import { DEV, LBL, TITLES, clearLists, flushStill, frameOf } from './kit';
import { buildRoom, matteFaces } from './room';
import { buildQuestion } from './ask/question';
import { buildName } from './ask/name';
import { buildRules } from './ask/rules';
import { buildLearn } from './teach/learn';
import { buildBias } from './teach/bias';
import { buildPerceptron } from './teach/perceptron';
import { buildTeach } from './star';
import { buildLayers } from './net/layers';
import { buildWord } from './net/word';
import { buildPicture } from './net/picture';
import { buildTown } from './use/town';
import { buildBalance } from './use/balance';
import { buildThink } from './use/think';
import { buildQuiz } from './use/quiz';
import { warmStations } from './warm';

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
 * 멀리서는 작은 부품(손바닥보다 작은 것)과 무리를 그리지 않는다. 13m 밖에서는 화면에서 몇 점밖에 되지 않는다.
 * visible 은 전시대가 스스로 쓰므로 건드리지 않고 layers 로만 끈다.
 */
function smallPartsFar(kit: HallKit, groups: THREE.Object3D[]): () => void {
  const list = groups.map((g) => {
    const small: THREE.Object3D[] = [];
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if ((m as THREE.InstancedMesh).isInstancedMesh) {
        small.push(m);
        return;
      }
      m.geometry.computeBoundingSphere();
      if (m.geometry.boundingSphere!.radius < 0.2) small.push(m);
    });
    return { at: g.getWorldPosition(new THREE.Vector3()), small, near: true };
  });
  return () => {
    for (const e of list) {
      const near = kit.camera.position.distanceTo(e.at) < 13;
      if (near === e.near) continue;
      e.near = near;
      for (const o of e.small) o.layers.mask = near ? 1 : 0;
    }
  };
}

interface DevWindow {
  __ai?: { kit: HallKit; dev: typeof DEV };
}

export default function createHall(): Hall {
  const parts: Part[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let myKit: HallKit | null = null;
  let frames = 0;
  return {
    id: 'ai',
    name: TEXT.name,
    color: AI_COLOR,
    build(kit: HallKit) {
      clearLists();
      kit.room({
        shape: 'rect',
        width: ROOM_W,
        depth: ROOM_D,
        height: ROOM_H,
        color: AI_COLOR,
        color2: AI_2,
        pillarEvery: 0,
        reflect: 0.15,
        tile: 2,
        brightWall: 0xf0eef9,
        brightFloor: 0xdcd9ea,
        doors: [
          { to: 'mobile', label: TEXT.doorPrev, kicker: TEXT.doorPrevKicker, wall: 'w', offset: 0, color: 0xe0584a },
          { to: 'lobby', label: TEXT.doorLobby, kicker: TEXT.doorLobbyKicker, wall: 'e', offset: 0, color: AI_COLOR }
        ]
      });
      const safe = (name: string, f: () => Part): void => {
        try {
          parts.push(f());
        } catch (e) {
          console.error('[ai] build failed', name, e);
        }
      };
      ensureCss(); // 퀴즈·수첩 창은 체험을 거치지 않고도 열린다
      const c: Ctx = makeCtx(kit);
      safe('room', () => buildRoom(c));
      const S = SLOTS;
      safe('question', () => buildQuestion(frameOf(c, S['ai-question'])));
      safe('name', () => buildName(frameOf(c, S['ai-name'])));
      safe('rules', () => buildRules(frameOf(c, S['ai-rules'])));
      safe('learn', () => buildLearn(frameOf(c, S['ai-learn'])));
      safe('teach', () => buildTeach(frameOf(c, S['ai-teach'])));
      safe('bias', () => buildBias(frameOf(c, S['ai-bias'])));
      safe('perceptron', () => buildPerceptron(frameOf(c, S['ai-perceptron'])));
      safe('layers', () => buildLayers(frameOf(c, S['ai-layers'])));
      safe('word', () => buildWord(frameOf(c, S['ai-word'])));
      safe('picture', () => buildPicture(frameOf(c, S['ai-picture'])));
      safe('use', () => buildTown(frameOf(c, S['ai-use'])));
      safe('balance', () => buildBalance(frameOf(c, S['ai-balance'])));
      safe('think', () => buildThink(frameOf(c, S['ai-think'])));
      safe('quiz', () => buildQuiz(frameOf(c, S['ai-quiz'])));
      flushStill(c);
      LBL.flush(kit.root, 'ai:labels');
      TITLES.flush(kit.root, 'ai:titles');
      mergeStatic(c.statics);
      collapseStatics(c.statics);
      mergeKitPanels(kit.root, 'ai:panels');
      matteFaces(kit.root, 'ai:panels');
      mergePedestals(kit.root, 'ai:pedestals');
      updaters.push(mergeStationPools(kit.root, 'ai:pools'));
      updaters.push(ceilingHider(kit, ROOM_H)); // 위에서 내려다볼 때 천장·등 숨기기
      singlePassFlat(kit.root);
      kit.root.updateMatrixWorld(true);
      updaters.push(smallPartsFar(kit, kit.root.children.filter((o) => o.name in SLOTS)));
      kit.spawn(SPAWN[0], SPAWN[1], Math.PI / 2);
      myKit = kit;
      if (import.meta.env.DEV) (window as unknown as DevWindow).__ai = { kit, dev: DEV };
    },
    update(dt, t) {
      for (const u of updaters) u(dt, t);
      for (const p of parts) p.update?.(dt, t);
      const kit = myKit;
      if (kit && frames < 3 && ++frames === 3 && !expOpen(kit.root)) warmStations(kit, kit.root.children.filter((o) => o.name in SLOTS), () => myKit === kit && !expOpen(kit.root));
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
      updaters.length = 0;
      clearLists();
      dropCss();
      DEV.report = {};
      DEV.fast = 1;
      // 무리의 자리·색 묶음은 kit.dispose 가 버리지 않으므로 여기서 버린다
      myKit?.root.traverse((o) => {
        if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      });
      const w = window as unknown as DevWindow;
      if (w.__ai?.kit === myKit) delete w.__ai;
      myKit = null;
    }
  };
}
